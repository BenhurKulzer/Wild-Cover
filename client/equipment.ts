import * as THREE from 'three';
import type { Action } from '../shared/protocol';
const box = new THREE.BoxGeometry(1, 1, 1);
const phoneMaterial = new THREE.MeshStandardMaterial({ color: 0x293d36, roughness: .4, metalness: .3 });
const screenMaterial = new THREE.MeshBasicMaterial({ color: 0xbff194 });
const trimMaterial = new THREE.MeshStandardMaterial({ color: 0xd0b97c, metalness: .4, roughness: .5 });
const handleMaterial = new THREE.MeshStandardMaterial({ color: 0x67503a, roughness: .85 });
const lensMaterial = new THREE.MeshBasicMaterial({ color: 0xb8e4dc, transparent: true, opacity: .42, side: THREE.DoubleSide });
export class EquipmentRig {
  group = new THREE.Group();
  phone = new THREE.Group();
  magnifier = new THREE.Group();
  private time = 0;
  constructor() {
    const slab = (parent: THREE.Group, material: THREE.Material, size: number[], p: number[]) => {
      const m = new THREE.Mesh(box, material); m.scale.set(size[0], size[1], size[2]); m.position.set(p[0], p[1], p[2]); parent.add(m); return m;
    };
    slab(this.phone, phoneMaterial, [.3, .43, .07], [0, 0, 0]);
    slab(this.phone, screenMaterial, [.24, .32, .014], [0, .02, .045]);
    for (let i = 0; i < 3; i++) slab(this.phone, phoneMaterial, [.15 - i * .025, .015, .008], [-.02, .1 - i * .055, .057]);
    slab(this.phone, trimMaterial, [.04, .025, .01], [0, -.17, .045]);
    for (const side of [-1, 1]) slab(this.phone, handleMaterial, [.13, .12, .13], [side * .2, -.11, .015]);
    this.phone.position.set(0, .94, .57); this.phone.rotation.x = -.55;
    const frame = new THREE.Mesh(new THREE.TorusGeometry(.19, .035, 6, 20), trimMaterial); this.magnifier.add(frame);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(.16, 20), lensMaterial); this.magnifier.add(lens);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.04, .055, .3, 8), handleMaterial); handle.position.y = -.31; this.magnifier.add(handle);
    slab(this.magnifier, handleMaterial, [.14, .13, .12], [0, -.25, 0]);
    this.magnifier.position.set(.24, .65, .72); this.magnifier.rotation.x = -.7;
    this.phone.visible = false; this.magnifier.visible = false; this.group.add(this.phone, this.magnifier);
  }
  update(action: Action, dt: number, armed = false) {
    this.time += dt; this.phone.visible = !armed && action === 'hack'; this.magnifier.visible = !armed && action === 'search';
    this.phone.rotation.z = Math.sin(this.time * 3) * .05;
    this.magnifier.position.x = .24 + Math.sin(this.time * 4) * .08;
    this.magnifier.position.y = .65 + Math.cos(this.time * 4) * .025;
  }
}
