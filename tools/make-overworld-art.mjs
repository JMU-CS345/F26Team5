// Draws the overworld's tile art, pixel by pixel, in the look docs/art-style.md asks for: 16x16
// cells, a 1 px dark outline, four tones per material (highlight, base, shadow, outline), light
// from the top left. The game never runs this; it only loads the PNGs it writes.
//
//   node tools/make-overworld-art.mjs                 writes the sheets to assets/tiles/overworld
//   node tools/make-overworld-art.mjs <dir> [sheet]   writes to <dir>, and a 6x preview to [sheet]
//
// The sheets and where each piece sits are listed in src/view/overworld-art.js, which the game
// reads. Change a piece here and rerun; change a position in both. Grass.png keeps the meadow row
// Vincent Barr drew (row 0 of the file that is already in assets/) and adds a row per area.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  readPng, imageToGrid, gridToImage, writePng, emptyGrid, outlined, compose, cropGrid
} from "./lib/pixel.mjs";

const C = 16;
const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const outDir = process.argv[2] || join(repoRoot, "assets", "tiles", "overworld");
const previewPath = process.argv[3];

// ---------- a tiny drawing kit on a 16x16 cell of "#rrggbb[aa]" or null ----------

const cell = () => emptyGrid(C, C);

function px(c, x, y, color) {
  if (x >= 0 && x < c[0].length && y >= 0 && y < c.length) c[y][x] = color;
}

// The same, but a pixel that leaves one side comes back on the other, so a cell tiles.
function wrap(c, x, y, color) {
  px(c, ((x % C) + C) % C, ((y % C) + C) % C, color);
}

function rect(c, x, y, w, h, color) {
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) px(c, x + dx, y + dy, color);
}

function fill(c, color) {
  rect(c, 0, 0, C, C, color);
}

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function inLobes(lobes, x, y) {
  return lobes.some(([cx, cy, rx, ry]) =>
    ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1);
}

// A rounded mass (leaves, a boulder) made of overlapping ellipses [cx, cy, rx, ry], lit from the
// top left: highlight on the lit side, shadow on the far side and under the bottom edge, with a few
// dabs of leaf or grain. tones: { hi, base, sh, accent? }. Returns the lit amount of each pixel
// through `lit`, a 0..1 map the caller may read.
function shadedMass(c, lobes, tones, rand, { dabs = 8, accent = null } = {}) {
  const minX = Math.min(...lobes.map(([cx, , rx]) => cx - rx));
  const maxX = Math.max(...lobes.map(([cx, , rx]) => cx + rx));
  const minY = Math.min(...lobes.map(([, cy, , ry]) => cy - ry));
  const maxY = Math.max(...lobes.map(([, cy, , ry]) => cy + ry));
  const mx = (minX + maxX) / 2;
  const my = (minY + maxY) / 2;
  const tone = new Map();
  for (let y = 0; y < C; y++) {
    for (let x = 0; x < C; x++) {
      if (!inLobes(lobes, x, y)) continue;
      const nx = (x + 0.5 - mx) / ((maxX - minX) / 2);
      const ny = (y + 0.5 - my) / ((maxY - minY) / 2);
      const lit = -(0.6 * nx + 0.8 * ny);
      let color = lit > 0.5 ? tones.hi : lit > -0.15 ? tones.base : tones.sh;
      if (!inLobes(lobes, x, y + 1)) color = tones.sh; // the underside
      c[y][x] = color;
      tone.set(y * C + x, lit);
    }
  }
  const members = [...tone.keys()];
  for (let i = 0; i < dabs; i++) {
    const at = members[Math.floor(rand() * members.length)];
    const x = at % C;
    const y = Math.floor(at / C);
    const lit = tone.get(at);
    const color = lit > -0.1 ? tones.hi : tones.sh;
    if (lit > -0.3 && inLobes(lobes, x + 1, y)) px(c, x + 1, y, color);
    px(c, x, y, color);
  }
  if (accent) {
    for (let i = 0; i < 3; i++) {
      const at = members[Math.floor(rand() * members.length)];
      if (tone.get(at) > -0.2) px(c, at % C, Math.floor(at / C), accent);
    }
  }
}

