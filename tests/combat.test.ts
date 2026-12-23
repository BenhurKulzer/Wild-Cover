import { expect, it } from 'vitest';
import * as THREE from 'three';
import { ForestScene } from '../client/scene';
import { Game } from '../server/game';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { transformSync } from 'esbuild';
import { PlayerMotion } from '../client/movement';

it('direciona tiros para lados distintos conforme cursor', () => {
  const scene = Object.create(ForestScene.prototype) as ForestScene;
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 100);
  camera.position.set(0, 11, 12); camera.lookAt(0, .8, 0); camera.updateMatrixWorld();
  Object.assign(scene, { camera, local: new THREE.Vector3(), aiming: new THREE.Vector3(), aimPointer: new THREE.Vector2(), aimRay: new THREE.Raycaster(), aimPlane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -.85), aimSphere: new THREE.Sphere(new THREE.Vector3(), .65), aimIntersection: new THREE.Vector3(), visuals: new Map(), ownActorId: '' });
  scene.setAim(25, 50, 100, 100); const left = scene.aimAngle();
  scene.setAim(75, 50, 100, 100); const right = scene.aimAngle();
  expect(Math.sin(left)).toBeLessThan(-.5);
  expect(Math.sin(right)).toBeGreaterThan(.5);
});

it('mantém mira escolhida ao avançar sem disparar', () => {
  const source = readFileSync(new URL('../client/main.ts', import.meta.url), 'utf8');
  const loop = source.slice(source.indexOf('let previousTime = performance.now()'));
  const motion = new PlayerMotion(); motion.reset({ x: 0, z: -4 });
  const commands: { angle: number; x: number; z: number }[] = [];
  const context: Record<string, unknown> = {
    performance: { now: () => 0 }, requestAnimationFrame: () => {},
    network: { room: {}, send: (input: typeof commands[number]) => commands.push(input) }, personal: { spectating: false, stamina: 100 },
    snapshot: { phase: 'active' }, ready: true, help: { open: false }, keys: new Set(['w']), shooting: false,
    motion, ui: { render: () => {} },
    scene: { yaw: -Math.PI / 2, cameraHeading: -Math.PI / 2, aimAngle: () => Math.PI, setPrediction: () => {}, update: () => {} },
  };
  runInNewContext(transformSync(loop + '\nglobalThis.runFrame = frame;', { loader: 'ts', format: 'cjs' }).code, context);
  (context.runFrame as (t: number) => void)(1000 / 30);
  expect(commands[0].x).toBe(1);
  expect(commands[0].angle).toBeCloseTo(Math.PI);
});

it('expõe animação de recarga durante toda recarga aceita', () => {
  const g = new Game(42, { prepare: .01 }); g.join('a', 'Alice'); g.tick(1 / 30);
  for (const agent of g.agents.values()) agent.bot = false;
  const state = g.privateSnapshot('a')!, agent = g.agents.get(state.actorId)!;
  agent.ammo = 2;
  g.input('a', { x: 0, z: 0, angle: 0, reload: true, seq: 1 }); g.tick(1 / 30);
  expect(g.publicSnapshot().actors.find(a => a.id === state.actorId)!.action).toBe('reload');
  g.tick(.1);
  expect(g.publicSnapshot().actors.find(a => a.id === state.actorId)!.action).toBe('reload');
});

it('confirma acerto com atacante, dano e eliminação corretos', () => {
  const g = new Game(42, { prepare: .01 }); g.join('a', 'Alice'); g.tick(1 / 30);
  for (const agent of g.agents.values()) agent.bot = false;
  const shooter = g.actors.find(a => a.id === g.privateSnapshot('a')!.actorId)!;
  const agent = g.agents.get(shooter.id)!, victim = g.agents.get(agent.targetId!)!, target = g.actors.find(a => a.id === victim.actorId)!;
  for (const actor of g.actors) { actor.x = 24; actor.z = 24; }
  Object.assign(shooter, { x: 0, z: 0 }); Object.assign(target, { x: -3, z: 0 }); victim.hp = 40;
  g.input('a', { x: 0, z: 1, angle: -Math.PI / 2, shoot: true, seq: 1 }); g.tick(1 / 30);
  expect(target.alive).toBe(false);
  expect(g.events.find(e => e.kind === 'hit')).toMatchObject({ shooterId: shooter.id, actorId: target.id, damage: 40, eliminated: true });
});

