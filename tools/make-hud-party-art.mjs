// Draws the party list and health bar art, pixel by pixel, in the look docs/art-style.md asks for: a
// 1 px dark outline, four tones per material (highlight, base, shadow, outline), light from the top
// left, colors from the shared palette in src/view/palette.js. The game never runs this; it only
// loads the PNG it writes.
//
//   node tools/make-hud-party-art.mjs                 writes ui/hud-party.png under assets/
//   node tools/make-hud-party-art.mjs <dir> [sheet]   writes it under <dir>, and a 6x preview to [sheet]
//
// Where each piece sits on the sheet is listed in src/view/hud-party-art.js, which the game reads:
// change a position there and here together.
import { mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gridToImage, writePng, emptyGrid, paste, readPalette } from "./lib/pixel.mjs";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const outDir = process.argv[2] || join(repoRoot, "assets");
const previewPath = process.argv[3];
const P = readPalette();

// ---------- colors ----------

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function mix(a, b, t) {
  const [ar, ag, ab] = channels(a);
  const [br, bg, bb] = channels(b);
  const c = (x, y) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return "#" + c(ar, br) + c(ag, bg) + c(ab, bb);
}
// four tones and an outline from one base color
const tones = (base) => ({
  ol: mix(base, P.black, 0.82),
  dk: mix(base, P.black, 0.4),
  base,
  hi: mix(base, P.white, 0.4)
});

// ---------- 9-slice slot frames: 16 x 16, corner 6, the middle stretches ----------

// A rounded plate. Pixels depend only on their distance d from the edge, so the middle stretches:
// d 0 outline, d 1 lit on the top and left and shaded on the bottom and right, d 2 the body edge,
// d 3 and more the dark inside, which the portrait and text sit on.
function plate(size, t, inner, rivet) {
  const g = emptyGrid(size, size);
  const last = size - 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if ((x === 0 || x === last) && (y === 0 || y === last)) continue; // the cut corner
      const d = Math.min(x, y, last - x, last - y);
      if (d === 0) g[y][x] = t.ol;
      else if (d === 1) g[y][x] = x === last - 1 || y === last - 1 ? t.dk : t.hi;
      else if (d === 2) g[y][x] = t.base;
      else g[y][x] = inner;
    }
  }
  if (rivet) {
    for (const [x, y] of [[3, 3], [last - 3, 3], [3, last - 3], [last - 3, last - 3]]) {
      if ((x < 6 || x >= size - 6) && (y < 6 || y >= size - 6)) g[y][x] = rivet;
    }
  }
  return g;
}

const SLOT = tones(P.slate);
const SLOT_LIT = { ol: P.black, dk: mix(P.white, P.slate, 0.55), base: mix(P.white, P.slate, 0.15), hi: P.white }; // tinted by the game
const SLOT_DIM = tones(mix(P.slate, P.night, 0.62));

// ---------- the health bar frame: 5 x 5, corner 2 ----------

function barFrame() {
  const t = tones(mix(P.slate, P.charcoal, 0.3));
  const g = emptyGrid(5, 5);
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      if ((x === 0 || x === 4) && (y === 0 || y === 4)) continue;
      const d = Math.min(x, y, 4 - x, 4 - y);
      if (d === 0) g[y][x] = t.ol;
      else if (d === 1) g[y][x] = x === 3 || y === 3 ? t.dk : t.hi;
      else g[y][x] = mix(P.night, P.black, 0.5);
    }
  }
  return g;
}

// ---------- fills: 4 wide x 8 tall, stretched along the bar. top highlight, body, shadow ----------

function fill(base) {
  const t = tones(base);
  const rows = [t.hi, t.hi, base, base, base, t.dk, t.dk, t.dk];
  return rows.map((c) => Array(4).fill(c));
}

// ---------- number badges: 10 x 10, a small plate that holds the key's name ----------

function badge(t) {
  const g = plate(10, t, mix(t.dk, P.black, 0.5), null);
  return g;
}

// ---------- the sheet: 80 x 34 ----------

function sheet() {
  const s = emptyGrid(80, 34);
  paste(s, plate(16, SLOT, mix(P.night, P.black, 0.35), P.hint), 0, 0); // slot
  paste(s, plate(16, SLOT_LIT, mix(P.night, P.black, 0.35), P.white), 16, 0); // slot, the member who is out
  paste(s, plate(16, SLOT_DIM, mix(P.night, P.black, 0.55), null), 32, 0); // slot, the others
  paste(s, barFrame(), 48, 0); // health bar frame
  const fills = [P.red, P.orange, P.grey, P.blue, P.gold, mix(P.red, P.white, 0.5)]; // health, low, down, armour, xp, flash
  fills.forEach((c, i) => paste(s, fill(c), i * 4, 16));
  paste(s, badge(tones(mix(P.night, P.slate, 0.35))), 0, 24); // number badge
  paste(s, badge(SLOT_LIT), 10, 24); // number badge, lit
  return s;
}

const out = sheet();
const file = join(outDir, "ui/hud-party.png");
mkdirSync(dirname(file), { recursive: true });
writePng(file, gridToImage(out, 1));

if (previewPath) {
  // the sheet on top, then the pieces put together under it: slots (normal, lit, dimmed) and bars
  const scene = emptyGrid(90, 100);
  for (let y = 0; y < scene.length; y++) scene[y].fill(mix(P.night, P.black, 0.6));
  paste(scene, out, 0, 0);
  const cut = (x0, y0, size, corner) => (i, j, w, h) => {
    const sx = i < corner ? i : i >= w - corner ? size - (w - i) : corner;
    const sy = j < corner ? j : j >= h - corner ? size - (h - j) : corner;
    return out[y0 + sy][x0 + sx];
  };
  const stretch = (x, y, w, h, src) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) scene[y + j][x + i] = src(i, j, w, h);
  };
  [0, 16, 32].forEach((sx, i) => stretch(2 + i * 29, 36, 27, 32, cut(sx, 0, 16, 6)));
  const bar = (y, fillIndex, ratio) => {
    stretch(2, y, 86, 8, cut(48, 0, 5, 2));
    const fw = Math.round(82 * ratio);
    for (let j = 0; j < 4; j++) for (let i = 0; i < fw; i++) scene[y + 2 + j][2 + 2 + i] = out[16 + j * 2][fillIndex * 4];
  };
  bar(72, 0, 0.7);
  bar(82, 1, 0.25);
  bar(92, 3, 0.5);
  writePng(previewPath, gridToImage(scene, 6));
}
