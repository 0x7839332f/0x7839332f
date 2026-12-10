import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const md = readFileSync('README.md', 'utf8');

test('every image path in README exists', () => {
  const paths = [...md.matchAll(/(?:src|srcset)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(paths.length >= 6, `found ${paths.length} image refs`);
  for (const p of paths) assert.ok(existsSync(p), `missing ${p}`);
});

test('hero picture: dark/light AVIF first, GIF fallback', () => {
  assert.match(md, /<source media="\(prefers-color-scheme: dark\)" type="image\/avif" srcset="assets\/hero-dark\.avif">/);
  assert.match(md, /<source media="\(prefers-color-scheme: light\)" type="image\/avif" srcset="assets\/hero-light\.avif">/);
  assert.match(md, /<source media="\(prefers-color-scheme: dark\)" srcset="assets\/hero-dark\.gif">/);
  assert.match(md, /<img src="assets\/hero-light\.gif" alt="x93\/">/);
});

test('cards link to the renamed repos', () => {
  assert.match(md, /<a href="https:\/\/github\.com\/0x7839332f\/Ember"><img src="assets\/card-ember\.png" width="50%" alt="Ember"><\/a>/);
  assert.match(md, /<a href="https:\/\/github\.com\/0x7839332f\/Notara"><img src="assets\/card-notara\.png" width="50%" alt="Notara"><\/a>/);
});
