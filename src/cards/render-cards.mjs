// Renders the project cards (style A, "editorial") straight to PNG with @napi-rs/canvas.
// Layout is the approved sketch (cards-style.html, row A) at 600×375 CSS px, drawn at scale 2 → 1200×750.
// The same layout at 640×320 without the frame is the repo's social preview (1280×640).
// Usage: node src/cards/render-cards.mjs   → assets/card-<id>.png, social/<id>.png
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const CARDS = JSON.parse(readFileSync(join(HERE, 'cards.json'), 'utf8'));

const S = 2;
const BG = '#0a0a0a';
const SERIF = 'Georgia', SANS = 'Segoe UI';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}

/** Pill: [icon] <b>first</b> • detail. `lead(ctx, x, cy)` draws an optional leading mark and returns its width. */
function pill(ctx, H, x, y, first, detail, lead) {
  const fs = 12 * S, padL = (lead ? 8 : 12) * S, padR = 12 * S, gap = 7 * S, h = 26 * S;
  ctx.font = `600 ${fs}px ${SANS}`; const wFirst = ctx.measureText(first).width;
  ctx.font = `${fs}px ${SANS}`; const wSep = ctx.measureText('•').width, wDet = ctx.measureText(detail).width;
  const wLead = lead ? 15 * S : 0;
  const w = padL + (lead ? wLead + gap : 0) + wFirst + gap + wSep + gap + wDet + padR;
  const top = y === 'bottom' ? H - 14 * S - h : y;
  roundRect(ctx, x, top, w, h, h / 2);
  ctx.fillStyle = 'rgba(24,24,24,.88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = S; ctx.stroke();
  const cy = top + h / 2; let cx = x + padL;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  if (lead) { lead(ctx, cx, cy, wLead); cx += wLead + gap; }
  ctx.font = `600 ${fs}px ${SANS}`; ctx.fillStyle = '#ececec'; ctx.fillText(first, cx, cy); cx += wFirst + gap;
  ctx.font = `${fs}px ${SANS}`; ctx.fillStyle = '#666666'; ctx.fillText('•', cx, cy); cx += wSep + gap;
  ctx.fillStyle = '#a0a0a0'; ctx.fillText(detail, cx, cy);
}

