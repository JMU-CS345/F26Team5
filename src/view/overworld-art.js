// Where each piece of the overworld's tile art sits on its sheet. This file draws nothing, so
// Jasmine can load it. The sheets are in assets/tiles/overworld/ and are drawn by
// tools/make-overworld-art.mjs: change a position there and here together.
//
// Every cell is 16x16 and a position is [column, row] in cells. There is a row for each area
// (meadow, autumn, ashen) on Grass.png and Forest.png.


// The sheets loadOverworldImages loads, by the key they are kept under in overworldImages.
const OVERWORLD_SHEETS = Object.freeze({
  grass: "assets/tiles/overworld/Grass.png",
  forest: "assets/tiles/overworld/Forest.png",
  rock: "assets/tiles/overworld/Rock.png",
  house: "assets/tiles/overworld/House.png",
  houseInside: "assets/tiles/overworld/HouseInside.png",
  landmarks: "assets/tiles/overworld/Landmarks.png",
  houseDoor: "assets/tiles/overworld/HouseDoor.png" // two whole 16x32 doors: closed, then ajar
});

const OVERWORLD_ART_CELL = 16;
const OVERWORLD_ART_THEMES = Object.freeze(["meadow", "autumn", "ashen"]);
const OVERWORLD_VARIANTS = 4; // grass, forest edge, trees, rocks and floor boards each come in 4

// The row of Grass.png and Forest.png for an area. An unknown area uses the meadow.
function overworldThemeRow(theme) {
  const row = OVERWORLD_ART_THEMES.indexOf(theme);
  return row < 0 ? 0 : row;
}

function overworldGrassCell(theme, variant) {
  return [variant % OVERWORLD_VARIANTS, overworldThemeRow(theme)];
}

// The dense canopy at the edge of the map.
function overworldForestCell(theme, variant) {
  return [variant % OVERWORLD_VARIANTS, overworldThemeRow(theme)];
}

// A single tree, clear round it so the grass shows.
function overworldTreeCell(theme, variant) {
  return [OVERWORLD_VARIANTS + (variant % OVERWORLD_VARIANTS), overworldThemeRow(theme)];
}

// A boulder (Rock.png), clear round it. These stand in for trees near a dungeon entrance.
function overworldRockCell(variant) {
  return [variant % OVERWORLD_VARIANTS, 0];
}

// A roof tile on House.png. The sheet has all eight ways a roof tile can meet its neighbours:
// noAbove (no roof tile above it, so it is the ridge), noLeft and noRight (the end of the roof).
// rowShift is 0 or 1 and moves the shingles along, so rows of roof do not line up.
function overworldRoofCell(noAbove, noLeft, noRight, rowShift) {
  const index = (noAbove ? 4 : 0) + (noLeft ? 2 : 0) + (noRight ? 1 : 0);
  return [index, rowShift % 2];
}

// A front wall tile on House.png, below the roof: leftEnd and rightEnd are the edges of the
// building, windowed puts a window in it.
function overworldWallCell(leftEnd, rightEnd, windowed) {
  return [(windowed ? 4 : 0) + (leftEnd ? 2 : 0) + (rightEnd ? 1 : 0), 2];
}

// The inside of a house (HouseInside.png).
function overworldFloorCell(variant) {
  return [variant % OVERWORLD_VARIANTS, 0];
}

function overworldLogWallCell(rowShift) {
  return [4 + (rowShift % 2), 0];
}

const OVERWORLD_HOUSE_MAT = Object.freeze([6, 0]);
const OVERWORLD_HOUSE_FURNITURE = Object.freeze([[7, 0], [8, 0]]); // a table, a bookshelf

// Landmarks.png.
const OVERWORLD_LANDMARKS = Object.freeze({
  caveLip: [0, 0], // the dark mouth of a cave with a stone lip: the top row of an entrance
  cave: [1, 0], // the rest of it
  digPit: [2, 0],
  spireRift: [3, 0],
  waypoint: [4, 0], // clear round it, drawn over grass
  exitStep: Object.freeze({ N: [5, 0], S: [6, 0], W: [7, 0], E: [8, 0] }) // clear round it
});

// The sheet a position is on and where its top left pixel is, for g.image().
function overworldCellRect(cell) {
  return { sx: cell[0] * OVERWORLD_ART_CELL, sy: cell[1] * OVERWORLD_ART_CELL,
    size: OVERWORLD_ART_CELL };
}
