import '@fontsource/barlow-condensed/400.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import './style.css';
import { ForestScene } from './scene';
import { UI } from './ui';
import { Network } from './network';
import { GameAudio } from './audio';
import { type PublicSnapshot, type PersonalState, type Species } from '../shared/protocol';
import { PlayerMotion } from './movement';

const ui = new UI(document.querySelector('#app')!);
let scene: ForestScene;
try { scene = new ForestScene(document.querySelector('#world')!); }
catch { ui.error('Seu navegador precisa suportar WebGL2.'); throw new Error('WebGL2 indisponível'); }
const audio = new GameAudio();
const selectedAnimal = () => (document.querySelector<HTMLInputElement>('input[name="animal"]:checked')?.value || 'rabbit') as Species;
scene.selectAnimal(selectedAnimal());
document.querySelectorAll<HTMLInputElement>('input[name="animal"]').forEach(input => input.addEventListener('change', () => { localStorage.setItem('wild-cover-animal', input.value); scene.selectAnimal(selectedAnimal()); }));
let snapshot: PublicSnapshot | null = null, personal: PersonalState | null = null;
let lastHint = '', lastIntel = 0, previousActor = '';
let keys = new Set<string>(), shooting = false;
const cameraPointer = { x: 0, y: 0, ready: false };
let hadPointerLock = false;
const motion = new PlayerMotion();
let ready = false, motionRound = -1;
const network = new Network({
  snapshot: state => { snapshot = state; },
  personal: state => {
    const changed = previousActor !== state.actorId;
    personal = state;
    const own = state.position || snapshot?.actors.find(a => a.id === state.actorId);
    if (own) {
      if (changed || !ready || motionRound !== snapshot?.round) {
        motion.reset(own, state.ack, state.stamina); scene.setPrediction(own);
        ready = true; motionRound = snapshot?.round ?? -1;
      } else if (state.position) motion.reconcile(state.position, state.ack, state.stamina);
    }
    previousActor = state.actorId;
    if (state.hint && state.hint !== lastHint) { ui.toast(state.hint); lastHint = state.hint; }
    if (state.intel > lastIntel) { audio.play([{ kind: 'intel', ...scene.localPosition }], scene.localPosition); ui.toast(state.intel >= 3 ? 'Três informações. Encontre sua saída.' : 'Informação recuperada. Continue sua missão.'); }
    lastIntel = state.intel;
  },
  effects: events => { scene.addEffects(events); audio.play(events, scene.localPosition); for (const event of events) if (event.kind === 'hit') ui.hitFeedback(event.damage ?? 40, event.eliminated === true); },
  status: message => ui.status(message),
  left: () => { snapshot = null; personal = null; ready = false; previousActor = ''; motionRound = -1; keys.clear(); ui.setPlaying(false); document.exitPointerLock?.(); },
});
const help = document.querySelector<HTMLDialogElement>('#help-dialog')!;
async function leave() { help.close(); await network.leave(); }
document.querySelector('#leave-button')!.addEventListener('click', leave);
document.querySelector('#result-leave')!.addEventListener('click', leave);
document.querySelector('#join-form')!.addEventListener('submit', async e => {
  e.preventDefault(); if (network.room) return;
  const name = document.querySelector<HTMLInputElement>('#codename')!.value.trim() || 'Agente sem nome';
  localStorage.setItem('wild-cover-name', name); ui.setLoading(true); ui.error(''); audio.start();
  try {
    const code = await network.connect(name, new URLSearchParams(location.search).get('sala') || undefined, selectedAnimal());
    ui.setPlaying(true, code);
    scene.setAim(innerWidth / 2, innerHeight * .4); ui.setAim(innerWidth / 2, innerHeight * .4); cameraPointer.ready = false;
  } catch { ui.error('Não conseguimos entrar. Verifique servidor ou convite.'); ui.status(''); }
  finally { ui.setLoading(false); }
});
document.querySelector('#audio-button')!.addEventListener('click', () => {
  const enabled = audio.toggle(), b = document.querySelector<HTMLButtonElement>('#audio-button')!;
  b.setAttribute('aria-label', enabled ? 'Desativar áudio' : 'Ativar áudio'); b.title = b.getAttribute('aria-label')!; b.style.opacity = enabled ? '1' : '.5';
});
document.querySelector('#share-button')!.addEventListener('click', async () => {
  if (!network.room) return;
  const url = new URL(location.href); url.search = ''; url.searchParams.set('sala', network.room.roomId);
  try { await navigator.clipboard.writeText(url.href); ui.toast('Convite copiado. Chame seus amigos.'); }
  catch { ui.toast(`Código da sala: ${network.room.roomId}`); }
});
window.addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement) return;
  const k = e.key.toLowerCase();
  if (k === ' ' && (!network.room || help.open)) return;
  if (k === ' ' && network.room && !help.open) { audio.start(); captureMouse(); }
  if (['w','a','s','d','e','r','shift','arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
  if (k === 'escape' && network.room) {
    e.preventDefault(); shooting = false; keys.clear();
    if (document.pointerLockElement) document.exitPointerLock();
    if (help.open) help.close(); else help.showModal();
    return;
  }
  keys.add(k);
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); shooting = false; cameraPointer.ready = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); shooting = false; cameraPointer.ready = false; } });
function captureMouse() {
  const canvas = scene.renderer.domElement;
  if (document.pointerLockElement === canvas || !canvas.requestPointerLock) return;
  try { const result = canvas.requestPointerLock(); if (result) void result.catch(() => {}); } catch { /* Absolute coordinates remain available when pointer lock is unsupported. */ }
}
scene.renderer.domElement.addEventListener('mousedown', e => {
  if (!network.room || personal?.spectating || help.open) return;
  e.preventDefault(); audio.start();
  if (e.button === 0) shooting = true;
  cameraPointer.x = e.clientX; cameraPointer.y = e.clientY; cameraPointer.ready = true;
  captureMouse();
  scene.setAim(innerWidth / 2, innerHeight * .4); ui.setAim(innerWidth / 2, innerHeight * .4);
});
window.addEventListener('mouseup', e => { if (e.button === 0) shooting = false; });
window.addEventListener('mousemove', e => {
  if (!network.room || help.open) { cameraPointer.ready = false; return; }
  const locked = document.pointerLockElement === scene.renderer.domElement;
  if (locked) scene.rotateCamera(e.movementX, e.movementY);
  else if (cameraPointer.ready) scene.rotateCamera(e.clientX - cameraPointer.x, e.clientY - cameraPointer.y);
  cameraPointer.x = e.clientX; cameraPointer.y = e.clientY; cameraPointer.ready = true;
  scene.setAim(innerWidth / 2, innerHeight * .4); ui.setAim(innerWidth / 2, innerHeight * .4);
});
scene.renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === scene.renderer.domElement;
  cameraPointer.ready = false;
  if (hadPointerLock && !locked) {
    shooting = false; keys.clear();
    if (network.room && !help.open && snapshot?.phase !== 'results') help.showModal();
  }
  hadPointerLock = locked;
});
window.addEventListener('resize', () => { if (network.room) { scene.setAim(innerWidth / 2, innerHeight * .4); ui.setAim(innerWidth / 2, innerHeight * .4); } });
let previousTime = performance.now(), uiTime = 0;
function frame(now: number) {
  const dt = Math.min(.05, (now - previousTime) / 1000); previousTime = now;
  const firing = shooting || keys.has(' ');
  if (network.room && personal && !personal.spectating && snapshot?.phase !== 'results' && ready) {
    const blocked = help.open;
    const forward = blocked ? 0 : Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown'));
    const sideways = blocked ? 0 : Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'));
    const yaw = scene.cameraHeading, length = Math.max(1, Math.hypot(forward, sideways));
    const x = (Math.cos(yaw) * sideways - Math.sin(yaw) * forward) / length;
    const z = (-Math.sin(yaw) * sideways - Math.cos(yaw) * forward) / length;
    const sprint = !blocked && keys.has('shift') && personal.stamina > 1;
    const angle = scene.aimAngle();
    const movement = motion.update(dt, { x, z, angle, sprint, interact: !blocked && keys.has('e'), reload: !blocked && keys.has('r'), shoot: !blocked && firing });
    for (const command of movement.commands) network.send(command);
    scene.setPrediction(movement.position, angle);

  }
  scene.update(snapshot, personal, dt, { shooting: firing && !help.open, reloading: keys.has('r') && !help.open });
  uiTime += dt;
  if (snapshot && personal && uiTime > .09) { ui.render(snapshot, personal, scene.localPosition, scene.cameraHeading); uiTime = 0; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
