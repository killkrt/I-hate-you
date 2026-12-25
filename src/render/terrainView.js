import * as THREE from 'three';
import { MIN_HEIGHT, MAX_HEIGHT } from '../sim/world.js';

const SEABED = new THREE.Color(0x8a8463);
const SAND = new THREE.Color(0xd9c98f);
const GRASS = new THREE.Color(0x5d9a3c);
const HIGH_GRASS = new THREE.Color(0x3f6b33);
const ROCK = new THREE.Color(0x7d766c);
const SNOW = new THREE.Color(0xf4f7fa);
const color = new THREE.Color();

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function terrainColor(h, slope) {
  color.copy(SEABED).lerp(SAND, smoothstep(-3, 0.2, h));
  color.lerp(GRASS, smoothstep(0.4, 1.4, h));
  color.lerp(HIGH_GRASS, smoothstep(4, 12, h));
  const cliff = smoothstep(0.7, 1.3, slope) * smoothstep(0.5, 2, h);
  color.lerp(ROCK, Math.max(cliff, smoothstep(13, 17, h)));
  color.lerp(SNOW, smoothstep(19, 23, h));
  return color;
}

/** Draws the world's land. Call update(rect) after the world's heights change. */
export class TerrainView {
  constructor(world) {
    this.world = world;
    const { size } = world;

    this.positions = new Float32Array(size * size * 3);
    this.colors = new Float32Array(size * size * 3);
    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) {
        const i = world.index(x, z) * 3;
        this.positions[i] = x;
        this.positions[i + 2] = z;
      }
    }

    const indices = new Uint32Array((size - 1) * (size - 1) * 6);
    let k = 0;
    for (let z = 0; z < size - 1; z++) {
      for (let x = 0; x < size - 1; x++) {
        const a = world.index(x, z);
        const b = world.index(x, z + 1);
        const c = world.index(x + 1, z);
        const d = world.index(x + 1, z + 1);
        indices[k++] = a;
        indices[k++] = b;
        indices[k++] = c;
        indices[k++] = c;
        indices[k++] = b;
        indices[k++] = d;
      }
    }

    const geometry = new THREE.BufferGeometry();
    this.positionAttr = new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage);
    this.colorAttr = new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.positionAttr);
    geometry.setAttribute('color', this.colorAttr);
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    // Fixed bounds covering every possible height, so they never need recomputing.
    geometry.boundingBox = new THREE.Box3(
      new THREE.Vector3(0, MIN_HEIGHT, 0),
      new THREE.Vector3(size - 1, MAX_HEIGHT, size - 1),
    );
    geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new THREE.Sphere());

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 1,
      metalness: 0,
    });
    this.mesh = new THREE.Mesh(geometry, material);

    this.update({ x0: 0, z0: 0, x1: size - 1, z1: size - 1 });
  }

  /** Refresh the part of the land inside a changed vertex rectangle. */
  update(rect) {
    const { world } = this;
    const max = world.size - 1;
    // One vertex wider: a neighbour's colour depends on the slope towards the changed area.
    const x0 = Math.max(0, rect.x0 - 1);
    const x1 = Math.min(max, rect.x1 + 1);
    const z0 = Math.max(0, rect.z0 - 1);
    const z1 = Math.min(max, rect.z1 + 1);
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const i = world.index(x, z) * 3;
        const h = world.heightAt(x, z);
        this.positions[i + 1] = h;
        const c = terrainColor(h, world.slopeAt(x, z));
        this.colors[i] = c.r;
        this.colors[i + 1] = c.g;
        this.colors[i + 2] = c.b;
      }
    }
    this.positionAttr.needsUpdate = true;
    this.colorAttr.needsUpdate = true;
  }
}
