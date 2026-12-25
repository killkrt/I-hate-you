import * as THREE from 'three';
import { World } from './sim/world.js';
import { generateTerrain } from './sim/terrainGen.js';
import { POWERS, applyPower } from './sim/powers.js';
import { TerrainView } from './render/terrainView.js';
import { createWater } from './render/water.js';
import { BrushCursor } from './render/brushCursor.js';
import { CameraRig } from './render/cameraRig.js';

const WORLD_SIZE = 129;
const SKY = 0xa9d4ee;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;

// --- world (simulation) ---
const world = new World(WORLD_SIZE);
generateTerrain(world, seed);

// --- view ---
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));

const scene = new THREE.Scene();
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 220, 620);

const camera = new THREE.PerspectiveCamera(45, 1, 1, 1500);
const rig = new CameraRig(camera, canvas, world);

scene.add(new THREE.HemisphereLight(0xdcefff, 0x6b7a4a, 1.1));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
sun.position.set(0.6, 1, 0.35);
scene.add(sun);

const terrain = new TerrainView(world);
const cursor = new BrushCursor(world);
scene.add(terrain.mesh, createWater(world), cursor.line);

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// --- powers UI ---
const state = { power: 'raise', radius: 6 };
const toolbar = document.getElementById('powers');
const brushInput = document.getElementById('brush');

function selectPower(id) {
  state.power = id;
  for (const button of toolbar.querySelectorAll('button')) {
    button.classList.toggle('active', button.dataset.power === id);
  }
}

for (const power of Object.values(POWERS)) {
  const button = document.createElement('button');
  button.dataset.power = power.id;
  button.innerHTML = `${power.label} <kbd>${power.key}</kbd>`;
  button.addEventListener('click', () => selectPower(power.id));
  toolbar.append(button);
}
selectPower(state.power);

function setRadius(radius) {
  state.radius = Math.min(Number(brushInput.max), Math.max(Number(brushInput.min), radius));
  brushInput.value = String(state.radius);
}
brushInput.addEventListener('input', () => setRadius(Number(brushInput.value)));
setRadius(state.radius);

window.addEventListener('keydown', (e) => {
  const power = Object.values(POWERS).find((p) => p.key === e.key);
  if (power) selectPower(power.id);
  if (e.key === '[') setRadius(state.radius - 1);
  if (e.key === ']') setRadius(state.radius + 1);
});

// --- pointer: where the god's hand is ---
const pointer = { ndc: new THREE.Vector2(), inside: false, moved: true, down: false };
const raycaster = new THREE.Raycaster();
/** The point on the land under the hand, or null. */
let hand = null;

function trackPointer(e) {
  pointer.ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  pointer.inside = true;
  pointer.moved = true;
}
canvas.addEventListener('pointermove', trackPointer);
canvas.addEventListener('pointerdown', (e) => {
  trackPointer(e);
  if (e.button !== 0) return;
  pointer.down = true;
  canvas.setPointerCapture(e.pointerId);
});
const release = (e) => {
  if (e.button === 0) pointer.down = false;
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', () => (pointer.down = false));
canvas.addEventListener('pointerleave', () => {
  if (!pointer.down) pointer.inside = false;
});

function updateHand() {
  if (!pointer.inside) {
    hand = null;
    return;
  }
  // While a power is held on a still pointer, keep the spot fixed: otherwise the rising
  // land would catch the ray earlier each frame and the mountain would creep to the camera.
  if (pointer.down && !pointer.moved && hand) return;
  pointer.moved = false;
  raycaster.setFromCamera(pointer.ndc, camera);
  const hit = raycaster.intersectObject(terrain.mesh, false)[0];
  hand = hit ? { x: hit.point.x, z: hit.point.z } : null;
}

// --- main loop ---
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  rig.update(dt);
  camera.updateMatrixWorld();
  updateHand();

  if (hand && pointer.down) {
    const changed = applyPower(world, state.power, hand.x, hand.z, state.radius, dt);
    if (changed) terrain.update(changed);
  }

  if (hand) cursor.show(hand.x, hand.z, state.radius);
  else cursor.hide();

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Handle for automated visual tests and debugging from the browser console.
window.__game = { world, terrain, rig, state, applyPower };