function groundShadow(c, cx, cy, rx) {
  for (let dx = -rx; dx <= rx; dx++) {
    const y = Math.abs(dx) > rx - 2 ? cy + 1 : cy;
    if (!c[y][cx + dx]) c[y][cx + dx] = "#00000040";
    if (Math.abs(dx) < rx - 1 && y + 1 < C && !c[y + 1][cx + dx]) c[y + 1][cx + dx] = "#00000028";
  }
}

// ---------- the three areas' colors ----------

const THEMES = {
  meadow: {
    leaf: { hi: "#40b850", base: "#1f8a3a", sh: "#126a30" }, leafOutline: "#08381a",
    forest: { hi: "#238a3c", base: "#166a30", sh: "#0e4a26" }, accent: "#f0a8c8",
    trunk: { hi: "#8a6238", base: "#6a4626", sh: "#4a2e18" }, trunkOutline: "#2a180c"
  },
  autumn: {
    leaf: { hi: "#eea040", base: "#c46a24", sh: "#8c4420" }, leafOutline: "#3c1a0c",
    forest: { hi: "#a85a24", base: "#7c4020", sh: "#52281a" }, accent: "#f4d060",
    trunk: { hi: "#8a6238", base: "#684428", sh: "#48301c" }, trunkOutline: "#2a180c"
  },
  ashen: {
    leaf: { hi: "#8a9cba", base: "#566882", sh: "#3a465e" }, leafOutline: "#161a26",
    forest: { hi: "#46526c", base: "#323c52", sh: "#222a3c" }, accent: "#f0f4fc",
    trunk: { hi: "#7a6a62", base: "#5a4c48", sh: "#3c3230" }, trunkOutline: "#1c1614"
  }
};
const THEME_NAMES = Object.keys(THEMES);

// ---------- Grass.png: one row per area, 4 variants each ----------

function tuft(c, x, y, color) {
  px(c, x + 1, y, color);
  px(c, x, y + 1, color);
  px(c, x + 2, y + 1, color);
}

const GRASS = {
  autumn: { base: "#98824a", tuft: "#76602e", fleck: "#d8682c", fleck2: "#e8a040" },
  ashen: { base: "#6c6c76", tuft: "#4e4e5c", fleck: "#d4d4e2", fleck2: "#8e8e9c" }
};
const TUFT_SPOTS = [
  [[2, 3], [10, 1], [6, 9], [12, 12]],
  [[11, 4], [3, 10], [7, 2], [13, 13]],
  [[5, 5], [12, 8], [1, 12], [9, 13]],
  [[8, 1], [2, 7], [13, 6], [6, 12]]
];

function grassCell(theme, variant) {
  const g = GRASS[theme];
  const c = cell();
  fill(c, g.base);
  const rand = seeded(500 + variant * 31 + theme.length);
  TUFT_SPOTS[variant].forEach(([x, y], i) => { if (i < 3 || rand() < 0.6) tuft(c, x, y, g.tuft); });
  for (let i = 0; i < 2; i++) {
    px(c, Math.floor(rand() * 15), Math.floor(rand() * 15), i === 0 ? g.fleck : g.fleck2);
  }
  return c;
}

// ---------- Forest.png: row per area; columns 0-3 forest edge, 4-7 a lone tree ----------

function forestWall(theme, variant) {
  const t = THEMES[theme];
  const c = cell();
  const rand = seeded(900 + variant * 17 + theme.length * 5);
  fill(c, t.forest.sh);
  const clumps = [];
  for (let i = 0; i < 6; i++) clumps.push([rand() * C, rand() * C, 3 + rand() * 1.6]);
  for (const [cx, cy, r] of clumps) {
    for (let y = -5; y <= 5; y++) {
      for (let x = -5; x <= 5; x++) {
        const d = Math.hypot(x, y);
        if (d > r) continue;
        const lit = -(0.6 * x + 0.8 * y) / r;
        const color = d > r - 1.1 && lit < -0.2 ? t.forest.sh : lit > 0.45 ? t.forest.hi : t.forest.base;
        wrap(c, Math.round(cx + x), Math.round(cy + y), color);
      }
    }
  }
  for (let i = 0; i < 5; i++) wrap(c, Math.floor(rand() * C), Math.floor(rand() * C), t.forest.hi);
  return c;
}

