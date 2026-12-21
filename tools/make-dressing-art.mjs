// Draws the dungeon dressing, pixel by pixel, in the look docs/art-style.md asks for: a 1 px dark
// outline, four tones per material (highlight, base, shadow, outline), light from the top left.
// The game never runs this; it only loads the PNG it writes.
//
//   node tools/make-dressing-art.mjs                 writes assets/object/Dressing.png
//   node tools/make-dressing-art.mjs <dir> [sheet]   writes to <dir>, and a 6x preview to [sheet]
//
// Where each piece sits is listed in src/view/dressing-art.js, which the game reads. Change a piece
// here and rerun; change a position in both.
//
// Sheet layout (16x16 cells unless noted):
//   row 0  barrel, powder keg, shrine pedestal
//   row 1  trap plate idle, warn (spikes), warn (fire), spikes active, fire active x2
//   row 2  crystals: fury, swiftness, renewal, used
//   row 3  torch flicker frames, 4 each for the mossy, crypt and ember areas (rows 3, 4, 5)
//   row 6+ floor decals on 12x12 cells, 8 to a row
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { blank, writePng, emptyGrid, hexToRgb, rgbToHex } from "./lib/pixel.mjs";

// "#rrggbb" or "#rrggbbaa" as [r, g, b, a]. The shared kit's gridToImage drops alpha, and the
// sheet's ground shadows are part clear, so this script has its own.
function hexToRgba(hex) {
  return [...hexToRgb(hex), hex.length >= 9 ? parseInt(hex.slice(7, 9), 16) : 255];
}

function gridToImage(grid, scale = 1) {
  const height = grid.length * scale;
  const width = grid[0].length * scale;
  const image = blank(width, height);
  grid.forEach((row, y) => row.forEach((color, x) => {
    if (!color) return;
    const rgba = hexToRgba(color);
    for (let dy = 0; dy < scale; dy++) {
      for (let dx = 0; dx < scale; dx++) {
        image.pixels.set(rgba, ((y * scale + dy) * width + x * scale + dx) * 4);
      }
    }
  }));
  return image;
}

// Draws `part` onto `grid` at (x, y); a part clear pixel ("#rrggbbaa") mixes with what is under it.
function compose(grid, part, x, y) {
  part.forEach((row, dy) => row.forEach((color, dx) => {
    if (!color || !grid[y + dy] || x + dx < 0 || x + dx >= grid[y + dy].length) return;
    const under = grid[y + dy][x + dx];
    const [r, g, b, a] = hexToRgba(color);
    if (a === 255 || !under) {
      grid[y + dy][x + dx] = color;
      return;
    }
    const [ur, ug, ub] = hexToRgb(under);
    const mix = (top, low) => Math.round((top * a + low * (255 - a)) / 255);
    grid[y + dy][x + dx] = rgbToHex([mix(r, ur), mix(g, ug), mix(b, ub)]);
  }));
}

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const outDir = process.argv[2] || join(repoRoot, "assets", "object");
const previewPath = process.argv[3];

// A sprite drawn as rows of characters. Each character is a color in `legend`; "." is clear.
function draw(rows, legend, size) {
  const w = size[0];
  const h = size[1];
  if (rows.length !== h) throw new Error("expected " + h + " rows, got " + rows.length + ": " + rows[0]);
  return rows.map((row, y) => {
    if (row.length !== w) throw new Error("row " + y + " is " + row.length + " wide, want " + w + ": " + row);
    return [...row].map((ch) => {
      if (ch === ".") return null;
      if (!(ch in legend)) throw new Error("no color for '" + ch + "'");
      return legend[ch];
    });
  });
}
const S16 = [16, 16];
const S12 = [12, 12];

// ---------- barrel and powder keg ----------

