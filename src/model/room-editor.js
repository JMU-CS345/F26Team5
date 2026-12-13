// The room editor's document: the room being drawn, the rules for drawing on it, and undo. It works
// on the same characters as room-templates.js (read the legend there), so what it makes is a room
// template. No p5 drawing calls, so Jasmine can test it.
// Load after template-room.js and custom-rooms.js.
//
// The rules for painting follow the validator's, so drawing rarely makes a room it would reject:
// doors are two tiles wide, go on the outer wall only, keep a wall tile between them and clear the
// floor just inside; there is one @, one k, one $, one = and one > at most; and a start, boss, key or
// chest room always keeps the pieces it needs. A change the rules do not allow is refused with a reason in
// editor.message, and the rest of the validator's checks are left to roomProblems.

const EDITOR_MIN_COLS = 8;
const EDITOR_MIN_ROWS = 8;
const EDITOR_DEFAULT_COLS = 24;
const EDITOR_DEFAULT_ROWS = 15;
const EDITOR_UNDO_LIMIT = 100;
const EDITOR_DOOR_CHARS = Object.freeze([DOOR_CHAR, OVERWORLD_EXIT_CHAR, ONWARD_DOOR_CHAR]);
const WALL_SPIKE_TOOL = "w";

const EDITOR_ENEMY_LABELS = Object.freeze({
  J: "Jelly", M: "Big Jelly", Z: "Ghoul", S: "Skulleton", B: "Bat", E: "Peeper Jr.", K: "Bouncer", T: "Spark Bark",
  L: "Blockette", P: "Shadow Wizard P", Y: "Shadow Wizard Y", G: "Shadow Wizard G", D: "Demon Knight", U: "Brass Widow",
  R: "Ballrog", A: "Rackette", O: "Bomb Bat", H: "Digger", Q: "Splash Jelly",
  V: "Guardener", I: "Radish", X: "Hypno Jelly", m: "Metal Jelly", r: "Riley", s: "Mirror Sprite", g: "Moss Wyrm", u: "Mummy"
});

// What can be painted, in the order of the palette. roles says which rooms may have it (all when it
// is missing). The enemies come from ENEMY_CHARS, so a new enemy letter shows up here on its own.
const EDITOR_PALETTE = Object.freeze([
  { char: "#", label: "Wall" },
  { char: ".", label: "Floor" },
  { char: "o", label: "Pit" },
  { char: "x", label: "Interior wall" },
  { char: DOOR_CHAR, label: "Door" },
  { char: OVERWORLD_EXIT_CHAR, label: "Overworld exit", roles: ["start"] },
  { char: ONWARD_DOOR_CHAR, label: "Next area", roles: ["boss"] },
  { char: PLAYER_START_CHAR, label: "Player", roles: ["start"] },
  { char: CHEST_CHAR, label: "Chest" },
  { char: KEY_CHAR, label: "Key", roles: ["key"] },
  { char: LOCKED_CHEST_CHAR, label: "Locked chest", roles: ["chest"] },
  { char: "b", label: "Barrel" },
  { char: "q", label: "Powder keg" },
  { char: "^", label: "Spikes" },
  { char: WALL_SPIKE_TOOL, label: "Wall spike" },
  { char: "!", label: "Fire trap" },
  { char: "F", label: SHRINES.fury.label },
  { char: "W", label: SHRINES.swiftness.label },
  { char: "N", label: SHRINES.renewal.label },
  ...Object.keys(ENEMY_CHARS).map((char) => ({ char, label: EDITOR_ENEMY_LABELS[char] || ENEMY_CHARS[char] }))
].map((item) => Object.freeze(item)));

function groupWallSpikeTiles(tiles) {
  const ranges = [];
  for (const side of ["N", "E", "S", "W"]) {
    const along = side === "N" || side === "S"
      ? tiles.filter((tile) => tile.side === side).map((tile) => tile.col)
      : tiles.filter((tile) => tile.side === side).map((tile) => tile.row);
    const positions = [...new Set(along)].sort((a, b) => a - b);
    let from = null;
    let to = null;
    for (const position of positions) {
      if (from === null) {
        from = position;
        to = position;
      } else if (position === to + 1) {
        to = position;
      } else {
        ranges.push({ side, from, to });
        from = position;
        to = position;
      }
    }
    if (from !== null) {
      ranges.push({ side, from, to });
    }
  }
  return ranges;
}