const TREE_LOBES = [
  [[8, 6.5, 6.2, 5.2], [4.5, 8, 3.5, 3], [11.5, 8, 3.5, 3]],
  [[8, 6, 6.5, 5.5], [5, 4.5, 3.2, 3], [11, 5, 3.2, 3], [8, 9, 5, 3]],
  [[7.5, 6.5, 6, 5], [11.5, 7.5, 3.8, 3.2], [4, 7.5, 3.2, 3]],
  [[8.5, 6, 5.8, 5.4], [4.5, 7, 3.5, 3.4], [11.5, 6.5, 3.2, 3], [8, 10, 4, 2.5]]
];

function tree(theme, variant) {
  const t = THEMES[theme];
  const c = cell();
  const rand = seeded(1300 + variant * 13 + theme.length * 3);
  // the trunk, three tones wide, flaring into roots at the foot
  for (let y = 10; y <= 15; y++) {
    px(c, 7, y, t.trunk.hi);
    px(c, 8, y, t.trunk.base);
    px(c, 9, y, t.trunk.sh);
  }
  px(c, 6, 15, t.trunk.hi);
  px(c, 10, 15, t.trunk.sh);
  px(c, 8, 13, t.trunk.sh);
  shadedMass(c, TREE_LOBES[variant], t.leaf, rand, { dabs: 9, accent: t.accent });
  const lit = outlined(c, t.leafOutline);
  // a darker outline for the trunk below the canopy
  for (let y = 12; y <= 15; y++) {
    for (const x of [6, 10]) if (!c[y][x]) lit[y][x] = t.trunkOutline;
  }
  for (const x of [6, 7, 8, 9, 10]) if (!c[15][x] || x === 6 || x === 10) lit[15][x] = lit[15][x] || t.trunkOutline;
  for (let x = 5; x <= 11; x++) if (!c[15][x] && !lit[15][x]) lit[15][x] = null;
  groundShadow(lit, 8, 14, 5);
  return lit;
}

// ---------- Rock.png: 4 boulders on a clear ground ----------

const ROCK_LOBES = [
  [[8, 9, 6, 4.3], [5, 8.5, 3.2, 3]],
  [[8, 9.5, 6.4, 4], [11, 8, 3.4, 3.2]],
  [[7.5, 9, 5.5, 4.5], [11, 10, 3.2, 2.8], [4.5, 10, 2.8, 2.4]],
  [[8, 9, 6.5, 4.2]]
];
const ROCK_TONES = { hi: "#c0bcd0", base: "#8e8aa2", sh: "#625e78" };

function rock(variant) {
  const c = cell();
  const rand = seeded(1700 + variant * 11);
  shadedMass(c, ROCK_LOBES[variant], ROCK_TONES, rand, { dabs: 5 });
  // a crack and a chip of light
  const cx = [9, 6, 8, 10][variant];
  px(c, cx, 7, ROCK_TONES.sh);
  px(c, cx + 1, 8, ROCK_TONES.sh);
  px(c, cx, 9, ROCK_TONES.sh);
  px(c, 5, 6 + (variant % 2), "#e0dcec");
  const o = outlined(c, "#2a283a");
  groundShadow(o, 8, 14, 6);
  return o;
}

// ---------- House.png: roof and front wall pieces ----------
// Row 0 and 1: the roof, index = (no roof above ? 4 : 0) + (no roof to the left ? 2 : 0) + (none to
// the right ? 1 : 0); row 1 is shifted along so neighbouring rows do not line up.
// Row 2: the front wall, index = (left end ? 2 : 0) + (right end ? 1 : 0), plain in columns 0-3
// and with a window in columns 4-7.

const ROOF = { hi: "#bc5646", base: "#963c32", sh: "#742c28", out: "#4a1a1c", ridge: "#d4705a" };

