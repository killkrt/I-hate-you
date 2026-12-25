import * as THREE from 'three';
import { SEA_LEVEL, MIN_HEIGHT } from '../sim/world.js';

/** The sea surface plus a sea floor that continues beyond the island's edges. */
export function createWater(world) {
  const span = world.size * 8;
  const centre = (world.size - 1) / 2;
  const group = new THREE.Group();

  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(span, span),
    new THREE.MeshStandardMaterial({
      color: 0x2f7fa8,
      transparent: true,
      opacity: 0.78,
      roughness: 0.25,
      metalness: 0,
    }),
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(centre, SEA_LEVEL, centre);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(span, span),
    new THREE.MeshStandardMaterial({ color: 0x8a8463, roughness: 1, metalness: 0 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(centre, MIN_HEIGHT - 0.05, centre);

  group.add(floor, surface);
  return group;
}
