// Renders the hero loop and encodes it: animated AVIF (1600×500, 24 fps) + GIF fallback (800×250, 12 fps).
// Usage: node src/hero/encode.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { once } from 'node:events';
import { renderLoop } from './render.mjs';

const AVIF = { W: 1600, H: 500, fps: 24, frames: 656 };
const GIF = { W: 800, H: 250, fps: 12, frames: 328 }; // same loop duration (PERIOD s) at half the frame rate

async function encode(theme, spec, outArgs, out) {
  const ff = spawn('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${spec.W}x${spec.H}`, '-r', String(spec.fps), '-i', '-',
    ...outArgs, out,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = once(ff, 'close');
  for await (const frame of renderLoop(spec.W, spec.H, theme, spec.frames)) {
    if (!ff.stdin.write(frame)) await once(ff.stdin, 'drain');
  }
  ff.stdin.end();
  const [code] = await done;
  if (code !== 0) throw new Error(`ffmpeg exited with ${code} for ${out}`);
  console.log(`${out}  ${(statSync(out).size / 1e6).toFixed(2)} MB`);
}

const avifArgs = ['-c:v', 'libsvtav1', '-preset', '5', '-crf', '38', '-pix_fmt', 'yuv420p', '-loop', '0', '-f', 'avif'];
const gifArgs = ['-filter_complex', '[0:v]split[a][b];[a]palettegen=max_colors=48:stats_mode=full[p];[b][p]paletteuse=dither=none', '-loop', '0'];

mkdirSync('assets', { recursive: true });
for (const theme of ['dark', 'light']) {
  await encode(theme, AVIF, avifArgs, `assets/hero-${theme}.avif`);
  await encode(theme, GIF, gifArgs, `assets/hero-${theme}.gif`);
}
