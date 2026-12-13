// Cave rooms: made fresh from the dungeon's random numbers instead of drawn in room-templates.js.
// No p5 drawing calls, so Jasmine can test it without a canvas.
// Load after rng.js and template-room.js, and before dungeon-generator.js.
//
// A cave is bigger than the screen, so the camera follows the player around it (see camera.js).
// generateCaveTemplate returns a template just like the drawn ones, so the generator places it
// and validateRoomTemplates checks it the same way; only the size limit is its own.
//
// How a cave is made:
//   1. Pick an outline shape (CAVE_SHAPES): an oval, a cross, an L, a T, and so on. The room is
//      still a rectangle of tiles, but the cave only fills part of it; the rest is solid rock.
//   2. Rough up the edge so it looks dug out rather than drawn with a compass.
//   3. Dig a tunnel in from the middle of each wall to the cave and put a door at its mouth.
//   4. Stand stalagmites (x, the interior wall tile) in the open floor. The cave stays open: its
//      obstacles are these pillars instead of thick walls. Only the foot of a stalagmite is solid
//      (one tile, 16x16); its tip is drawn on the walkable tile above (see getCaveStalagmiteTips).
//   5. Spread the enemies out, away from the doors.
// Caves keep their doors open all the time (see Room.closeDoors), unlike the usual dungeon rooms.

const CAVE_MIN_COLS = 50;
const CAVE_MAX_COLS = 60;
const CAVE_MIN_ROWS = 32;
const CAVE_MAX_ROWS = 38;
// The outline shapes a cave can have. generateCaveTemplate picks one at random.
const CAVE_SHAPES = Object.freeze(["oval", "cross", "ell", "tee", "lobes", "chain", "diamond", "octagon"]);
const CAVE_EDGE_ROUGHNESS = 0.3; // chance each tile along the edge flips before smoothing
const CAVE_BUMPS = [10, 16]; // how many round nooks and bulges are dug into or out of the edge
const CAVE_BUMP_RADIUS = [2, 4];
const CAVE_SMOOTH_PASSES = 2;
const CAVE_MIN_FLOOR = 0.3; // the main cave must cover this much of the inside, or try again
const CAVE_DOOR_CLEARANCE = 6; // no enemy this close (in tiles) to a door
const CAVE_ENEMY_SPACING = 5; // tiles between any two enemies
const CAVE_TILES_PER_ENEMY = 70;
const CAVE_MAX_ENEMIES = 12;
const CAVE_PILLAR_DENSITY = 0.035; // about this share of the floor is covered by stalagmites
const CAVE_PILLAR_DOOR_GAP = 6; // no stalagmite this close (in tiles) to a door
const CAVE_PILLAR_CLUSTER_CHANCE = 0.45; // chance a stalagmite may touch another one
const CAVE_PILLAR_WIDTHS = [1, 2, 3]; // a stalagmite group is this many tiles wide and 1 tall...
const CAVE_PILLAR_WIDTH_WEIGHTS = [5, 3, 1]; // ...and these are how likely each width is
// Enemies small enough (one tile) to stand anywhere in a cave, and that need no patrol route.
const CAVE_ENEMY_LETTERS = "JZSBETPYHQIXm";

// Returns { name, role: "normal", cave: true, shape, rows }. All randomness comes from rng, so the
// same rng state always gives the same cave. enemyCount is optional; by default it grows with the
// floor. shape is optional too: one of CAVE_SHAPES, for a cave of that outline (specs use it).
function generateCaveTemplate(rng, name, enemyLetters = "JZSB", enemyCount = null, shape = null) {
  if (shape !== null && !CAVE_SHAPES.includes(shape)) {
    throw new Error("Unknown cave shape " + shape);
  }
  for (let attempt = 0; attempt < 50; attempt++) {
    const chosen = shape === null ? pick(CAVE_SHAPES, rng) : shape;
    const rows = tryCave(rng, enemyLetters, enemyCount, chosen);
    if (rows !== null) {
      return { name, role: "normal", cave: true, shape: chosen, rows };
    }
  }
  throw new Error("Could not make a cave for " + name);
}

