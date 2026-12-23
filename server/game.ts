import { RULES, type PublicActor, type Phase, type Mission, type InputCommand, type PersonalState, type PublicSnapshot, type Effect, type Alert, type Species } from '../shared/protocol.js';
import { simulateMovement } from '../shared/movement.js';
import { randomSource, walkable, move, clearLine, pathTo, EXTRACTIONS, TRANSMITTERS, CACHES, SUPPLIES, DELIVERY_PATH, type Point } from '../shared/world.js';
interface Agent {
  actorId: string; name: string; bot: boolean; hp: number; ammo: number; reserve: number; reload: number; intel: number;
  reached: number; rank: number; missions: Mission[]; targetId: string | null; input: InputCommand; queue: InputCommand[]; receivedSeq: number; lastInput: number;
  fireAt: number; extracting: number; extractZone: number; interaction: number; interactionKey: string; hint: string;
  stamina: number; supplies: number[]; path: Point[]; thinkAt: number; observed: Map<string, number>; suspicionAt: number; checkedCaches: number[];
}
interface Seat { actorId: string | null; name: string; connected: boolean; disconnectAt: number; species?: Species }
const EMPTY: InputCommand = { x: 0, z: 0, angle: 0, seq: 0 };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export class Game {
  actors: PublicActor[] = [];
  agents = new Map<string, Agent>();
  seats = new Map<string, Seat>();
  phase: Phase = 'preparing';
  remaining: number = RULES.prepare;
  round = 0; time = 0; winner = ''; reason = '';
  events: Effect[] = []; alerts: Alert[] = [];
  private random: () => number;
  private animalGoals = new Map<string, { goal: Point; until: number; route: Point[] }>();
  private messengerId = ''; private deliveryIndex = 0;
  private config: { prepare: number; round: number; results: number; extract: number };
  constructor(seed = Date.now(), config: Partial<{ prepare: number; round: number; results: number; extract: number }> = {}) {
    this.random = randomSource(seed); this.config = { prepare: RULES.prepare, round: RULES.round, results: RULES.results, extract: RULES.extract, ...config }; this.reset();
  }
  private randomPoint(): Point {
    for (let n = 0; n < 100; n++) { const p = { x: (this.random() - .5) * 52, z: (this.random() - .5) * 52 }; if (walkable(p.x, p.z)) return p; }
    return { x: 0, z: 0 };
  }
  private reset() {
    this.round++; this.phase = 'preparing'; this.remaining = this.config.prepare; this.winner = ''; this.reason = ''; this.alerts = []; this.events = [];
    this.actors = []; this.agents.clear(); this.animalGoals.clear();
    const ids = Array.from({ length: 68 }, (_, i) => `a${i.toString(36).padStart(2, '0')}`);
    // Fisher–Yates avoids role-dependent public identifiers.
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    for (let i = 0; i < 68; i++) {
      const p = this.randomPoint();
      this.actors.push({ id: ids[i], ...p, angle: this.random() * Math.PI * 2, species: (['rabbit', 'fox', 'raccoon'] as const)[i % 3], color: i % 3, accessory: Math.floor(i / 3) % 3, action: 'idle', alive: true });
    }
    const candidates = [...this.actors].sort(() => this.random() - .5).slice(0, 8);
    candidates.forEach((actor, i) => {
      const transmitter = TRANSMITTERS[Math.floor(this.random() * TRANSMITTERS.length)];
      this.agents.set(actor.id, {
        actorId: actor.id, name: `Agente ${i + 1}`, bot: true, hp: 100, ammo: 6, reserve: 12, reload: 0, intel: 0, reached: Infinity, rank: i,
        missions: [
          { kind: 'delivery', title: 'Interceptar mensageiro', ...DELIVERY_PATH[0], done: false, duration: 3 },
          { kind: 'transmitter', title: 'Hackear transmissor', ...transmitter, done: false, duration: 8 },
          { kind: 'cache', title: 'Investigar esconderijos', ...CACHES[Math.floor(this.random() * CACHES.length)], done: false, duration: 3 },
        ], targetId: candidates[(i + 1) % 8].id, input: { ...EMPTY }, queue: [], receivedSeq: 0, lastInput: -1, fireAt: -1, extracting: 0, extractZone: -1,
        interaction: 0, interactionKey: '', hint: '', stamina: 100, supplies: [-Infinity, -Infinity], path: [], thinkAt: 0, observed: new Map(), suspicionAt: 0, checkedCaches: [],
      });
    });
    this.messengerId = this.actors.find(a => !this.agents.has(a.id))!.id;
    const messenger = this.actor(this.messengerId)!; Object.assign(messenger, DELIVERY_PATH[0]); this.deliveryIndex = 1;
    for (const [session, seat] of this.seats) { seat.actorId = null; if (seat.connected) this.assign(session); }
  }
  private actor(id: string) { return this.actors.find(a => a.id === id); }
  private assign(session: string) {
    const seat = this.seats.get(session)!;
    const used = new Set([...this.seats.values()].map(s => s.actorId));
    const available = [...this.agents.values()].filter(a => !used.has(a.actorId));
    const agent = available.find(a => this.actor(a.actorId)?.species === seat.species) ?? available[0];
    if (!agent) return;
    if (seat.species && this.actor(agent.actorId)?.species !== seat.species) {
      // Assume an existing animal; never change its public appearance on join.
      const animal = this.actors.find(a => a.species === seat.species && !this.agents.has(a.id) && a.id !== this.messengerId);
      if (animal) {
        const previousId = agent.actorId;
        this.agents.delete(previousId); agent.actorId = animal.id; this.agents.set(animal.id, agent);
        this.animalGoals.delete(animal.id);
        for (const other of this.agents.values()) if (other.targetId === previousId) other.targetId = animal.id;
      }
    }
    seat.actorId = agent.actorId; agent.bot = false; agent.name = seat.name; agent.input = { ...EMPTY }; agent.queue = []; agent.receivedSeq = 0; agent.lastInput = this.time;
  }
  join(session: string, name: string, species?: unknown) {
    if (this.seats.has(session)) return;
    const choice = typeof species === 'string' && ['rabbit', 'fox', 'raccoon'].includes(species) ? species as Species : undefined;
    this.seats.set(session, { species: choice, name: String(name || 'Agente').replace(/[<>\x00-\x1f]/g, '').trim().slice(0, 18) || 'Agente', actorId: null, connected: true, disconnectAt: Infinity });
    if (this.phase === 'preparing') this.assign(session);
  }
  disconnect(session: string) { const seat = this.seats.get(session); if (seat) { seat.connected = false; seat.disconnectAt = this.time; const a = seat.actorId && this.agents.get(seat.actorId); if (a) { a.input = { ...EMPTY, seq: a.input.seq }; a.queue = []; } } }
  reconnect(session: string): boolean { const s = this.seats.get(session); if (!s || this.time - s.disconnectAt > RULES.reconnect) return false; s.connected = true; s.disconnectAt = Infinity; if (!s.actorId && this.phase === 'preparing') this.assign(session); return true; }
  remove(session: string) { const seat = this.seats.get(session); if (seat?.actorId) { const a = this.agents.get(seat.actorId); if (a) a.bot = true; } this.seats.delete(session); }
  input(session: string, raw: unknown) {
    const seat = this.seats.get(session); if (!seat?.connected || !seat.actorId || !raw || typeof raw !== 'object') return;
    const command = raw as InputCommand, a = this.agents.get(seat.actorId)!;
    if (![command.x, command.z, command.angle, command.seq].every(Number.isFinite) || !Number.isSafeInteger(command.seq) || command.seq <= a.receivedSeq || a.queue.length >= 60) return;
    const length = Math.max(1, Math.hypot(command.x, command.z));
    a.receivedSeq = command.seq;
    a.queue.push({ x: command.x / length, z: command.z / length, angle: command.angle % (Math.PI * 2), seq: command.seq, sprint: command.sprint === true, interact: command.interact === true, shoot: command.shoot === true, reload: command.reload === true });
    a.lastInput = this.time;
  }
  tick(dt: number) {
    dt = Math.max(0, Math.min(dt, .1)); this.time += dt;
    for (const [s, seat] of this.seats) if (!seat.connected && this.time - seat.disconnectAt > RULES.reconnect) this.remove(s);
    if (!this.seats.size) return;
    this.remaining -= dt;
    if (this.remaining <= 0) {
      if (this.phase === 'preparing') { this.phase = 'active'; this.remaining = this.config.round; }
      else if (this.phase === 'active') { this.finishByScore(); }
      else { this.reset(); }
    }
    this.alerts = this.alerts.filter(a => a.until > this.time);
    if (this.phase === 'results') return;
    this.updateAnimals(dt);
    for (const a of this.agents.values()) {
      const actor = this.actor(a.actorId)!; if (!actor.alive) continue;
      let cmd: InputCommand;
      if (a.bot) { this.botInput(a, actor, dt); cmd = a.input; }
      else {
        const next = a.queue.shift();
        if (next) a.input = next;
        if (this.time - a.lastInput > .3) a.input = { ...EMPTY, seq: a.input.seq, angle: a.input.angle };
        // Acknowledge each simulated command exactly once, including burst arrivals.
        // Held actions tolerate brief network gaps; movement is never applied twice.
        cmd = next ? a.input : { ...a.input, x: 0, z: 0, sprint: false };
      }
      const moving = Math.hypot(cmd.x, cmd.z) > .1;
      const p = simulateMovement({ x: actor.x, z: actor.z, stamina: a.stamina }, cmd, dt);
      a.stamina = p.stamina;
      actor.x = p.x; actor.z = p.z; actor.angle = cmd.angle;
      actor.action = moving ? 'walk' : 'idle';
      if (a.reload > 0) { a.reload = Math.max(0, a.reload - dt); if (a.reload === 0) { const amount = Math.min(6 - a.ammo, a.reserve); a.ammo += amount; a.reserve -= amount; } }
      if (this.phase !== 'active') continue;
      if (cmd.reload && a.ammo < 6 && a.reserve > 0 && a.reload === 0) a.reload = RULES.reload;
      if (a.reload > 0) actor.action = 'reload';
      if (cmd.shoot) this.shoot(a, actor);
      if (cmd.interact && !moving && !cmd.shoot) this.interact(a, actor, dt);
      else { a.interaction = 0; a.interactionKey = ''; }
      if (a.extracting > 0) {
        const zone = EXTRACTIONS[a.extractZone];
        if (distance(actor, zone) > 2.5) { a.extracting = 0; a.extractZone = -1; }
        else { a.extracting += dt; if (a.extracting >= this.config.extract) { this.finish(a.name, 'Extração concluída'); break; } }
      }
    }
  }
  private updateAnimals(dt: number) {
    for (const actor of this.actors) {
      if (this.agents.has(actor.id)) continue;
      let state = this.animalGoals.get(actor.id);
      if (actor.id === this.messengerId) {
        const goal = DELIVERY_PATH[this.deliveryIndex];
        if (distance(actor, goal) < .6) this.deliveryIndex = (this.deliveryIndex + 1) % DELIVERY_PATH.length;
        state = { goal, until: Infinity, route: [goal] };
        // Messenger waits when an observer interacts nearby.
        if ([...this.agents.values()].some(a => a.input.interact && distance(this.actor(a.actorId)!, actor) < 2.5)) continue;
      }
      if (!state || state.until < this.time) {
        let goal = { x: actor.x + (this.random() - .5) * 10, z: actor.z + (this.random() - .5) * 10 }; if (!walkable(goal.x, goal.z)) goal = { x: actor.x, z: actor.z }; state = { goal, until: this.time + 4 + this.random() * 7, route: pathTo(actor, goal) }; this.animalGoals.set(actor.id, state);
      }
      const alarm = this.alerts.find(a => a.kind === 'shot' && distance(a, actor) < 10);
      if (alarm) {
        const dx = actor.x - alarm.x, dz = actor.z - alarm.z, len = Math.hypot(dx, dz) || 1;
        Object.assign(actor, move(actor, dx / len * dt * 3.2, dz / len * dt * 3.2)); actor.angle = Math.atan2(dx, dz); actor.action = 'flee'; continue;
      }
      const dest = state.route[0] ?? state.goal, d = distance(actor, dest);
      if (d < .6 && state.route.length > 1) state.route.shift();
      if (d < .5 || (actor.id !== this.messengerId && Math.sin(this.time * .35 + parseInt(actor.id.slice(1), 36)) > .6)) { actor.action = 'eat'; continue; }
      const angle = Math.atan2(dest.x - actor.x, dest.z - actor.z);
      Object.assign(actor, move(actor, Math.sin(angle) * dt * .9, Math.cos(angle) * dt * .9)); actor.angle = angle; actor.action = 'walk';
    }
    const messenger = this.actor(this.messengerId)!;
    for (const agent of this.agents.values()) {
      const m = agent.missions.find(m => m.kind === 'delivery')!; m.x = messenger.x; m.z = messenger.z;
    }
  }
  private botInput(a: Agent, actor: PublicActor, dt: number) {
    a.input = { ...EMPTY, angle: actor.angle, seq: a.input.seq + 1 };
    if (this.phase !== 'active') {
      // Agents mimic idle wandering during recognition.
      if (Math.sin(this.time * .5 + a.rank) > .5) { a.input.x = Math.sin(a.rank); a.input.z = Math.cos(a.rank); } return;
    }
    let goal: Point;
    if (a.intel >= 3) goal = EXTRACTIONS.reduce((best, p) => distance(actor, p) < distance(actor, best) ? p : best);
    else {
      const objectives = a.missions.filter(m => !m.done).map(m => m.kind === 'cache' ? CACHES.find((_, i) => !a.checkedCaches.includes(i)) ?? m : m);
      goal = objectives.reduce((best, m) => distance(actor, m) < distance(actor, best) ? m : best);
    }
    // Only perceived suspicious appearances are considered for combat.
    const target = a.targetId && this.actor(a.targetId);
    if (target && target.alive && a.observed.has(target.id) && this.time - a.observed.get(target.id)! < 8 && distance(actor, target) < 15 && clearLine(actor, target)) {
      if (this.time > a.suspicionAt) {
        a.input.angle = Math.atan2(target.x - actor.x, target.z - actor.z) + (this.random() - .5) * .2;
        a.input.shoot = this.random() < dt * 2; a.input.reload = a.ammo === 0; return;
      }
    }
    if (distance(actor, goal) < (a.intel >= 3 ? 2 : 1.7)) { a.input.interact = true; return; }
    if (this.time > a.thinkAt || a.path.length === 0) { a.path = pathTo(actor, goal); a.thinkAt = this.time + 2 + this.random(); }
    let next = a.path[0] ?? goal;
    if (distance(actor, next) < .7) { a.path.shift(); next = a.path[0] ?? goal; }
    const dx = next.x - actor.x, dz = next.z - actor.z, len = Math.hypot(dx, dz) || 1;
    a.input.x = dx / len * .6; a.input.z = dz / len * .6; a.input.angle = Math.atan2(dx, dz);
  }
  private interact(a: Agent, actor: PublicActor, dt: number) {
    const zone = EXTRACTIONS.findIndex(z => distance(actor, z) < 2.5);
    if (zone >= 0) {
      if (a.intel < 3) { a.hint = 'Reúna três informações para extrair.'; return; }
      if (a.extracting === 0) { a.extracting = .001; a.extractZone = zone; this.alerts.push({ ...EXTRACTIONS[zone], kind: 'extraction', until: this.time + this.config.extract }); }
      return;
    }
    const supply = SUPPLIES.findIndex(p => distance(actor, p) < 2);
    if (supply >= 0) {
      if (this.time - a.supplies[supply] < 20) { a.hint = 'Reabastecimento disponível em instantes.'; return; }
      actor.action = 'supply';
      if (this.progress(a, `supply${supply}`, dt, 3)) { a.reserve = 18 - a.ammo; a.supplies[supply] = this.time; a.hint = 'Munição reabastecida. Continue sua missão.'; } return;
    }
    const mission = a.missions.find(m => !m.done && distance(actor, m) < 2.3);
    if (!mission && !a.missions.find(m => m.kind === 'cache')!.done) {
      const index = CACHES.findIndex(p => distance(p, actor) < 2.3);
      if (index >= 0) {
        actor.action = 'search';
        if (a.checkedCaches.includes(index) || this.progress(a, `cache-${index}`, dt, 3)) {
          if (!a.checkedCaches.includes(index)) a.checkedCaches.push(index);
          a.hint = 'Toca vazia. Investigue outros esconderijos.';
        }
        return;
      }
    }
    if (!mission) { a.interaction = 0; a.interactionKey = ''; return; }
    actor.action = mission.kind === 'transmitter' ? 'hack' : mission.kind === 'cache' ? 'search' : 'sniff';
    if (this.progress(a, mission.kind, dt, mission.duration)) { mission.done = true; this.reward(a); a.hint = 'Informação recuperada. Mantenha seu disfarce.'; }
  }
  private progress(a: Agent, key: string, dt: number, duration: number) {
    if (a.interactionKey !== key) { a.interactionKey = key; a.interaction = 0; }
    a.interaction += dt;
    if (a.interaction >= duration) { a.interaction = 0; a.interactionKey = ''; return true; } return false;
  }
  private reward(a: Agent) { if (a.intel >= 3) return; a.intel++; a.reached = this.time; }
  private shoot(a: Agent, actor: PublicActor) {
    if (a.ammo <= 0 || a.reload > 0 || this.time - a.fireAt < RULES.fireInterval) return;
    a.ammo--; a.fireAt = this.time; actor.action = 'shoot'; a.interaction = 0;
    const direction = { x: Math.sin(actor.angle), z: Math.cos(actor.angle) };
    let hit: PublicActor | undefined, range = 27;
    // Step the ray through shared collision geometry.
    for (let d = .5; d < range; d += .25) if (!clearLine(actor, { x: actor.x + direction.x * d, z: actor.z + direction.z * d })) { range = d; break; }
    for (const candidate of this.actors) {
      if (candidate === actor || !candidate.alive) continue;
      const dx = candidate.x - actor.x, dz = candidate.z - actor.z;
      const along = dx * direction.x + dz * direction.z;
      if (along <= 0 || along > range || Math.abs(dx * direction.z - dz * direction.x) > .65) continue;
      hit = candidate; range = along;
    }
    this.events.push({ kind: 'shot', x: actor.x, z: actor.z, endX: actor.x + direction.x * range, endZ: actor.z + direction.z * range, angle: actor.angle, actorId: actor.id });
    this.alerts.push({ x: actor.x, z: actor.z, kind: 'shot', until: this.time + 5 });
    for (const observer of this.agents.values()) {
      const other = this.actor(observer.actorId)!;
      if (other !== actor && distance(other, actor) < 16 && clearLine(other, actor)) { observer.observed.set(actor.id, this.time); observer.suspicionAt = this.time + .5 + this.random() * .8; }
    }
    if (!hit) return;
    this.events.push({ kind: 'impact', x: hit.x, z: hit.z, actorId: hit.id });
    const victim = this.agents.get(hit.id);
    if (!victim) return;
    victim.hp = Math.max(0, victim.hp - RULES.damage); victim.interaction = 0;
    if (victim.extracting > 0) victim.extracting = .001;
    this.events.push({ kind: 'hit', x: hit.x, z: hit.z, actorId: hit.id, shooterId: actor.id, damage: RULES.damage, eliminated: victim.hp === 0 });
    if (victim.hp === 0) {
      hit.alive = false; victim.extracting = 0;
      if (a.targetId === hit.id) this.reward(a);
      const next = victim.targetId;
      for (const agent of this.agents.values()) if (agent.targetId === hit.id) agent.targetId = next === agent.actorId ? null : next;
      victim.targetId = null;
      if (![...this.agents.values()].some(agent => this.actor(agent.actorId)!.alive)) this.finish('', 'Nenhum agente sobreviveu');
    }
  }
  private finish(name: string, reason: string) { this.phase = 'results'; this.remaining = this.config.results; this.winner = name; this.reason = reason; }
  private finishByScore() {
    const survivors = [...this.agents.values()].filter(a => this.actor(a.actorId)!.alive).sort((a, b) => b.intel - a.intel || a.reached - b.reached || a.rank - b.rank);
    const best = survivors[0];
    this.finish(best?.intel ? best.name : '', best?.intel ? 'Mais informações ao fim do tempo' : 'Nenhuma informação recuperada');
  }
  publicSnapshot(): PublicSnapshot {
    return { actors: this.actors.map(a => ({ ...a })), phase: this.phase, remaining: this.remaining, round: this.round, humans: [...this.seats.values()].filter(s => s.connected).length, alive: [...this.agents.values()].filter(a => this.actor(a.actorId)!.alive).length, winner: this.phase === 'results' ? this.winner : '', reason: this.reason, alerts: this.alerts.map(a => ({ ...a })), time: this.time };
  }
  privateSnapshot(session: string): PersonalState | null {
    const seat = this.seats.get(session); if (!seat) return null;
    const a = seat.actorId && this.agents.get(seat.actorId), actor = seat.actorId ? this.actor(seat.actorId) : undefined;
    if (!a || !actor?.alive) return { actorId: '', position: null, name: seat.name, spectating: true, hp: 0, ammo: 0, reserve: 0, reload: 0, intel: 0, missions: [], target: null, extracting: 0, interaction: 0, interactionLabel: '', hint: 'Aguarde próxima rodada para jogar.', ack: 0, stamina: 0 };
    const target = a.targetId && this.actor(a.targetId);
    const missions = a.missions.map(m => ({ ...m, ...(m.kind === 'cache' && !m.done ? { ...CACHES[0] } : {}) }));
    return { actorId: actor.id, position: { x: actor.x, z: actor.z }, name: seat.name, spectating: false, hp: a.hp, ammo: a.ammo, reserve: a.reserve, reload: a.reload, intel: a.intel, missions, target: target ? { species: target.species, color: target.color, accessory: target.accessory } : null, extracting: a.extracting, interaction: a.interaction, interactionLabel: a.interactionKey, hint: a.hint, ack: a.input.seq, stamina: a.stamina };
  }
}
