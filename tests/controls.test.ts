import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { transformSync } from 'esbuild';
import { expect, it } from 'vitest';
import { PlayerMotion } from '../client/movement';
import type { InputCommand } from '../shared/protocol';

function runControls(pressed: string[], fps = 120, blocked = false, heading = 0) {
  const source = readFileSync(new URL('../client/main.ts', import.meta.url), 'utf8');
  const loop = source.slice(source.indexOf('let previousTime = performance.now()'));
  const commands: InputCommand[] = [];
  let position = { x: 0, z: -4 };
  const scene = { yaw: heading, cameraHeading: heading, aimAngle: () => 2.1, setPrediction: (point: typeof position) => { position = { ...point }; }, update: () => {} };
  const motion = new PlayerMotion(); motion.reset({ x: 0, z: -4 });
  const context: Record<string, unknown> = {
    performance: { now: () => 0 }, requestAnimationFrame: () => {},
    network: { room: {}, send: (input: InputCommand) => commands.push(input) }, personal: { spectating: false, stamina: 100 },
    snapshot: { phase: 'active' }, ready: true, help: { open: blocked }, keys: new Set(pressed), shooting: false,
    scene, motion, ui: { render: () => {} },
  };
  runInNewContext(transformSync(loop + '\nglobalThis.runFrame = frame;', { loader: 'ts', format: 'cjs' }).code, context);
  for (let frame = 1; frame <= fps; frame++) (context.runFrame as (now: number) => void)(frame * 1000 / fps);
  return { scene, commands, position };
}

it.each([['a', -1], ['d', 1]] as const)('%s anda lateralmente sem girar câmera', (key, direction) => {
  const { scene, commands } = runControls([key]);
  expect(scene.yaw).toBe(0);
  expect(commands.every(input => input.x === direction && Math.abs(input.z) < 1e-8)).toBe(true);
});
it.each([60, 120, 144])('mantém movimento lateral consistente a %i Hz', fps => {
  const { scene, position } = runControls(['d'], fps);
  expect(scene.yaw).toBe(0);
  expect(position.x).toBeGreaterThan(3.8);
  expect(position.x).toBeLessThanOrEqual(4);
});
it.each([['w', -1], ['s', 1]] as const)('%s movimenta para frente/trás da câmera', (key, direction) => {
  const { commands } = runControls([key]);
  expect(commands[0].x).toBeCloseTo(0);
  expect(commands[0].z).toBe(direction);
  expect(commands[0].angle).toBe(2.1);
});
it('usa orientação visível da câmera ao avançar', () => {
  const { commands } = runControls(['w'], 120, false, Math.PI / 2);
  expect(commands[0].x).toBeCloseTo(-1);
  expect(commands[0].z).toBeCloseTo(0);
});
it('espaço dispara enquanto avança lateralmente', () => {
  const { scene, commands } = runControls([' ', 'w', 'd']);
  expect(scene.yaw).toBe(0);
  expect(commands.every(input => input.shoot && input.x > .7 && input.z < -.7 && input.angle === 2.1)).toBe(true);
});
it('menu bloqueia disparo, movimento e câmera', () => {
  const { scene, commands } = runControls([' ', 'w', 'd'], 120, true);
  expect(scene.yaw).toBe(0);
  expect(commands.every(input => !input.shoot && input.x === 0 && input.z === 0)).toBe(true);
});

function mouseControls() {
  const source = readFileSync(new URL('../client/main.ts', import.meta.url), 'utf8');
  const start = source.indexOf("scene.renderer.domElement.addEventListener('mousedown'");
  const end = source.indexOf("scene.renderer.domElement.addEventListener('contextmenu'", start);
  const listeners = new Map<string, (event: unknown) => void>(), rotations: number[][] = [], aims: number[][] = [];
  let captures = 0;
  const canvas = { addEventListener: (name: string, callback: (event: unknown) => void) => listeners.set(name, callback) };
  const context = {
    network: { room: {} }, personal: { spectating: false }, help: { open: false }, audio: { start: () => {} },
    ui: { setAim: (...point: number[]) => aims.push(point) }, document: { pointerLockElement: null as unknown },
    innerWidth: 1000, innerHeight: 800, rotating: false, shooting: false, cameraPointer: { x: 100, y: 100, ready: true },
    captureMouse: () => captures++,
    window: { addEventListener: (name: string, callback: (event: unknown) => void) => listeners.set(name, callback) },
    scene: { yaw: 0, setAim: (...point: number[]) => aims.push(point), rotateCamera: (...delta: number[]) => rotations.push(delta), renderer: { domElement: canvas } },
  };
  runInNewContext(transformSync(source.slice(start, end), { loader: 'ts', format: 'cjs' }).code, context);
  return { listeners, context, rotations, aims, canvas, captures: () => captures };
}
it('mouse gira câmera sem arrastar e mantém mira alinhada', () => {
  const { listeners, rotations, aims } = mouseControls();
  listeners.get('mousemove')!({ clientX: 140, clientY: 120, movementX: 0, movementY: 0 });
  expect(rotations).toEqual([[40, 20]]);
  expect(aims.at(-1)).toEqual([500, 320]);
});
it('primeiro clique captura mouse e dispara imediatamente', () => {
  const { listeners, context, captures } = mouseControls();
  listeners.get('mousedown')!({ button: 0, clientX: 140, clientY: 120, preventDefault: () => {} });
  expect(context.shooting).toBe(true); expect(captures()).toBe(1);
});
it('mouse capturado usa movimento relativo para girar continuamente', () => {
  const { listeners, context, canvas, rotations } = mouseControls();
  context.document.pointerLockElement = canvas;
  listeners.get('mousemove')!({ clientX: 100, clientY: 100, movementX: 12, movementY: -5 });
  expect(rotations).toEqual([[12, -5]]);
});

it('Esc alterna menu sem cancelamento automático do navegador', () => {
  const source = readFileSync(new URL('../client/main.ts', import.meta.url), 'utf8');
  const start = source.indexOf("window.addEventListener('keydown'");
  const end = source.indexOf("window.addEventListener('keyup'", start);
  let handler: (event: unknown) => void = () => {};
  const help = { open: false, showModal() { this.open = true; }, close() { this.open = false; } };
  const context = { window: { addEventListener: (_name: string, callback: typeof handler) => handler = callback }, HTMLInputElement: class {},
    network: { room: {} }, document: { pointerLockElement: null }, help, keys: new Set(['w']), shooting: true };
  runInNewContext(transformSync(source.slice(start, end), { loader: 'ts', format: 'cjs' }).code, context);
  let prevented = false;
  const event = { key: 'Escape', target: {}, preventDefault: () => prevented = true };
  handler(event); expect(prevented).toBe(true); expect(help.open).toBe(true); expect(context.keys.size).toBe(0); expect(context.shooting).toBe(false);
  handler(event); expect(help.open).toBe(false);
});