// One try at a cave, as rows of text, or null if the cave came out too small or a door had
// nothing to reach.
function tryCave(rng, enemyLetters, enemyCount, shape) {
  const cols = randInt(CAVE_MIN_COLS, CAVE_MAX_COLS, rng);
  const rows = randInt(CAVE_MIN_ROWS, CAVE_MAX_ROWS, rng);

  // open[r][c] is true where the cave is floor. The outer ring is never open.
  const open = caveOutline(shape, rows, cols, rng);
  roughenCaveEdge(open, rows, cols, rng);

  let grid = open.map((line) => line.map((isOpen) => (isOpen ? "." : "#")));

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

  placeStalagmites(grid, rows, cols, doors, rng);
  if (!floorIsConnected(grid, rows, cols)) {
    return null;
  }
  placeCaveEnemies(grid, rows, cols, doors, rng, enemyLetters, enemyCount);
  return grid.map((row) => row.join(""));
}

// --- Outline shapes ---------------------------------------------------------------------------

// Makes every tile inside an ellipse open. (cr, cc) is its center and ry, rx its radii in tiles.
function openEllipse(open, rows, cols, cr, cc, ry, rx) {
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (((r - cr) / ry) ** 2 + ((c - cc) / rx) ** 2 <= 1) open[r][c] = true;
    }
  }
}

// Makes every tile in a box open, ends included. The box is trimmed to fit inside the outer ring.
function openBox(open, rows, cols, r0, c0, r1, c1) {
  for (let r = Math.max(1, Math.round(r0)); r <= Math.min(rows - 2, Math.round(r1)); r++) {
    for (let c = Math.max(1, Math.round(c0)); c <= Math.min(cols - 2, Math.round(c1)); c++) {
      open[r][c] = true;
    }
  }
}

function flipOutline(open, rows, cols, flipRows, flipCols) {
  const copy = open.map((line) => line.slice());
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      open[r][c] = copy[flipRows ? rows - 1 - r : r][flipCols ? cols - 1 - c : c];
    }
  }
}

// The shape of the cave as a grid of true (open) and false (rock), before the edge is roughed up.
// Every shape reaches toward the middle of each wall, so the door tunnels stay short.
function caveOutline(shape, rows, cols, rng) {
  const open = [];
  for (let r = 0; r < rows; r++) {
    open.push(new Array(cols).fill(false));
  }
  const cr = (rows - 1) / 2;
  const cc = (cols - 1) / 2;
  const innerRows = rows - 2;
  const innerCols = cols - 2;

  if (shape === "oval") {
    openEllipse(open, rows, cols, cr, cc, innerRows / 2, innerCols / 2);
  } else if (shape === "cross") {
    // a wide bar and a tall bar, not quite centered, with a roomy crossing
    const barRows = randInt(Math.round(rows * 0.3), Math.round(rows * 0.42), rng);
    const barCols = randInt(Math.round(cols * 0.28), Math.round(cols * 0.4), rng);
    const midRow = cr + randInt(-3, 3, rng);
    const midCol = cc + randInt(-5, 5, rng);
    openBox(open, rows, cols, midRow - barRows / 2, 1, midRow + barRows / 2, cols - 2);
    openBox(open, rows, cols, 1, midCol - barCols / 2, rows - 2, midCol + barCols / 2);
    openEllipse(open, rows, cols, midRow, midCol, rows * 0.3, cols * 0.2);
  } else if (shape === "ell") {
    // a tall bar down one side and a wide bar along the bottom, then turned a random way
    const barCols = randInt(Math.round(cols * 0.36), Math.round(cols * 0.46), rng);
    const barRows = randInt(Math.round(rows * 0.4), Math.round(rows * 0.5), rng);
    openBox(open, rows, cols, 1, 1, rows - 2, barCols);
    openBox(open, rows, cols, rows - 1 - barRows, 1, rows - 2, cols - 2);
    flipOutline(open, rows, cols, rng() < 0.5, rng() < 0.5);
  } else if (shape === "tee") {
    // a bar along one wall with a stem running out of its middle
    const barDepth = randInt(10, 14, rng);
    const stemWidth = randInt(Math.round(cols * 0.3), Math.round(cols * 0.4), rng);
    const stemMid = cc + randInt(-4, 4, rng);
    openBox(open, rows, cols, 1, 1, barDepth, cols - 2);
    openBox(open, rows, cols, 1, stemMid - stemWidth / 2, rows - 2, stemMid + stemWidth / 2);
    if (rng() < 0.5) {
      flipOutline(open, rows, cols, true, false);
    }
  } else if (shape === "lobes") {
    // a middle chamber with a lobe reaching each wall; sometimes one wall's lobe is left out
    openEllipse(open, rows, cols, cr, cc, rows * 0.26, cols * 0.2);
    const skipped = rng() < 0.35 ? randInt(0, 3, rng) : -1;
    for (let i = 0; i < 4; i++) {
      if (i === skipped) continue;
      const alongRows = i % 2 === 0; // lobes at the north and south walls are wide
      const ry = randInt(alongRows ? 5 : 6, alongRows ? 8 : 9, rng);
      const rx = randInt(alongRows ? 8 : 6, alongRows ? 12 : 9, rng);
      const shift = randInt(-4, 4, rng);
      let lobeRow = cr + shift;
      let lobeCol = cc + shift;
      if (i === 0) lobeRow = 1 + ry;
      if (i === 2) lobeRow = rows - 2 - ry;
      if (i === 1) lobeCol = cols - 2 - rx;
      if (i === 3) lobeCol = 1 + rx;
      if (alongRows) lobeCol = cc + shift;
      else lobeRow = cr + shift;
      openEllipse(open, rows, cols, lobeRow, lobeCol, ry, rx);
      // a wide passage from the lobe in to the middle chamber, so they are surely joined
      if (alongRows) {
        openBox(open, rows, cols, Math.min(lobeRow, cr), lobeCol - 3, Math.max(lobeRow, cr), lobeCol + 3);
      } else {
        openBox(open, rows, cols, lobeRow - 3, Math.min(lobeCol, cc), lobeRow + 3, Math.max(lobeCol, cc));
      }
    }
  } else if (shape === "chain") {
    // three chambers in a row with narrower waists between them, along the long way or the short way
    const wide = rng() < 0.7;
    const along = wide ? cols : rows;
    const across = wide ? rows : cols;
    const middle = (wide ? cr : cc) + randInt(-2, 2, rng);
    const sizes = [0.42, 0.3, 0.42].map((s) => (across - 2) * s + randInt(-1, 1, rng));
    const spots = [0.2, 0.5, 0.8];
    const waist = randInt(5, 7, rng);
    for (let i = 0; i < 3; i++) {
      const spot = 1 + (along - 3) * spots[i];
      if (wide) openEllipse(open, rows, cols, middle, spot, sizes[i], along * 0.17);
      else openEllipse(open, rows, cols, spot, middle, along * 0.17, sizes[i]);
    }
    if (wide) openBox(open, rows, cols, middle - waist / 2, 1, middle + waist / 2, cols - 2);
    else openBox(open, rows, cols, 1, middle - waist / 2, rows - 2, middle + waist / 2);
  } else if (shape === "diamond" || shape === "octagon") {
    // a diamond; with a larger reach the points are cut off, which leaves an octagon
    const reach = shape === "diamond" ? 1.05 : 1.35 + rng() * 0.15;
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (Math.abs(r - cr) / (innerRows / 2) + Math.abs(c - cc) / (innerCols / 2) <= reach) {
          open[r][c] = true;
        }
      }
    }
  }
  return open;
}

