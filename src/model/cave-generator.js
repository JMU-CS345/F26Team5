// Cave rooms: made fresh from the dungeon's random numbers instead of drawn in room-templates.js.
// No p5 drawing calls, so Jasmine can test it without a canvas.
// Load after rng.js and template-room.js, and before dungeon-generator.js.
//
// A cave is bigger than the screen, so the camera follows the player around it (see camera.js).
// generateCaveTemplate returns a template just like the drawn ones, so the generator places it
// and validateRoomTemplates checks it the same way; only the size limit is its own.

const CAVE_MIN_COLS = 50;
const CAVE_MAX_COLS = 60;
const CAVE_MIN_ROWS = 32;
const CAVE_MAX_ROWS = 38;
const CAVE_WALL_FILL = 0.45; // chance each tile starts as wall before smoothing
const CAVE_SMOOTH_PASSES = 5;
const CAVE_MIN_FLOOR = 0.4; // the main cave must cover this much of the inside, or try again
const CAVE_DOOR_CLEARANCE = 6; // no enemy this close (in tiles) to a door
const CAVE_ENEMY_SPACING = 5; // tiles between any two enemies
const CAVE_TILES_PER_ENEMY = 70;
const CAVE_MAX_ENEMIES = 12;
// Enemies small enough (one tile) to stand anywhere in a cave, and that need no patrol route.
const CAVE_ENEMY_LETTERS = "JZSBETPYHQIXm";

// Returns { name, role: "normal", cave: true, rows }. All randomness comes from rng, so the same
// rng state always gives the same cave. enemyCount is optional; by default it grows with the floor.
function generateCaveTemplate(rng, name, enemyLetters = "JZSB", enemyCount = null) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const rows = tryCave(rng, enemyLetters, enemyCount);
    if (rows !== null) {
      return { name, role: "normal", cave: true, rows };
    }
  }
  throw new Error("Could not make a cave for " + name);
}

// One try at a cave, as rows of text, or null if the blob came out too small or a door had
// nothing to reach.
function tryCave(rng, enemyLetters, enemyCount) {
  const cols = randInt(CAVE_MIN_COLS, CAVE_MAX_COLS, rng);
  const rows = randInt(CAVE_MIN_ROWS, CAVE_MAX_ROWS, rng);
  const inside = (r, c) => r > 0 && c > 0 && r < rows - 1 && c < cols - 1;

  let grid = [];
  for (let r = 0; r < rows; r++) {
    grid.push([]);
    for (let c = 0; c < cols; c++) {
      if (inside(r, c) && rng() >= CAVE_WALL_FILL) {
        grid[r].push(".");
      } else {
        grid[r].push("#");
      }
    }
  }

  // Cellular automata: a tile with 5 or more walls around it (itself included) becomes wall.
  for (let pass = 0; pass < CAVE_SMOOTH_PASSES; pass++) {
    const next = grid.map((row) => row.slice());
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        let walls = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (grid[r + dr][c + dc] === "#") walls++;
          }
        }
        if (walls >= 5) {
          next[r][c] = "#";
        } else {
          next[r][c] = ".";
        }
      }
    }
    grid = next;
  }

  // Keep only the biggest connected floor; every smaller pocket becomes wall.
  const region = biggestRegion(grid, rows, cols);
  if (region.size < CAVE_MIN_FLOOR * (rows - 2) * (cols - 2)) {
    return null;
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!region.has(r * cols + c)) grid[r][c] = "#";
    }
  }

  // One door per wall, in the middle part of it so the doors are far apart, with a straight
  // 2-wide tunnel from the door inward until it reaches the cave.
  const doors = [];
  for (const side of ["N", "E", "S", "W"]) {
    const door = carveDoor(grid, rows, cols, side, rng);
    if (door === null) {
      return null;
    }
    doors.push(door);
  }

  // Walls inside must be 2 thick (the art can't draw thinner). Opening a thin wall only joins
  // floor that was already connected, so the cave stays in one piece.
  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (grid[r][c] !== "#") continue;
        const acrossRow = grid[r][c - 1] === "." && grid[r][c + 1] === ".";
        const acrossColumn = grid[r - 1][c] === "." && grid[r + 1][c] === ".";
        if (acrossRow || acrossColumn) {
          grid[r][c] = ".";
          changed = true;
        }
      }
    }
  }

  placeCaveEnemies(grid, rows, cols, doors, rng, enemyLetters, enemyCount);
  return grid.map((row) => row.join(""));
}