const WOOD = {
  o: "#2a1a0e", h: "#b88050", b: "#8c5c32", s: "#5e3a20",
  g: "#a6a6b4", G: "#6c6c7a", d: "#40404c", l: "#00000040"
};
const BARREL = draw([
  "................",
  "....oooooooo....",
  "...ohhhhhhhho...",
  "..ohhbbbbbbbbo..",
  "..ohbbbbbbbbso..",
  "..ogggggggggGo..",
  "..ohhbbbbbbbso..",
  "..ohbbbbbbbbso..",
  "..ohbbbbbbbbso..",
  "..ohbbbbbbbbso..",
  "..ogggggggGGGo..",
  "..ohbbbbbbbsso..",
  "..ohbbbbbbbsso..",
  "...osssssssso...",
  "....oooooooo....",
  "...llllllllll..."
], WOOD, S16);

const KEG_LEGEND = {
  o: "#2a0c0c", h: "#e0604c", b: "#b43a30", s: "#7a2220",
  k: "#1c1a1e", K: "#34323a", y: "#ffe27a", Y: "#ff9a30", w: "#cfc4a8", l: "#00000040"
};
const KEG = draw([
  "................",
  "......y.........",
  ".....Yo.oooo....",
  "....ooooKKko....",
  "...ohhhhbbbso...",
  "..ohhbbbbbbbso..",
  "..okkkkkkkkkko..",
  "..oKKKKKKKKKko..",
  "..ohbbbwwbbbso..",
  "..ohbbwoowbbso..",
  "..ohbbbwwbbbso..",
  "..okkkkkkkkkko..",
  "..oKKKKKKKKKko..",
  "...ossssssso....",
  "....oooooooo....",
  "...llllllllll..."
], KEG_LEGEND, S16);

// ---------- shrine pedestal and crystals ----------

const STONE = { o: "#1c1c26", h: "#a4a2b0", b: "#7a7886", s: "#545262", l: "#00000040", r: "#c8c6d2" };
const PEDESTAL = draw([
  "................",
  "................",
  "................",
  "................",
  "................",
  "...oooooooooo...",
  "...orrrrrrrro...",
  "...ohhhhhhhbo...",
  "...osssssssso...",
  "....ohhbbbso....",
  "....ohbrbbso....",
  "....ohrrrbso....",
  "....ohbrbbso....",
  "...ohhhbbbbso...",
  "...oooooooooo...",
  "..llllllllllll.."
], STONE, S16);

function crystal(hi, base, sh, out, shine) {
  const L = { o: out, h: hi, b: base, s: sh, w: shine };
  return draw([
    "................",
    "................",
    "................",
    "................",
    ".......oo.......",
    "......ohho......",
    ".....ohwhbo.....",
    "....ohhhbbbo....",
    "....ohhbbbso....",
    "....ohbbbbso....",
    ".....obbbso.....",
    "......obso......",
    ".......oo.......",
    "................",
    "................",
    "................"
  ], L, S16);
}
const CRYSTALS = [
  crystal("#ffb09a", "#ff5a3c", "#b02a20", "#4a0e0c", "#ffffff"), // fury
  crystal("#b4f0ff", "#5adcff", "#2a8cc0", "#0c2e48", "#ffffff"), // swiftness
  crystal("#c4ffc8", "#78ff8c", "#34a84a", "#0c3a1a", "#ffffff"), // renewal
  crystal("#a8a8b0", "#808088", "#585860", "#26262c", "#c4c4cc") // used
];

// ---------- traps ----------

const PLATE = { o: "#1a1618", h: "#7c7474", b: "#5e5858", s: "#443e40", p: "#14101a", P: "#2c262a" };
const PLATE_ROWS = [
  "................",
  ".oooooooooooooo.",
  ".ohhhhhhhhhhhbo.",
  ".ohbbbbbbbbbbso.",
  ".ohbppbbbbppbso.",
  ".ohbppbbbbppbso.",
  ".ohbbbbbbbbbbso.",
  ".ohbbbbbbbbbbso.",
  ".ohbbbbbbbbbbso.",
  ".ohbppbbbbppbso.",
  ".ohbppbbbbppbso.",
  ".ohbbbbbbbbbbso.",
  ".ohbbbbbbbbbsso.",
  ".osssssssssssso.",
  ".oooooooooooooo.",
  "................"
];
const HOLES = [[4, 4], [10, 4], [4, 9], [10, 9]];

