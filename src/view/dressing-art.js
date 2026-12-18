// Where each piece of the dungeon dressing sits on assets/object/Dressing.png. This file draws
// nothing, so Jasmine can load it. The sheet is drawn by tools/make-dressing-art.mjs: change a
// position there and here together.
//
// Pieces are 16x16 cells, given as [column, row] in cells, except the floor decals, which are
// 12x12 and given as pixel rectangles [x, y, width, height].
//   row 0  barrel, powder keg, shrine pedestal
//   row 1  trap plate idle, warn (spikes), warn (fire), spikes active, fire active (2 frames)
//   row 2  crystals: fury, swiftness, renewal, used
//   rows 3 to 5  torch flicker frames (4 each), one row per area: mossy, crypt, ember
//   row 6 on     decals, 12x12, 8 to a row

const DRESSING_SHEET = "assets/object/Dressing.png";
const DRESSING_CELL = 16;
const DRESSING_DECAL = 12;
const DRESSING_DECAL_TOP = 6 * DRESSING_CELL; // the pixel row where the decals start
const DRESSING_DECALS_PER_ROW = 8;
const DRESSING_TORCH_FRAMES = 4;

const DRESSING_BARREL = Object.freeze([0, 0]);
const DRESSING_KEG = Object.freeze([1, 0]);
const DRESSING_PEDESTAL = Object.freeze([2, 0]);

// The order the decals are drawn on the sheet, left to right, row by row.
const DRESSING_DECAL_KINDS = Object.freeze([
  "moss", "roots", "crack", "pebbles", "puddle", "bones", "cobweb", "scorch", "ash", "ember"
]);

const DRESSING_CRYSTALS = Object.freeze({
  fury: [0, 2], swiftness: [1, 2], renewal: [2, 2]
});
const DRESSING_CRYSTAL_USED = Object.freeze([3, 2]);

const DRESSING_TRAP = Object.freeze({
  idle: [0, 1],
  warn: Object.freeze({ spikes: [1, 1], fire: [2, 1] }), // drawn over the idle tile, pulsing
  spikes: [3, 1],
  fire: Object.freeze([[4, 1], [5, 1]])
});

// The cell of a barrel tile: TILE.KEG is the powder keg, anything else the barrel.
function dressingBarrelCell(tileType) {
  return tileType === TILE.KEG ? DRESSING_KEG : DRESSING_BARREL;
}

// What to draw for a trap tile in its phase ("idle", "warn" or "active"). Returns the cell of the
// tile under it, and for a warning the cell of the glow to draw over it (null otherwise). t is a
// frame counter; the fire flickers between its two frames with it.
function dressingTrapCells(kind, phase, t) {
  if (phase === "active") {
    if (kind === "fire") {
      return { base: DRESSING_TRAP.fire[Math.floor(t / 8) % DRESSING_TRAP.fire.length], glow: null };
    }
    return { base: DRESSING_TRAP.spikes, glow: null };
  }
  if (phase === "warn") {
    return { base: DRESSING_TRAP.idle, glow: DRESSING_TRAP.warn[kind === "fire" ? "fire" : "spikes"] };
  }
  return { base: DRESSING_TRAP.idle, glow: null };
}

// The cell of a shrine's crystal. An unknown kind gets the used (grey) crystal.
function dressingCrystalCell(kind, used) {
  if (used || !DRESSING_CRYSTALS[kind]) {
    return DRESSING_CRYSTAL_USED;
  }
  return DRESSING_CRYSTALS[kind];
}

// The row of torch frames for an area's light color (area-themes.js); the mossy row for an unknown one.
function dressingTorchRow(light) {
  const names = Object.keys(AREA_THEMES);
  const index = names.findIndex((name) => AREA_THEMES[name].light === light);
  return 3 + Math.max(index, 0);
}

// The cell of a torch's flame frame at counter t.
function dressingTorchCell(light, t) {
  const frame = Math.floor(Math.abs(t) / 7) % DRESSING_TORCH_FRAMES;
  return [frame, dressingTorchRow(light)];
}

// The pixel rectangle [x, y, width, height] of a decal kind on the sheet, or null for a kind that
// has no art.
function dressingDecalRect(kind) {
  const index = DRESSING_DECAL_KINDS.indexOf(kind);
  if (index < 0) {
    return null;
  }
  return [
    (index % DRESSING_DECALS_PER_ROW) * DRESSING_DECAL,
    DRESSING_DECAL_TOP + Math.floor(index / DRESSING_DECALS_PER_ROW) * DRESSING_DECAL,
    DRESSING_DECAL,
    DRESSING_DECAL
  ];
}
