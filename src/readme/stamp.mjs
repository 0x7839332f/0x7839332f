// Adds a content-hash query (?v=xxxxxxxx) to every local image in README.md so browsers and
// raw.githubusercontent.com's 5-minute cache fetch the new file right after a push.
// Usage: node src/readme/stamp.mjs   (run after the images are built)
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const readFile = (p) => readFileSync(p);

/** First 8 hex chars of the file's SHA-1. */
export function fileVersion(path, read = readFile) {
  return createHash('sha1').update(read(path)).digest('hex').slice(0, 8);
}

/** Rewrite every local src/srcset to "<path>?v=<version>"; absolute URLs are left alone. */
export function stampReadme(md, read = readFile) {
  return md.replace(/\b(src|srcset)="([^"?]+)(\?v=[0-9a-f]+)?"/g, (whole, attr, path) =>
    /^[a-z]+:\/\//i.test(path) ? whole : `${attr}="${path}?v=${fileVersion(path, read)}"`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const md = readFileSync('README.md', 'utf8');
  const out = stampReadme(md);
  if (out !== md) writeFileSync('README.md', out);
  console.log(out === md ? 'README.md already up to date' : 'README.md stamped');
}
