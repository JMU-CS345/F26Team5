// How the overworld's tiles (and the inside of its houses) look. Drawing only, never changes the
// model. Every tile has art on the sheets in assets/tiles/overworld/ (loaded by
// loadOverworldImages in setup(); where each piece sits is in overworld-art.js). A tile whose
// sheet is missing or not loaded yet is drawn as a flat square of its main color, so a failed
// load shows up without the game falling over.

// Overworld tile art, loaded once in setup(). A key stays unset if its file could not be loaded.
const overworldImages = {};

async function loadOverworldImages() {
  for (const [name, path] of Object.entries(OVERWORLD_SHEETS)) {
    try {
      overworldImages[name] = await loadImageFile(path);
    } catch (err) {
      console.warn(err.message); // not fatal: flat squares are drawn instead
    }
  }
}

const OVERWORLD_GRASS_VARIANTS = OVERWORLD_VARIANTS;

const OVERWORLD_ROCK_DISTANCE = 5; // trees this close to a dungeon entrance are drawn as rock

// The flat colors drawn when art is missing, as [r, g, b]. Each area has its own grass, forest and
// canopy. An unknown area (a dungeon room's way out onto grass) uses the meadow.
const OVERWORLD_THEMES = Object.freeze({
  meadow: { grass: [88, 150, 74], forest: [28, 72, 44], canopy: [34, 100, 54] },
  autumn: { grass: [152, 130, 72], forest: [88, 42, 24], canopy: [178, 86, 32] },
  ashen: { grass: [108, 108, 116], forest: [36, 38, 50], canopy: [64, 72, 92] }
});

const OVERWORLD_FLAT = Object.freeze({
  rock: [112, 108, 120], roof: [150, 60, 50], wall: [214, 196, 160], door: [128, 84, 48],
  cave: [18, 12, 26], digPit: [70, 52, 34], rift: [70, 62, 96], waypoint: [112, 108, 120],
  floor: [168, 128, 82], logWall: [70, 46, 30], furniture: [130, 88, 52], mat: [140, 106, 66]
});

function overworldTheme(room) {
  return OVERWORLD_THEMES[room.theme] || OVERWORLD_THEMES.meadow;
}

// A number from 0 up to (but not counting) range, that is always the same for the same tile, so
// the grass looks scattered but never flickers or changes when the picture is rebuilt.
function tileNoise(col, row, range) {
  return (((col * 73856093) ^ (row * 19349663)) >>> 0) % range;
}

// True when the tile is within a few tiles of a dungeon entrance.
function isNearEntrance(room, col, row) {
  return room.entrances.some((e) => e.tiles.some((t) =>
    Math.abs(t.col - col) <= OVERWORLD_ROCK_DISTANCE && Math.abs(t.row - row) <= OVERWORLD_ROCK_DISTANCE
  ));
}

// Draws one cell of a sheet over a tile. Returns false, drawing nothing, if the sheet is not loaded.
function drawOverworldCell(g, sheet, cell, x, y, ts) {
  const image = overworldImages[sheet];
  if (!image) {
    return false;
  }
  const { sx, sy, size } = overworldCellRect(cell);
  g.image(image, x, y, ts, ts, sx, sy, size, size);
  return true;
}

function drawFlatTile(g, x, y, ts, color) {
  g.fill(...color);
  g.rect(x, y, ts, ts);
}

function drawGrass(g, x, y, ts, col, row, themeName = "meadow") {
  const cell = overworldGrassCell(themeName, tileNoise(col, row, OVERWORLD_GRASS_VARIANTS));
  if (!drawOverworldCell(g, "grass", cell, x, y, ts)) {
    drawFlatTile(g, x, y, ts, (OVERWORLD_THEMES[themeName] || OVERWORLD_THEMES.meadow).grass);
  }
}

