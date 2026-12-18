// Draws the party HUD and effect art, pixel by pixel, in the look docs/art-style.md asks for: a 1 px
// dark outline, four tones per material (highlight, base, shadow, outline), light from the top
// left. The game never runs this; it only loads the PNGs it writes.
//
//   node tools/make-ui-art.mjs                 writes ui/ and effects/ under assets/
//   node tools/make-ui-art.mjs <dir> [sheet]   writes them under <dir>, and a 6x preview to [sheet]
//
// Files: ui/elements.png (the four element icons at 16 px and 8 px), ui/hud.png (9-slice frames for
// the party card and the hotbar slot) and effects/particles.png (flame tongues, ice shards, sparks,
// glows, water drops and foam). Where each piece sits is listed in src/view/ui-art.js, which the
// game reads: change a position there and here together.
import { mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gridToImage, writePng, emptyGrid, outlined, paste } from "./lib/pixel.mjs";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const outDir = process.argv[2] || join(repoRoot, "assets");
const previewPath = process.argv[3];

// ---------- colors: four tones and an outline for each material ----------

const FIRE = { ol: "#4a1208", dk: "#c0300a", base: "#f26a12", hi: "#ffb62e", core: "#fff1a0" };
const ICE = { ol: "#143a6c", dk: "#3c82d0", base: "#82d0f4", hi: "#dcf6ff", core: "#ffffff" };
const BOLT = { ol: "#2c1c6c", dk: "#7450fc", base: "#f8d800", hi: "#fff49a", core: "#ffffff" };
const WATER = { ol: "#0e2e74", dk: "#1c4cc8", base: "#3e90f2", hi: "#9adcff", core: "#ffffff" };

// ---------- a tiny drawing kit ----------

function px(g, x, y, color) {
  if (y >= 0 && y < g.length && x >= 0 && x < g[0].length) g[y][x] = color;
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

// Fills a size x size grid from color(u, v), where (u, v) is the pixel's centre in a 16 x 16 design
// space (so one design makes the 16 px and the 8 px icon). Returns null for no pixel.
function shape(size, color) {
  const g = emptyGrid(size, size);
  const k = 16 / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) g[y][x] = color((x + 0.5) * k, (y + 0.5) * k, x, y) || null;
  }
  return g;
}

const inEllipse = (u, v, [cx, cy, rx, ry]) => ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 <= 1;