// Makes the edge of the cave look dug out: random tiles along it flip, round nooks and bulges are
// cut in or built out, and two smoothing passes (a tile with 5 or more walls around it, itself
// included, becomes wall) join the bits into curves.
function roughenCaveEdge(open, rows, cols, rng) {
  const onEdge = (r, c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => {
    const nr = r + dr;
    const nc = c + dc;
    const neighborOpen = nr > 0 && nc > 0 && nr < rows - 1 && nc < cols - 1 && open[nr][nc];
    return neighborOpen !== open[r][c];
  });

  const edge = [];
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (onEdge(r, c)) edge.push({ r, c });
    }
  }
  const flips = edge.filter(() => rng() < CAVE_EDGE_ROUGHNESS);
  for (const { r, c } of flips) {
    open[r][c] = !open[r][c];
  }

  // nooks (open) and bulges (rock) centered on the edge
  const bumps = randInt(CAVE_BUMPS[0], CAVE_BUMPS[1], rng);
  for (let i = 0; i < bumps && edge.length > 0; i++) {
    const { r, c } = pick(edge, rng);
    const radius = randInt(CAVE_BUMP_RADIUS[0], CAVE_BUMP_RADIUS[1], rng);
    const dig = rng() < 0.5;
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 1 || nc < 1 || nr >= rows - 1 || nc >= cols - 1) continue;
        if (dr * dr + dc * dc <= radius * radius) open[nr][nc] = dig;
      }
    }
  }

  for (let pass = 0; pass < CAVE_SMOOTH_PASSES; pass++) {
    const next = open.map((line) => line.slice());
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        let walls = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const ring = r + dr === 0 || c + dc === 0 || r + dr === rows - 1 || c + dc === cols - 1;
            if (ring || !open[r + dr][c + dc]) walls++;
          }
        }
        next[r][c] = walls < 5;
      }
    }
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) open[r][c] = next[r][c];
    }
  }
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

