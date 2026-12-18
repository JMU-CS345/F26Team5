// Draws the HUD's round menu icons and the minimap's ring, pixel by pixel, in the look
// docs/art-style.md asks for: a 1 px dark outline, four tones per material (highlight, base, shadow,
// outline), light from the top left, colors from src/view/palette.js. The game never runs this; it
// only loads the PNG it writes.
//
//   node tools/make-hud-icons-art.mjs                 writes ui/hud-icons.png under assets/
//   node tools/make-hud-icons-art.mjs <dir> [sheet]   writes it under <dir>, and a 6x preview to [sheet]
//
// The sheet is 80 x 120: four 20 px round icons across (Inventory, Party, Map, System) in three
// rows (normal, lit while its tab is open, hover), and the 60 px minimap ring under them at (0, 60).
// Where each piece sits is in src/view/hud-icons-art.js, which the game
// reads: change a position there and here together.
import { mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gridToImage, writePng, emptyGrid, outlined, paste, readPalette } from "./lib/pixel.mjs";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const outDir = process.argv[2] || join(repoRoot, "assets");
const previewPath = process.argv[3];
const P = readPalette();

const OUTLINE = "#1c1008"; // the dark of the wood, the 1 px line round everything
const ICON = 20; // art pixels across one icon
const GLYPH = 12; // art pixels across the picture inside it
const RING = 60; // the minimap ring, art pixels across (drawn at 2x it is the 120 px circle)

// Tones of the round button's rim and inside for each state.
const STATES = [
  { // normal
    rim: { hi: P.woodLight, base: P.wood, dk: P.woodDark },
    inner: { base: P.panel, edge: "#0a0b12" },
    glyph: { hi: P.parchment, base: P.stone, dk: P.grey, accent: P.hurtRed }
  },
  { // lit: this icon's menu tab is open
    rim: { hi: P.paleYellow, base: P.gold, dk: P.amber },
    inner: { base: "#4a3014", edge: "#2a1a08" },
    glyph: { hi: P.white, base: P.paleYellow, dk: P.gold, accent: P.hurtRed }
  },
  { // hover: the mouse is over it
    rim: { hi: P.parchment, base: P.woodLight, dk: P.wood },
    inner: { base: "#2a2f48", edge: "#12141f" },
    glyph: { hi: P.white, base: P.parchment, dk: P.stone, accent: P.hurtRed }
  }
];

// ---------- the round button ----------

// A disc: a 1 px outline, a 2 px rim lit from the top left, and a dark inside.
function disc(state) {
  const size = ICON;
  const c = size / 2;
  const g = emptyGrid(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const d = Math.hypot(dx, dy);
      if (d > c) continue;
      if (d > c - 1) { g[y][x] = OUTLINE; continue; }
      const lit = -(dx + dy) / (Math.SQRT2 * Math.max(d, 0.01)); // 1 at the top left, -1 at the bottom right
      if (d > c - 3) {
        g[y][x] = lit > 0.4 ? state.rim.hi : lit < -0.4 ? state.rim.dk : state.rim.base;
      } else if (d > c - 4) {
        g[y][x] = lit > 0 ? state.inner.edge : state.rim.dk; // the lip: shadow at the top left, the rim's shade at the bottom right
      } else {
        g[y][x] = state.inner.base;
      }
    }
  }
  return g;
}

// ---------- the four pictures: a mask, lit by the same top left light ----------

// Builds a GLYPH x GLYPH picture from fill(u, v) -> null (empty), "body" or "accent", where (u, v)
// is the pixel's centre. Edges facing the light are highlight, edges facing away are shadow.
function glyph(fill, tones) {
  const g = emptyGrid(GLYPH, GLYPH);
  const at = (x, y) => (x < 0 || y < 0 || x >= GLYPH || y >= GLYPH ? null : fill(x + 0.5, y + 0.5));
  for (let y = 0; y < GLYPH; y++) {
    for (let x = 0; x < GLYPH; x++) {
      const kind = at(x, y);
      if (!kind) continue;
      if (kind === "accent") { g[y][x] = tones.accent; continue; }
      const open = (dx, dy) => !at(x + dx, y + dy);
      g[y][x] = open(-1, 0) || open(0, -1) ? tones.hi : open(1, 0) || open(0, 1) ? tones.dk : tones.base;
    }
  }
  return outlined(g, OUTLINE);
}

const inEllipse = (u, v, cx, cy, rx, ry) => ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 <= 1;