function editorPaletteItem(char) {
  return EDITOR_PALETTE.find((item) => item.char === char) || null;
}

function editorPlacementFootprint(char) {
  const type = ENEMY_TYPES[ENEMY_CHARS[char]];
  if (!type) {
    return { cols: 1, rows: 1 };
  }
  return {
    cols: Math.ceil(type.length / TILE_SIZE),
    rows: Math.ceil(type.width / TILE_SIZE)
  };
}

function isDoorChar(char) {
  return EDITOR_DOOR_CHARS.includes(char);
}

class RoomEditor {
  // template is a room template to start from (copied), or null for a new room.
  constructor(template = null) {
    this.version = 0; // goes up with every change, so a view or a cache can tell
    this.message = ""; // why the last change was refused
    this.undoStack = [];
    this.redoStack = [];
    this.pending = null; // the room as it was when the current edit began
    if (template === null) {
      this.makeBlank("normal", EDITOR_DEFAULT_COLS, EDITOR_DEFAULT_ROWS);
    } else {
      this.load(template);
    }
  }

  get cols() {
    return this.grid[0].length;
  }

  get rows() {
    return this.grid.length;
  }

  load(template) {
    this.name = template.name;
    this.role = template.role || "normal";
    this.grid = template.rows.map((row) => [...row]);
    this.patrols = (template.patrols || []).map((route) => route.map((stop) => ({ col: stop.col, row: stop.row })));
    this.wallSpikes = Array.isArray(template.wallSpikes)
      ? template.wallSpikes.map((spike) => ({ ...spike }))
      : undefined;
    this.undoStack = [];
    this.redoStack = [];
    this.pending = null;
    this.version++;
  }

