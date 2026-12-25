import * as THREE from 'three';
import { SEA_LEVEL } from '../sim/world.js';

const SEGMENTS = 72;

/** A ring on the ground showing where the selected power will land. */
export class BrushCursor {
  constructor(world) {
    this.world = world;
    this.positions = new Float32Array(SEGMENTS * 3);
    const geometry = new THREE.BufferGeometry();
    this.attr = new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.attr);
    const material = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    });
    this.line = new THREE.LineLoop(geometry, material);
    this.line.frustumCulled = false;
    this.line.renderOrder = 10;
    this.line.visible = false;
  }

  show(x, z, radius) {
    for (let i = 0; i < SEGMENTS; i++) {
      const angle = (i / SEGMENTS) * Math.PI * 2;
      const px = x + Math.cos(angle) * radius;
      const pz = z + Math.sin(angle) * radius;
      this.positions[i * 3] = px;
      this.positions[i * 3 + 1] = Math.max(this.world.sampleHeight(px, pz), SEA_LEVEL) + 0.15;
      this.positions[i * 3 + 2] = pz;
    }
    this.attr.needsUpdate = true;
    this.line.visible = true;
  }

  hide() {
    this.line.visible = false;
  }
}
