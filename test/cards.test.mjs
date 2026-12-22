import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadImage, createCanvas } from '@napi-rs/canvas';
import { CARDS, renderCard, resolveRelease } from '../src/cards/render-cards.mjs';

async function decode(png) {
  const img = await loadImage(png);
  const c = createCanvas(img.width, img.height); c.getContext('2d').drawImage(img, 0, 0);
  const d = c.getContext('2d').getImageData(0, 0, img.width, img.height).data;
  return { w: img.width, h: img.height, px: (x, y) => Array.from(d.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 3)) };
}
const withRelease = (card, tag = 'v9.9.9') => ({ ...card, pillBottom: card.pillBottom.map((p) => p.replace('{release}', tag)) });

test('profile cards are Ember and Notara; Kino is social-preview only', () => {
  assert.deepEqual(CARDS.filter((c) => c.profile !== false).map((c) => c.id), ['ember', 'notara']);
  const kino = CARDS.find((c) => c.id === 'kino');
  assert.equal(kino.profile, false);
  assert.equal(kino.repo, '0x7839332f/Kino');
});

test('cards keep the agreed copy', () => {
  assert.equal(CARDS[0].taglineItalic, 'Press F8 — the last two minutes are saved.');
  assert.deepEqual(CARDS[1].pillTop, ['Notara', 'Windows']);
  assert.equal(CARDS[1].repo, '0x7839332f/Notara');
  for (const c of CARDS) assert.equal(c.pillBottom[0], '{release}');
});

test('resolveRelease puts the latest release tag into the version pill', async () => {
  const seen = [];
  const fetchJson = async (url) => { seen.push(url); return { tag_name: 'v0.8.19' }; };
  const card = await resolveRelease(CARDS[0], fetchJson);
  assert.deepEqual(card.pillBottom, ['v0.8.19', 'NVENC · libobs']);
  assert.deepEqual(seen, ['https://api.github.com/repos/0x7839332f/Ember/releases/latest']);
});

test('resolveRelease fails loudly instead of printing a stale or empty version', async () => {
  await assert.rejects(resolveRelease(CARDS[0], async () => ({ message: 'Not Found' })), /no release tag/);
});

test('ember card is a 1200x750 PNG with the screenshot visible on the right', async () => {
  const { w, h, px } = await decode(await renderCard(withRelease(CARDS[0])));
  assert.equal(w, 1200); assert.equal(h, 750);
  const [r, g, b] = px(1150, 60);
  assert.ok(r + g + b > 3 * 14, `got ${[r, g, b]}`);
});

test('notara card shows its screenshot', async () => {
  const { px } = await decode(await renderCard(withRelease(CARDS[1])));
  const [r, g, b] = px(1150, 60);
  assert.ok(r + g + b > 3 * 14, `got ${[r, g, b]}`);
});

test('a card without a screenshot uses the quiet gradient, no placeholder box', async () => {
  const card = { ...withRelease(CARDS[1]), shot: 'media/does-not-exist.png' };
  const { px } = await decode(await renderCard(card));
  for (const [x, y] of [[960, 220], [1000, 400], [900, 300]]) {
    const [r, , b] = px(x, y);
    assert.ok(b > r + 8, `expected gradient at ${x},${y}, got ${px(x, y)}`);
    assert.ok(r < 120, 'no bright placeholder text/border');
  }
});

test('social preview: 1280x640, full-bleed (opaque corners), under GitHub\'s 1 MB limit', async () => {
  const png = await renderCard(withRelease(CARDS[0]), { width: 640, height: 320, frame: false });
  assert.ok(png.length < 1_000_000, `${png.length} bytes`);
  const img = await loadImage(png);
  assert.equal(img.width, 1280); assert.equal(img.height, 640);
  const c = createCanvas(img.width, img.height); c.getContext('2d').drawImage(img, 0, 0);
  const alpha = c.getContext('2d').getImageData(0, 0, 1, 1).data[3];
  assert.equal(alpha, 255);
});

test('profile card keeps its rounded, transparent corners', async () => {
  const img = await loadImage(await renderCard(withRelease(CARDS[0])));
  const c = createCanvas(img.width, img.height); c.getContext('2d').drawImage(img, 0, 0);
  assert.equal(c.getContext('2d').getImageData(0, 0, 1, 1).data[3], 0);
});

test('githubJson sends the token when one is given (CI runners share IPs and hit the anonymous rate limit)', async () => {
  const { githubJson } = await import('../src/cards/render-cards.mjs');
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push(init.headers); return { json: async () => ({ ok: 1 }) }; };
  assert.deepEqual(await githubJson('https://api.github.com/x', { fetchImpl, token: 'abc' }), { ok: 1 });
  assert.equal(calls[0].Authorization, 'Bearer abc');
  await githubJson('https://api.github.com/x', { fetchImpl, token: '' });
  assert.equal(calls[1].Authorization, undefined);
});

test('releaseVersions lists the resolved tag per card', async () => {
  const { releaseVersions } = await import('../src/cards/render-cards.mjs');
  const cards = [{ id: 'a', pillBottom: ['v1.2.3', 'x'] }, { id: 'b', pillBottom: ['v0.1.0', 'y'] }];
  assert.deepEqual(releaseVersions(cards), { a: 'v1.2.3', b: 'v0.1.0' });
});

test('X17C has a social-preview-only card in its brand blue', () => {
  const x = CARDS.find((c) => c.id === 'x17c');
  assert.ok(x, 'x17c card missing');
  assert.equal(x.profile, false);
  assert.equal(x.repo, '0x7839332f/X17C');
  assert.equal(x.accent, '#2e7df8');
});