function plate() {
  return draw(PLATE_ROWS, PLATE, S16);
}
function holes(g, color, color2) {
  for (const [x, y] of HOLES) {
    g[y][x] = color;
    g[y][x + 1] = color;
    g[y + 1][x] = color2 || color;
    g[y + 1][x + 1] = color2 || color;
  }
  return g;
}
function spike(g, x, y, up) {
  // a spike on a 2 px wide hole: tip up to `up` pixels above the hole top
  const tones = ["#ffffff", "#e6e6f0", "#b4b4c4"];
  for (let i = 0; i < up; i++) {
    g[y - i][x] = tones[i === up - 1 ? 0 : 1];
    g[y - i][x + 1] = tones[2];
  }
  g[y - up][x + 1] = null;
  g[y - up][x] = "#ffffff";
  g[y + 1][x] = "#8c8c9c";
  g[y + 1][x + 1] = "#6c6c7c";
}

const TRAP_IDLE = plate();
// warn tiles hold only the glowing holes: the game draws them over the idle tile, pulsing
const TRAP_WARN_SPIKES = holes(emptyGrid(16, 16), "#e8e8f4", "#9c9cb0");
const TRAP_WARN_FIRE = holes(emptyGrid(16, 16), "#ff9a30", "#d8501c");
const TRAP_SPIKES = (() => {
  const g = plate();
  for (const [x, y] of HOLES) spike(g, x, y + 1, 3);
  return g;
})();
function fireTile(frame) {
  const g = plate();
  const flames = [
    // [x, topY, width] flame tongues, two frames
    [[2, 3, 3], [6, 1, 3], [10, 3, 3], [12, 5, 2]],
    [[2, 5, 3], [6, 3, 3], [9, 1, 3], [12, 4, 2]]
  ][frame];
  for (const [x, top, w] of flames) {
    for (let y = top; y < 14; y++) {
      for (let dx = 0; dx < w; dx++) {
        if (y === top && dx !== 1) continue; // the tongue tapers to a point
        const tip = y < top + 3;
        g[y][x + dx] = tip ? "#ffd04a" : dx === 0 ? "#ff9a30" : "#e8541c";
        if (y > 9 && dx === 1) g[y][x + dx] = "#ffe98a";
      }
    }
  }
  return g;
}
const TRAP_FIRE = [fireTile(0), fireTile(1)];

// ---------- torches ----------

const FLAMES = [
  { out: "#5a2a08", hi: "#ffe9a0", mid: "#ffb040", lo: "#e0661c" },
  { out: "#12285a", hi: "#e4f4ff", mid: "#8cc4ff", lo: "#4a78e0" },
  { out: "#5a1408", hi: "#ffd890", mid: "#ff8c3c", lo: "#d83c14" }
];
const FLAME_SHAPES = [
  ["..l...", "..lm..", ".llmm.", ".lmhml", "llmhhl", "lmhhhl", ".lmhl.", "..ll.."],
  ["...l..", "..ll..", "..lml.", ".lmmml", ".lmhml", "lmhhhl", ".lmhhl", "..lll."],
  ["......", "......", "..l...", ".llm..", ".lmml.", "lmhhml", "lmhhhl", ".lllll"],
  [".l....", ".ll...", ".lml..", "lmmml.", "lmhml.", "lmhhhl", ".lhhml", "..lll."]
];
function torch(colors, frame) {
  const g = emptyGrid(16, 16);
  const stick = { o: "#1c1208", h: "#8c5c34", b: "#6a4222", s: "#46281a", i: "#9a9aaa", I: "#5c5c6a" };
  const body = draw([
    "....oiiiiiIo....",
    ".....oIIIIo.....",
    ".....ohbbso.....",
    ".....ohbbso.....",
    ".....ohbbso.....",
    ".....ohbbso.....",
    ".....osssso.....",
    ".....oooooo....."
  ], stick, [16, 8]);
  compose(g, body, 0, 8);
  const flameColors = { l: colors.lo, m: colors.mid, h: colors.hi };
  FLAME_SHAPES[frame].forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== ".") g[1 + y][5 + x] = flameColors[ch];
  }));
  return g;
}
const TORCHES = FLAMES.map((colors) => [0, 1, 2, 3].map((f) => torch(colors, f)));

