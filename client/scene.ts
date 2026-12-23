import * as THREE from 'three';
import { EquipmentRig } from './equipment';
import { WeaponRig } from './weapon';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { OBSTACLES, EXTRACTIONS, TRANSMITTERS, CACHES, SUPPLIES, randomSource } from '../shared/world';
import type { PublicActor, PublicSnapshot, PersonalState, Appearance, Effect, Species } from '../shared/protocol';
const scarfColors = [0xa1de8b, 0xe77659, 0xf5ce72];
const palette = { rabbit: [0xe1cfb0, 0xa5aca4, 0xc89769], fox: [0xd99a5b, 0xb7aca0, 0xc97844], raccoon: [0xa3a095, 0x89918e, 0xa4927a] };
const materials = new Map<string, THREE.MeshStandardMaterial>();
function material(color: number, roughness = .9) {
  const key = `${color}-${roughness}`; if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness, flatShading: true })); return materials.get(key)!;
}
const sphere = new THREE.SphereGeometry(1, 10, 8);
const cone = new THREE.ConeGeometry(1, 1, 6);
function part(group: THREE.Group, geometry: THREE.BufferGeometry, color: number, position: number[], scale: number[]) {
  const mesh = new THREE.Mesh(geometry, material(color)); mesh.position.set(...position as [number, number, number]); mesh.scale.set(...scale as [number, number, number]); mesh.castShadow = true; group.add(mesh); return mesh;
}
const animalGeometry = new Map<string, THREE.BufferGeometry>();
const animalMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .9 });
export function animalModel(look: Appearance): THREE.Group {
  const key = `${look.species}${look.color}${look.accessory}`;
  if (animalGeometry.has(key)) { const result = new THREE.Group(); const mesh = new THREE.Mesh(animalGeometry.get(key)!, animalMaterial); mesh.castShadow = true; result.add(mesh); return result; }
  const group = new THREE.Group(), fur = palette[look.species][look.color % 3];
  part(group, sphere, fur, [0, .52, -.08], [.43, .48, .53]);
  part(group, sphere, fur, [0, .99, .23], [.38, .35, .36]);
  part(group, sphere, 0xf1e5ce, [0, .48, .36], [.28, .3, .11]);
  for (const side of [-1, 1]) {
    const foot = part(group, sphere, fur, [side * .26, .12, .22], [.19, .12, .26]); foot.name = `foot${side}`;
    part(group, sphere, 0x20312a, [side * .165, 1.06, .526], [.055, .072, .035]);
    part(group, sphere, 0xffffff, [side * .156, 1.083, .554], [.017, .023, .01]);
  }
  part(group, sphere, 0x5b5046, [0, .925, .572], [.058, .04, .035]);
  if (look.species === 'rabbit') {
    for (const side of [-1, 1]) {
      const ear = part(group, sphere, fur, [side * .19, 1.56, .2], [.12, .48, .11]); ear.rotation.z = side * -.15;
      const inner = part(group, sphere, 0xd6a799, [side * .19, 1.57, .29], [.064, .34, .025]); inner.rotation.z = side * -.15;
    }
    part(group, sphere, 0xf2e5d0, [0, .5, -.61], [.19, .19, .19]);
  } else {
    for (const side of [-1, 1]) {
      part(group, cone, fur, [side * .24, 1.35, .22], [.19, .4, .18]);
      part(group, cone, 0x5f5146, [side * .24, 1.37, .26], [.09, .22, .07]);
    }
    const tail = part(group, sphere, fur, [.12, .47, -.73], [.23, .27, .53]); tail.rotation.x = -.5;
    part(group, sphere, look.species === 'fox' ? 0xf1e5cf : 0x46534b, [.12, .66, -1.02], [.19, .2, .22]);
    if (look.species === 'raccoon') for (const side of [-1, 1]) {
      part(group, sphere, 0x3c4841, [side * .17, 1.05, .51], [.12, .13, .05]);
      part(group, sphere, 0x101d18, [side * .17, 1.065, .555], [.04, .045, .022]);
      part(group, sphere, 0xf1e5cf, [side * .16, 1.085, .58], [.014, .015, .01]);
    }
  }
  const scarf = part(group, new THREE.TorusGeometry(.28, .09, 5, 12), scarfColors[look.accessory % 3], [0, .76, .2], [1, 1, 1]); scarf.rotation.x = Math.PI / 2;
  const end = part(group, new THREE.BoxGeometry(1, 1, 1), scarfColors[look.accessory % 3], [.2, .59, .46], [.14, .3, .07]); end.rotation.z = -.25;
  const geometries = group.children.map(child => {
    const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; mesh.updateMatrix();
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrix);
    const count = geometry.getAttribute('position').count, colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { colors[i * 3] = mesh.material.color.r; colors[i * 3 + 1] = mesh.material.color.g; colors[i * 3 + 2] = mesh.material.color.b; }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)); return geometry;
  });
  const merged = mergeGeometries(geometries)!; geometries.forEach(g => g.dispose()); animalGeometry.set(key, merged);
  group.clear(); const mesh = new THREE.Mesh(merged, animalMaterial); mesh.castShadow = true; group.add(mesh);
  return group;
}
interface Visual { group: THREE.Group; actor: PublicActor; appearance: string; weapon: WeaponRig; equipment: EquipmentRig; impact: number; flash: THREE.Mesh }
export class ForestScene {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, 1, .1, 160);
  private visuals = new Map<string, Visual>();
  private ring: THREE.Mesh;
  private hero: THREE.Group;
  private markerGroup = new THREE.Group();
  private effects: { mesh: THREE.Object3D; life: number; velocity?: THREE.Vector3; fade?: boolean }[] = [];
  private preview: PublicActor[] = [];
  private clock = 0;
  private local = new THREE.Vector3();
  private cameraFocus = new THREE.Vector3();
  private cameraYaw = .3;
  private cameraReady = false;
  private cameraPitch = Math.atan2(11, 12);
  private localAngle = 0;
  private desiredPosition = new THREE.Vector3();
  private positionReady = false;
  private lastRound = -1;
  private poles: THREE.Group[] = [];
  private water!: THREE.Mesh;
  private aiming = new THREE.Vector3();
  private aimPointer = new THREE.Vector2(0, .2);
  private ownActorId = '';
  private aimRay = new THREE.Raycaster();
  private aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.85);
  private aimSphere = new THREE.Sphere(new THREE.Vector3(), .65);
  private aimIntersection = new THREE.Vector3();
  yaw = .3;
  pitch = Math.atan2(11, 12);
  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.15;
    container.append(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-label', 'Cenário 3D da floresta');
    this.scene.background = new THREE.Color(0xb4cbb1); this.scene.fog = new THREE.Fog(0xb4cbb1, 50, 110);
    this.scene.add(new THREE.HemisphereLight(0xe6f1d8, 0x4c6547, 2.5));
    const sun = new THREE.DirectionalLight(0xffe0ac, 3.2); sun.position.set(-25, 40, 15); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 100 }); sun.shadow.normalBias = .08; this.scene.add(sun);
    this.buildWorld();
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.65, .72, 40), new THREE.MeshBasicMaterial({ color: 0xd5ff98, side: THREE.DoubleSide, transparent: true, opacity: .9 })); this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false; this.scene.add(this.ring);
    this.hero = animalModel({ species: 'rabbit', color: 0, accessory: 0 }); this.hero.scale.setScalar(3.8); this.hero.position.set(4, 0, 4); this.hero.rotation.y = .55; this.scene.add(this.hero);
    this.scene.add(this.markerGroup);
    for (let i = 0; i < 6; i++) {
      const marker = new THREE.Mesh(new THREE.OctahedronGeometry(.16), new THREE.MeshBasicMaterial({ color: 0xffdf9a }));
      this.markerGroup.add(marker);
    }
    const random = randomSource(112);
    for (let i = 0; i < 26; i++) this.preview.push({ id: `preview${i}`, species: (['rabbit', 'fox', 'raccoon'] as const)[i % 3], color: i % 3, accessory: i % 3, x: (random() - .5) * 45, z: (random() - .5) * 45, angle: random() * 6, action: 'walk', alive: true });
    this.resize(); window.addEventListener('resize', () => this.resize());
  }
  private resize() { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); this.renderer.setSize(innerWidth, innerHeight); }
  private buildWorld() {
    const ground = new THREE.Mesh(new THREE.CircleGeometry(44, 72), material(0x87a36c)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; this.scene.add(ground);
    const edge = new THREE.Mesh(new THREE.CylinderGeometry(44, 45, 3, 72), material(0x796e50)); edge.position.y = -1.55; this.scene.add(edge);
    const random = randomSource(41);
    // Paths make landmarks readable without exposing agents.
    this.path([[-27, 20], [-13, 12], [-4, 2], [-6, -13], [3, -24]], 1.5);
    this.path([[-25, -8], [-13, -8], [-1, -5], [8, -8], [21, -19]], 1.3);
    this.path([[0, 0], [3, 8], [1, 16], [16, 18], [27, 12]], 1.2);
    const trunks = OBSTACLES.filter(o => o.kind === 'tree');
    const trunkMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(.21, .33, 2, 6), material(0x796347), trunks.length);
    const crownMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), material(0x47764c), trunks.length * 3);
    const transform = new THREE.Object3D(), color = new THREE.Color();
    trunks.forEach((o, i) => {
      transform.position.set(o.x, 1, o.z); transform.scale.set(o.size, 1, o.size); transform.updateMatrix(); trunkMesh.setMatrixAt(i, transform.matrix);
      for (let j = 0; j < 3; j++) {
        transform.position.set(o.x + (j - 1) * .5, 2.6 + j * .65, o.z + Math.sin(i + j) * .4);
        transform.scale.set(o.size * (1.3 - j * .18), o.size * (1.1 - j * .13), o.size * (1.3 - j * .18)); transform.rotation.y = random() * 6; transform.updateMatrix(); crownMesh.setMatrixAt(i * 3 + j, transform.matrix);
        color.setHSL(.28 + random() * .05, .25 + random() * .1, .29 + j * .025 + random() * .04); crownMesh.setColorAt(i * 3 + j, color);
      }
    });
    trunkMesh.castShadow = true; crownMesh.castShadow = true; crownMesh.receiveShadow = true; this.scene.add(trunkMesh, crownMesh);
    for (const o of OBSTACLES.filter(o => o.kind === 'rock')) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), material(0x969b7f)); rock.position.set(o.x, .4, o.z); rock.scale.set(o.r, o.r * .8, o.r * .85); rock.rotation.set(random(), random(), random()); rock.castShadow = true; this.scene.add(rock);
    }
    const shore = new THREE.Mesh(new THREE.CircleGeometry(5.8, 40), material(0xb8bc89)); shore.rotation.x = -Math.PI / 2; shore.position.set(10, .025, 7); this.scene.add(shore);
    this.water = new THREE.Mesh(new THREE.CircleGeometry(5.2, 48), new THREE.MeshStandardMaterial({ color: 0x6bada2, roughness: .25, metalness: .2, transparent: true, opacity: .85 })); this.water.rotation.x = -Math.PI / 2; this.water.position.set(10, .05, 7); this.scene.add(this.water);
    for (let i = 0; i < 5; i++) {
      const ripple = new THREE.Mesh(new THREE.RingGeometry(.8 + i * .7, .815 + i * .7, 48), new THREE.MeshBasicMaterial({ color: 0xe5f5cb, transparent: true, opacity: .2, side: THREE.DoubleSide })); ripple.rotation.x = -Math.PI / 2; ripple.position.set(10.5, .065, 7); this.scene.add(ripple);
    }
    const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(.09, .4, 3), material(0x527c48), 1500);
    for (let i = 0; i < 1500; i++) {
      const x = (random() - .5) * 58, z = (random() - .5) * 58;
      transform.position.set(x, Math.hypot(x - 10, z - 7) < 5.8 ? -2 : .16, z); transform.scale.setScalar(.7 + random() * .9); transform.rotation.set(0, random() * 6, (random() - .5) * .4); transform.updateMatrix(); grass.setMatrixAt(i, transform.matrix);
    } this.scene.add(grass);
    const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.09, 0), material(0xf0dc9e), 180);
    for (let i = 0; i < 180; i++) { const x = (random() - .5) * 54, z = (random() - .5) * 54; transform.position.set(x, Math.hypot(x - 10, z - 7) < 6 ? -2 : .25, z); transform.scale.setScalar(.7 + random()); transform.updateMatrix(); flowers.setMatrixAt(i, transform.matrix); } this.scene.add(flowers);
    for (const zone of EXTRACTIONS) {
      const circle = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.3, 48), new THREE.MeshBasicMaterial({ color: 0xc0efa0, side: THREE.DoubleSide, transparent: true, opacity: .8 })); circle.rotation.x = -Math.PI / 2; circle.position.set(zone.x, .05, zone.z); this.scene.add(circle);
      const pole = new THREE.Group(); pole.position.set(zone.x, 0, zone.z);
      const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 3, 6), material(0x425d4c)); cylinder.position.set(2.2, 1.5, 0); pole.add(cylinder);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(.9, .6), new THREE.MeshStandardMaterial({ color: 0xb8f19c, side: THREE.DoubleSide })); flag.position.set(2.65, 2.7, 0); pole.add(flag); this.poles.push(pole); this.scene.add(pole);
    }
    for (const p of TRANSMITTERS) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.2, .65), material(0x52685a)); body.position.set(p.x, .6, p.z); body.castShadow = true; this.scene.add(body);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 2, 5), material(0x3e5046)); antenna.position.set(p.x, 1.7, p.z); this.scene.add(antenna);
      const dish = new THREE.Mesh(new THREE.SphereGeometry(.4, 10, 8, 0, Math.PI), material(0xd4d5b5)); dish.position.set(p.x, 2.5, p.z); dish.rotation.x = -1; this.scene.add(dish);
    }
    for (const p of CACHES) {
      const dirt = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), material(0x776348)); dirt.position.set(p.x, -.1, p.z); dirt.scale.set(.9, .45, .8); this.scene.add(dirt);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(.32, 14), material(0x363e2c)); hole.rotation.x = -Math.PI / 2; hole.position.set(p.x, .28, p.z + .2); this.scene.add(hole);
    }
    for (const p of SUPPLIES) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(.9, .7, .8), material(0x9e8050)); crate.position.set(p.x, .35, p.z); crate.castShadow = true; this.scene.add(crate);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1, .12, .9), material(0xc3a574)); top.position.set(p.x, .75, p.z); this.scene.add(top);
    }
    // Fence indicates the playable boundary.
    for (let i = -28; i <= 28; i += 4) for (const [x, z] of [[i, -29], [i, 29], [-29, i], [29, i]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 1, 5), material(0x8a8060)); post.position.set(x, .5, z); this.scene.add(post);
    }
  }
  private path(points: number[][], width: number) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], .02, p[1]))), positions: number[] = [], indices: number[] = [];
    for (let i = 0; i <= 80; i++) { const p = curve.getPoint(i / 80), t = curve.getTangent(i / 80); for (const side of [-1, 1]) positions.push(p.x + t.z * width * side, .02, p.z - t.x * width * side); if (i < 80) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const geom = new THREE.BufferGeometry(); geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geom.setIndex(indices); geom.computeVertexNormals(); const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color: 0xb2ab79, roughness: 1, side: THREE.DoubleSide })); mesh.receiveShadow = true; this.scene.add(mesh);
  }
  get cameraHeading() { return this.cameraYaw; }
  get localPosition() { return { x: this.local.x, z: this.local.z }; }
  setPrediction(position: { x: number; z: number }, angle?: number) { this.local.x = position.x; this.local.z = position.z; if (angle !== undefined) this.localAngle = angle; }
  selectAnimal(species: Species) {
    const selected = ['rabbit', 'fox', 'raccoon'].includes(species) ? species : 'rabbit';
    this.scene.remove(this.hero); this.hero = animalModel({ species: selected, color: selected === 'raccoon' ? 1 : 0, accessory: 0 });
    this.hero.scale.setScalar(3.8); this.hero.position.set(4, 0, 4); this.hero.rotation.y = .55; this.scene.add(this.hero);
  }
  rotateCamera(dx: number, dy: number) { this.yaw -= dx * .005; this.pitch = THREE.MathUtils.clamp(this.pitch + dy * .004, .15, 1.17); }
  setAim(clientX: number, clientY: number, width = innerWidth, height = innerHeight) {
    this.aimPointer.set(clientX / width * 2 - 1, 1 - clientY / height * 2);
  }
  aimAngle(): number {
    const ray = this.aimRay;
    this.camera.updateMatrixWorld(); ray.setFromCamera(this.aimPointer, this.camera);
    const plane = this.aimPlane;
    if (!ray.ray.intersectPlane(plane, this.aiming)) return this.localAngle ?? 0;
    // Resolve the visible animal under the reticle before falling back to terrain.
    let closest = Infinity;
    for (const [id, visual] of this.visuals) {
      if (id === this.ownActorId || !visual.actor.alive) continue;
      this.aimSphere.center.set(visual.group.position.x, .85, visual.group.position.z);
      if (ray.ray.intersectSphere(this.aimSphere, this.aimIntersection)) {
        const d = ray.ray.origin.distanceToSquared(this.aimIntersection);
        if (d < closest) { closest = d; this.aiming.set(visual.group.position.x, .85, visual.group.position.z); }
      }
    }
    const dx = this.aiming.x - this.local.x, dz = this.aiming.z - this.local.z;
    return Math.hypot(dx, dz) < .15 ? this.localAngle ?? 0 : Math.atan2(dx, dz);
  }
  addEffects(events: Effect[]) {
    for (const event of events) {
      if (event.kind === 'impact') {
        if (event.actorId) { const victim = this.visuals.get(event.actorId); if (victim) victim.impact = .24; }
        const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(.12), new THREE.MeshBasicMaterial({ color: 0xffdf9a, wireframe: true }));
        mesh.position.set(event.x, .85, event.z); this.scene.add(mesh); this.effects.push({ mesh, life: .18, fade: true }); continue;
      }
      if (event.kind !== 'shot') continue;
      if (event.actorId) this.visuals.get(event.actorId)?.weapon.fire();
      const angle = event.angle ?? 0, muzzle = Math.min(1.3, Math.hypot(event.endX! - event.x, event.endZ! - event.z));
      const casing = new THREE.Mesh(new THREE.BoxGeometry(.07, .07, .12), new THREE.MeshBasicMaterial({ color: 0xe2c070 }));
      casing.position.set(event.x + Math.cos(angle) * .25, .95, event.z - Math.sin(angle) * .25); this.scene.add(casing);
      this.effects.push({ mesh: casing, life: .55, velocity: new THREE.Vector3(Math.cos(angle) * 1.7, 2, -Math.sin(angle) * 1.7) });
      const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(event.x + Math.sin(angle) * muzzle, .85, event.z + Math.cos(angle) * muzzle), new THREE.Vector3(event.endX!, .85, event.endZ!)]);
      const mesh = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0xffeab4, transparent: true, opacity: 1 })); this.scene.add(mesh); this.effects.push({ mesh, life: .13 });
    }
  }
  update(snapshot: PublicSnapshot | null, personal: PersonalState | null, dt: number, combat: { shooting: boolean; reloading: boolean } = { shooting: false, reloading: false }) {
    this.clock += dt; const playing = !!snapshot;
    this.ownActorId = personal?.actorId ?? '';
    this.hero.visible = !playing;
    const goals = personal?.missions.filter(m => !m.done).flatMap(m => m.kind === 'cache' ? CACHES : [m]) ?? [];
    this.markerGroup.children.forEach((marker, i) => { const goal = goals[i]; marker.visible = playing && !!goal; if (goal) { marker.position.set(goal.x, 2.3 + Math.sin(this.clock * 2) * .12, goal.z); marker.rotation.y = this.clock; } });
    const actors = snapshot?.actors ?? this.preview;
    const ids = new Set(actors.map(a => a.id));
    for (const [id, visual] of this.visuals) if (!ids.has(id)) { this.scene.remove(visual.group); this.visuals.delete(id); }
    if (snapshot && this.lastRound !== snapshot.round) { this.lastRound = snapshot.round; this.positionReady = false; this.cameraReady = false; }
    for (const actor of actors) {
      const appearance = `${actor.species}${actor.color}${actor.accessory}`;
      let visual = this.visuals.get(actor.id);
      if (!visual || appearance !== visual.appearance) {
        if (visual) this.scene.remove(visual.group);
        const group = animalModel(actor); const weapon = new WeaponRig(), equipment = new EquipmentRig();
        const flash = new THREE.Mesh((group.children[0] as THREE.Mesh).geometry, new THREE.MeshBasicMaterial({ color: 0xffddca, transparent: true, opacity: .55, depthWrite: false }));
        flash.visible = false; flash.scale.setScalar(1.025); group.add(weapon.group, equipment.group, flash);
        group.position.set(actor.x, 0, actor.z); group.rotation.y = actor.angle; this.scene.add(group); visual = { group, actor, appearance, weapon, equipment, impact: 0, flash }; this.visuals.set(actor.id, visual);
      }
      visual.actor = actor;
      const own = personal?.actorId === actor.id;
      if (!playing) { actor.x += Math.sin(actor.angle) * dt * .3; actor.z += Math.cos(actor.angle) * dt * .3; }
      if (own && !this.positionReady) { this.local.set(actor.x, 0, actor.z); this.positionReady = true; }
      const desired = own ? this.local : this.desiredPosition.set(actor.x, 0, actor.z);
      const moving = own ? Math.hypot(desired.x - visual.group.position.x, desired.z - visual.group.position.z) > .001 : actor.action === 'walk' || actor.action === 'flee';
      if (own) { visual.group.position.x = desired.x; visual.group.position.z = desired.z; }
      else visual.group.position.lerp(desired, -Math.expm1(-12 * dt));
      let angleDelta = (own ? this.localAngle : actor.angle) - visual.group.rotation.y;
      angleDelta = Math.atan2(Math.sin(angleDelta), Math.cos(angleDelta)); visual.group.rotation.y += angleDelta * -Math.expm1(-18 * dt);
      if (actor.action === 'shoot') visual.weapon.fire();
      const localReload = own && !!personal && (personal.reload > 0 || personal.interactionLabel.startsWith('supply') || (combat.reloading && personal.ammo < 6 && personal.reserve > 0));
      visual.weapon.update(dt, snapshot?.phase === 'active' && (localReload || actor.action === 'reload' || actor.action === 'supply'), own && combat.shooting && snapshot?.phase === 'active' && (personal?.ammo ?? 0) > 0, actor.alive);
      visual.equipment.update(actor.action, dt, visual.weapon.group.visible || !actor.alive);
      visual.impact = Math.max(0, visual.impact - dt); visual.flash.visible = visual.impact > 0 && actor.alive;
      const weaponAngle = (own ? this.localAngle : actor.angle) - visual.group.rotation.y;
      visual.weapon.group.rotation.y = Math.atan2(Math.sin(weaponAngle), Math.cos(weaponAngle));
      visual.group.position.y = actor.alive ? moving ? Math.abs(Math.sin(this.clock * 10 + actor.x)) * .075 : Math.sin(this.clock * 2 + actor.z) * .012 : -.45;
      visual.group.rotation.z = actor.alive ? Math.sin(visual.impact * 38) * visual.impact * .5 : Math.PI / 2;
      if (actor.action === 'eat' || actor.action === 'sniff') visual.group.rotation.x = Math.sin(this.clock * 5) * .12;
      else visual.group.rotation.x = 0;
    }
    if (playing && personal && !personal.spectating) {
      if (!this.cameraReady) { this.cameraFocus.copy(this.local); this.cameraYaw = this.yaw; this.cameraPitch = this.pitch; this.cameraReady = true; }
      this.cameraFocus.lerp(this.local, -Math.expm1(-14 * dt));
      const yawDelta = Math.atan2(Math.sin(this.yaw - this.cameraYaw), Math.cos(this.yaw - this.cameraYaw));
      this.cameraYaw += yawDelta * -Math.expm1(-18 * dt);
      // Position and aim share the same filtered anchor, preventing camera kicks.
      this.cameraPitch += (this.pitch - this.cameraPitch) * -Math.expm1(-18 * dt);
      const orbit = Math.hypot(12, 11), horizontal = Math.cos(this.cameraPitch) * orbit;
      this.camera.position.set(this.cameraFocus.x + Math.sin(this.cameraYaw) * horizontal, Math.sin(this.cameraPitch) * orbit, this.cameraFocus.z + Math.cos(this.cameraYaw) * horizontal);
      this.camera.lookAt(this.cameraFocus.x, .65, this.cameraFocus.z);
      this.ring.visible = true; this.ring.position.set(this.local.x, .035, this.local.z);
    } else {
      this.cameraReady = false;
      this.ring.visible = false;
      const compact = innerWidth < 650;
      const target = playing ? new THREE.Vector3(35, 39, 40) : compact ? new THREE.Vector3(27, 29, 39) : new THREE.Vector3(27, 27, 37);
      this.camera.position.lerp(target, Math.min(1, dt * 2)); this.camera.lookAt(playing ? 0 : compact ? -2 : -5, 0, playing ? 0 : 2);
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i]; e.life -= dt;
      if (e.velocity) { e.velocity.y -= 8 * dt; e.mesh.position.addScaledVector(e.velocity, dt); e.mesh.rotation.x += dt * 8; e.mesh.rotation.z += dt * 5; }
      if (e.fade) { e.mesh.scale.addScalar(dt * 5); ((e.mesh as THREE.Mesh).material as THREE.Material).opacity = Math.max(0, e.life / .18); } if (e.life <= 0) { this.scene.remove(e.mesh); const line = e.mesh as THREE.Line; line.geometry.dispose(); (line.material as THREE.Material).dispose(); this.effects.splice(i, 1); }
    }
    this.hero.position.y = Math.sin(this.clock * 1.8) * .07;
    (this.water.material as THREE.MeshStandardMaterial).opacity = .82 + Math.sin(this.clock) * .035;
    this.renderer.render(this.scene, this.camera);
  }
}
