import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { THEMES, renderFrame, renderLoop } from '../src/hero/render.mjs';
import { simulateCamera } from '../src/hero/terrain.mjs';

function draw(theme, i = 0, W = 1600, H = 500) {
  const sim = simulateCamera(656, W);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  renderFrame(ctx, W, H, theme, { camZ: sim.camZ[i], cam: sim.cam[i], peak: sim.peak[i] });
  const d = ctx.getImageData(0, 0, W, H).data;
  const pixel = (x, y) => Array.from(d.slice((y * W + x) * 4, (y * W + x) * 4 + 4));
  const count = (pred) => { let n = 0; for (let p = 0; p < d.length; p += 4) if (pred(d[p])) n++; return n; };
  return { pixel, count };
}

test('dark theme background and dots', () => {
  const { pixel, count } = draw('dark');
  assert.deepEqual(pixel(4, 4), [10, 10, 10, 255]);        // outside the corner ticks
  assert.deepEqual(pixel(1595, 495), [10, 10, 10, 255]);
  assert.ok(count((r) => r > 60) > 5000);                  // dots exist
});

test('light theme', () => {
  const { pixel, count } = draw('light');
  assert.deepEqual(pixel(4, 4), [242, 242, 240, 255]);
  assert.ok(count((r) => r < 200) > 5000);
});

test('THEMES match the spec', () => {
  assert.deepEqual(THEMES.dark, { bg: '#0a0a0a', fg: '236,236,236' });
  assert.deepEqual(THEMES.light, { bg: '#f2f2f0', fg: '28,28,28' });
});

test('renderLoop yields exactly 656 frames of W*H*4 bytes', async () => {
  let n = 0;
  for await (const buf of renderLoop(160, 50, 'dark', 656)) { assert.equal(buf.length, 160 * 50 * 4); n++; }
  assert.equal(n, 656);
});

test('no visual hitch at the loop wrap (seam change ≈ neighbouring frames)', () => {
  const W = 800, H = 250, N = 656;
  const sim = simulateCamera(N, W);
  const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
  const grab = (i) => {
    renderFrame(ctx, W, H, 'dark', { camZ: sim.camZ[i], cam: sim.cam[i], peak: sim.peak[i] });
    return ctx.getImageData(0, 130, W, 110).data.slice(); // terrain foreground, below the HUD
  };
  const diff = (a, b) => { let s = 0; for (let k = 0; k < a.length; k += 4) s += Math.abs(a[k] - b[k]); return s; };
  const [a, b, c, d] = [N - 2, N - 1, 0, 1].map(grab);
  const before = diff(a, b), seam = diff(b, c), after = diff(c, d);
  const ref = (before + after) / 2;
  assert.ok(seam > ref * 0.85 && seam < ref * 1.15, `seam ${seam} vs neighbours ${before}/${after}`);
});
