// Dresses a dungeon's rooms for their area (area-themes.js): floor decoration, wall torches,
// barrels and powder kegs, trap strips and shrines. Everything comes from the dungeon's seed, so
// the same seed dresses the same way. Nothing is put where it could block a door, an enemy, a
// chest or the path between them. Start and boss rooms only get decoration and torches.
// No p5 drawing calls, so Jasmine can test it without a canvas.
// Load after rng.js, tile-types.js, area-themes.js and dungeon-hazards.js.

const DOOR_CLEARANCE = 2; // tiles around a door's inside kept free of barrels
const TRAP_CLEARANCE = 4; // and of traps, so nobody lands on one walking in
const TORCH_SPACING = 6; // tiles between torches

// The tile under a pixel of the room.
function tileOfPixel(room, x, y) {
  const ts = room.tileSize;
  return { col: Math.floor((x - room.x) / ts), row: Math.floor((y - room.y) / ts) };
}

// The tiles anyone has to be able to reach: inside every way in or out, every enemy spawn, every
// chest and the player's spawn.
function keyTilesOf(room) {
  const tiles = [];
  for (const exit of room.exits) {
    tiles.push(...doorInsideTiles(room, exit));
  }
  for (const door of [room.overworldExit, room.onwardDoor]) {
    if (door) {
      tiles.push(...door.inside);
    }
  }
  if (room.template) {
    for (const s of room.template.spawns) {
      tiles.push({ col: s.col, row: s.row });
      for (const stop of s.patrol || []) {
        tiles.push({ col: s.col + stop.dx, row: s.row + stop.dy }); // a patrol walks these
      }
    }
    if (room.template.player) {
      tiles.push(room.template.player);
    }
  }
  for (const chest of room.chests) {
    tiles.push(tileOfPixel(room, chest.x + chest.size / 2, chest.y + chest.size / 2));
  }
  return tiles;
}

// The floor tiles just inside a door.
function doorInsideTiles(room, exit) {
  const step = { N: [0, 1], S: [0, -1], W: [1, 0], E: [-1, 0] }[exit.side];
  return exit.tiles.map((t) => ({ col: t.col + step[0], row: t.row + step[1] }));
}

// The tiles inside every way in or out, which hazards keep away from.
function entryTilesOf(room) {
  const tiles = room.exits.flatMap((exit) => doorInsideTiles(room, exit));
  for (const door of [room.overworldExit, room.onwardDoor]) {
    if (door) {
      tiles.push(...door.inside);
    }
  }
  return tiles;
}

function isWalkableTile(room, col, row) {
  const properties = TILE_PROPERTIES[room.getTile(col, row)];
  return !properties.solid && !properties.hazard;
}

// True when every key tile can still be walked to from the first one.
function keyTilesConnected(room, keyTiles) {
  const start = keyTiles.find((t) => isWalkableTile(room, t.col, t.row));
  if (!start) {
    return true;
  }
  const seen = new Set([start.col + "," + start.row]);
  const stack = [start];
  while (stack.length > 0) {
    const { col, row } = stack.pop();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const key = (col + dc) + "," + (row + dr);
      if (!seen.has(key) && isWalkableTile(room, col + dc, row + dr)) {
        seen.add(key);
        stack.push({ col: col + dc, row: row + dr });
      }
    }
  }
  return keyTiles.every((t) => seen.has(t.col + "," + t.row));
}

// Chebyshev distance in tiles from (col, row) to the nearest of tiles (Infinity for none).
function tilesAway(col, row, tiles) {
  let best = Infinity;
  for (const t of tiles) {
    best = Math.min(best, Math.max(Math.abs(t.col - col), Math.abs(t.row - row)));
  }
  return best;
}

// Every plain floor tile in the room.
function floorTilesOf(room) {
  const tiles = [];
  for (let row = 0; row < room.rows; row++) {
    for (let col = 0; col < room.cols; col++) {
      if (room.getTile(col, row) === TILE.FLOOR) {
        tiles.push({ col, row });
      }
    }
  }
  return tiles;
}

function touchesWall(room, col, row) {
  const solidAt = ([dc, dr]) => TILE_PROPERTIES[room.getTile(col + dc, row + dr)].solid;
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(solidAt);
}

function placeDecals(room, theme, rng) {
  room.decals = [];
  for (const { col, row } of floorTilesOf(room)) {
    if (rng() < theme.decalChance) {
      // where in the tile and which way round, so the view draws the same picture every time
      const kind = pick(theme.decals, rng);
      room.decals.push({ col, row, kind, dx: rng(), dy: rng(), flip: rng() < 0.5 });
    }
  }
}