function roofCell(top, left, right, shift) {
  const c = cell();
  fill(c, ROOF.base);
  for (let band = 0; band < 4; band++) {
    const y = band * 4;
    const seam = (band % 2 === 0 ? 0 : 4) + shift;
    for (let x = 0; x < C; x++) {
      px(c, x, y + 3, ROOF.sh); // the lower edge of a row of shingles
      px(c, x, y, ROOF.hi); // the lit top
    }
    for (const s of [seam, seam + 8]) {
      const x = s % C;
      for (let dy = 0; dy < 3; dy++) px(c, x, y + dy, ROOF.sh);
      px(c, (x + 1) % C, y + 1, ROOF.hi);
    }
  }
  if (top) {
    rect(c, 0, 0, C, 1, ROOF.out);
    rect(c, 0, 1, C, 1, ROOF.ridge);
    rect(c, 0, 2, C, 1, ROOF.sh);
  }
  if (left) {
    for (let y = 0; y < C; y++) { c[y][0] = ROOF.out; c[y][1] = c[y][1] === ROOF.sh ? ROOF.sh : ROOF.hi; }
  }
  if (right) {
    for (let y = 0; y < C; y++) { c[y][15] = ROOF.out; c[y][14] = ROOF.sh; }
  }
  return c;
}

const WALL = { hi: "#e8dcb8", base: "#d6c4a0", sh: "#b09a74", base2: "#9a8660", deep: "#7a6848" };

function wallCell(left, right, windowed) {
  const c = cell();
  fill(c, WALL.base);
  const rand = seeded(2100 + (windowed ? 7 : 0));
  for (let i = 0; i < 7; i++) px(c, Math.floor(rand() * C), 3 + Math.floor(rand() * 9), "#c8b690");
  rect(c, 0, 0, C, 1, ROOF.out); // where the roof ends
  rect(c, 0, 1, C, 2, WALL.sh); // the shadow it casts
  rect(c, 0, 13, C, 1, WALL.hi); // the top of the foundation
  rect(c, 0, 14, C, 1, WALL.base2);
  rect(c, 0, 15, C, 1, WALL.deep);
  for (const x of [3, 9, 14]) px(c, x, 14, WALL.deep); // stones
  if (windowed) {
    rect(c, 3, 4, 10, 8, "#4e2e1a"); // frame
    rect(c, 4, 5, 8, 6, "#82c0e4"); // glass
    rect(c, 4, 8, 8, 3, "#5e9cc8"); // the lower half is darker
    rect(c, 7, 5, 2, 6, "#4e2e1a"); // mullion
    px(c, 5, 6, "#d4f0fc");
    px(c, 6, 6, "#d4f0fc");
    px(c, 5, 7, "#d4f0fc");
    px(c, 10, 6, "#d4f0fc");
    rect(c, 2, 12, 12, 1, WALL.hi); // sill
    rect(c, 3, 3, 10, 1, "#6a4426"); // lintel
  }
  if (left) for (let y = 0; y < C; y++) c[y][0] = ROOF.out;
  if (right) for (let y = 0; y < C; y++) c[y][15] = ROOF.out;
  return c;
}

// ---------- HouseInside.png ----------
// Columns 0-3: plank floor, 4-5: log wall (two rows' worth), 6: doormat, 7: table, 8: shelf.

const FLOOR = { hi: "#c09a66", a: "#a8804e", b: "#9a7448", seam: "#7a5a38", nail: "#5a3e24" };
const FLOOR_SEAMS = [[3, 11], [7, 2], [12, 6], [5, 13]];

function floorCell(variant) {
  const c = cell();
  const rand = seeded(2600 + variant * 9);
  for (const [row, seamX] of [[0, FLOOR_SEAMS[variant][0]], [8, FLOOR_SEAMS[variant][1]]]) {
    rect(c, 0, row, C, 8, row === 0 ? FLOOR.a : FLOOR.b);
    rect(c, 0, row, C, 1, FLOOR.hi);
    rect(c, 0, row + 7, C, 1, FLOOR.seam);
    for (let dy = 1; dy < 7; dy++) px(c, seamX, row + dy, FLOOR.seam);
    px(c, seamX - 1, row + 3, FLOOR.hi); // the lit edge of the next board
    const grain = (seamX + 5 + Math.floor(rand() * 3)) % 12 + 2;
    rect(c, grain, row + 3, 2, 1, FLOOR.seam);
  }
  return c;
}

