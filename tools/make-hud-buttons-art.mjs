// Draws the round HUD buttons and the strip slots, pixel by pixel, in the look docs/art-style.md asks
// for: a 1 px dark outline, four tones per material (highlight, base, shadow, outline), light from
// the top left. The game never runs this; it only loads the PNG it writes.
//
//   node tools/make-hud-buttons-art.mjs                 writes ui/hud-buttons.png under assets/
//   node tools/make-hud-buttons-art.mjs <dir> [sheet]   writes it under <dir>, and a 6x preview to [sheet]
//
// Where each piece sits is listed in src/view/hud-buttons-art.js, which the game reads: change a
// position there and here together. Colors come from src/view/palette.js.
import { mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gridToImage, writePng, emptyGrid, paste, readPalette } from "./lib/pixel.mjs";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const outDir = process.argv[2] || join(repoRoot, "assets");
const previewPath = process.argv[3];
const P = readPalette();

// ---------- colors: four tones and an outline for each material ----------

const OUTLINE = P.black;
const RIMS = {
  normal: { hi: P.woodLight, base: P.wood, dk: P.woodDark },
  ready: { hi: P.paleYellow, base: P.gold, dk: P.amber },
  cooling: { hi: P.grey, base: P.darkGrey, dk: P.charcoal }
};
const FACE = { normal: P.night, ready: P.night, cooling: P.panel };

// ---------- the round buttons ----------

// A round button d px across (d even): outline, a 3 px rim lit from the top left, a dark face with a
// 1 px inner shadow on its top left edge.
function roundButton(d, state) {
  const g = emptyGrid(d, d);
  const R = d / 2;
  const rim = RIMS[state];
  for (let y = 0; y < d; y++) {
    for (let x = 0; x < d; x++) {
      const dx = x + 0.5 - R;
      const dy = y + 0.5 - R;
      const dist = Math.hypot(dx, dy);
      if (dist > R) continue;
      if (dist > R - 1) { g[y][x] = OUTLINE; continue; }
      if (dist > R - 4) {
        const lit = -(dx + dy) / (Math.SQRT2 * dist); // 1 at the top left, -1 at the bottom right
        g[y][x] = lit > 0.4 ? rim.hi : lit < -0.4 ? rim.dk : rim.base;
        continue;
      }
      const shadow = dist > R - 5.2 && -(dx + dy) / (Math.SQRT2 * dist) > 0.3;
      g[y][x] = shadow ? OUTLINE : FACE[state];
    }
  }
  return g;
}

// A framed slot s x s, grown by 9-slice: outline, a 1 px lit edge top left and a dark one bottom
// right, and a dark face. lit gives it a gold frame.
function slotFrame(s, lit) {
  const rim = lit ? RIMS.ready : RIMS.normal;
  const g = emptyGrid(s, s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const edge = x === 0 || y === 0 || x === s - 1 || y === s - 1;
      const corner = (x === 0 || x === s - 1) && (y === 0 || y === s - 1);
      if (corner) continue;
      if (edge) { g[y][x] = OUTLINE; continue; }
      if (x === 1 || y === 1) g[y][x] = rim.hi;
      else if (x === s - 2 || y === s - 2) g[y][x] = rim.dk;
      else if (x === 2 || y === 2) g[y][x] = rim.base;
      else g[y][x] = P.night;
    }
  }
  return g;
}

// The key tab: parchment with a dark outline, 9-sliced (8 x 8, corner 3).
function keycap() {
  const s = 8;
  const g = emptyGrid(s, s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const edge = x === 0 || y === 0 || x === s - 1 || y === s - 1;
      if ((x === 0 || x === s - 1) && (y === 0 || y === s - 1)) continue;
      if (edge) g[y][x] = OUTLINE;
      else if (y === 1 || x === 1) g[y][x] = P.offWhite;
      else if (y === s - 2 || x === s - 2) g[y][x] = P.woodLight;
      else g[y][x] = P.parchment;
    }
  }
  return g;
}

// ---------- the sheet ----------

const SHEET_W = 126;
const SHEET_H = 116;
const sheet = emptyGrid(SHEET_W, SHEET_H);
const STATES = ["normal", "ready", "cooling"];
[["burst", 42, 0], ["skill", 32, 42], ["dodge", 28, 74]].forEach(([, d, y]) => {
  STATES.forEach((state, i) => paste(sheet, roundButton(d, state), i * d, y));
});
paste(sheet, slotFrame(12, false), 0, 104);
paste(sheet, slotFrame(12, true), 12, 104);
paste(sheet, keycap(), 24, 104);

const file = join(outDir, "ui/hud-buttons.png");
mkdirSync(dirname(file), { recursive: true });
writePng(file, gridToImage(sheet, 1));
console.log("wrote", file);

// ---------- the preview: the sheet at 6x on the game's dark and green backdrops ----------

if (previewPath) {
  const scene = emptyGrid(SHEET_W + 8, SHEET_H + 8);
  for (let y = 0; y < scene.length; y++) {
    for (let x = 0; x < scene[0].length; x++) scene[y][x] = x < 63 ? "#4c8c3c" : "#2a2a3a";
  }
  paste(scene, sheet, 4, 4);
  writePng(previewPath, gridToImage(scene, 6));
  console.log("preview", previewPath);
}