// Torches go on the north wall, where they can be seen, spread out along it.
function placeTorches(room, theme, rng) {
  room.torches = [];
  const spots = [];
  for (let row = 1; row < room.rows; row++) {
    for (let col = 1; col < room.cols - 1; col++) {
      const northWall = room.getTile(col, row - 1) === TILE.WALL
        && room.getTile(col, row - 2) === TILE.WALL;
      if (northWall && room.getTile(col, row) === TILE.FLOOR) {
        spots.push({ col, row: row - 1 });
      }
    }
  }
  for (const spot of shuffled(spots, rng)) {
    if (room.torches.length >= theme.torches) {
      break;
    }
    if (tilesAway(spot.col, spot.row, room.torches) >= TORCH_SPACING) {
      room.torches.push(spot);
    }
  }
}

// Barrels and kegs stand against walls, like props pushed aside. Each is kept only if every key
// tile can still be reached with it there.
function placeBarrels(room, theme, rng, keyTiles) {
  const want = randInt(theme.barrels[0], theme.barrels[1], rng);
  const entries = entryTilesOf(room);
  const trapTiles = room.traps.flatMap((t) => t.tiles); // a room can come with its own traps
  let placed = 0;
  for (const { col, row } of shuffled(floorTilesOf(room), rng)) {
    if (placed >= want) {
      break;
    }
    if (trapTiles.some((t) => t.col === col && t.row === row)) {
      continue; // never over a trap
    }
    // 2 tiles from anything key: big enemies spawn over the tiles round their own
    if (!touchesWall(room, col, row) || tilesAway(col, row, keyTiles) < 2
        || tilesAway(col, row, entries) <= DOOR_CLEARANCE) {
      continue;
    }
    let type = TILE.BARREL;
    if (rng() < theme.kegChance) {
      type = TILE.KEG;
    }
    room.setTile(col, row, type);
    if (keyTilesConnected(room, keyTiles)) {
      placed++;
    } else {
      room.setTile(col, row, TILE.FLOOR);
    }
  }
}

// One or two straight strips of trap tiles across open floor, away from the doors and chests.
function placeTraps(room, theme, rng) {
  const entries = entryTilesOf(room);
  const chests = room.chests.map((c) => tileOfPixel(room, c.x + c.size / 2, c.y + c.size / 2));
  const strips = randInt(1, 2, rng);
  for (const start of shuffled(floorTilesOf(room), rng)) {
    if (room.traps.length >= strips) {
      break;
    }
    const [dc, dr] = pick([[1, 0], [0, 1]], rng);
    const length = randInt(3, 6, rng);
    const tiles = [];
    for (let i = 0; i < length; i++) {
      const col = start.col + dc * i;
      const row = start.row + dr * i;
      const taken = room.traps.some((trap) => tilesAway(col, row, trap.tiles) < 2);
      if (room.getTile(col, row) !== TILE.FLOOR || taken
          || tilesAway(col, row, entries) < TRAP_CLEARANCE || tilesAway(col, row, chests) < 1) {
        break;
      }
      tiles.push({ col, row });
    }
    if (tiles.length >= 3) {
      room.traps.push(makeTrap(theme.trap, tiles, randInt(0, TRAP_CYCLE - 1, rng)));
    }
  }
}

// Gives every room of a dungeon its area's look and hazards. rng is a seeded random function.
function dressDungeon(dungeon, themeName, rng) {
  const theme = AREA_THEMES[themeName];
  if (!theme) {
    throw new Error("There is no area theme called " + themeName);
  }
  for (const room of dungeon.rooms) {
    room.area = theme;
    placeDecals(room, theme, rng);
    placeTorches(room, theme, rng);
    if (room.role !== "normal") {
      continue; // start and boss rooms stay clear for the way in and the boss fight
    }
    const keyTiles = keyTilesOf(room);
    placeBarrels(room, theme, rng, keyTiles);
    if (room.traps.length === 0 && theme.trap && rng() < theme.trapChance) {
      placeTraps(room, theme, rng);
    }
  }
  // Keep authored shrines and add only enough generated ones to meet the area's count.
  const authoredShrines = dungeon.rooms.filter((room) => room.shrine).length;
  const shrineCount = Math.max(0, theme.shrines - authoredShrines);
  const open = dungeon.rooms.filter((r) => r.role === "normal" && r.lockRole === null && !r.shrine);
  const candidates = shuffled(open, rng);
  for (const room of candidates.slice(0, shrineCount)) {
    const keyTiles = keyTilesOf(room);
    const entries = entryTilesOf(room);
    const trapTiles = room.traps.flatMap((t) => t.tiles);
    const spot = shuffled(floorTilesOf(room), rng).find(({ col, row }) =>
      !touchesWall(room, col, row) && tilesAway(col, row, keyTiles) >= 2
      && tilesAway(col, row, entries) > DOOR_CLEARANCE && tilesAway(col, row, trapTiles) >= 2);
    if (spot) {
      room.shrine = makeShrine(room, spot.col, spot.row, pick(SHRINE_KINDS, rng));
    }
  }
}