const LOG = { hi: "#6a4a30", base: "#4e341f", sh: "#34200f", out: "#241408" };

function logWall(shift) {
  const c = cell();
  fill(c, LOG.base);
  for (const y of [0, 8]) {
    rect(c, 0, y, C, 1, LOG.hi);
    rect(c, 0, y + 6, C, 1, LOG.sh);
    rect(c, 0, y + 7, C, 1, LOG.out);
    px(c, (4 + shift) % C, y + 3, LOG.sh);
    px(c, (5 + shift) % C, y + 3, LOG.sh);
    px(c, (12 + shift) % C, y + 4, LOG.sh);
  }
  return c;
}

function matCell() {
  const c = floorCell(0);
  rect(c, 1, 2, 14, 12, "#5a3a22");
  rect(c, 2, 3, 12, 10, "#a85a3a");
  for (let y = 4; y < 13; y += 2) rect(c, 3, y, 10, 1, "#d08a58");
  rect(c, 2, 3, 12, 1, "#c8a060");
  rect(c, 2, 12, 12, 1, "#7a3a24");
  return c;
}

function tableCell() {
  const c = floorCell(1);
  rect(c, 1, 14, 14, 1, "#00000040");
  rect(c, 1, 2, 14, 9, "#2a180c"); // outline
  rect(c, 2, 3, 12, 7, "#b4783c");
  rect(c, 2, 3, 12, 1, "#d09a54");
  rect(c, 2, 9, 12, 1, "#9a6030");
  rect(c, 2, 11, 12, 3, "#7a4a24"); // the front
  rect(c, 2, 11, 12, 1, "#5a3418");
  rect(c, 1, 11, 1, 4, "#2a180c");
  rect(c, 14, 11, 1, 4, "#2a180c");
  rect(c, 2, 14, 12, 1, "#2a180c");
  // a mug and a loaf
  rect(c, 4, 5, 3, 3, "#f4f0e0");
  px(c, 7, 6, "#f4f0e0");
  rect(c, 4, 5, 3, 1, "#7a4a24");
  rect(c, 9, 6, 4, 2, "#d8a050");
  rect(c, 9, 6, 4, 1, "#e8c070");
  return c;
}

function shelfCell() {
  const c = cell();
  fill(c, "#3a2412");
  rect(c, 0, 0, C, 1, "#6a4a30");
  const colors = ["#b83c3c", "#3c68b8", "#3c9a50", "#d0a030", "#8a4ab0", "#c86a2a"];
  for (const [y, h] of [[2, 5], [9, 5]]) {
    rect(c, 1, y, 14, h, "#241408"); // the back of the shelf
    let x = 2;
    let i = y;
    while (x < 14) {
      const w = 2 + ((x + i) % 2);
      rect(c, x, y + 1 + ((x + i) % 3 === 0 ? 1 : 0), w, h - 1, colors[(x + i) % colors.length]);
      rect(c, x, y + 1 + ((x + i) % 3 === 0 ? 1 : 0), 1, h - 1, "#ffffff30");
      x += w;
    }
    rect(c, 0, y + h, C, 2, "#7a5230"); // the plank under it
    rect(c, 0, y + h, C, 1, "#a07848");
  }
  return c;
}

// ---------- Landmarks.png ----------
// 0 cave mouth with its stone lip, 1 cave mouth inside, 2 dig pit, 3 spire rift, 4 waypoint (clear
// round it), 5-8 the stone step of a start room's way out for side N, S, W, E (clear round it).

const STONE = { hi: "#a29eb4", base: "#706c84", sh: "#4e4a62", out: "#24202e" };