  // A new room: a wall all round, bare floor, and the pieces its role needs.
  makeBlank(role, cols, rows) {
    this.name = "new-room";
    this.role = role;
    this.patrols = [];
    this.wallSpikes = undefined;
    this.grid = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) =>
      r === 0 || c === 0 || r === rows - 1 || c === cols - 1 ? "#" : "."));
    const middle = Math.floor(rows / 2) - 1;
    this.placeDoor(cols - 1, middle, DOOR_CHAR);
    if (role !== "start") {
      this.placeDoor(0, middle, DOOR_CHAR);
    }
    if (role === "boss") {
      this.grid[Math.floor(rows / 2)][Math.floor(cols / 2)] = "D";
    }
    this.ensureRolePieces(); // a key room's k, a chest room's $, a start room's @ and way out
    this.undoStack = [];
    this.redoStack = [];
    this.pending = null;
    this.message = "";
    this.version++;
  }

  inBounds(col, row) {
    return col >= 0 && row >= 0 && col < this.cols && row < this.rows;
  }

  isBorder(col, row) {
    return col === 0 || row === 0 || col === this.cols - 1 || row === this.rows - 1;
  }

  hasBallrog() {
    return this.grid.some((row) => row.includes("R"));
  }

  wallSpikeTiles() {
    const template = { rows: this.rowsText() };
    if (this.wallSpikes !== undefined) {
      template.wallSpikes = this.wallSpikes;
    }
    return parseWallSpikes(template);
  }

  setWallSpike(col, row, placed) {
    if (!this.hasBallrog()) {
      return this.refuse("Wall spikes need Ballrog in the room.");
    }
    let side;
    if (row === 0) side = "N";
    else if (row === this.rows - 1) side = "S";
    else if (col === 0) side = "W";
    else if (col === this.cols - 1) side = "E";
    else return this.refuse("Wall spikes go on the outer wall.");
    if (this.grid[row][col] !== "#") {
      return this.refuse("Wall spikes go on wall tiles, not doorways.");
    }

    const index = side === "N" || side === "S" ? col : row;
    const tiles = this.wallSpikeTiles();
    const exists = tiles.some((tile) => tile.side === side
      && (side === "N" || side === "S" ? tile.col : tile.row) === index);
    if (exists === placed) {
      return false;
    }
    const cell = this.wallCell(side, index);
    const updated = placed
      ? [...tiles, { side, ...cell }]
      : tiles.filter((tile) => tile.side !== side
        || (side === "N" || side === "S" ? tile.col : tile.row) !== index);
    this.wallSpikes = groupWallSpikeTiles(updated);
    this.version++;
    return true;
  }

  cellAt(col, row) {
    return this.inBounds(col, row) ? this.grid[row][col] : null;
  }

  rowsText() {
    return this.grid.map((row) => row.join(""));
  }

  // Remembers a refusal and returns false, so a rule can refuse in one line.
  refuse(message) {
    this.message = message;
    return false;
  }

  // ---- history. A stroke (a click or a drag) is one step to undo.

  snapshot() {
    return JSON.stringify({
      role: this.role,
      rows: this.rowsText(),
      patrols: this.patrols,
      wallSpikes: this.wallSpikes
    });
  }

  restore(text) {
    const saved = JSON.parse(text);
    this.role = saved.role;
    this.grid = saved.rows.map((row) => [...row]);
    this.patrols = saved.patrols;
    this.wallSpikes = Array.isArray(saved.wallSpikes)
      ? saved.wallSpikes.map((spike) => ({ ...spike }))
      : undefined;
  }

  beginEdit() {
    if (this.pending === null) {
      this.pending = this.snapshot();
    }
  }

  endEdit() {
    if (this.pending === null) {
      return;
    }
    if (this.pending !== this.snapshot()) {
      this.undoStack.push(this.pending);
      if (this.undoStack.length > EDITOR_UNDO_LIMIT) {
        this.undoStack.shift();
      }
      this.redoStack = [];
    }
    this.pending = null;
  }

  // Runs one change as a single step to undo. Returns what the change returned.
  edit(change) {
    this.beginEdit();
    const result = change();
    this.endEdit();
    return result;
  }

  undo() {
    if (this.undoStack.length === 0) {
      return false;
    }
    this.redoStack.push(this.snapshot());
    this.restore(this.undoStack.pop());
    this.version++;
    return true;
  }

  redo() {
    if (this.redoStack.length === 0) {
      return false;
    }
    this.undoStack.push(this.snapshot());
    this.restore(this.redoStack.pop());
    this.version++;
    return true;
  }

  // ---- doors

  // The wall tile at position i along a side, as { col, row }.
  wallCell(side, i) {
    if (side === "N") return { col: i, row: 0 };
    if (side === "S") return { col: i, row: this.rows - 1 };
    if (side === "W") return { col: 0, row: i };
    return { col: this.cols - 1, row: i };
  }

  // Every run of one door character along the outer wall, as { side, start, length }.
  doorRuns(char) {
    return findDoorRuns(this.rowsText(), char);
  }

  // The wall tiles of a run.
  runCells(run) {
    return Array.from({ length: run.length }, (_, i) => this.wallCell(run.side, run.start + i));
  }

  // The door run (of any kind) that has this wall tile in it, or null.
  runAt(col, row) {
    const char = this.cellAt(col, row);
    if (!isDoorChar(char)) {
      return null;
    }
    return this.doorRuns(char).find((run) =>
      this.runCells(run).some((cell) => cell.col === col && cell.row === row)) || null;
  }

  // Turns the whole door at this wall tile back into wall. Returns whether there was one.
  clearDoorAt(col, row) {
    const run = this.runAt(col, row);
    if (run === null) {
      return false;
    }
    for (const cell of this.runCells(run)) {
      this.grid[cell.row][cell.col] = "#";
    }
    this.version++;
    return true;
  }

  // Turns every door of one kind back into wall.
  removeDoorRuns(char) {
    for (const run of this.doorRuns(char)) {
      for (const cell of this.runCells(run)) {
        this.grid[cell.row][cell.col] = "#";
      }
    }
  }

  // The floor tiles just inside every door, as a set of "col,row". They must stay plain floor.
  insideDoorTiles() {
    const inside = new Set();
    for (const char of EDITOR_DOOR_CHARS) {
      for (const run of this.doorRuns(char)) {
        for (const cell of this.runCells(run)) {
          const next = {
            N: { col: cell.col, row: 1 }, S: { col: cell.col, row: this.rows - 2 },
            W: { col: 1, row: cell.row }, E: { col: this.cols - 2, row: cell.row }
          }[run.side];
          inside.add(next.col + "," + next.row);
        }
      }
    }
    return inside;
  }

  // Puts a door of this kind on the wall where the click was, two tiles wide, and clears the floor
  // inside it. A door near a corner slides along to fit.
  placeDoor(col, row, char) {
    let side;
    let along;
    let length;
    if (row === 0 && col >= 1 && col <= this.cols - 2) {
      [side, along, length] = ["N", col, this.cols];
    } else if (row === this.rows - 1 && col >= 1 && col <= this.cols - 2) {
      [side, along, length] = ["S", col, this.cols];
    } else if (col === 0 && row >= 1 && row <= this.rows - 2) {
      [side, along, length] = ["W", row, this.rows];
    } else if (col === this.cols - 1 && row >= 1 && row <= this.rows - 2) {
      [side, along, length] = ["E", row, this.rows];
    } else {
      return this.refuse("Doors go along the outer wall, not in a corner.");
    }
    const start = Math.max(1, Math.min(along, length - 1 - DOOR_WIDTH));
    const before = this.snapshot();
    if (char !== DOOR_CHAR) {
      this.removeDoorRuns(char); // there is one way out and one next-area door
    }
    const { wall, inside } = doorTiles(this.cols, this.rows, side, start);
    for (const cell of wall) {
      if (isDoorChar(this.grid[cell.row][cell.col])) {
        this.clearDoorAt(cell.col, cell.row); // a door put over a door replaces it
      }
    }
    const beside = [this.wallCell(side, start - 1), this.wallCell(side, start + DOOR_WIDTH)];
    if (beside.some((cell) => isDoorChar(this.grid[cell.row][cell.col]))) {
      this.restore(before);
      return this.refuse("Leave a wall tile between two doors.");
    }
    for (const cell of wall) {
      this.grid[cell.row][cell.col] = char;
    }
    for (const cell of inside) {
      this.grid[cell.row][cell.col] = ".";
    }
    this.fixWallSpikes();
    this.version++;
    return true;
  }

  fixWallSpikes() {
    if (this.wallSpikes === undefined || !this.hasBallrog()) {
      return;
    }
    const tiles = this.wallSpikeTiles().filter((tile) =>
      this.grid[tile.row] && this.grid[tile.row][tile.col] === "#");
    this.wallSpikes = groupWallSpikeTiles(tiles);
  }

  // Doors that are not two tiles wide (a resize can cut one) go back to wall.
  fixDoors() {
    for (const char of EDITOR_DOOR_CHARS) {
      for (const run of this.doorRuns(char)) {
        if (run.length !== DOOR_WIDTH) {
          for (const cell of this.runCells(run)) {
            this.grid[cell.row][cell.col] = "#";
          }
        }
      }
    }
  }

  // ---- painting

  // Paints one tile. Returns whether anything changed; when the rules refuse, message says why.
  paint(col, row, char) {
    this.message = "";
    if (!this.inBounds(col, row)) {
      return false;
    }
    const item = editorPaletteItem(char);
    if (item === null) {
      return false;
    }
    if (item.roles && !item.roles.includes(this.role)) {
      return this.refuse(item.label + " is only for " + item.roles.join(" or ") + " rooms.");
    }
    if (char === WALL_SPIKE_TOOL) {
      return this.setWallSpike(col, row, true);
    }
    const border = this.isBorder(col, row);
    if (isDoorChar(char)) {
      return border ? this.placeDoor(col, row, char) : this.refuse("Doors go on the outer wall.");
    }
    if (border) {
      if (char === "#") {
        return this.clearDoorAt(col, row);
      }
      return this.refuse("Only doors and walls go on the outer wall.");
    }
    if (char !== "." && this.insideDoorTiles().has(col + "," + row)) {
      return this.refuse("Keep the two tiles just inside a door clear.");
    }
    if (this.grid[row][col] === char) {
      return false;
    }
    if (char === PLAYER_START_CHAR || char === KEY_CHAR || char === LOCKED_CHEST_CHAR) {
      this.replaceAll(char, "."); // there is only one start, one key and one locked chest
    }
    if (SHRINE_CHARS[char] !== undefined) {
      for (const shrineChar of Object.keys(SHRINE_CHARS)) {
        this.replaceAll(shrineChar, "."); // the room can have only one shrine
      }
    }
    this.grid[row][col] = char;
    this.version++;
    return true;
  }

  // Clears a tile: a door goes back to wall, anything else to floor.
  erase(col, row) {
    this.message = "";
    if (!this.inBounds(col, row)) {
      return false;
    }
    if (this.isBorder(col, row)) {
      if (this.grid[row][col] === "#" && this.hasBallrog() && this.setWallSpike(col, row, false)) {
        return true;
      }
      return this.clearDoorAt(col, row);
    }
    if (this.grid[row][col] === ".") {
      return false;
    }
    this.grid[row][col] = ".";
    this.version++;
    return true;
  }

  // Adds the next stop to a pathing enemy's route. reset starts a fresh route for that enemy.
  addPatrolStop(startCol, startRow, col, row, reset = false) {
    this.message = "";
    if (!isPathingEnemyChar(this.cellAt(startCol, startRow))) {
      return this.refuse("An enemy path must start on a pathing enemy.");
    }
    if (!this.inBounds(col, row) || !isWalkableChar(this.cellAt(col, row))) {
      return this.refuse("Patrol stops must be on walkable tiles.");
    }
    const current = this.patrols.find((route) => route[0].col === startCol && route[0].row === startRow);
    if (!reset && current === undefined) {
      return this.refuse("Choose a pathing enemy to start its path.");
    }
    const previous = reset ? { col: startCol, row: startRow } : current[current.length - 1];
    if (previous.col === col && previous.row === row) {
      return this.refuse("Choose a different tile for the next patrol stop.");
    }
    return this.edit(() => {
      if (reset) {
        this.patrols = this.patrols.filter((route) => route[0].col !== startCol || route[0].row !== startRow);
        this.patrols.push([{ col: startCol, row: startRow }]);
      }
      const route = this.patrols.find((path) => path[0].col === startCol && path[0].row === startRow);
      route.push({ col, row });
      this.version++;
      return true;
    });
  }

  // Removes an enemy's route without removing the enemy itself.
  clearPatrol(col, row) {
    this.message = "";
    const before = this.patrols.length;
    const remaining = this.patrols.filter((route) => route[0].col !== col || route[0].row !== row);
    if (remaining.length === before) {
      return false;
    }
    return this.edit(() => {
      this.patrols = remaining;
      this.version++;
      return true;
    });
  }

  replaceAll(from, to) {
    for (const row of this.grid) {
      row.forEach((char, c) => {
        if (char === from) {
          row[c] = to;
        }
      });
    }
  }

  // ---- the room as a whole

  // Changes what kind of room this is. Pieces that only the old kind may have go, and pieces the
  // new kind needs are added (a start room's @ and way out, a boss room's next-area door, a key room's
  // k and a chest room's $).
  setRole(role) {
    if (!ROOM_ROLES.includes(role) || role === this.role) {
      return false;
    }
    return this.edit(() => {
      this.role = role;
      if (role !== "start") {
        this.replaceAll(PLAYER_START_CHAR, ".");
        this.removeDoorRuns(OVERWORLD_EXIT_CHAR);
      }
      if (role !== "boss") {
        this.removeDoorRuns(ONWARD_DOOR_CHAR);
      }
      if (role !== "key") {
        this.replaceAll(KEY_CHAR, ".");
      }
      if (role !== "chest") {
        this.replaceAll(LOCKED_CHEST_CHAR, ".");
      }
      this.ensureRolePieces();
      this.version++;
      return true;
    });
  }

  // Adds what a start, boss, key or chest room cannot do without, where there is room for it.
  ensureRolePieces() {
    const rows = this.rowsText().join("");
    if (this.role === "start") {
      if (!rows.includes(PLAYER_START_CHAR)) {
        this.putAtFreeFloor(PLAYER_START_CHAR);
      }
      if (!rows.includes(OVERWORLD_EXIT_CHAR)) {
        this.placeOnWall(OVERWORLD_EXIT_CHAR, "S", 2);
      }
    }
    if (this.role === "boss" && !rows.includes(ONWARD_DOOR_CHAR)) {
      this.placeOnWall(ONWARD_DOOR_CHAR, "N", Math.floor(this.cols / 2));
    }
    if (this.role === "key" && !rows.includes(KEY_CHAR)) {
      this.putAtFreeFloor(KEY_CHAR);
    }
    if (this.role === "chest" && !rows.includes(LOCKED_CHEST_CHAR)) {
      this.putAtFreeFloor(LOCKED_CHEST_CHAR);
    }
  }

  // Puts a character on the floor tile nearest the middle that is plain floor.
  putAtFreeFloor(char) {
    const cx = Math.floor(this.cols / 2);
    const cy = Math.floor(this.rows / 2);
    let best = null;
    for (let r = 1; r < this.rows - 1; r++) {
      for (let c = 1; c < this.cols - 1; c++) {
        const distance = Math.abs(c - cx) + Math.abs(r - cy);
        if (this.grid[r][c] === "." && (best === null || distance < best.distance)) {
          best = { c, r, distance };
        }
      }
    }
    if (best !== null) {
      this.grid[best.r][best.c] = char;
    }
  }

  // Tries places along a wall, nearest the preferred one first, until a door fits.
  placeOnWall(char, side, preferred) {
    const length = side === "N" || side === "S" ? this.cols : this.rows;
    const order = Array.from({ length: length - 2 }, (_, i) => i + 1)
      .sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred));
    for (const along of order) {
      const cell = this.wallCell(side, along);
      if (this.placeDoor(cell.col, cell.row, char)) {
        return true;
      }
    }
    return false;
  }

  // Makes the room this many tiles wide and tall (within what a room may be). Tiles inside and doors
  // keep their place counted from the top left corner.
  setSize(cols, rows) {
    cols = Math.max(EDITOR_MIN_COLS, Math.min(SCREEN_COLS, Math.round(cols)));
    rows = Math.max(EDITOR_MIN_ROWS, Math.min(SCREEN_ROWS, Math.round(rows)));
    if (cols === this.cols && rows === this.rows) {
      return false;
    }
    return this.edit(() => {
      const old = this.grid;
      const oldCols = this.cols;
      const oldRows = this.rows;
      const next = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) =>
        r === 0 || c === 0 || r === rows - 1 || c === cols - 1 ? "#" : "."));
      for (let r = 1; r < rows - 1 && r < oldRows - 1; r++) {
        for (let c = 1; c < cols - 1 && c < oldCols - 1; c++) {
          next[r][c] = old[r][c];
        }
      }
      for (let c = 1; c < cols - 1 && c < oldCols - 1; c++) {
        next[0][c] = old[0][c];
        next[rows - 1][c] = old[oldRows - 1][c];
      }
      for (let r = 1; r < rows - 1 && r < oldRows - 1; r++) {
        next[r][0] = old[r][0];
        next[r][cols - 1] = old[r][oldCols - 1];
      }
      this.grid = next;
      this.fixDoors();
      this.fixWallSpikes();
      this.ensureRolePieces();
      this.version++;
      return true;
    });
  }

  // Empties the room: bare floor inside, and the doors and the pieces its role needs stay.
  clear() {
    return this.edit(() => {
      for (let r = 1; r < this.rows - 1; r++) {
        for (let c = 1; c < this.cols - 1; c++) {
          this.grid[r][c] = ".";
        }
      }
      this.patrols = [];
      this.wallSpikes = undefined;
      this.ensureRolePieces();
      this.version++;
      return true;
    });
  }

  setName(name) {
    this.name = name;
    this.version++;
  }

  // The enemy routes that still make sense: each starts on a pathing enemy and stops on walkable tiles.
  validPatrols() {
    return this.patrols.filter((route) => route.length >= 2
      && isPathingEnemyChar(this.cellAt(route[0].col, route[0].row))
      && route.every((stop) => {
        const char = this.cellAt(stop.col, stop.row);
        return char !== null && isWalkableChar(char);
      }));
  }

  // The room as a template, in the shape of room-templates.js.
  toTemplate() {
    const template = { name: this.name, role: this.role, rows: this.rowsText() };
    if (this.hasBallrog() && this.wallSpikes !== undefined) {
      template.wallSpikes = this.wallSpikes.map((spike) => ({ ...spike }));
    }
    const patrols = this.validPatrols();
    if (patrols.length > 0) {
      template.patrols = patrols.map((route) => route.map((stop) => ({ col: stop.col, row: stop.row })));
    }
    return template;
  }

  problems(takenNames = []) {
    return roomProblems(this.toTemplate(), takenNames);
  }
}

// The room for Play Test: a real room made from the template, with the player standing where the @
// is, or else just inside the first door. It has no neighbors, so its doors stay shut. A key room
// has its key lying where the k is and a chest room its locked chest where the $ is, in red (a
// dungeon gives them their colors, see dungeon-locks.js). x and y are where it sits in the world.
// The template must be a good one (see roomProblems).
function buildEditorTestRoom(template, x, y) {
  const parsed = parseRoomTemplate(template);
  if (!parsed.player) {
    const door = parsed.doors[0];
    const inside = door ? doorTiles(parsed.cols, parsed.rows, door.side, door.start).inside[0] : null;
    parsed.player = inside || { col: Math.floor(parsed.cols / 2), row: Math.floor(parsed.rows / 2) };
  }
  const room = new TemplateRoom(x, y, parsed);
  addChestAtSpot(room, "red");
  addKeyAtSpot(room, "red");
  return room;
}
