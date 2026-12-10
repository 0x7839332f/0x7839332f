// Periodic dotted terrain and the camera that flies over it.
// Values come from the approved sketch (terrain-v4.html) and the design doc.

/** One full wave of the dominant ridge term (z-frequency 0.23). Terrain repeats every PERIOD in z. */
export const PERIOD = (2 * Math.PI) / 0.23;

export const CAM = Object.freeze({
  NX: 150, NZ: 60, F: 560,
  DZ: PERIOD / Math.round(PERIOD / 0.22), // ≈0.2203: row spacing divides the loop so rows line up at the wrap
  NEAR: 0.9, CLEAR: 0.3, FLOOR: 0.15, HWMAX: 1.3,
  RISE: 0.12, FALL: 0.02, // per-frame smoothing at 60 fps (sketch)
  HORIZON_FRAC: 0.4, VS: 0.6,
});

/** Terrain height. All z-frequencies are multiples of 0.23, so height(x, z) === height(x, z + PERIOD). */
export function height(x, z) {
  return 0.35 * Math.sin(x * 1.3 + z * 0.46)
    + 0.22 * Math.sin(x * 3.1 - z * 0.92)
    + 0.55 * Math.pow(Math.max(0, Math.sin(x * 0.7 + z * 0.23)), 3)
    + 0.08 * Math.sin(x * 7 + z * 2.07);
}

/** Highest terrain point in the corridor ahead of the camera (F is defined for a 1600 px wide frame). */
export function corridorPeak(camZ, width) {
  const f = CAM.F * (width / 1600);
  let peak = -Infinity;
  for (let zi = 0; zi <= 10; zi++) {
    const zs = CAM.NEAR + zi * 0.25;
    const hw = Math.min((width / 2) * zs / f + 0.2, CAM.HWMAX);
    for (let xi = -8; xi <= 8; xi++) peak = Math.max(peak, height((xi / 8) * hw, camZ + zs));
  }
  return peak;
}

/**
 * Camera altitude for one seamless loop of `frames` frames.
 * Flight speed is 1 unit/s, so one loop lasts PERIOD seconds; smoothing is rescaled from 60 fps to that frame time.
 * One full loop is simulated first as warm-up so the recorded loop starts in steady state.
 */
export function simulateCamera(frames, width) {
  const step = PERIOD / frames;
  const k = step * 60; // how many 60 fps sketch frames one loop frame spans
  const rise = 1 - Math.pow(1 - CAM.RISE, k);
  const fall = 1 - Math.pow(1 - CAM.FALL, k);
  const camZ = new Float64Array(frames), cam = new Float64Array(frames), peak = new Float64Array(frames);
  let c = null;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < frames; i++) {
      const z = i * step;
      const p = corridorPeak(z, width);
      const target = p + CAM.CLEAR;
      if (c === null) c = target;
      c += (target - c) * (target > c ? rise : fall);
      c = Math.max(c, p + CAM.FLOOR);
      if (pass === 1) { camZ[i] = z; cam[i] = c; peak[i] = p; }
    }
  }
  return { camZ, cam, peak };
}