function caveMouth(lip) {
  const c = cell();
  fill(c, "#140e1c");
  const rand = seeded(3100 + (lip ? 1 : 0));
  for (let i = 0; i < 7; i++) px(c, Math.floor(rand() * C), Math.floor(rand() * C), "#1e1628");
  for (let i = 0; i < 3; i++) px(c, Math.floor(rand() * C), Math.floor(rand() * C), "#2a2038");
  if (lip) {
    rect(c, 0, 0, C, 1, STONE.out);
    rect(c, 0, 1, C, 1, STONE.hi);
    rect(c, 0, 2, C, 2, STONE.base);
    rect(c, 0, 4, C, 1, STONE.sh);
    rect(c, 0, 5, C, 1, STONE.out);
    for (const x of [2, 7, 12]) { px(c, x, 3, STONE.sh); px(c, x + 1, 2, STONE.hi); }
    for (let x = 0; x < C; x++) if ((x + 1) % 3 === 0) px(c, x, 6, "#2e2440"); // a fringe of shadow
  }
  return c;
}

function digPit() {
  const c = cell();
  fill(c, "#c4ac7c");
  const rand = seeded(3300);
  for (let i = 0; i < 10; i++) px(c, Math.floor(rand() * C), Math.floor(rand() * C), "#b09866");
  rect(c, 0, 0, C, 1, "#dcc898");
  rect(c, 0, 0, 1, C, "#dcc898");
  rect(c, 0, 15, C, 1, "#9c8458");
  rect(c, 15, 0, 1, C, "#9c8458");
  rect(c, 1, 1, 14, 14, "#2c1e10"); // the pit
  rect(c, 2, 2, 12, 12, "#46341f");
  rect(c, 2, 2, 12, 1, "#5e472a");
  rect(c, 2, 2, 1, 12, "#5e472a");
  // a skull and a bone
  rect(c, 5, 4, 6, 5, "#ece6d2");
  rect(c, 6, 3, 4, 1, "#ece6d2");
  rect(c, 6, 9, 4, 2, "#d4ccb4");
  rect(c, 5, 8, 6, 1, "#bcb49c");
  rect(c, 6, 6, 2, 2, "#2a1c10");
  rect(c, 9, 6, 2, 2, "#2a1c10");
  px(c, 8, 8, "#2a1c10");
  px(c, 7, 10, "#2a1c10");
  px(c, 9, 10, "#2a1c10");
  rect(c, 3, 12, 5, 1, "#d4ccb4");
  px(c, 3, 11, "#d4ccb4");
  px(c, 3, 13, "#d4ccb4");
  px(c, 8, 12, "#d4ccb4");
  px(c, 8, 13, "#d4ccb4");
  return c;
}

function spireRift() {
  const c = cell();
  fill(c, "#4a4468");
  rect(c, 0, 0, C, 1, "#6e6894");
  rect(c, 0, 0, 1, C, "#6e6894");
  rect(c, 0, 15, C, 1, "#2e2848");
  rect(c, 15, 0, 1, C, "#2e2848");
  rect(c, 1, 1, 14, 14, "#1e0e32");
  const diamond = (cx, cy, r, color) => {
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(y) <= r) px(c, cx + x, cy + y, color);
    }
  };
  diamond(8, 8, 7, "#3a1a5c"); // the glow
  diamond(8, 8, 6, "#6a30a8");
  diamond(8, 8, 5, "#a860e8");
  diamond(8, 8, 3, "#d8b0ff");
  diamond(8, 8, 1, "#ffffff");
  for (const [x, y] of [[3, 3], [12, 4], [4, 12], [12, 12]]) px(c, x, y, "#b878f0");
  return c;
}