// ---------- decals on 12x12 cells ----------

const D = {
  mG: "#2e5a28", mg: "#4a8238", mh: "#78b050",
  rO: "#2a1a0e", rb: "#5e4228", rh: "#8c6640",
  cO: "#0e0e14", cb: "#262630",
  pO: "#3a3832", pb: "#6e6a62", ph: "#a4a094",
  wO: "#1c2a4a", wb: "#3a64a8", wh: "#9ccaf0", wd: "#2c4c88",
  bO: "#6a644e", bb: "#d8d2b8", bh: "#f4f0de",
  sb: "#e0e0ec", sh: "#a8a8bc",
  zO: "#0a0808", zb: "#1a1414", zh: "#30201c",
  aO: "#3c3834", ab: "#7a746e", ah: "#aaa49c",
  eb: "#2a1a18", eh: "#4a2c24"
};
const DECALS = {
  moss: null, // built below, from a blob mask
  roots: draw([
    "............",
    ".O..........",
    ".bO.........",
    "..bO........",
    "...bOO......",
    "....bhbOO...",
    ".....Ob.hbO.",
    "......bO..bO",
    "......hbO...",
    ".......bO...",
    ".......Ob...",
    "............"
  ].map((r) => r.replace(/O/g, "r")), { r: D.rO, b: D.rb, h: D.rh }, S12),
  crack: draw([
    "............",
    "............",
    "..cc........",
    "...cbc......",
    "....ccc.....",
    ".....cbcc...",
    "......ccbc..",
    ".......cc.c.",
    "........c...",
    "............",
    "............",
    "............"
  ], { c: D.cO, b: D.cb }, S12),
  pebbles: draw([
    "............",
    "............",
    "..ooo.......",
    ".ohhbo......",
    ".obbbo..oo..",
    "..ooo..ohbo.",
    "........oo..",
    "....oo......",
    "...ohbo.....",
    "....oo......",
    "............",
    "............"
  ], { o: D.pO, h: D.ph, b: D.pb }, S12),
  puddle: draw([
    "............",
    "............",
    "...oooooo...",
    "..oddbbbbo..",
    ".odbbhhbbdo.",
    ".obbbbbbbbo.",
    ".odbbbbbbdo.",
    "..oddbbddo..",
    "...oooooo...",
    "............",
    "............",
    "............"
  ], { o: D.wO, d: D.wd, b: D.wb, h: D.wh }, S12),
  bones: draw([
    "............",
    "............",
    "..oo....oo..",
    ".ohho..ohho.",
    ".ohbboohbbo.",
    "..oobbbbboo.",
    "....obbhbo..",
    "..oobbooboo.",
    ".ohbbo..obbo",
    ".ohho....ooo",
    "..oo........",
    "............"
  ], { o: D.bO, b: D.bb, h: D.bh }, S12),
  cobweb: draw([
    "s...s..s...s",
    ".s..s..s..s.",
    "..s.s.hs.s..",
    "...ssshsss..",
    "s.sshsshss.s",
    "ssshssssshss",
    ".sshsssshss.",
    "...sshssss..",
    "..s.sssh.s..",
    ".s..s.s..s..",
    "s...s..s..s.",
    "............"
  ], { s: D.sh, h: D.sb }, S12),
  scorch: draw([
    "............",
    "............",
    "....oooo....",
    "..oobbbboo..",
    ".obbbhbbbbo.",
    ".obbbbbbbbbo",
    ".obbhbbbbbo.",
    "..obbbbbboo.",
    "...oobbooo..",
    ".....oo.....",
    "............",
    "............"
  ], { o: D.zO, b: D.zb, h: D.zh }, S12),
  ash: draw([
    "............",
    "............",
    "..o...o.....",
    ".oao.oao....",
    "..o..haoo...",
    "......oo.o..",
    "..oo....oao.",
    ".oaho....o..",
    "..oo....o...",
    "........aho.",
    ".........o..",
    "............"
  ], { o: D.aO, a: D.ab, h: D.ah }, S12),
  ember: draw([
    "............",
    "............",
    "...oooooo...",
    "..oeehheeo..",
    ".oeehheeeeo.",
    ".oeeeeeheeo.",
    "..oeeeeeeo..",
    "...oooooo...",
    "............",
    "............",
    "............",
    "............"
  ], { o: D.zO, e: D.eb, h: D.eh }, S12)
};
// moss is easier to read as a mask shaded by position than as hand-spaced rows
DECALS.moss = (() => {
  const g = emptyGrid(12, 12);
  const blob = [
    "............",
    "....mmm.....",
    "..mmmmmmm...",
    ".mmmmmmmmm..",
    ".mmmmmmmmmm.",
    ".mmmmmmmmm..",
    "..mmmmmmmm..",
    "...mmmmm....",
    "....mm......",
    "............",
    "............",
    "............"
  ];
  blob.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== "m") return;
    const lit = (x + y) < 8;
    const edge = blob[y + 1][x] !== "m" || blob[y][x + 1] !== "m";
    g[y][x] = edge && !lit ? D.mG : lit ? D.mh : D.mg;
  }));
  for (const [x, y] of [[4, 3], [6, 5], [3, 5], [7, 3]]) g[y][x] = D.mG;
  for (const [x, y] of [[3, 2], [5, 2]]) g[y][x] = D.mh;
  return g;
})();
const DECAL_ORDER = ["moss", "roots", "crack", "pebbles", "puddle", "bones", "cobweb", "scorch", "ash", "ember"];