function inPolygon(u, v, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if ((yi > v) !== (yj > v) && u < ((xj - xi) * (v - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// ---------- the four element icons ----------

function fireIcon(size) {
  const lobes = [[8, 10.3, 5.2, 4.7], [8.6, 6.4, 3.1, 4.6], [9.3, 4.2, 1.3, 2.6], [4.6, 8.4, 1.7, 3.2]];
  const g = shape(size, (u, v) => {
    if (!lobes.some((l) => inEllipse(u, v, l))) return null;
    const d = Math.hypot(u - 7.6, (v - 11.4) * 1.1); // the hot heart, low in the body
    const lit = -(0.6 * (u - 8) + 0.8 * (v - 9)) / 6; // the top left is lit
    if (d < 2.3) return FIRE.core;
    if (d < 4.1 && lit > -0.5) return FIRE.hi;
    if (lit < -0.45 || d > 5.6) return FIRE.dk;
    return FIRE.base;
  });
  return outlined(g, FIRE.ol);
}

// Six arms of a snow crystal, from the middle, each with a pair of side twigs.
function iceIcon(size) {
  const g = emptyGrid(size, size);
  const mid = (size - 1) / 2;
  const arm = size === 16 ? 5.6 : 2.6;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const steps = Math.round(arm * 2);
    for (let s = 0; s <= steps; s++) {
      const t = (s / steps) * arm;
      px(g, Math.round(mid + Math.cos(a) * t), Math.round(mid + Math.sin(a) * t),
        s === steps ? ICE.core : ICE.hi);
    }
    if (size === 16) {
      for (const side of [-0.9, 0.9]) {
        for (let s = 1; s <= 2; s++) {
          px(g, Math.round(mid + Math.cos(a) * 3.6 + Math.cos(a + side) * s),
            Math.round(mid + Math.sin(a) * 3.6 + Math.sin(a + side) * s), ICE.base);
        }
      }
    }
  }
  const half = size === 16 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]];
  for (const [dx, dy] of half) px(g, Math.floor(mid) + dx, Math.floor(mid) + dy, ICE.core);
  // the lit and shaded sides of the strokes
  const shaded = g.map((row, y) => row.map((c, x) => {
    if (c === ICE.hi && ((g[y + 1] && g[y + 1][x] === null) || g[y][x + 1] === null)) return ICE.base;
    return c;
  }));
  return outlined(shaded, ICE.ol);
}

function boltIcon(size) {
  const poly = [[11, 1.2], [3.6, 9], [7.4, 9], [5.2, 14.8], [12.8, 6.4], [8.8, 6.4], [12.4, 1.2]];
  const g = shape(size, (u, v) => {
    if (!inPolygon(u, v, poly)) return null;
    const left = !inPolygon(u - 1.7, v, poly);
    const right = !inPolygon(u + 1.7, v, poly);
    if (left && !right) return BOLT.hi;
    if (right) return "#d49c00";
    return BOLT.base;
  });
  return outlined(g, BOLT.ol);
}

function waveIcon(size) {
  const bands = [4.6, 10.8];
  const g = shape(size, (u, v) => {
    for (const [i, y0] of bands.entries()) {
      const centre = y0 + 1.2 * Math.sin(u * 0.7 + i * 1.6);
      const off = v - centre;
      if (Math.abs(off) <= 1.1) {
        if (off < -0.3) return WATER.hi;
        if (off > 0.5) return WATER.dk;
        return WATER.base;
      }
    }
    return null;
  });
  return outlined(g, WATER.ol);
}

const ICONS = [fireIcon, iceIcon, boltIcon, waveIcon]; // Fire, Ice, Electric, Water

function elementsSheet() {
  const sheet = emptyGrid(64, 24);
  ICONS.forEach((icon, i) => {
    paste(sheet, icon(16), i * 16, 0);
    paste(sheet, icon(8), i * 8, 16);
  });
  return sheet;
}

// ---------- 9-slice frames ----------

// A framed box, size x size, with no fill (the game fills it). `corner` is the slice width. Edge
// pixels depend only on their distance from the edge, so the middle can be stretched. Rounded
// corners; the top and left are lit, the bottom and right in shadow.
function frame(size, corner, tones, rivet) {
  const g = emptyGrid(size, size);
  const last = size - 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.min(x, y, last - x, last - y);
      if (d > 3) continue;
      const corners = [[0, 0], [last, 0], [0, last], [last, last]];
      if (corners.some(([cx, cy]) => cx === x && cy === y)) continue; // the cut corner
      if (d === 0) {
        g[y][x] = tones.ol;
      } else if (d === 1) {
        g[y][x] = x === last - 1 || y === last - 1 ? tones.dk : tones.hi;
      } else if (d === 2) {
        g[y][x] = tones.base;
      } else if (d === 3) {
        g[y][x] = tones.inner;
      }
    }
  }
  if (rivet) {
    for (const [x, y] of [[3, 3], [last - 3, 3], [3, last - 3], [last - 3, last - 3]]) {
      if (x < corner && y < corner || x >= size - corner && y < corner ||
        x < corner && y >= size - corner || x >= size - corner && y >= size - corner) {
        g[y][x] = tones.rivet;
      }
    }
  }
  return g;
}

const CARD_TONES = { ol: "#08080f", hi: "#8a90b4", dk: "#34384e", base: "#585e82", inner: "#262a40", rivet: "#c4c8e4" };
// white and grey, so the game can tint it to the member's element
const CARD_LIT_TONES = { ol: "#08080f", hi: "#ffffff", dk: "#9a9eb8", base: "#e6e8f4", inner: "#7a7e98", rivet: "#ffffff" };
const SLOT_TONES = { ol: "#2a180c", hi: "#c08a4c", dk: "#58361c", base: "#7a4e29", inner: "#42281a", rivet: "#d8a468" };
const SLOT_LIT_TONES = { ol: "#2a180c", hi: "#fff0a0", dk: "#c8962c", base: "#ffdc50", inner: "#a8742c", rivet: "#ffffff" };

function hudSheet() {
  const sheet = emptyGrid(80, 24);
  paste(sheet, frame(16, 6, CARD_TONES, true), 0, 0); // card
  paste(sheet, frame(16, 6, CARD_LIT_TONES, true), 16, 0); // card, the member who is out
  paste(sheet, frame(12, 4, SLOT_TONES, false), 32, 0); // hotbar slot
  paste(sheet, frame(12, 4, SLOT_LIT_TONES, false), 44, 0); // hotbar slot, ready or picked
  return sheet;
}

