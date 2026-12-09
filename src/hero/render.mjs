// Draws one hero frame, exactly like the approved sketch (terrain-v4.html), at any size (reference: 1600×500).
import { createCanvas } from '@napi-rs/canvas';
import { CAM, PERIOD, height, simulateCamera } from './terrain.mjs';

export const THEMES = Object.freeze({
  dark: { bg: '#0a0a0a', fg: '236,236,236' },
  light: { bg: '#f2f2f0', fg: '28,28,28' },
});

const MONO = 'Consolas';

function hud(ctx, W, H, s, fg, tl, tr, br) {
  ctx.font = `${18 * s}px ${MONO}`;
  ctx.fillStyle = `rgba(${fg},.45)`;
  const m = 28 * s, lh = 24 * s, top = 22 * s;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left'; tl.forEach((l, i) => ctx.fillText(l, m, top + i * lh));
  ctx.textAlign = 'right'; tr.forEach((l, i) => ctx.fillText(l, W - m, top + i * lh));
  ctx.textBaseline = 'bottom';
  br.forEach((l, i) => ctx.fillText(l, W - m, H - top - (br.length - 1 - i) * lh));
  ctx.strokeStyle = `rgba(${fg},.22)`;
  ctx.lineWidth = 2 * s;
  const e = 12 * s, t = 16 * s;
  for (const [x, y, sx, sy] of [[e, e, 1, 1], [W - e, e, -1, 1], [e, H - e, 1, -1], [W - e, H - e, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x, y + sy * t); ctx.lineTo(x, y); ctx.lineTo(x + sx * t, y); ctx.stroke();
  }
}

/** Draw one frame. state = { camZ, cam, peak } from simulateCamera. */
export function renderFrame(ctx, W, H, theme, state) {
  const { bg, fg } = THEMES[theme];
  const s = W / 1600, f = CAM.F * s, horizon = H * CAM.HORIZON_FRAC;
  const { camZ, cam, peak } = state;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const off = camZ % CAM.DZ;
  for (let j = CAM.NZ - 1; j >= 0; j--) {
    const zs = CAM.NEAR + j * CAM.DZ - off;
    if (zs < CAM.NEAR * 0.8) continue;
    const zw = camZ + zs;
    const fade = Math.min(1, (CAM.NZ * CAM.DZ - zs) / 3.5) * Math.min(1, (zs - CAM.NEAR * 0.8) / 0.6);
    for (let i = 0; i < CAM.NX; i++) {
      const x = (i / (CAM.NX - 1) - 0.5) * 11;
      const y = height(x, zw);
      const px = W / 2 + x * f / zs;
      const py = horizon + (cam - y) * f / zs * CAM.VS;
      if (px < -4 || px > W + 4 || py > H + 4 || py < -4) continue;
      const size = Math.max(1, Math.max(1.1, 2.8 / zs) * s);
      const lit = 0.18 + 0.62 * Math.min(1, Math.max(0, (y + 0.6) / 1.5));
      ctx.fillStyle = `rgba(${fg},${lit * fade})`;
      ctx.fillRect(px, py, size, size);
    }
  }

  ctx.fillStyle = `rgba(${fg},.92)`;
  ctx.font = `700 ${30 * s}px ${MONO}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('x93/', 28 * s, 64 * s);
  hud(ctx, W, H, s, fg,
    ['terrain.gen  seed 0x2f'],
    [`z ${(camZ % PERIOD).toFixed(2)}`, `alt ${cam.toFixed(2)} · clr ${(cam - peak).toFixed(2)}`],
    ['60 fps']);
}

/** Yields `frames` raw RGBA frames (one seamless loop). */
export async function* renderLoop(W, H, theme, frames) {
  const sim = simulateCamera(frames, W);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < frames; i++) {
    renderFrame(ctx, W, H, theme, { camZ: sim.camZ[i], cam: sim.cam[i], peak: sim.peak[i] });
    const d = ctx.getImageData(0, 0, W, H).data;
    yield Buffer.from(d.buffer, d.byteOffset, d.byteLength);
  }
}