it('mantém arma visível entre tiros e durante recarga', async () => {
  const { WeaponRig } = await import('../client/weapon');
  const weapon = new WeaponRig();
  weapon.update(.1, false); expect(weapon.group.visible).toBe(false);
  weapon.fire(); weapon.update(.01, false);
  expect(weapon.group.visible).toBe(true); expect(weapon.flash.visible).toBe(true);
  weapon.update(.2, false); expect(weapon.group.visible).toBe(true); expect(weapon.flash.visible).toBe(false);
  weapon.update(.5, true); expect(weapon.group.visible).toBe(true);
  weapon.update(.1, false); expect(weapon.group.visible).toBe(false);
  weapon.fire(); weapon.update(.01, false, false, false); expect(weapon.group.visible).toBe(false);
});

it('entrega confirmação de acerto exclusivamente ao atacante', async () => {
  const { publicEffects, hitFeedbackFor } = await import('../server/effects');
  const effects: import('../shared/protocol').Effect[] = [
    { kind: 'shot', x: 0, z: 0, actorId: 'a' },
    { kind: 'impact', x: 0, z: -3 },
    { kind: 'hit', x: 0, z: -3, actorId: 'b', shooterId: 'a', damage: 40, eliminated: false },
  ];
  expect(publicEffects(effects).map(e => e.kind)).toEqual(['shot', 'impact']);
  expect(hitFeedbackFor(effects, 'a')).toHaveLength(1);
  expect(hitFeedbackFor(effects, 'b')).toEqual([]);
  expect(hitFeedbackFor(effects, null)).toEqual([]);
});

it('gira câmera usando coordenadas mesmo sem movementX', () => {
  const source = readFileSync(new URL('../client/main.ts', import.meta.url), 'utf8');
  const start = source.indexOf("scene.renderer.domElement.addEventListener('mousedown'");
  const end = source.indexOf("scene.renderer.domElement.addEventListener('contextmenu'", start);
  const listeners = new Map<string, (event: unknown) => void>(), rotations: number[][] = [];
  const context = {
    network: { room: {} }, personal: { spectating: false }, help: { open: false }, audio: { start: () => {} }, ui: { setAim: () => {} },
    rotating: false, shooting: false, cameraPointer: { x: 0, y: 0, ready: false }, document: { pointerLockElement: null }, innerWidth: 1000, innerHeight: 800, captureMouse: () => {},
    window: { addEventListener: (type: string, callback: (event: unknown) => void) => listeners.set(type, callback) },
    scene: { yaw: 0, setAim: () => {}, rotateCamera: (dx: number, dy: number) => rotations.push([dx, dy]), renderer: { domElement: { addEventListener: (type: string, callback: (event: unknown) => void) => listeners.set(type, callback) } } },
  };
  runInNewContext(transformSync(source.slice(start, end), { loader: 'ts', format: 'cjs' }).code, context);
  listeners.get('mousedown')!({ button: 2, clientX: 100, clientY: 100, preventDefault: () => {} });
  listeners.get('mousemove')!({ clientX: 140, clientY: 120, movementX: 0, movementY: 0 });
  expect(rotations).toEqual([[40, 20]]);
});