function drawOverworldTile(g, room, col, row) {
  const ts = room.tileSize;
  const x = col * ts;
  const y = row * ts;
  const type = room.getTile(col, row);
  const theme = overworldTheme(room);

  if (type === TILE.WALL) {
    // The forest edge: dense canopy.
    const cell = overworldForestCell(room.theme, tileNoise(col, row, OVERWORLD_VARIANTS));
    if (!drawOverworldCell(g, "forest", cell, x, y, ts)) {
      drawFlatTile(g, x, y, ts, theme.forest);
    }
  } else if (type === TILE.INTERIOR_WALL) {
    // A tree, or a boulder near a dungeon entrance, standing on grass.
    drawGrass(g, x, y, ts, col, row, room.theme);
    const variant = tileNoise(row, col, OVERWORLD_VARIANTS);
    const rocky = isNearEntrance(room, col, row);
    const drawn = rocky
      ? drawOverworldCell(g, "rock", overworldRockCell(variant), x, y, ts)
      : drawOverworldCell(g, "forest", overworldTreeCell(room.theme, variant), x, y, ts);
    if (!drawn) {
      drawFlatTile(g, x, y, ts, rocky ? OVERWORLD_FLAT.rock : theme.canopy);
    }
  } else if (type === TILE.HOUSE) {
    drawHouseOutside(g, room, col, row, x, y, ts);
  } else if (type === TILE.HOUSE_DOOR) {
    drawGrass(g, x, y, ts, col, row, room.theme);
    const isDoor = (c) => room.getTile(c, row) === TILE.HOUSE_DOOR;
    if (overworldImages.houseDoor) {
      // Each tile shows the whole closed door, which is two tiles tall, so it reaches into the
      // wall above. The right-hand one is mirrored, so a pair of knobs meet in the middle.
      const mirrored = isDoor(col - 1) && !isDoor(col + 1);
      g.push();
      if (mirrored) {
        g.translate(2 * x + ts, 0);
        g.scale(-1, 1);
      }
      g.image(overworldImages.houseDoor, x, y - ts, ts, 2 * ts, 0, 0, 16, 32);
      g.pop();
      return;
    }
    drawFlatTile(g, x, y, ts, OVERWORLD_FLAT.door);
  } else if (type === TILE.DUNGEON_ENTRANCE) {
    const lip = room.getTile(col, row - 1) !== TILE.DUNGEON_ENTRANCE;
    const cell = lip ? OVERWORLD_LANDMARKS.caveLip : OVERWORLD_LANDMARKS.cave;
    if (!drawOverworldCell(g, "landmarks", cell, x, y, ts)) {
      drawFlatTile(g, x, y, ts, OVERWORLD_FLAT.cave);
    }
  } else if (type === TILE.DOMAIN_ENTRANCE) {
    if (!drawOverworldCell(g, "landmarks", OVERWORLD_LANDMARKS.digPit, x, y, ts)) {
      drawFlatTile(g, x, y, ts, OVERWORLD_FLAT.digPit);
    }
  } else if (type === TILE.SPIRE_ENTRANCE) {
    if (!drawOverworldCell(g, "landmarks", OVERWORLD_LANDMARKS.spireRift, x, y, ts)) {
      drawFlatTile(g, x, y, ts, OVERWORLD_FLAT.rift);
    }
  } else if (type === TILE.WAYPOINT) {
    drawGrass(g, x, y, ts, col, row, room.theme);
    if (!drawOverworldCell(g, "landmarks", OVERWORLD_LANDMARKS.waypoint, x, y, ts)) {
      drawFlatTile(g, x, y, ts, OVERWORLD_FLAT.waypoint);
    }
  } else {
    drawGrass(g, x, y, ts, col, row, room.theme);
  }
}

// The prompt over the waypoint while the player is close enough to use it, drawn in world space.
function drawWaypointPrompt(room, player, interactKey) {
  if (!room.isOverworld || player.isDead() || !room.isPlayerNearWaypoint(player)) {
    return;
  }
  const spot = room.getWaypointSpot();
  drawPrompt("[" + interactKey + "] Travel", spot.x, spot.y - 16);
}

// A start room's way out to the overworld: a gap in the dungeon wall that opens onto grass, with
// a stone step on the side that faces into the room. Drawn in place of the dungeon's own tile art.
function drawOverworldExitTile(g, room, col, row) {
  const ts = room.tileSize;
  const x = col * ts;
  const y = row * ts;
  drawGrass(g, x, y, ts, col, row);
  const side = room.overworldExit ? room.overworldExit.side : "S";
  drawOverworldCell(g, "landmarks", OVERWORLD_LANDMARKS.exitStep[side], x, y, ts);
}

// A house seen from outside: a roof over the upper rows, and a front wall with windows along the
// bottom row, where the door is.
function drawHouseOutside(g, room, col, row, x, y, ts) {
  const isHouse = (c, r) => room.getTile(c, r) === TILE.HOUSE;
  let cell;
  let flat;
  if (isHouse(col, row + 1)) {
    cell = overworldRoofCell(!isHouse(col, row - 1), !isHouse(col - 1, row), !isHouse(col + 1, row), row);
    flat = OVERWORLD_FLAT.roof;
  } else {
    cell = overworldWallCell(!isHouse(col - 1, row), !isHouse(col + 1, row), (col + row) % 2 === 0);
    flat = OVERWORLD_FLAT.wall;
  }
  if (!drawOverworldCell(g, "house", cell, x, y, ts)) {
    drawFlatTile(g, x, y, ts, flat);
  }
}

// The inside of a house: wooden floor and walls, furniture, and a mat at the door.
function drawHouseTile(g, room, col, row) {
  const ts = room.tileSize;
  const x = col * ts;
  const y = row * ts;
  const type = room.getTile(col, row);
  let cell;
  let flat;
  if (type === TILE.WALL) {
    cell = overworldLogWallCell(row);
    flat = OVERWORLD_FLAT.logWall;
  } else if (type === TILE.HOUSE_DOOR) {
    cell = OVERWORLD_HOUSE_MAT;
    flat = OVERWORLD_FLAT.mat;
  } else if (type === TILE.INTERIOR_WALL) {
    cell = OVERWORLD_HOUSE_FURNITURE[tileNoise(col, row, OVERWORLD_HOUSE_FURNITURE.length)];
    flat = OVERWORLD_FLAT.furniture;
  } else {
    cell = overworldFloorCell(tileNoise(col, row, OVERWORLD_VARIANTS));
    flat = OVERWORLD_FLAT.floor;
  }
  if (!drawOverworldCell(g, "houseInside", cell, x, y, ts)) {
    drawFlatTile(g, x, y, ts, flat);
  }
}