const FILLS = {
  // a pouch with a flared, tied neck
  inventory: (u, v) => {
    if (inEllipse(u, v, 6, 8, 4.9, 3.8) && v > 4.2) return "body";
    if (v > 4.2 && v < 5.4 && u > 4.8 && u < 7.2) return "body";
    if (v > 3.2 && v <= 4.2 && u > 4.5 && u < 7.5) return "accent"; // the tie
    if (v > 1.8 && v <= 3.2 && Math.abs(u - 6) < 0.9 + (3.2 - v) * 1.2) return "body"; // the flare
    return null;
  },
  // two heads and two pairs of shoulders
  party: (u, v) => {
    if (inEllipse(u, v, 3.6, 3.4, 1.9, 1.9) || inEllipse(u, v, 8.4, 3.4, 1.9, 1.9)) return "body";
    if (v > 4.6 && (inEllipse(u, v, 3.6, 10.2, 3.3, 4.2) || inEllipse(u, v, 8.4, 10.2, 3.3, 4.2))) return "body";
    return null;
  },
  // a sheet of map with two folds and a red cross
  map: (u, v) => {
    if (u < 1.2 || u > 10.8 || v < 2 || v > 10) return null;
    if (Math.abs(u - 6) < 1.1 && Math.abs(v - 6) < 1.1 && (Math.abs(u - 6) + Math.abs(v - 6)) < 1.5) return "accent";
    return "body";
  },
  // a cog: eight teeth round a ring
  system: (u, v) => {
    const dx = u - 6;
    const dy = v - 6;
    const r = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx);
    const tooth = Math.cos(a * 8) > 0.15 ? 5.3 : 4.1;
    if (r < 1.7 || r > tooth) return null;
    return "body";
  }
};

function pictureFor(id, tones) {
  const g = glyph(FILLS[id], tones);
  if (id === "map") {
    // the folds: a shadow line down the sheet at the two creases
    for (let y = 3; y < 9; y++) for (const x of [4, 7]) if (g[y][x] && g[y][x] !== tones.accent) g[y][x] = tones.dk;
  }
  return g;
}

function icon(id, state) {
  const g = disc(state);
  const picture = pictureFor(id, state.glyph);
  // outlined() grew the picture by 1 px on every side; centre the whole of it
  const ox = Math.round((ICON - picture[0].length) / 2);
  const oy = Math.round((ICON - picture.length) / 2);
  paste(g, picture, ox, oy);
  return g;
}

// ---------- the minimap ring ----------

// A thin ring: 1 px outline outside, a 2 px band lit from the top left, 1 px outline inside, with a
// gold stud at north, east, south and west.
function ring() {
  const g = emptyGrid(RING, RING);
  const c = RING / 2;
  const outer = c;
  for (let y = 0; y < RING; y++) {
    for (let x = 0; x < RING; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const d = Math.hypot(dx, dy);
      if (d > outer || d <= outer - 4) continue;
      if (d > outer - 1 || d <= outer - 3) { g[y][x] = OUTLINE; continue; }
      const lit = -(dx + dy) / (Math.SQRT2 * Math.max(d, 0.01));
      g[y][x] = lit > 0.35 ? P.woodLight : lit < -0.35 ? P.woodDark : P.wood;
    }
  }
  // studs
  const stud = (cx, cy) => {
    const piece = emptyGrid(5, 5);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
      const d = Math.hypot(x - 2, y - 2);
      if (d <= 2.3) piece[y][x] = d > 1.5 ? OUTLINE : (x <= 2 && y <= 2) ? P.paleYellow : P.gold;
    }
    paste(g, piece, cx - 2, cy - 2);
  };
  const mid = Math.round(c);
  const rr = Math.round(outer - 2);
  stud(mid, mid - rr);
  stud(mid, mid + rr - 1);
  stud(mid - rr, mid);
  stud(mid + rr - 1, mid);
  return g;
}

// ---------- the sheet ----------

const IDS = ["inventory", "party", "map", "system"];

function sheet() {
  const s = emptyGrid(ICON * IDS.length, ICON * STATES.length + RING);
  STATES.forEach((state, row) => IDS.forEach((id, col) => paste(s, icon(id, state), col * ICON, row * ICON)));
  paste(s, ring(), 0, ICON * STATES.length);
  return s;
}

const out = sheet();
const file = join(outDir, "ui/hud-icons.png");
mkdirSync(dirname(file), { recursive: true });
writePng(file, gridToImage(out, 1));
console.log("wrote", file);

// ---------- the preview: at 6x, over a floor like the game's, with the ring around a plain disc ----------

if (previewPath) {
  const w = ICON * IDS.length + 8;
  const scene = emptyGrid(w + RING + 8, ICON * STATES.length + 8 + 10);
  for (let y = 0; y < scene.length; y++) for (let x = 0; x < scene[0].length; x++) scene[y][x] = "#4c8c3c";
  const copy = (sx, sy, sw, sh) => Array.from({ length: sh }, (_, y) => out[sy + y].slice(sx, sx + sw));
  paste(scene, copy(0, 0, ICON * IDS.length, ICON * STATES.length), 4, 4);
  // the ring with a dark disc behind it, as the minimap is
  const back = emptyGrid(RING, RING);
  for (let y = 0; y < RING; y++) for (let x = 0; x < RING; x++) {
    if (Math.hypot(x + 0.5 - RING / 2, y + 0.5 - RING / 2) < RING / 2 - 1) back[y][x] = "#2c3c24";
  }
  paste(scene, back, w + 2, 4);
  paste(scene, copy(0, ICON * STATES.length, RING, RING), w + 2, 4);
  writePng(previewPath, gridToImage(scene, 6));
  console.log("preview", previewPath);
}