function waypoint() {
  const c = cell();
  const ring = (rx, ry, color) => {
    for (let y = 0; y < C; y++) {
      for (let x = 0; x < C; x++) {
        if (((x + 0.5 - 8) / rx) ** 2 + ((y + 0.5 - 10) / ry) ** 2 <= 1) c[y][x] = color;
      }
    }
  };
  ring(7.2, 5, STONE.sh);
  ring(7, 4.6, STONE.base);
  for (let x = 2; x < 13; x++) if (c[6][x]) c[6][x] = STONE.hi;
  ring(4.8, 2.8, "#3a3648"); // the dish in the middle
  for (const [x, y] of [[2, 10], [4, 13], [8, 14], [12, 13], [14, 10]]) px(c, x, y, STONE.hi);
  // the crystal
  const crystal = [
    [8, 1], [7, 2], [8, 2], [9, 2], [6, 3], [7, 3], [8, 3], [9, 3], [10, 3],
    [6, 4], [7, 4], [8, 4], [9, 4], [10, 4], [6, 5], [7, 5], [8, 5], [9, 5], [10, 5],
    [7, 6], [8, 6], [9, 6], [7, 7], [8, 7], [9, 7], [8, 8]
  ];
  for (const [x, y] of crystal) px(c, x, y, "#5adcf0");
  for (const [x, y] of [[8, 2], [7, 3], [7, 4], [6, 4], [7, 5]]) px(c, x, y, "#d8faff");
  for (const [x, y] of [[10, 4], [10, 5], [9, 6], [9, 7], [8, 8], [9, 5]]) px(c, x, y, "#2a9cc0");
  const o = outlined(c, STONE.out);
  groundShadow(o, 8, 14, 6);
  return o;
}

function exitStep(side) {
  const c = cell();
  const slab = (x, y, w, h) => {
    rect(c, x, y, w, h, "#8a8692");
  };
  if (side === "N") {
    slab(0, 13, C, 3);
    rect(c, 0, 13, C, 1, "#a8a4b4");
    rect(c, 0, 15, C, 1, "#6a6678");
  } else if (side === "S") {
    slab(0, 0, C, 3);
    rect(c, 0, 0, C, 1, "#a8a4b4");
    rect(c, 0, 2, C, 1, "#6a6678");
  } else if (side === "W") {
    slab(13, 0, 3, C);
    rect(c, 13, 0, 1, C, "#a8a4b4");
    rect(c, 15, 0, 1, C, "#6a6678");
  } else {
    slab(0, 0, 3, C);
    rect(c, 0, 0, 1, C, "#a8a4b4");
    rect(c, 2, 0, 1, C, "#6a6678");
  }
  return c;
}

// ---------- assemble the sheets ----------

function sheet(cols, rows) {
  return emptyGrid(cols * C, rows * C);
}

function place(s, col, row, c) {
  c.forEach((line, y) => line.forEach((color, x) => { s[row * C + y][col * C + x] = color; }));
}

const existingGrass = imageToGrid(readPng(join(repoRoot, "assets", "tiles", "overworld", "Grass.png")));

const grass = sheet(4, 3);
for (let col = 0; col < 4; col++) place(grass, col, 0, cropGrid(existingGrass, col * C, 0, C, C));
["autumn", "ashen"].forEach((theme, i) => {
  for (let v = 0; v < 4; v++) place(grass, v, i + 1, grassCell(theme, v));
});

const forest = sheet(8, 3);
THEME_NAMES.forEach((theme, row) => {
  for (let v = 0; v < 4; v++) {
    place(forest, v, row, forestWall(theme, v));
    place(forest, 4 + v, row, tree(theme, v));
  }
});

const rocks = sheet(4, 1);
for (let v = 0; v < 4; v++) place(rocks, v, 0, rock(v));

const house = sheet(8, 3);
for (let i = 0; i < 8; i++) {
  place(house, i, 0, roofCell(i >= 4, (i & 2) !== 0, (i & 1) !== 0, 0));
  place(house, i, 1, roofCell(i >= 4, (i & 2) !== 0, (i & 1) !== 0, 2));
  place(house, i, 2, wallCell((i & 2) !== 0, (i & 1) !== 0, i >= 4));
}

const inside = sheet(9, 1);
for (let v = 0; v < 4; v++) place(inside, v, 0, floorCell(v));
place(inside, 4, 0, logWall(0));
place(inside, 5, 0, logWall(5));
place(inside, 6, 0, matCell());
place(inside, 7, 0, tableCell());
place(inside, 8, 0, shelfCell());