// ---------- assemble the sheet ----------

const SHEET_W = 8 * 16;
const sheet = emptyGrid(SHEET_W, 6 * 16 + 2 * 12);
function put(col, row, cell) {
  compose(sheet, cell, col * 16, row * 16);
}
put(0, 0, BARREL);
put(1, 0, KEG);
put(2, 0, PEDESTAL);
[TRAP_IDLE, TRAP_WARN_SPIKES, TRAP_WARN_FIRE, TRAP_SPIKES, TRAP_FIRE[0], TRAP_FIRE[1]]
  .forEach((c, i) => put(i, 1, c));
CRYSTALS.forEach((c, i) => put(i, 2, c));
TORCHES.forEach((frames, a) => frames.forEach((c, f) => put(f, 3 + a, c)));
DECAL_ORDER.forEach((name, i) => compose(sheet, DECALS[name], (i % 8) * 12, 96 + Math.floor(i / 8) * 12));

mkdirSync(outDir, { recursive: true });
writePng(join(outDir, "Dressing.png"), gridToImage(sheet));
console.log("wrote", join(outDir, "Dressing.png"));

// ---------- a preview: the sheet on a dungeon floor, then a small room ----------

if (previewPath) {
  const FLOOR = "#3a3646";
  const FLOOR2 = "#34303f";
  const W = SHEET_W + 16 * 8;
  const scene = Array.from({ length: sheet.length + 56 }, (_, y) =>
    Array.from({ length: W }, (_, x) => (((x >> 4) + (y >> 4)) % 2 ? FLOOR : FLOOR2)));
  compose(scene, sheet, 0, 0);
  // a room strip: barrels, a trap strip going off, a shrine, torches, decals
  const oy = sheet.length - 4;
  const at = (cell, x, y) => compose(scene, cell, x, y);
  for (let i = 0; i < 6; i++) at(TRAP_IDLE, 4 + i * 16, oy);
  at(TRAP_SPIKES, 4 + 6 * 16, oy);
  at(BARREL, 4, oy + 18);
  at(KEG, 20, oy + 18);
  at(PEDESTAL, 60, oy + 18);
  at(CRYSTALS[1], 60, oy + 18 - 3);
  at(TORCHES[0][1], 100, oy + 18);
  at(TORCHES[1][2], 116, oy + 18);
  at(TRAP_FIRE[0], 140, oy + 18);
  writePng(previewPath, gridToImage(scene, 6));
  console.log("preview", previewPath);
}
