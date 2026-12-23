import * as THREE from 'three';

const metal = new THREE.MeshStandardMaterial({ color: 0x34413c, roughness: .5, metalness: .6 });
const grip = new THREE.MeshStandardMaterial({ color: 0x675c46, roughness: .85 });
const accent = new THREE.MeshStandardMaterial({ color: 0xc5f3a0, roughness: .6 });
const flashMaterial = new THREE.MeshBasicMaterial({ color: 0xffe6a1, transparent: true, opacity: .95 });
const box = new THREE.BoxGeometry(1, 1, 1);
const barrel = new THREE.CylinderGeometry(.065, .065, .55, 8);
export class WeaponRig {
  group = new THREE.Group();
  private body = new THREE.Group();
  private magazine: THREE.Mesh;
  flash: THREE.Mesh;
  private visibleFor = 0;
  private recoil = 0;
  private reloadTime = 0;
  constructor() {
    const part = (material: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
      const mesh = new THREE.Mesh(box, material); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.castShadow = true; this.body.add(mesh); return mesh;
    };
    part(metal, 0, 0, .12, .2, .2, .49);
    part(grip, 0, -.15, .04, .13, .25, .12).rotation.x = -.2;
    part(grip, 0, -.01, -.22, .17, .18, .22);
    part(accent, 0, .12, .18, .07, .035, .22);
    this.magazine = part(metal, 0, -.18, .25, .12, .3, .13);
    const tube = new THREE.Mesh(barrel, metal); tube.rotation.x = Math.PI / 2; tube.position.z = .6; tube.castShadow = true; this.body.add(tube);
    // Stylized paws keep the weapon visibly held by the animal.
    part(grip, -.17, -.02, .04, .14, .15, .18).rotation.z = -.3;
    part(grip, .17, -.02, .31, .14, .15, .18).rotation.z = .3;
    this.flash = new THREE.Mesh(new THREE.OctahedronGeometry(.14), flashMaterial); this.flash.position.z = .9; this.flash.scale.set(.7, .7, 1.7); this.body.add(this.flash);
    this.group.add(this.body); this.group.position.set(0, .81, .4); this.group.name = 'weapon'; this.group.visible = false; this.flash.visible = false;
  }
  fire() { this.visibleFor = .55; this.recoil = .15; }
  update(dt: number, reloading: boolean, trigger = false, alive = true) {
    this.visibleFor = Math.max(0, this.visibleFor - dt); this.recoil = Math.max(0, this.recoil - dt);
    this.reloadTime = reloading ? this.reloadTime + dt : 0;
    this.group.visible = alive && (this.visibleFor > 0 || reloading || trigger);
    this.flash.visible = this.group.visible && !reloading && this.recoil > .09;
    this.flash.rotation.z += dt * 22;
    this.flash.scale.set(.6 + this.recoil * 4, .6 + this.recoil * 4, 1 + this.recoil * 6);
    this.body.position.z = -this.recoil * .5;
    this.body.rotation.x = reloading ? .55 + Math.sin(this.reloadTime * 7) * .12 : -this.recoil * .5;
    this.body.rotation.z = reloading ? -.2 : 0;
    this.magazine.position.y = -.18 - (reloading ? Math.abs(Math.sin(this.reloadTime * 3)) * .23 : 0);
  }
}