function wrap(ctx, text, maxW) {
  const lines = []; let line = '';
  for (const word of text.split(' ')) {
    const t = line ? `${line} ${word}` : word;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = word; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

/** GET a GitHub API URL as JSON. Uses GITHUB_TOKEN when set (CI runners share IPs; the anonymous limit is 60/h). */
export async function githubJson(url, { fetchImpl = fetch, token = process.env.GITHUB_TOKEN } = {}) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'profile-card-builder' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchImpl(url, { headers });
  return res.json();
}

/** { cardId: resolvedVersion } — written to versions.json so CI can tell whether a release actually changed. */
export function releaseVersions(cards) {
  return Object.fromEntries(cards.map((c) => [c.id, c.pillBottom[0]]));
}

/** Replace the "{release}" placeholder with the repo's latest release tag. Throws rather than print a stale version. */
export async function resolveRelease(card, fetchJson = githubJson) {
  if (!card.pillBottom.some((p) => p.includes('{release}'))) return card;
  const data = await fetchJson(`https://api.github.com/repos/${card.repo}/releases/latest`);
  if (!data || typeof data.tag_name !== 'string' || !data.tag_name) {
    throw new Error(`${card.repo}: no release tag (${data && data.message})`);
  }
  return { ...card, pillBottom: card.pillBottom.map((p) => p.replace('{release}', data.tag_name)) };
}

/**
 * Render one card; returns PNG bytes. A missing screenshot falls back to a quiet accent gradient.
 * width/height are CSS px (drawn at 2×). frame=false drops the rounded corners and border (social preview).
 */
export async function renderCard(card, { width = 600, height = 375, frame = true } = {}) {
  const W = width * S, H = height * S;
  const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
  const shotPath = join(HERE, card.shot);
  const hasShot = existsSync(shotPath);

  ctx.save();
  if (frame) { roundRect(ctx, 0, 0, W, H, 10 * S); ctx.clip(); }
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);

  let shade;
  if (hasShot) {
    const img = await loadImage(shotPath);
    const iw = W * 1.35, ih = iw * img.height / img.width; // background-size:135%; position:20% 0
    ctx.drawImage(img, (W - iw) * 0.2, 0, iw, ih);
    shade = [[0, 0.97], [0.45, 0.85], [1, 0.2]];
  } else {
    const g = ctx.createRadialGradient(W * 0.8, H * 0.3, 0, W * 0.8, H * 0.3, Math.hypot(W * 0.8, H * 0.7));
    g.addColorStop(0, '#1f2a5c'); g.addColorStop(0.45, '#0f1430'); g.addColorStop(1, BG);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    shade = [[0, 0.95], [0.5, 0.6], [1, 0]];
  }
  const lg = ctx.createLinearGradient(0, 0, W, 0);
  for (const [o, a] of shade) lg.addColorStop(o, `rgba(10,10,10,${a})`);
  ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);

  // top pill with icon (or an accent square when there is no icon)
  const icon = card.icon ? await loadImage(join(HERE, card.icon)) : null;
  pill(ctx, H, 14 * S, 14 * S, card.pillTop[0], card.pillTop[1], (c, x, cy, s) => {
    if (icon) c.drawImage(icon, x, cy - s / 2, s, s);
    else { c.beginPath(); c.roundRect(x + S, cy - 6.5 * S, 13 * S, 13 * S, 4 * S); c.fillStyle = card.accent; c.fill(); }
  });

  // title + accent dot
  const tx = 20 * S, titleTop = H * 0.3, tfs = 44 * S;
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.font = `${tfs}px ${SERIF}`; ctx.fillStyle = '#efefef';
  const base = titleTop + tfs * 0.8;
  ctx.fillText(card.name, tx, base);
  ctx.fillStyle = card.accent; ctx.fillText('.', tx + ctx.measureText(card.name).width, base);

  // tagline (regular, then italic), max-width 62%
  const fs = 14 * S, lh = fs * 1.45, maxW = W * 0.62;
  let y = titleTop + 58 * S + fs * 0.95;
  ctx.fillStyle = '#bdbdbd';
  ctx.font = `${fs}px ${SERIF}`;
  for (const l of wrap(ctx, card.tagline, maxW)) { ctx.fillText(l, tx, y); y += lh; }
  ctx.font = `italic ${fs}px ${SERIF}`;
  for (const l of wrap(ctx, card.taglineItalic, maxW)) { ctx.fillText(l, tx, y); y += lh; }

  pill(ctx, H, 14 * S, 'bottom', card.pillBottom[0], card.pillBottom[1], null);
  ctx.restore();

  if (frame) { // 1px border
    roundRect(ctx, S / 2, S / 2, W - S, H - S, 10 * S);
    ctx.strokeStyle = '#262626'; ctx.lineWidth = S; ctx.stroke();
  }
  return canvas.toBuffer('image/png');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  mkdirSync('assets', { recursive: true }); mkdirSync('social', { recursive: true });
  const resolved = [];
  for (const raw of CARDS) {
    const card = await resolveRelease(raw);
    resolved.push(card);
    if (card.profile !== false) writeFileSync(`assets/card-${card.id}.png`, await renderCard(card));
    // uploaded by hand, so no version in it (it would go stale): show the repo address instead
    const social = { ...card, pillBottom: ['github.com', raw.repo] };
    writeFileSync(`social/${card.id}.png`, await renderCard(social, { width: 640, height: 320, frame: false }));
    console.log(card.profile !== false ? `assets/card-${card.id}.png  social/${card.id}.png` : `social/${card.id}.png`);
  }
  writeFileSync(join(HERE, 'versions.json'), JSON.stringify(releaseVersions(resolved), null, 2) + '\n');
}
