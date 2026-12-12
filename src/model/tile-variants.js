// Works out which wall sprite a wall tile needs from its neighbors.
// No p5 drawing calls, so Jasmine can test it without a canvas.

// True when the neighbor at offset (dc, dr) is open, meaning not part of a wall.
// Outside the room counts as wall.
function isOpenAt(room, col, row, dc, dr) {
  return !TILE_PROPERTIES[room.getTile(col + dc, row + dr)].partOfWall;
}

// Returns a variant name for the wall tile at (col, row):
//   "open-n", "open-e", "open-s", "open-w"       floor on one side (a straight wall)
//   "open-nw", "open-ne", "open-sw", "open-se"   floor on two sides (a corner sticking out)
//   "diag-nw", "diag-ne", "diag-sw", "diag-se"   floor only diagonally (the corner of a room)
//   "solid"                                      no floor around it (ceiling)
function getWallVariant(room, col, row) {
  const n = isOpenAt(room, col, row, 0, -1);
  const s = isOpenAt(room, col, row, 0, 1);
  const e = isOpenAt(room, col, row, 1, 0);
  const w = isOpenAt(room, col, row, -1, 0);

  if (n && w) return "open-nw";
  if (n && e) return "open-ne";
  if (s && w) return "open-sw";
  if (s && e) return "open-se";
  if (n) return "open-n";
  if (s) return "open-s";
  if (e) return "open-e";
  if (w) return "open-w";

  if (isOpenAt(room, col, row, 1, 1)) return "diag-se";
  if (isOpenAt(room, col, row, -1, 1)) return "diag-sw";
  if (isOpenAt(room, col, row, 1, -1)) return "diag-ne";
  if (isOpenAt(room, col, row, -1, -1)) return "diag-nw";
  return "solid";
}

// Which pit sprite a pit tile needs, from whether there is pit above and below it. Pit art has
// a lip on the top edge and on the bottom edge. Returns a column on DungeonPit.png:
//   0 pit above and below (all void)   1 lip on top   2 lip on the bottom   3 lip on both
function getPitVariant(room, col, row) {
  const lipTop = room.getTile(col, row - 1) !== TILE.PIT;
  const lipBottom = room.getTile(col, row + 1) !== TILE.PIT;
  return (lipTop ? 1 : 0) + (lipBottom ? 2 : 0);
}

// Which piece of a door a door tile is: { side: "N", "S", "E" or "W", closed: true or false,
// index: 0 or 1 }. A door is two tiles. Index 0 is the left tile of a north or south door and the
// top tile of an east or west door, and index 1 is the other one. Returns null if the tile is not
// a door that leads somewhere (the view then falls back to a plain color).
function getDoorPiece(room, col, row) {
  const type = room.getTile(col, row);
  if (type !== TILE.DOOR_OPEN && type !== TILE.DOOR_CLOSED) {
    return null;
  }
  const onTile = (e) => e.tiles.some((t) => t.col === col && t.row === row);
  const exit = room.exits.find(onTile) || (room.onwardDoor && onTile(room.onwardDoor) ? room.onwardDoor : null);
  if (!exit) {
    return null;
  }
  const stacked = exit.side === "E" || exit.side === "W"; // these doors run up and down
  const position = (t) => (stacked ? t.row : t.col);
  const here = exit.tiles.find((t) => t.col === col && t.row === row);
  const index = position(here) === Math.min(...exit.tiles.map(position)) ? 0 : 1;
  return { side: exit.side, closed: type === TILE.DOOR_CLOSED, index };
}

// --- Cave tiles (cave-generator.js; art on the Cave*.png sheets) ---

// A number from 0 up that looks random but is always the same for the same tile, so a cave's
// floor and stalagmites look the same every time the room is drawn.
function tileHash(col, row) {
  let h = Math.imul(col + 1, 73856093) ^ Math.imul(row + 1, 19349663);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

const CAVE_FLOOR_VARIANTS = 5; // CaveFloor.png: one plain tile and four with specks of ore

// Which of the 5 cave floor tiles (a column on CaveFloor.png) a floor tile gets. Half of them are
// the plain one, so the specks stay a surprise.
function getCaveFloorVariant(col, row) {
  const roll = tileHash(col, row) % 8;
  return roll < 4 ? 0 : roll - 3;
}

const CAVE_STALAGMITE_VARIANTS = 4; // CaveInteriorWall.png: four stalagmites, each 1 tile wide, 2 tall

// A stalagmite is 2 tiles tall in the art, but only its foot is solid: an interior wall tile (x)
// in a cave is drawn as the foot (the bottom row of the sheet), and the tip (the top row) is drawn
// over the walkable floor tile above it, in front of whoever stands there.
// Which of the 4 stalagmites (a column on CaveInteriorWall.png) the interior wall tile at
// (col, row) is.
function getCaveStalagmiteVariant(col, row) {
  return tileHash(col, row) % CAVE_STALAGMITE_VARIANTS;
}

// Every stalagmite tip in a cave room, as { col, row, variant }, where (col, row) is the tile the
// tip is drawn on: the one above the foot. Tips are a layer over the tile layout, so whatever is
// on that tile (floor, a barrel or keg, a pit, even the foot of another stalagmite) is still there
// and the tip is drawn over it, as the stalagmite stands in front. Only a wall or a door above a
// foot leaves it without a tip. The list is in order from the top row down, so the tip of a
// stalagmite lower down (nearer) is drawn over one behind it.
function getCaveStalagmiteTips(room) {
  const tips = [];
  for (let row = 1; row < room.rows; row++) {
    for (let col = 0; col < room.cols; col++) {
      if (room.getTile(col, row) !== TILE.INTERIOR_WALL) {
        continue;
      }
      if (!TILE_PROPERTIES[room.getTile(col, row - 1)].partOfWall) {
        tips.push({ col, row: row - 1, variant: getCaveStalagmiteVariant(col, row) });
      }
    }
  }
  return tips;
}
