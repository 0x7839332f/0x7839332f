import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PERIOD, CAM, height, simulateCamera } from '../src/hero/terrain.mjs';

// Minimum (camera − terrain) over every point the camera could fly into:
// rows j=0..13 ahead of the camera, |x| within the visible half-width (capped at HWMAX).
function minCorridorClearance(camZ, cam, width) {
  let min = Infinity;
  for (let i = 0; i < cam.length; i++) {
    const off = camZ[i] % CAM.DZ;
    for (let j = 0; j <= 13; j++) {
      const zs = CAM.NEAR + j * CAM.DZ - off;
      if (zs < CAM.NEAR * 0.8) continue;
      const hw = Math.min((width / 2) * zs / CAM.F, CAM.HWMAX);
      for (let k = 0; k <= 40; k++) {
        const x = -hw + (2 * hw * k) / 40;
        min = Math.min(min, cam[i] - height(x, camZ[i] + zs));
      }
    }
  }
  return min;
}

test('PERIOD is one wave of the 0.23 ridge term', () => {
  assert.ok(Math.abs(PERIOD - (2 * Math.PI) / 0.23) < 1e-12);
});

test('height is periodic in z', () => {
  for (let x = -6; x < 6; x += 0.37) for (let z = 0; z < 30; z += 0.41)
    assert.ok(Math.abs(height(x, z) - height(x, z + PERIOD)) < 1e-9);
});

test('camZ advances evenly over exactly one period', () => {
  const { camZ } = simulateCamera(656, 1600);
  assert.equal(camZ.length, 656);
  assert.equal(camZ[0], 0);
  assert.ok(Math.abs(camZ[655] + PERIOD / 656 - PERIOD) < 1e-9);
});

test('camera never below terrain in its corridor over a loop', () => {
  const { camZ, cam } = simulateCamera(656, 1600);
  assert.ok(minCorridorClearance(camZ, cam, 1600) > 0.05);
});

test('loop seam', () => {
  const { cam } = simulateCamera(656, 1600);
  const steps = [];
  for (let i = 1; i < cam.length; i++) steps.push(Math.abs(cam[i] - cam[i - 1]));
  const seam = Math.abs(cam[0] - cam[cam.length - 1]);
  assert.ok(seam <= Math.max(...steps) * 1.5 + 1e-3, `seam ${seam}`);
});

test('dot rows land on the same world z after one loop (PERIOD/DZ is whole)', () => {
  const n = PERIOD / CAM.DZ;
  assert.ok(Math.abs(n - Math.round(n)) < 1e-9, `PERIOD/DZ = ${n}`);
});