// ---------- particles: 16x16 frames, drawn pointing along +x ----------

// A flame tongue, wide at the base (left) and pointed at the tip, bent by `bend`.
function flameFrame(phase, lean) {
  const g = shape(16, (u, v) => {
    const t = u / 16;
    const hw = 5.8 * Math.pow(1 - t, 1.45) * (1 + 1.1 * t) * Math.min(1, (t + 0.14) / 0.3);
    const centre = 8 + lean * Math.sin(phase + t * 3.4) * t * 2.6;
    const r = Math.abs(v - centre) / Math.max(0.01, hw);
    if (r > 1 || hw < 0.3) return null;
    if (r < 0.28 && t < 0.62) return FIRE.core;
    if (r < 0.55 && t < 0.8) return FIRE.hi;
    if (r > 0.82 || t > 0.86) return FIRE.dk;
    return FIRE.base;
  });
  return outlined(g, FIRE.ol);
}

// A shard of ice. `kind` 0 is a kite, 1 a slim blade, 2 a broken piece.
function shardFrame(kind) {
  const shapes = [
    [[0.8, 8], [4.6, 2.6], [15, 8], [4.6, 13.4]],
    [[1.2, 8], [5.5, 4.6], [15, 8], [5.5, 11.4]],
    [[1, 6], [5, 2.8], [10.5, 4.2], [13.5, 8], [8.5, 12.8], [3.5, 13.2], [5.4, 8.4]]
  ];
  const poly = shapes[kind];
  const g = shape(16, (u, v) => {
    if (!inPolygon(u, v, poly)) return null;
    const above = inPolygon(u, v - 1.6, poly) ? 0 : 1; // within 1.6 of the top edge
    const below = inPolygon(u, v + 1.6, poly) ? 0 : 1;
    if (Math.abs(v - 8) < 1.0 && u > 3 && u < 13) return ICE.core;
    if (above) return ICE.hi;
    if (below) return ICE.dk;
    return v < 8 ? ICE.hi : ICE.base;
  });
  return outlined(g, ICE.ol);
}

// A spark: a four point star, turned by `turn`, `reach` across.
function sparkFrame(reach, turn) {
  const g = shape(16, (u, v) => {
    const dx = u - 8;
    const dy = v - 8;
    const x = dx * Math.cos(turn) + dy * Math.sin(turn);
    const y = -dx * Math.sin(turn) + dy * Math.cos(turn);
    const star = Math.pow(Math.abs(x), 0.6) + Math.pow(Math.abs(y), 0.6);
    if (star > Math.pow(reach, 0.6)) return null;
    const d = Math.hypot(dx, dy);
    if (d < 1.7) return BOLT.core;
    if (d < 3.2) return BOLT.hi;
    if (d < reach * 0.72) return BOLT.base;
    return BOLT.dk;
  });
  return outlined(g, BOLT.ol);
}

// A soft glow, dithered so it stays pixel art: rings of falling alpha.
function glowFrame(radius) {
  return shape(16, (u, v, x, y) => {
    const d = Math.hypot(u - 8, v - 8) / radius;
    const dither = (x + y) % 2 === 0;
    if (d < 0.22) return "#fffbd0";
    if (d < 0.42) return "#f8e060e0";
    if (d < 0.6) return dither ? "#e0b0ff90" : "#b890ffb0";
    if (d < 0.8) return dither ? "#7450fc60" : null;
    if (d < 1) return dither && (x + y) % 4 === 0 ? "#7450fc38" : null;
    return null;
  });
}

// A water drop, round at the back (left), pointing along +x. `kind` 0 is full, 1 small, 2 a streak.
function dropFrame(kind) {
  const bodies = [[5.8, 8, 4.3, 4.3, 14.2], [5.6, 8, 3.1, 3.1, 11.4], [4.8, 8, 3.2, 2.4, 14.8]];
  const [cx, cy, rx, ry, tip] = bodies[kind];
  const g = shape(16, (u, v) => {
    const body = inEllipse(u, v, [cx, cy, rx, ry]);
    const point = u > cx && u <= tip && Math.abs(v - cy) <= ry * (1 - (u - cx) / (tip - cx));
    if (!body && !point) return null;
    const dy = (v - cy) / ry;
    if (dy < -0.35 && u < cx + 1 && u > cx - rx * 0.7) return u < cx - 0.5 ? WATER.core : WATER.hi;
    if (dy < -0.1) return WATER.hi;
    if (dy > 0.55) return WATER.dk;
    return WATER.base;
  });
  return outlined(g, WATER.ol);
}