it('preserva disfarces públicos ao escolher oito raposas', () => {
  const game = new Game(42);
  const before = game.publicSnapshot().actors;
  for (let i = 0; i < 8; i++) {
    game.join(`user${i}`, `Agente ${i}`, 'fox');
    const actor = game.actors.find(a => a.id === game.privateSnapshot(`user${i}`)!.actorId)!;
    expect(actor.species).toBe('fox');
  }
  expect(game.agents.size).toBe(8);
  expect(game.publicSnapshot().actors).toEqual(before);
  for (const a of game.agents.values()) expect(game.agents.has(a.targetId!)).toBe(true);
});

it.each([
  ['transmitter', 'hack'], ['cache', 'search'], ['supply', 'supply'],
])('expõe equipamento apropriado durante %s', async (kind, action) => {
  const { SUPPLIES } = await import('../shared/world');
  const game = new Game(42, { prepare: .01 }); game.join('a', 'Alice'); game.tick(1 / 30);
  for (const a of game.agents.values()) a.bot = false;
  const id = game.privateSnapshot('a')!.actorId, agent = game.agents.get(id)!, actor = game.actors.find(a => a.id === id)!;
  const point = kind === 'supply' ? SUPPLIES[0] : agent.missions.find(m => m.kind === kind)!;
  actor.x = point.x; actor.z = point.z; agent.ammo = 2; agent.reserve = 0;
  game.input('a', { x: 0, z: 0, angle: 0, interact: true, seq: 1 }); game.tick(1 / 30);
  expect(game.publicSnapshot().actors.find(a => a.id === id)!.action).toBe(action);
});

it('alterna telefone e lupa conforme atividade', async () => {
  const { EquipmentRig } = await import('../client/equipment');
  const equipment = new EquipmentRig();
  equipment.update('idle', .1); expect(equipment.phone.visible).toBe(false); expect(equipment.magnifier.visible).toBe(false);
  equipment.update('hack', .1); expect(equipment.phone.visible).toBe(true); expect(equipment.magnifier.visible).toBe(false);
  equipment.update('search', .1); expect(equipment.phone.visible).toBe(false); expect(equipment.magnifier.visible).toBe(true);
  equipment.update('search', .1, true); expect(equipment.magnifier.visible).toBe(false);
});

it('mantém animal escolhido durante início de próxima rodada', () => {
  const game = new Game(42, { prepare: .01, round: .01, results: .01 }); game.join('a', 'Alice', 'raccoon');
  game.tick(1 / 30); game.tick(1 / 30); game.tick(1 / 30);
  expect(game.round).toBe(2);
  const actor = game.actors.find(a => a.id === game.privateSnapshot('a')!.actorId)!;
  expect(actor.species).toBe('raccoon');
});

it.each([
  [0, 0, -1], [Math.PI / 2, -1, 0], [Math.PI, 0, 1], [-Math.PI / 2, 1, 0],
])('mira alinhada dispara para frente com câmera em %s', (heading, expectedX, expectedZ) => {
  const scene = Object.create(ForestScene.prototype) as ForestScene;
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 100);
  camera.position.set(Math.sin(heading) * 12, 11, Math.cos(heading) * 12); camera.lookAt(0, .65, 0);
  Object.assign(scene, { camera, local: new THREE.Vector3(), localAngle: 0, aiming: new THREE.Vector3(), aimPointer: new THREE.Vector2(), aimRay: new THREE.Raycaster(), aimPlane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -.85), visuals: new Map() });
  scene.setAim(50, 40, 100, 100);
  const angle = scene.aimAngle();
  expect(Math.sin(angle)).toBeCloseTo(expectedX, 5); expect(Math.cos(angle)).toBeCloseTo(expectedZ, 5);
});
it('mouse para direita e para cima usa orientação natural', () => {
  const scene = Object.create(ForestScene.prototype) as ForestScene;
  const pitch = Math.atan2(11, 12); Object.assign(scene, { yaw: 0, pitch });
  scene.rotateCamera(40, -20);
  expect(scene.yaw).toBeLessThan(0); expect(scene.pitch).toBeLessThan(pitch);
});
