import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadImage, createCanvas } from '@napi-rs/canvas';
import { CARDS, renderCard } from '../src/cards/render-cards.mjs';

async function decode(png) {
  const img = await loadImage(png);
  const c = createCanvas(img.width, img.height); c.getContext('2d').drawImage(img, 0, 0);
  const d = c.getContext('2d').getImageData(0, 0, img.width, img.height).data;
  return { w: img.width, h: img.height, px: (x, y) => Array.from(d.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 3)) };
}

test('cards.json holds the spec copy', () => {
  assert.deepEqual(CARDS.map((c) => c.id), ['ember', 'kino']);
  assert.equal(CARDS[0].taglineItalic, 'Press F8 — the last two minutes are saved.');
  assert.deepEqual(CARDS[1].pillBottom, ['TR', 'EN soon']);
});

test('ember card is a 1200x750 PNG with the screenshot visible on the right', async () => {
  const { w, h, px } = await decode(await renderCard(CARDS[0]));
  assert.equal(w, 1200); assert.equal(h, 750);
  const [r, g, b] = px(1150, 60);                 // screenshot area: not the flat #0a0a0a card background
  assert.ok(r + g + b > 3 * 14, `got ${[r, g, b]}`);
});

test('kino card without a screenshot uses the blue gradient, no placeholder box', async () => {
  const card = { ...CARDS[1], shot: 'media/does-not-exist.png' };
  const { px } = await decode(await renderCard(card));
  for (const [x, y] of [[960, 220], [1000, 400], [900, 300]]) {
    const [r, , b] = px(x, y);
    assert.ok(b > r + 8, `expected bluish gradient at ${x},${y}, got ${px(x, y)}`);
    assert.ok(r < 120, 'no bright placeholder text/border');
  }
});
