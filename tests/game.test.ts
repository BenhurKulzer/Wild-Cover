import { describe, expect, it } from 'vitest';
import { Game } from '../server/game';
import { CACHES, OBSTACLES, move, clearLine } from '../shared/world';

const setup = () => { const g = new Game(42); g.join('alice', 'Alice'); return g; };
const advance = (g: Game, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 30) g.tick(1 / 30); };

describe('rodadas autoritativas', () => {
  it('mantém 68 animais com oito agentes, inclusive jogando sozinho', () => {
    const g = setup();
    expect(g.publicSnapshot().actors).toHaveLength(68);
    expect(g.agents.size).toBe(8);
    expect(g.privateSnapshot('alice')?.missions).toHaveLength(3);
  });
  it('oculta funções e identidades dos agentes na transmissão pública', () => {
    const g = setup();
    for (const actor of g.publicSnapshot().actors) {
      expect(Object.keys(actor).sort()).toEqual(['accessory', 'action', 'alive', 'angle', 'color', 'id', 'species', 'x', 'z']);
    }
    expect(JSON.stringify(g.publicSnapshot())).not.toContain('alice');
    expect(g.privateSnapshot('stranger')).toBeNull();
    expect(g.privateSnapshot('alice')?.target).not.toHaveProperty('id');
  });
  it('normaliza diagonais e rejeita comandos inválidos', () => {
    const g = setup(); const p = g.privateSnapshot('alice')!;
    const a = g.actors.find(a => a.id === p.actorId)!;
    a.x = 0; a.z = 0;
    g.input('alice', { x: NaN, z: Infinity, angle: 0, seq: 1 });
    g.tick(1 / 30);
    expect([a.x, a.z]).toEqual([0, 0]);
    g.input('alice', { x: 1, z: 1, angle: 0, seq: 2 });
    g.tick(1 / 30);
    expect(Math.hypot(a.x, a.z)).toBeCloseTo(4 / 30, 3);
  });
  it('finaliza rodada sem progresso com empate', () => {
    const g = setup();
    for (const agent of g.agents.values()) agent.bot = false;
    advance(g, 30.1);
    expect(g.phase).toBe('active');
    advance(g, 360.1);
    expect(g.phase).toBe('results');
    expect(g.publicSnapshot().winner).toBe('');
    advance(g, 10.1);
    expect(g.phase).toBe('preparing');
  });
  it('conclui transmissor somente após interação contínua', () => {
    const g = setup();
    for (const agent of g.agents.values()) agent.bot = false;
    advance(g, 30.1);
    const p = g.privateSnapshot('alice')!;
    const actor = g.actors.find(a => a.id === p.actorId)!;
    const mission = p.missions.find(m => m.kind === 'transmitter')!;
    actor.x = mission.x; actor.z = mission.z;
    g.input('alice', { x: 0, z: 0, angle: 0, interact: true, seq: 1 });
    advance(g, 7);
    expect(g.privateSnapshot('alice')?.intel).toBe(0);
    // Inputs expire: continuous interaction requires fresh commands.
    for (let i = 0; i < 250; i++) {
      g.input('alice', { x: 0, z: 0, angle: 0, interact: true, seq: i + 2 });
      g.tick(1 / 30);
    }
    expect(g.privateSnapshot('alice')?.intel).toBe(1);
    expect(g.privateSnapshot('alice')?.missions.find(m => m.kind === 'transmitter')?.done).toBe(true);
    expect(g.events.some(e => e.kind === 'intel')).toBe(false);
  });
  it('bloqueia extração sem informações e permite vencer sem eliminar', () => {
    const g = setup();
    for (const agent of g.agents.values()) agent.bot = false;
    advance(g, 30.1);
    const p = g.privateSnapshot('alice')!;
    const actor = g.actors.find(a => a.id === p.actorId)!;
    const agent = g.agents.get(actor.id)!;
    actor.x = -22; actor.z = 18;
    g.input('alice', { x: 0, z: 0, angle: 0, interact: true, seq: 1 });
    g.tick(1 / 30);
    expect(g.privateSnapshot('alice')?.extracting).toBe(0);
    agent.intel = 3;
    for (let i = 0; i < 605; i++) {
      g.input('alice', { x: 0, z: 0, angle: 0, interact: true, seq: i + 2 });
      g.tick(1 / 30);
    }
    expect(g.phase).toBe('results');
    expect(g.publicSnapshot().winner).toBe('Alice');
  });
  it('preserva vaga durante reconexão e impede entrada tardia ativa', () => {
    const g = setup(); const id = g.privateSnapshot('alice')?.actorId;
    g.disconnect('alice');
    advance(g, 14);
    expect(g.reconnect('alice')).toBe(true);
    expect(g.privateSnapshot('alice')?.actorId).toBe(id);
    advance(g, 17);
    g.join('bob', 'Bob');
    expect(g.privateSnapshot('bob')?.spectating).toBe(true);
    expect(g.privateSnapshot('bob')?.target).toBeNull();
  });
  it('valida cadência, dano e recompensa apenas pelo alvo', () => {
    const g = setup();
    for (const agent of g.agents.values()) agent.bot = false;
    advance(g, 30.1);
    const a = g.agents.get(g.privateSnapshot('alice')!.actorId)!;
    const shooter = g.actors.find(p => p.id === a.actorId)!;
    const victim = g.agents.get(a.targetId!)!;
    const target = g.actors.find(p => p.id === victim.actorId)!;
    for (const actor of g.actors) { actor.x = 24; actor.z = 24; }
    Object.assign(shooter, { x: 0, z: 0 }); Object.assign(target, { x: 0, z: -3 });
    const fire = (seq: number) => { g.input('alice', { x: 0, z: 0, angle: Math.PI, seq, shoot: true }); g.tick(1 / 30); };
    fire(1); expect(victim.hp).toBe(60);
    fire(2); expect(victim.hp).toBe(60);
    advance(g, .42); fire(3); advance(g, .42); fire(4);
    expect(target.alive).toBe(false);
    expect(a.intel).toBe(1);
    expect(a.targetId).not.toBe(victim.actorId);
    expect(a.ammo).toBe(3);
  });
  it('conclui recarga sem criar munição extra', () => {
    const g = setup(); for (const agent of g.agents.values()) agent.bot = false; advance(g, 30.1);
    const agent = g.agents.get(g.privateSnapshot('alice')!.actorId)!; agent.ammo = 2;
    g.input('alice', { x: 0, z: 0, angle: 0, seq: 1, reload: true }); g.tick(1 / 30);
    expect(agent.ammo).toBe(2); advance(g, 2.1);
    expect(agent.ammo).toBe(6); expect(agent.reserve).toBe(8);
  });
  it('exige investigação contínua antes de revelar toca vazia', () => {
    const g = setup(); for (const agent of g.agents.values()) agent.bot = false; advance(g, 30.1);
    const state = g.privateSnapshot('alice')!, agent = g.agents.get(state.actorId)!, actor = g.actors.find(a => a.id === state.actorId)!;
    const cache = agent.missions.find(m => m.kind === 'cache')!;
    const empty = CACHES.find(p => p.x !== cache.x || p.z !== cache.z)!; Object.assign(actor, empty);
    for (let i = 0; i < 60; i++) { g.input('alice', { x: 0, z: 0, angle: 0, interact: true, seq: i + 1 }); g.tick(1 / 30); }
    expect(g.privateSnapshot('alice')!.hint).toBe('');
    for (let i = 0; i < 35; i++) { g.input('alice', { x: 0, z: 0, angle: 0, interact: true, seq: i + 61 }); g.tick(1 / 30); }
    expect(g.privateSnapshot('alice')!.hint).toContain('Toca vazia');
    expect(agent.intel).toBe(0);
  });
  it('bloqueia deslocamento e disparos através de cobertura', () => {
    const tree = OBSTACLES.find(o => o.kind === 'tree')!;
    const a = { x: tree.x - 1, z: tree.z }, b = { x: tree.x + 1, z: tree.z };
    expect(move(a, 1, 0).x).toBe(a.x);
    expect(clearLine(a, b)).toBe(false);
  });
  it('bots progridem objetivos sem depender de humanos', () => {
    const g = new Game(42, { prepare: .1, round: 240 }); g.join('alice', 'Alice');
    for (let i = 0; i < 1200; i++) g.tick(.1);
    expect([...g.agents.values()].some(a => a.bot && a.intel > 0)).toBe(true);
    expect(g.publicSnapshot().actors).toHaveLength(68);
  });
  it('assume animal existente sem revelar ingresso por teletransporte', () => {
    const g = setup(); const before = g.publicSnapshot().actors;
    g.join('bob', 'Bob');
    const after = g.publicSnapshot().actors;
    expect(after.map(a => [a.id, a.x, a.z])).toEqual(before.map(a => [a.id, a.x, a.z]));
    expect(g.privateSnapshot('bob')?.spectating).toBe(false);
  });
  it('recupera participação após reconexão atravessar reinício', () => {
    const g = new Game(42, { prepare: 1, round: .1, results: .1 }); g.join('alice', 'Alice');
    while (g.phase !== 'results') g.tick(.1);
    g.disconnect('alice'); g.tick(.1);
    expect(g.phase).toBe('preparing');
    expect(g.reconnect('alice')).toBe(true);
    expect(g.privateSnapshot('alice')?.spectating).toBe(false);
    expect(g.privateSnapshot('alice')?.missions).toHaveLength(3);
  });
  it('preserva desempate ao recompensar pontuação máxima', () => {
    const g = setup(); for (const a of g.agents.values()) a.bot = false; advance(g, 30.1);
    const state = g.privateSnapshot('alice')!, agent = g.agents.get(state.actorId)!, actor = g.actors.find(a => a.id === state.actorId)!;
    agent.intel = 3; agent.reached = 1;
    const mission = agent.missions.find(m => m.kind === 'transmitter')!; actor.x = mission.x; actor.z = mission.z;
    for (let i = 0; i < 250; i++) { g.input('alice', { x: 0, z: 0, angle: 0, interact: true, seq: i + 1 }); g.tick(1 / 30); }
    expect(agent.missions.find(m => m.kind === 'transmitter')!.done).toBe(true);
    expect(agent.intel).toBe(3);
    expect(agent.reached).toBe(1);
  });
  it('confirma somente comandos realmente simulados sem repetir deslocamento', () => {
    const g = setup(); const actor = g.actors.find(a => a.id === g.privateSnapshot('alice')!.actorId)!;
    actor.x = 0; actor.z = -4;
    for (let seq = 1; seq <= 3; seq++) g.input('alice', { x: 1, z: 0, angle: 0, seq });
    g.tick(1 / 30); expect(g.privateSnapshot('alice')!.ack).toBe(1);
    g.tick(1 / 30); expect(g.privateSnapshot('alice')!.ack).toBe(2);
    g.tick(1 / 30); expect(g.privateSnapshot('alice')!.ack).toBe(3);
    expect(actor.x).toBeCloseTo(.4, 5);
    g.tick(1 / 30); expect(actor.x).toBeCloseTo(.4, 5);
  });
  it('ignora disparos durante preparação', () => {
    const g = setup(); const before = g.privateSnapshot('alice')?.ammo;
    g.input('alice', { x: 0, z: 0, angle: 0, shoot: true, seq: 1 });
    g.tick(1 / 30);
    expect(g.privateSnapshot('alice')?.ammo).toBe(before);
  });
});
