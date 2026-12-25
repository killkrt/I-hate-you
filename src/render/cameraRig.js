import * as THREE from 'three';
import { SEA_LEVEL } from '../sim/world.js';

// [right, forward] per key
const PAN_KEYS = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

const MIN_PITCH = 0.25;
const MAX_PITCH = 1.45;
const MIN_DISTANCE = 15;
const MAX_DISTANCE = 240;

/**
 * God's-eye camera: it orbits a point on the ground.
 * WASD/arrows move, Q/E turn, wheel zooms, right-drag turns, middle-drag moves.
 * The left button is left free for powers.
 */
export class CameraRig {
  constructor(camera, dom, world) {
    this.camera = camera;
    this.world = world;
    const centre = (world.size - 1) / 2;
    this.target = new THREE.Vector3(centre, 0, centre);
    this.yaw = 0.6;
    this.pitch = 0.8;
    this.distance = 120;
    this.keys = new Set();
    this.drag = null;

    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    dom.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.distance *= Math.exp(e.deltaY * 0.0015);
      },
      { passive: false },
    );
    dom.addEventListener('pointerdown', (e) => {
      if (e.button !== 1 && e.button !== 2) return;
      this.drag = { button: e.button, x: e.clientX, y: e.clientY };
      dom.setPointerCapture(e.pointerId);
    });
    dom.addEventListener('pointermove', (e) => {
      if (!this.drag) return;
      const dx = e.clientX - this.drag.x;
      const dy = e.clientY - this.drag.y;
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      if (this.drag.button === 2) {
        this.yaw -= dx * 0.005;
        this.pitch += dy * 0.005;
      } else {
        const k = this.distance * 0.0015;
        this.pan(-dx * k, dy * k);
      }
    });
    const endDrag = (e) => {
      if (this.drag && e.button === this.drag.button) this.drag = null;
    };
    dom.addEventListener('pointerup', endDrag);
    dom.addEventListener('pointercancel', () => (this.drag = null));

    this.update(0);
  }

  /** Move the looked-at point, relative to where the camera faces. */
  pan(right, forward) {
    this.target.x += Math.cos(this.yaw) * right - Math.sin(this.yaw) * forward;
    this.target.z += -Math.sin(this.yaw) * right - Math.cos(this.yaw) * forward;
  }

  update(dt) {
    const speed = this.distance * 0.9 * dt;
    for (const code of this.keys) {
      const dir = PAN_KEYS[code];
      if (dir) this.pan(dir[0] * speed, dir[1] * speed);
    }
    if (this.keys.has('KeyQ')) this.yaw += 1.5 * dt;
    if (this.keys.has('KeyE')) this.yaw -= 1.5 * dt;

    const max = this.world.size - 1;
    this.pitch = Math.min(MAX_PITCH, Math.max(MIN_PITCH, this.pitch));
    this.distance = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, this.distance));
    this.target.x = Math.min(max, Math.max(0, this.target.x));
    this.target.z = Math.min(max, Math.max(0, this.target.z));

    // Follow the ground gently so mountains do not swallow the camera's focus.
    const ground = Math.max(SEA_LEVEL, this.world.sampleHeight(this.target.x, this.target.z));
    const follow = dt === 0 ? 1 : Math.min(1, dt * 4);
    this.target.y += (ground - this.target.y) * follow;

    const flat = Math.cos(this.pitch) * this.distance;
    this.camera.position.set(
      this.target.x + Math.sin(this.yaw) * flat,
      this.target.y + Math.sin(this.pitch) * this.distance,
      this.target.z + Math.cos(this.yaw) * flat,
    );
    this.camera.lookAt(this.target);
  }
}