const landmarks = sheet(9, 1);
place(landmarks, 0, 0, caveMouth(true));
place(landmarks, 1, 0, caveMouth(false));
place(landmarks, 2, 0, digPit());
place(landmarks, 3, 0, spireRift());
place(landmarks, 4, 0, waypoint());
["N", "S", "W", "E"].forEach((side, i) => place(landmarks, 5 + i, 0, exitStep(side)));

const SHEETS = {
  "Grass.png": grass, "Forest.png": forest, "Rock.png": rocks, "House.png": house,
  "HouseInside.png": inside, "Landmarks.png": landmarks
};

mkdirSync(outDir, { recursive: true });
for (const [name, grid] of Object.entries(SHEETS)) writePng(join(outDir, name), gridToImage(grid));
console.log("wrote", Object.keys(SHEETS).join(", "), "to", outDir);

// ---------- a preview: every sheet over its own grass, then a small village ----------

if (previewPath) {
  const grassGrid = (theme) => {
    const row = THEME_NAMES.indexOf(theme);
    return (col) => cropGrid(grass, (col % 4) * C, row * C, C, C);
  };
  const scene = sheet(24, 14);
  const lay = (col, row, c, over = "meadow", variant = col + row) => {
    place(scene, col, row, grassGrid(over)(variant));
    compose(scene, c, col * C, row * C);
  };
  // forest edge and trees: a row per area
  THEME_NAMES.forEach((theme, row) => {
    for (let v = 0; v < 4; v++) {
      place(scene, v, row, cropGrid(forest, v * C, row * C, C, C));
      lay(4 + v, row, cropGrid(forest, (4 + v) * C, row * C, C, C), theme);
    }
    for (let v = 0; v < 4; v++) lay(9 + v, row, cropGrid(rocks, v * C, 0, C, C), theme);
  });
  // a village: a house four wide and three tall, its door, an inn interior beside it
  for (let col = 0; col < 14; col++) for (let row = 4; row < 14; row++) {
    place(scene, col, row, grassGrid("meadow")(col * 3 + row));
  }
  const pick = (g, c, r) => cropGrid(g, c * C, r * C, C, C);
  for (let hx = 0; hx < 4; hx++) {
    const left = hx === 0 ? 2 : 0;
    const right = hx === 3 ? 1 : 0;
    place(scene, 1 + hx, 5, pick(house, 4 + left + right, 0));
    place(scene, 1 + hx, 6, pick(house, left + right, 1));
    place(scene, 1 + hx, 7, pick(house, (hx % 2 === 0 ? 4 : 0) + left + right, 2));
  }
  const door = gridToImage;
  void door;
  const doorGrid = imageToGrid(readPng(join(repoRoot, "assets", "tiles", "overworld", "HouseDoor.png")));
  compose(scene, cropGrid(doorGrid, 0, 0, C, 2 * C).slice(0, C), 6 * C, 6 * C);
  // landmarks
  const lm = (i) => pick(landmarks, i, 0);
  place(scene, 8, 5, lm(0)); place(scene, 9, 5, lm(0)); place(scene, 8, 6, lm(1)); place(scene, 9, 6, lm(1));
  lay(11, 5, lm(2)); lay(12, 5, lm(3));
  lay(8, 8, lm(4)); lay(10, 8, lm(4), "autumn"); lay(12, 8, lm(4), "ashen");
  // an inside
  for (let col = 15; col < 23; col++) {
    for (let row = 4; row < 12; row++) {
      let c = pick(inside, (col * 3 + row) % 4, 0);
      if (row === 4) c = pick(inside, 4 + (col % 2), 0);
      place(scene, col, row, c);
    }
  }
  place(scene, 17, 6, pick(inside, 7, 0));
  place(scene, 18, 6, pick(inside, 7, 0));
  place(scene, 20, 5, pick(inside, 8, 0));
  place(scene, 19, 11, pick(inside, 6, 0));
  // autumn and ashen grass rows
  for (let v = 0; v < 4; v++) {
    place(scene, 15 + v, 0, pick(grass, v, 0));
    place(scene, 15 + v, 1, pick(grass, v, 1));
    place(scene, 15 + v, 2, pick(grass, v, 2));
  }
  writePng(previewPath, gridToImage(scene, 6));
  console.log("preview", previewPath);
}