// A bubble of foam: a white ring with a bright dot.
function foamFrame() {
  const g = shape(16, (u, v) => {
    const d = Math.hypot(u - 8, v - 8);
    if (d > 3.7) return null;
    if (d < 1.5 && u < 8 && v < 8) return null;
    if (u < 7.4 && v < 7.4 && d > 1.6) return WATER.core;
    if (d > 2.6) return WATER.hi;
    return "#c8ecffc8";
  });
  return outlined(g, WATER.ol);
}

function particlesSheet() {
  const sheet = emptyGrid(96, 64);
  const put = (col, row, g) => paste(sheet, g, col * 16, row * 16);
  [[0, 1], [1.6, -1], [3.1, 1], [4.7, -1]].forEach(([phase, lean], i) => put(i, 0, flameFrame(phase, lean)));
  for (let i = 0; i < 3; i++) put(i, 1, shardFrame(i));
  [[7.4, 0], [6.8, 0.6], [7.4, 0.3], [4.8, 0]].forEach(([reach, turn], i) => put(i, 2, sparkFrame(reach, turn)));
  put(4, 2, glowFrame(7.6));
  put(5, 2, glowFrame(5.6));
  for (let i = 0; i < 3; i++) put(i, 3, dropFrame(i));
  put(3, 3, foamFrame());
  return sheet;
}

// ---------- write everything ----------

const elements = elementsSheet();
const hud = hudSheet();
const particles = particlesSheet();
for (const [path, grid] of [["ui/elements.png", elements], ["ui/hud.png", hud], ["effects/particles.png", particles]]) {
  const file = join(outDir, path);
  mkdirSync(dirname(file), { recursive: true });
  writePng(file, gridToImage(grid, 1));
  console.log("wrote", file);
}

// ---------- the preview: everything at 6x, as the game would show it ----------

if (previewPath) {
  const rand = seeded(7);
  void rand;
  const crop = (grid, x, y, w, h) => Array.from({ length: h }, (_, dy) => grid[y + dy].slice(x, x + w));
  const scene = emptyGrid(150, 126);
  for (let y = 0; y < scene.length; y++) {
    for (let x = 0; x < scene[0].length; x++) scene[y][x] = y < 64 ? "#14161e" : "#4c8c3c";
  }
  // icons
  ICONS.forEach((_, i) => {
    paste(scene, crop(elements, i * 16, 0, 16, 16), 4 + i * 20, 3);
    paste(scene, crop(elements, i * 8, 16, 8, 8), 8 + i * 20, 22);
  });
  // a 9-slice party card and a hotbar slot, built as the game does (corner pieces and a stretched middle)
  const nine = (src, sx, sy, s, corner, w, h, dx, dy, fillColor) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const inner = x >= corner && x < w - corner && y >= corner && y < h - corner;
      if (inner && fillColor) scene[dy + y][dx + x] = fillColor;
      const mx = x < corner ? x : x >= w - corner ? s - (w - x) : corner + ((x - corner) % (s - 2 * corner));
      const my = y < corner ? y : y >= h - corner ? s - (h - y) : corner + ((y - corner) % (s - 2 * corner));
      const c = src[sy + my][sx + mx];
      if (c) scene[dy + y][dx + x] = c;
    }
  };
  nine(hud, 0, 0, 16, 6, 54, 22, 4, 36, "#0c0c14");
  nine(hud, 16, 0, 16, 6, 54, 22, 62, 36, "#0c0c14");
  nine(hud, 32, 0, 12, 4, 20, 14, 122, 4, "#42281a");
  nine(hud, 44, 0, 12, 4, 20, 14, 122, 22, "#42281a");
  // particles on the floor
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) paste(scene, crop(particles, col * 16, row * 16, 16, 16), 4 + col * 16, 66 + row * 15);
  }
  writePng(previewPath, gridToImage(scene, 6));
  console.log("preview", previewPath);
}
