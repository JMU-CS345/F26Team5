// Tile art, loaded once in setup().
const tileImages = {};
const caveTileImages = {};

async function loadTileImages() {
  tileImages.floor = await loadImageFile("assets/tiles/dungeon/DungeonFloor.png");
  tileImages.ceiling = await loadImageFile("assets/tiles/dungeon/DungeonCeiling.png");
  tileImages.interiorWall = await loadImageFile("assets/tiles/dungeon/DungeonInteriorWall.png");
  tileImages.walls = await loadImageFile("assets/tiles/dungeon/DungeonWalls.png");
  tileImages.pit = await loadImageFile("assets/tiles/dungeon/DungeonPit.png");
  tileImages.door = await loadImageFile("assets/tiles/dungeon/DungeonDoor.png");

  // Caves (cave-generator.js) have a tileset of their own. Its walls and pit are laid out like the
  // dungeon's, so they are drawn the same way. Its floor, interior walls and doors are different:
  // see drawCaveTile.
  caveTileImages.floor = await loadImageFile("assets/tiles/dungeon/CaveFloor.png");
  caveTileImages.ceiling = await loadImageFile("assets/tiles/dungeon/CaveCeiling.png");
  caveTileImages.interiorWall = await loadImageFile("assets/tiles/dungeon/CaveInteriorWall.png");
  caveTileImages.walls = await loadImageFile("assets/tiles/dungeon/CaveWalls.png");
  caveTileImages.pit = await loadImageFile("assets/tiles/dungeon/CavePit.png");
  caveTileImages.door = await loadImageFile("assets/tiles/dungeon/CaveDoor.png");
}

// Placeholder colors for door tiles that do not lead anywhere, so have no door art.
const TILE_COLORS = {
  [TILE.DOOR_CLOSED]: [150, 100, 50],
  [TILE.DOOR_OPEN]: [90, 60, 30]
};

function drawTile(g, room, col, row) {
  const ts = room.tileSize;
  const dx = col * ts;
  const dy = row * ts;
  const type = room.getTile(col, row);
  const art = room.isCave ? caveTileImages : tileImages;

  if (type === TILE.FLOOR) {
    drawFloorTile(g, room, art, col, row);
  } else if (type === TILE.INTERIOR_WALL) {
    if (room.isCave) {
      drawCaveStalagmite(g, room, col, row);
    } else {
      g.image(art.interiorWall, dx, dy);
    }
  } else if (type === TILE.WALL) {
    const variant = getWallVariant(room, col, row);
    if (variant === "solid") {
      g.image(art.ceiling, dx, dy);
    } else {
      const [sc, sr] = WALL_SPRITES[variant];
      g.image(art.walls, dx, dy, ts, ts, sc * ts, sr * ts, ts, ts);
    }
  } else if (type === TILE.BARREL || type === TILE.KEG) {
    drawFloorTile(g, room, art, col, row);
    drawBarrelTile(g, dx, dy, type);
  } else if (type === TILE.PIT) {
    g.image(art.pit, dx, dy, ts, ts, getPitVariant(room, col, row) * ts, 0, ts, ts);
  } else {
    const piece = getDoorPiece(room, col, row);
    if (piece) {
      // a cave's doors are always open, so its art has only the open pieces
      const [doorCol, doorRow] = room.isCave ? caveDoorArtCell(piece) : doorArtCell(piece);
      g.image(art.door, dx, dy, ts, ts, doorCol * ts, doorRow * ts, ts, ts);
    } else {
      g.fill(...TILE_COLORS[type]);
      g.rect(dx, dy, ts, ts);
    }
  }
}

// A floor tile. Cave floors come in 5 kinds, picked by getCaveFloorVariant.
function drawFloorTile(g, room, art, col, row) {
  const ts = room.tileSize;
  if (room.isCave) {
    g.image(art.floor, col * ts, row * ts, ts, ts, getCaveFloorVariant(col, row) * ts, 0, ts, ts);
  } else {
    g.image(art.floor, col * ts, row * ts);
  }
}

// One tile of a cave's interior wall: the foot of a stalagmite, on a floor tile. Only the foot is
// solid. The tip is on the tile above and is drawn by drawCaveStalagmiteTips, over whatever is on
// that tile (a barrel, a chest, an enemy), because the stalagmite stands in front of it.
function drawCaveStalagmite(g, room, col, row) {
  const ts = room.tileSize;
  drawFloorTile(g, room, caveTileImages, col, row);
  g.image(caveTileImages.interiorWall, col * ts, row * ts, ts, ts,
    getCaveStalagmiteVariant(col, row) * ts, ts, ts, ts);
}

// The tips of a cave's stalagmites, drawn over the players and enemies so that walking behind one
// goes behind its tip. Call it after them. The tips are worked out again only when a tile changes.
const stalagmiteTipCache = new Map(); // room -> { version, tips }

function drawCaveStalagmiteTips(room) {
  if (!room.isCave) {
    return;
  }
  let cached = stalagmiteTipCache.get(room);
  if (!cached || cached.version !== room.tileVersion) {
    cached = { version: room.tileVersion, tips: getCaveStalagmiteTips(room) };
    stalagmiteTipCache.set(room, cached);
  }
  const ts = room.tileSize;
  push();
  if (room.tileTint) {
    tint(...room.tileTint);
  }
  for (const { col, row, variant } of cached.tips) {
    image(caveTileImages.interiorWall, room.x + col * ts, room.y + row * ts, ts, ts, variant * ts, 0, ts, ts);
  }
  pop();
}

function buildRoomGraphic(room) {
  const g = createGraphics(room.width, room.height);
  g.noSmooth();
  g.noStroke();
  if (room.tileTint) {
    g.tint(...room.tileTint); // this dungeon's tiles are the usual art in other colors
  }
  for (let row = 0; row < room.tileGrid.length; row++) {
    for (let col = 0; col < room.tileGrid[row].length; col++) {
      if (room.isOverworld) {
        drawOverworldTile(g, room, col, row);
      } else if (room.isHouse) {
        drawHouseTile(g, room, col, row);
      } else if (room.getTile(col, row) === TILE.OVERWORLD_EXIT) {
        drawOverworldExitTile(g, room, col, row);
      } else {
        drawTile(g, room, col, row);
      }
    }
  }
  if (room.area) {
    g.noTint();
    drawFloorDressing(g, room);
  }
  return g;
}

// Draws the room, doesn't modify the room's state.
function drawRoom(room, graphic) {
  image(graphic, room.x, room.y);
  drawWallSpikes(room);
}

// Three points per spiked wall tile, standing on its inner face and pointing into the room.
function drawWallSpikes(room) {
  const ts = room.tileSize;
  push();
  stroke(40);
  strokeWeight(1);
  fill(210, 215, 225);
  for (const { side, col, row } of room.wallSpikes || []) {
    const cx = room.x + (col + 0.5) * ts;
    const cy = room.y + (row + 0.5) * ts;
    // (x, y) is measured as on the north wall, then turned to the side the tile is on
    const turn = (x, y) => ({ N: [x, y], E: [-y, x], S: [-x, -y], W: [y, -x] })[side];
    for (let i = 0; i < 3; i++) {
      const x = -ts / 2 + (i * ts) / 3;
      const points = [turn(x, ts / 2 - 3), turn(x + ts / 3, ts / 2 - 3), turn(x + ts / 6, ts / 2 + 5)];
      triangle(...points.flatMap(([dx, dy]) => [cx + dx, cy + dy]));
    }
  }
  pop();
}
