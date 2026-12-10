import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { stampReadme, fileVersion } from '../src/readme/stamp.mjs';

const md = readFileSync('README.md', 'utf8');
const refs = [...md.matchAll(/(?:src|srcset)="([^"]+)"/g)].map((m) => m[1]);

test('every image path in README exists', () => {
  assert.ok(refs.length >= 6, `found ${refs.length} image refs`);
  for (const r of refs) assert.ok(existsSync(r.split('?')[0]), `missing ${r}`);
});

test('every image ref carries the current content version (cache-busting)', () => {
  for (const r of refs) {
    const [path, query] = r.split('?');
    assert.equal(query, `v=${fileVersion(path)}`, `${path} is stamped with a stale or missing version`);
  }
});

test('stampReadme replaces old versions and adds missing ones, leaving everything else alone', () => {
  const read = (p) => ({ 'a.png': 'A', 'b.avif': 'B' })[p];
  const input = '<img src="a.png"> <source srcset="b.avif?v=deadbeef"> <a href="https://x/y">';
  const out = stampReadme(input, read);
  assert.equal(out, `<img src="a.png?v=${fileVersion('a.png', read)}"> <source srcset="b.avif?v=${fileVersion('b.avif', read)}"> <a href="https://x/y">`);
  assert.equal(stampReadme(out, read), out); // idempotent
});

test('fileVersion is 8 hex chars and changes with content', () => {
  const v1 = fileVersion('x', () => 'one'), v2 = fileVersion('x', () => 'two');
  assert.match(v1, /^[0-9a-f]{8}$/); assert.notEqual(v1, v2);
});

const V = '\\?v=[0-9a-f]{8}';
test('hero picture: dark/light AVIF first, GIF fallback', () => {
  assert.match(md, new RegExp(`<source media="\\(prefers-color-scheme: dark\\)" type="image/avif" srcset="assets/hero-dark\\.avif${V}">`));
  assert.match(md, new RegExp(`<source media="\\(prefers-color-scheme: light\\)" type="image/avif" srcset="assets/hero-light\\.avif${V}">`));
  assert.match(md, new RegExp(`<source media="\\(prefers-color-scheme: dark\\)" srcset="assets/hero-dark\\.gif${V}">`));
  assert.match(md, new RegExp(`<img src="assets/hero-light\\.gif${V}" alt="x93/">`));
});

test('cards link to the repos', () => {
  assert.match(md, new RegExp(`<a href="https://github\\.com/0x7839332f/Ember"><img src="assets/card-ember\\.png${V}" width="50%" alt="Ember"></a>`));
  assert.match(md, new RegExp(`<a href="https://github\\.com/0x7839332f/Notara"><img src="assets/card-notara\\.png${V}" width="50%" alt="Notara"></a>`));
});

test('hero links to the personal site', () => {
  assert.match(md, /^<a href="https:\/\/x93\.vercel\.app">\n<picture>[\s\S]*<\/picture>\n<\/a>\n/);
});