// True when every floor tile (.) can be walked to from every other one.
function floorIsConnected(grid, rows, cols) {
  let total = 0;
  let first = null;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === ".") {
        total++;
        first = first || { r, c };
      }
    }
  }
  if (first === null) {
    return false;
  }
  const seen = new Set([first.r * cols + first.c]);
  const stack = [first];
  while (stack.length > 0) {
    const { r, c } = stack.pop();
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const key = (r + dr) * cols + c + dc;
      if (grid[r + dr][c + dc] === "." && !seen.has(key)) {
        seen.add(key);
        stack.push({ r: r + dr, c: c + dc });
      }
    }
  }
  return seen.size === total;
}

// Draws a door on one side and digs a tunnel inward from it to the cave floor. Returns the door's
// two wall tiles as [{ col, row }], or null if no spot in the middle of that wall leads to floor.
// Of the spots that work, one of the shortest tunnels is picked.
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

  const options = [];
  for (let s = Math.floor(length * 0.35); s <= Math.ceil(length * 0.65) - 2; s++) {
    // Only a spot whose tunnel would hit the cave before the far wall.
    let reach = -1;
    for (let d = 1; d < depth - 1 && reach === -1; d++) {
      if (isFloor(tile(s, d)) || isFloor(tile(s + 1, d))) reach = d;
    }
    if (reach !== -1) options.push({ s, reach });
  }
  if (options.length === 0) {
    return null;
  }
  const shortest = Math.min(...options.map((o) => o.reach));
  const { s, reach } = pick(options.filter((o) => o.reach <= shortest + 2), rng);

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

// Stands stalagmites (x) on the open floor: groups 1 to 3 tiles wide and 1 tall. Each x is solid
// for just its own tile; the tip of the stalagmite is drawn over the floor tile above it, which
// anyone can walk on, so that tile is always kept as plain floor. A group keeps one tile of floor
// all around it, so it can never close off a path, unless it touches another group beside it; then
// the floor is checked to still be in one piece. None goes near a door.
function placeStalagmites(grid, rows, cols, doors, rng) {
  let floorCount = 0;
  const spots = [];
  for (let r = 2; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (grid[r][c] === ".") spots.push({ r, c });
    }
  }
  for (const line of grid) {
    for (const ch of line) {
      if (ch === ".") floorCount++;
    }
  }
  const target = Math.round(floorCount * CAVE_PILLAR_DENSITY);
  const doorTilesFlat = doors.flat();
  const nearDoor = (r, c) => doorTilesFlat.some((d) => Math.hypot(d.row - r, d.col - c) < CAVE_PILLAR_DOOR_GAP);

  let placed = 0;
  for (const { r, c } of shuffled(spots, rng)) {
    if (placed >= target) break;
    const width = weightedPick(CAVE_PILLAR_WIDTHS, CAVE_PILLAR_WIDTH_WEIGHTS, rng);
    const mayTouch = rng() < CAVE_PILLAR_CLUSTER_CHANCE;
    let fits = true;
    let touches = false;
    // the group itself plus one tile of margin all around
    for (let dr = -1; dr <= 1 && fits; dr++) {
      for (let dc = -1; dc <= width && fits; dc++) {
        const nr = r + dr;
        const nc = c + dc;
        const inGroup = dr === 0 && dc >= 0 && dc < width;
        const ch = nr >= 0 && nc >= 0 && nr < rows && nc < cols ? grid[nr][nc] : "#";
        const aboveGroup = dr === -1 && dc >= 0 && dc < width; // where the tip is drawn
        if (inGroup) {
          fits = ch === "." && !nearDoor(nr, nc);
        } else if (ch === "x" && !aboveGroup && dr === 0) {
          touches = true; // beside another group
          fits = mayTouch;
        } else {
          fits = ch === ".";
        }
      }
    }
    if (!fits) continue;
    for (let dc = 0; dc < width; dc++) {
      grid[r][c + dc] = "x";
    }
    if (touches && !floorIsConnected(grid, rows, cols)) {
      for (let dc = 0; dc < width; dc++) {
        grid[r][c + dc] = ".";
      }
      continue;
    }
    placed += width;
  }
}

// Puts enemy letters on floor, spread out and well away from the doors.
function placeCaveEnemies(grid, rows, cols, doors, rng, enemyLetters, enemyCount) {
  const spots = [];
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      // not on the tile above a stalagmite: its tip is drawn over whoever stands there
      if (grid[r][c] === "." && grid[r + 1][c] !== "x") spots.push({ row: r, col: c });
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