// The set of tiles (r * cols + c) in the biggest connected patch of floor.
function biggestRegion(grid, rows, cols) {
  const seen = new Set();
  let best = new Set();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] !== "." || seen.has(r * cols + c)) continue;
      const patch = new Set([r * cols + c]);
      const stack = [[r, c]];
      while (stack.length > 0) {
        const [pr, pc] = stack.pop();
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const key = (pr + dr) * cols + pc + dc;
          if (grid[pr + dr][pc + dc] === "." && !patch.has(key)) {
            patch.add(key);
            stack.push([pr + dr, pc + dc]);
          }
        }
      }
      patch.forEach((key) => seen.add(key));
      if (patch.size > best.size) best = patch;
    }
  }
  return best;
}

// Draws a door on one side and digs a tunnel inward from it to the cave floor. Returns the door's
// two wall tiles as [{ col, row }], or null if no spot in the middle of that wall leads to floor.
function carveDoor(grid, rows, cols, side, rng) {
  let length = cols;
  let depth = rows;
  if (side === "E" || side === "W") {
    length = rows;
    depth = cols;
  }
  // tile(along, inward) is the tile that many steps along the wall and in from it.
  const tile = (along, inward) => {
    if (side === "N") return { row: inward, col: along };
    if (side === "S") return { row: rows - 1 - inward, col: along };
    if (side === "W") return { row: along, col: inward };
    return { row: along, col: cols - 1 - inward };
  };
  const isFloor = (t) => grid[t.row][t.col] === ".";

  const starts = [];
  for (let s = Math.floor(length * 0.35); s <= Math.ceil(length * 0.65) - 2; s++) {
    starts.push(s);
  }
  for (const s of shuffled(starts, rng)) {
    // Only a spot whose tunnel would hit the cave before the far wall.
    let reach = -1;
    for (let d = 1; d < depth - 1 && reach === -1; d++) {
      if (isFloor(tile(s, d)) || isFloor(tile(s + 1, d))) reach = d;
    }
    if (reach === -1) continue;
    for (let d = 1; d < reach; d++) {
      for (const along of [s, s + 1]) {
        const t = tile(along, d);
        grid[t.row][t.col] = ".";
      }
    }
    // The floor just inside the door must be plain floor, even when the cave reaches the wall.
    for (const along of [s, s + 1]) {
      const t = tile(along, 1);
      grid[t.row][t.col] = ".";
    }
    const wall = [tile(s, 0), tile(s + 1, 0)];
    for (const t of wall) {
      grid[t.row][t.col] = DOOR_CHAR;
    }
    return wall;
  }
  return null;
}

// Puts enemy letters on floor, spread out and well away from the doors.
function placeCaveEnemies(grid, rows, cols, doors, rng, enemyLetters, enemyCount) {
  const spots = [];
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (grid[r][c] === ".") spots.push({ row: r, col: c });
    }
  }
  let count = enemyCount;
  if (count === null) {
    const byFloor = Math.round(spots.length / CAVE_TILES_PER_ENEMY);
    count = Math.min(CAVE_MAX_ENEMIES, Math.max(3, byFloor));
  }
  // never an editor-only enemy, whatever letters the dungeon asks for
  const letters = enemyLetters.split("").filter((ch) => NATURAL_ENEMY_CHARS.includes(ch));
  if (letters.length === 0) {
    return;
  }
  const far = (a, b, gap) => Math.hypot(a.row - b.row, a.col - b.col) >= gap;
  const doorTilesFlat = doors.flat();
  const placed = [];
  for (const spot of shuffled(spots, rng)) {
    if (placed.length >= count) break;
    if (!doorTilesFlat.every((d) => far(spot, d, CAVE_DOOR_CLEARANCE))) continue;
    if (!placed.every((p) => far(spot, p, CAVE_ENEMY_SPACING))) continue;
    placed.push(spot);
    grid[spot.row][spot.col] = pick(letters, rng);
  }
}
