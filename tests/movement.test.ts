import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { transformSync } from 'esbuild';
import { expect, it } from 'vitest';
import { RULES } from '../shared/protocol';
import { move } from '../shared/world';
import { PlayerMotion } from '../client/movement';

// Execute the production animation loop with a deterministic display clock.
// Rendering and transport are replaced; movement code remains unchanged.
it('mantém velocidade visual contínua entre atualizações da rede', () => {
  const source = readFileSync(new URL('../client/main.ts', import.meta.url), 'utf8');
  const loop = source.slice(source.indexOf('let previousTime = performance.now()'));
  let position = { x: 0, z: -4 };
  const deltas: number[] = [];
  const motion = new PlayerMotion(); motion.reset(position);
  const context: Record<string, unknown> = {
    performance: { now: () => 0 }, requestAnimationFrame: () => {},
    network: { room: {}, send: () => {} }, personal: { spectating: false, stamina: 100 },
    snapshot: { phase: 'active' }, ready: true, help: { open: false }, keys: new Set(['w']),
    inputSeq: 0, pending: [], authoritative: { x: 0, z: -4 }, shooting: false,
    RULES, move, motion, ui: { render: () => {} },
    scene: { yaw: -Math.PI / 2, cameraHeading: -Math.PI / 2, get localPosition() { return position; }, aimAngle: () => 0,
      setPrediction: (next: { x: number; z: number }) => { position = { ...next }; },
      update: () => {} },
  };
  runInNewContext(transformSync(loop + '\nglobalThis.runFrame = frame;', { loader: 'ts', format: 'cjs' }).code, context);
  const frame = context.runFrame as (now: number) => void;
  for (let i = 1; i <= 240; i++) {
    const before = position.x; frame(i * 1000 / 120);
    if (i > 120) deltas.push(position.x - before);
  }
  const min = Math.min(...deltas), max = Math.max(...deltas);
  expect(min).toBeGreaterThan(0);
  expect(max / min).toBeLessThan(1.15);
});

it('mantém enquadramento estável durante deslocamento constante', async () => {
  const THREE = await import('three');
  const { ForestScene } = await import('../client/scene');
  const scene = Object.create(ForestScene.prototype) as InstanceType<typeof ForestScene>;
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 160);
  camera.position.set(0, 11, 12); camera.lookAt(0, .65, 0);
  Object.assign(scene, {
    clock: 0, hero: { visible: false, position: new THREE.Vector3() }, markerGroup: new THREE.Group(),
    visuals: new Map(), effects: [], lastRound: 1, local: new THREE.Vector3(), positionReady: true,
    cameraFocus: new THREE.Vector3(), cameraYaw: 0, cameraReady: true, cameraPitch: Math.atan2(11, 12), pitch: Math.atan2(11, 12),
    ring: { visible: false, position: new THREE.Vector3() }, water: { material: {} },
    camera, yaw: 0, renderer: { render: () => {} },
  });
  const baseline = camera.getWorldDirection(new THREE.Vector3());
  const snapshot = { actors: [], round: 1 } as unknown as import('../shared/protocol').PublicSnapshot;
  const personal = { missions: [], spectating: false } as unknown as import('../shared/protocol').PersonalState;
  for (let i = 1; i <= 120; i++) {
    scene.setPrediction({ x: i * 4 / 120, z: 0 });
    scene.update(snapshot, personal, 1 / 120);
    expect(camera.getWorldDirection(new THREE.Vector3()).distanceTo(baseline)).toBeLessThan(.000001);
  }
});

it.each([60, 120, 144])('preserva velocidade real em monitor de %i Hz', fps => {
  const motion = new PlayerMotion(); motion.reset({ x: 0, z: -4 });
  let result = { x: 0, z: -4 };
  for (let i = 0; i < fps; i++) result = motion.update(1 / fps, { x: 1, z: 0, angle: Math.PI / 2 }).position;
  expect(result.x).toBeGreaterThan(3.8);
  expect(result.x).toBeLessThanOrEqual(4);
});

it('amortece correção recebida sem teletransportar imagem', () => {
  const motion = new PlayerMotion(); motion.reset({ x: 0, z: -4 });
  const controls = { x: 1, z: 0, angle: Math.PI / 2 };
  const before = motion.update(1 / 15, controls).position;
  motion.reconcile({ x: .2, z: -4 }, 0, 100);
  const after = motion.update(0, controls).position;
  expect(after.x).toBeCloseTo(before.x, 8);
  const next = motion.update(1 / 120, controls).position;
  expect(next.x - after.x).toBeGreaterThan(0);
  expect(next.x - after.x).toBeLessThan(.06);
});

it('reconcilia comandos reais sob latência variável sem passos duplicados', async () => {
  const { Game } = await import('../server/game');
  const game = new Game(42); game.join('player', 'Agente');
  const actor = game.actors.find(a => a.id === game.privateSnapshot('player')!.actorId)!;
  actor.x = 0; actor.z = -4;
  const motion = new PlayerMotion(); motion.reset(actor);
  const outgoing: { at: number; input: import('../shared/protocol').InputCommand }[] = [];
  const incoming: { at: number; state: import('../shared/protocol').PersonalState }[] = [];
  let lastDelivery = 0, result = { x: 0, z: -4 };
  const visualSteps: number[] = [];
  for (let frame = 1; frame <= 240; frame++) {
    const now = frame / 120;
    while (outgoing[0]?.at <= now) game.input('player', outgoing.shift()!.input);
    if (frame % 4 === 0) {
      game.tick(1 / 30);
      incoming.push({ at: now + .1, state: game.privateSnapshot('player')! });
    }
    while (incoming[0]?.at <= now) {
      const state = incoming.shift()!.state; motion.reconcile(state.position!, state.ack, state.stamina);
    }
    const before = result.x;
    const update = motion.update(1 / 120, { x: frame <= 120 ? 1 : 0, z: 0, angle: Math.PI / 2 });
    result = update.position;
    if (frame > 60 && frame < 110) visualSteps.push(result.x - before);
    for (const input of update.commands) {
      lastDelivery = Math.max(lastDelivery + .001, now + (input.seq % 3 === 0 ? .09 : .05));
      outgoing.push({ at: lastDelivery, input });
    }
  }
  expect(actor.x).toBeCloseTo(4, 5);
  expect(result.x).toBeCloseTo(4, 2);
  expect(Math.min(...visualSteps)).toBeGreaterThan(.02);
  expect(Math.max(...visualSteps)).toBeLessThan(.05);
});
