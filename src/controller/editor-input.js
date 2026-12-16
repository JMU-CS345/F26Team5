// The room editor's screen as data: what is on it, what each click or key does, and the state of the
// editing session (the room, the tool, the saved rooms). No p5 drawing calls, so Jasmine can test it.
// editor-view.js draws it and editor-screen.js connects it to the mouse and the keyboard.
// Load after room-editor.js and custom-rooms.js.

const EDITOR_STATUS_FRAMES = 240; // how long a message stays on the screen
const EDITOR_GUARD_FRAMES = 240; // how long a second press may confirm throwing something away
const EDITOR_TOOLTIP_DELAY = 12; // frames the mouse rests on a button before its help shows
const EDITOR_GRID_AREA = Object.freeze({ x: 184, y: 64, w: 856, h: 600 });
const EDITOR_CATEGORY_TOP = 64;
const EDITOR_CATEGORY_ROW_STEP = 34;
const EDITOR_PALETTE_ROW_STEP = 38;
const EDITOR_PALETTE_TOP = EDITOR_CATEGORY_TOP + 2 * EDITOR_CATEGORY_ROW_STEP + 8;
const EDITOR_LIBRARY_ROWS = 14; // rooms shown at once in the library
const EDITOR_LIBRARY_ROW_HEIGHT = 34;
const EDITOR_LIBRARY_AREA = Object.freeze({ x: 184, y: 112, w: 856 });
const EDITOR_TEST_CLASSES = Object.freeze(["Fire", "Ice", "Electric"]);

const EDITOR_PALETTE_CATEGORIES = Object.freeze([
  Object.freeze({ id: "terrain", label: "Terrain", chars: Object.freeze(["#", ".", "o", "x"]) }),
  Object.freeze({ id: "markers", label: "Markers", chars: Object.freeze(["+", "=", ">", "@"]) }),
  Object.freeze({ id: "objects", label: "Objects", chars: Object.freeze([
    "C", "k", "$", "b", "q", "^", "w", "!", "F", "W", "N"
  ]) }),
  Object.freeze({ id: "enemies", label: "Enemies", enemyTypes: true })
]);

function editorCategoryChars(category) {
  return category.enemyTypes
    ? EDITOR_PALETTE.filter((item) => ENEMY_CHARS[item.char] !== undefined).map((item) => item.char)
    : category.chars;
}

function editorCategoryFor(char) {
  return EDITOR_PALETTE_CATEGORIES.find((category) => editorCategoryChars(category).includes(char)) || null;
}

function editorPaletteDisabledReason(item, editor) {
  if (item.roles && !item.roles.includes(editor.role)) {
    return item.label + " is only for " + item.roles.join(" or ") + " rooms.";
  }
  if (item.char === WALL_SPIKE_TOOL && !editor.hasBallrog()) {
    return "Wall spikes need Ballrog in the room.";
  }
  return null;
}

// Every tile on the straight line between two tiles, so a fast drag leaves no gaps.
function editorLineCells(col0, row0, col1, row1) {
  const cells = [];
  const dc = Math.abs(col1 - col0);
  const dr = -Math.abs(row1 - row0);
  const stepC = col0 < col1 ? 1 : -1;
  const stepR = row0 < row1 ? 1 : -1;
  let err = dc + dr;
  let col = col0;
  let row = row0;
  for (;;) {
    cells.push({ col, row });
    if (col === col1 && row === row1) {
      return cells;
    }
    const doubled = 2 * err;
    if (doubled >= dr) {
      err += dr;
      col += stepC;
    }
    if (doubled <= dc) {
      err += dc;
      row += stepR;
    }
  }
}

class EditorSession {
  // storage is where saved rooms are kept (null when the browser blocks it). builtIns are the rooms
  // that come with the game: they can be opened as a copy but never changed.
  constructor(storage, builtIns = ROOM_TEMPLATES) {
    this.storage = storage;
    this.builtIns = builtIns;
    this.library = loadCustomRooms(storage);
    this.libraryVersion = 0;
    this.rowsCache = null;
    this.mode = "edit"; // "edit" or "library"
    this.libraryIndex = 0;
    this.paletteCategory = "terrain";
    this.selected = "#"; // the palette character being painted
    this.eraser = false;
    this.pathMode = false;
    this.pathStart = null;
    this.nameFocused = false;
    this.nameSelected = false; // the name is all selected, so the next key replaces it
    this.message = "";
    this.messageFrames = 0;
    this.guard = null; // which throw-away action has been asked for once, and waits for a second press
    this.guardFrames = 0;
    this.lastCell = null; // the tile the current stroke touched last
    this.problemsCache = null;
    this.tipsCache = null;
    this.hoverId = null; // the widget the mouse is resting on
    this.hoverFrames = 0;
    this.open(new RoomEditor(), [false, false, false], null);
    this.testLoadoutOpen = false;
    this.testClass = "Fire";
    this.testWeapon = "Fireballer";
    this.testAllSkills = true;
  }

  // Starts working on a room. savedName is the name it has in the library, or null if it is not there.
  open(editor, stages, savedName) {
    this.editor = editor;
    this.stages = stages.slice();
    this.savedName = savedName;
    this.mode = "edit";
    this.nameFocused = false;
    this.nameSelected = false;
    this.lastCell = null;
    this.pathMode = false;
    this.pathStart = null;
    this.cleanKey = this.currentKey();
  }

  currentKey() {
    return JSON.stringify([this.editor.toTemplate(), this.stages]);
  }

  // True when the room has changed since it was opened or saved.
  isDirty() {
    return this.currentKey() !== this.cleanKey;
  }

  say(text) {
    this.message = text;
    this.messageFrames = EDITOR_STATUS_FRAMES;
  }

  // Counts the message and the "press again" window down. Call once a frame.
  tick() {
    if (this.messageFrames > 0 && --this.messageFrames === 0) {
      this.message = "";
    }
    if (this.guardFrames > 0 && --this.guardFrames === 0) {
      this.guard = null;
    }
  }

  // For something that throws work away: the first press only warns, a second press soon after does
  // it. Anything with nothing to lose goes ahead at once. Returns whether to go ahead.
  confirmed(what, loses = this.isDirty()) {
    if (!loses || this.guard === what) {
      this.guard = null;
      return true;
    }
    this.guard = what;
    this.guardFrames = EDITOR_GUARD_FRAMES;
    this.say("This room has changes that are not saved. Press again to go on without them.");
    return false;
  }

  builtInNames() {
    return this.builtIns.map((t) => t.name);
  }

  // The names this room may not use: every other room's.
  takenNames() {
    return [...this.builtInNames(), ...this.library.filter((e) => e.name !== this.savedName).map((e) => e.name)];
  }

  // The problems with the room as drawn now, as sentences.
  problems() {
    // A new room starts counting its versions again, so the cache must also know which room it is for.
    const key = this.editor.version + "|" + this.editor.name + "|" + this.libraryVersion;
    if (this.problemsCache === null || this.problemsCache.editor !== this.editor || this.problemsCache.key !== key) {
      this.problemsCache = { editor: this.editor, key, list: this.editor.problems(this.takenNames()) };
    }
    return this.problemsCache.list;
  }

  // Advice about the room that does not stop it being used (see roomTips), as sentences.
  tips() {
    const key = this.editor.version;
    if (this.tipsCache === null || this.tipsCache.editor !== this.editor || this.tipsCache.key !== key) {
      this.tipsCache = { editor: this.editor, key, list: roomTips(this.editor.toTemplate()) };
    }
    return this.tipsCache.list;
  }

  // ---- help

  // Tells the session what the mouse is over this frame (the result of editorHit, or null). Help for
  // a button shows once the mouse has rested on it a moment.
  updateHover(hit) {
    const id = hit !== null && hit.type === "widget" ? hit.id : null;
    if (id !== this.hoverId) {
      this.hoverId = id;
      this.hoverFrames = 0;
    } else if (id !== null) {
      this.hoverFrames++;
    }
  }

  // The id of the widget whose help should show now, or null.
  tooltipId() {
    return this.hoverId !== null && this.hoverFrames >= EDITOR_TOOLTIP_DELAY ? this.hoverId : null;
  }

  // ---- painting

  selectItem(char) {
    const item = editorPaletteItem(char);
    if (item === null) {
      return false;
    }
    const disabledReason = editorPaletteDisabledReason(item, this.editor);
    if (disabledReason !== null) {
      this.say(disabledReason);
      return false;
    }
    this.paletteCategory = editorCategoryFor(char).id;
    this.selected = char;
    this.eraser = false;
    this.pathMode = false;
    this.pathStart = null;
    return true;
  }

  selectCategory(id) {
    const category = EDITOR_PALETTE_CATEGORIES.find((entry) => entry.id === id);
    if (category === undefined || category.id === this.paletteCategory) {
      return false;
    }
    this.paletteCategory = category.id;
    const chars = editorCategoryChars(category);
    if (!chars.includes(this.selected)) {
      this.selected = chars[0];
      this.eraser = false;
      this.pathMode = false;
      this.pathStart = null;
    }
    return true;
  }

  toggleEraser() {
    this.eraser = !this.eraser;
    this.pathMode = false;
    this.pathStart = null;
  }

  // Click a pathing enemy to set its route; while editing, right-click one to clear its route.
  patrolCell(col, row, erase = false) {
    const char = this.editor.cellAt(col, row);
    if (erase) {
      if (!isPathingEnemyChar(char)) {
        this.say("Right-click a pathing enemy to clear its path.");
        return;
      }
      if (!this.editor.clearPatrol(col, row)) {
        this.say("This enemy has no path to clear.");
      }
      if (this.pathStart && this.pathStart.col === col && this.pathStart.row === row) {
        this.pathStart = null;
      }
      return;
    }
    if (isPathingEnemyChar(char)) {
      this.paletteCategory = editorCategoryFor(char).id;
      this.selected = char;
      this.eraser = false;
      this.pathMode = true;
      this.pathStart = { col, row, reset: true };
      this.say("Enemy selected. Click walkable tiles in order to draw its path.");
      return;
    }
    if (this.pathStart === null) {
      this.say("Click a pathing enemy in the room to start its path.");
      return;
    }
    const changed = this.editor.addPatrolStop(
      this.pathStart.col, this.pathStart.row, col, row, this.pathStart.reset
    );
    if (changed) {
      this.pathStart.reset = false;
    } else if (this.editor.message !== "") {
      this.say(this.editor.message);
    }
  }

  strokeCell(col, row, erase) {
    const changed = erase || this.eraser ? this.editor.erase(col, row) : this.editor.paint(col, row, this.selected);
    if (!changed && this.editor.message !== "") {
      this.say(this.editor.message);
    }
    return changed;
  }

  // The mouse went down on a tile. erase is true for the right button.
  pressCell(col, row, erase = false) {
    this.nameFocused = false;
    this.nameSelected = false;
    this.editor.beginEdit();
    this.lastCell = { col, row };
    this.strokeCell(col, row, erase);
  }

  // The mouse moved to another tile with the button down.
  dragCell(col, row, erase = false) {
    if (this.lastCell === null || (this.lastCell.col === col && this.lastCell.row === row)) {
      return;
    }
    for (const cell of editorLineCells(this.lastCell.col, this.lastCell.row, col, row).slice(1)) {
      this.strokeCell(cell.col, cell.row, erase);
    }
    this.lastCell = { col, row };
  }

  releaseStroke() {
    this.editor.endEdit();
    this.lastCell = null;
  }

  // ---- the name

  // Clicking the name box selects the whole name, so typing replaces it.
  focusName() {
    this.nameFocused = true;
    this.nameSelected = true;
  }

  typeName(char) {
    const before = this.nameSelected ? "" : this.editor.name;
    this.nameSelected = false;
    this.editor.setName(cleanRoomName(before + char));
  }

  backspaceName() {
    const before = this.nameSelected ? "" : this.editor.name.slice(0, -1);
    this.nameSelected = false;
    this.editor.setName(before);
  }

  // ---- saving, opening, starting over

  save() {
    const template = this.editor.toTemplate();
    const name = template.name;
    if (!ROOM_NAME_PATTERN.test(name)) {
      this.say("Give the room a name first: lowercase letters, digits and hyphens.");
      return false;
    }
    if (this.builtInNames().includes(name)) {
      this.say("A room that comes with the game is already called " + name + ".");
      return false;
    }
    if (this.library.some((e) => e.name === name && e.name !== this.savedName)) {
      this.say("Another saved room is already called " + name + ".");
      return false;
    }
    const entry = { ...template, stages: this.stages.slice() };
    const index = this.library.findIndex((e) => e.name === this.savedName);
    if (index >= 0) {
      this.library[index] = entry;
    } else {
      this.library.push(entry);
    }
    this.savedName = name;
    this.libraryVersion++;
    this.cleanKey = this.currentKey();
    if (!saveCustomRooms(this.storage, this.library)) {
      this.say("The browser would not keep the room. Use Export to keep a copy.");
      return false;
    }
    const problems = this.problems();
    if (problems.length > 0) {
      this.say("Saved, but it cannot be used in a dungeon until its problems are fixed.");
    } else if (this.stages.some((on) => on)) {
      this.say("Saved. Dungeons can use it now.");
    } else {
      this.say("Saved. Tick a dungeon on the right to use it in runs.");
    }
    return true;
  }

  newRoom(role = "normal") {
    if (!this.confirmed("new")) {
      return false;
    }
    const editor = new RoomEditor();
    if (role !== "normal") {
      editor.makeBlank(role, EDITOR_DEFAULT_COLS, EDITOR_DEFAULT_ROWS);
    }
    this.open(editor, [false, false, false], null);
    this.editor.setName(this.uniqueName("new-room"));
    this.cleanKey = this.currentKey();
    return true;
  }

  // A name like this one that no other room has: new-room, new-room-2, new-room-3 ...
  uniqueName(base) {
    const taken = this.takenNames();
    let name = base;
    for (let n = 2; taken.includes(name); n++) {
      name = base + "-" + n;
    }
    return name;
  }

  // The rooms the library lists: the saved ones, then the ones that come with the game.
  libraryRows() {
    if (this.rowsCache === null || this.rowsCache.version !== this.libraryVersion) {
      const taken = this.builtInNames();
      const mine = this.library.map((entry) => ({
        name: entry.name,
        role: entry.role,
        size: entry.rows[0].length + "x" + entry.rows.length,
        source: "mine",
        stages: entry.stages,
        usable: roomProblems(customRoomTemplate(entry), taken).length === 0
      }));
      const builtIn = this.builtIns.map((t) => ({
        name: t.name,
        role: t.role || "normal",
        size: t.rows[0].length + "x" + t.rows.length,
        source: "built-in",
        stages: null,
        usable: true
      }));
      this.rowsCache = { version: this.libraryVersion, rows: [...mine, ...builtIn] };
    }
    return this.rowsCache.rows;
  }

  openLibrary() {
    this.mode = "library";
    this.nameFocused = false;
    this.libraryIndex = Math.min(this.libraryIndex, Math.max(0, this.libraryRows().length - 1));
  }

  moveLibrary(step) {
    const count = this.libraryRows().length;
    this.libraryIndex = Math.max(0, Math.min(count - 1, this.libraryIndex + step));
  }

  // Opens the room on a row of the library. A saved room opens to carry on with; a built-in room
  // opens as a copy under a new name, since those are never changed here.
  openLibraryRow(index) {
    const row = this.libraryRows()[index];
    if (row === undefined) {
      return false;
    }
    if (!this.confirmed("open")) {
      return false;
    }
    if (row.source === "mine") {
      const entry = this.library.find((e) => e.name === row.name);
      this.open(new RoomEditor(customRoomTemplate(entry)), entry.stages, entry.name);
    } else {
      const template = this.builtIns.find((t) => t.name === row.name);
      const editor = new RoomEditor(template);
      editor.name = this.uniqueName(template.name + "-copy");
      this.open(editor, [false, false, false], null);
      this.say("A copy of " + template.name + ". The original is not changed.");
    }
    return true;
  }

  // Deletes the saved room on a row of the library (a second press confirms). Built-in rooms stay.
  deleteLibraryRow(index) {
    const row = this.libraryRows()[index];
    if (row === undefined || row.source !== "mine") {
      this.say("Only your own rooms can be deleted.");
      return false;
    }
    if (!this.confirmed("delete:" + row.name, true)) {
      this.say("Press again to delete " + row.name + " for good.");
      return false;
    }
    this.library = this.library.filter((e) => e.name !== row.name);
    this.libraryVersion++;
    if (this.savedName === row.name) {
      this.savedName = null; // the room on the screen is no longer saved
      this.cleanKey = null;
    }
    saveCustomRooms(this.storage, this.library);
    this.moveLibrary(0);
    return true;
  }

  // ---- other buttons

  // Changes the kind of room. If the tool in hand is not for the new kind it goes back to the wall.
  setRole(role) {
    if (!this.editor.setRole(role)) {
      return;
    }
    const item = editorPaletteItem(this.selected);
    if (item.roles && !item.roles.includes(role)) {
      this.selected = "#";
      this.paletteCategory = "terrain";
    }
  }

  toggleStage(index) {
    this.stages[index] = !this.stages[index];
  }

  setTestClass(mageClass) {
    if (!EDITOR_TEST_CLASSES.includes(mageClass)) {
      return false;
    }
    this.testClass = mageClass;
    return true;
  }

  setTestWeapon(weaponName) {
    if (!Object.hasOwn(WEAPON_DEFS, weaponName)) {
      return false;
    }
    this.testWeapon = weaponName;
    return true;
  }

  toggleTestAllSkills() {
    this.testAllSkills = !this.testAllSkills;
  }

  openTestLoadout() {
    this.testLoadoutOpen = true;
  }

  closeTestLoadout() {
    this.testLoadoutOpen = false;
  }

  // The text to copy for the room on the screen.
  exportText() {
    return roomExportText({ ...this.editor.toTemplate(), stages: this.stages });
  }

  // The text to copy for every saved room, or null when there are none.
  exportAllText() {
    return this.library.length > 0 ? customRoomsExportText(this.library) : null;
  }

  // Asks to leave the editor. Returns { type: "back" } when it is fine to go.
  requestBack() {
    return this.confirmed("back") ? { type: "back" } : null;
  }

  // What a click on a widget does. Returns something for the sketch to do (copy text, test the room,
  // go back to the title), or null when the session dealt with it all itself.
  handleWidget(id) {
    if (id !== "name") {
      this.nameFocused = false;
      this.nameSelected = false;
    }
    if (id === "test-loadout") {
      this.openTestLoadout();
    } else if (id === "test-loadout-close") {
      this.closeTestLoadout();
    } else if (id.startsWith("test-class:")) {
      this.setTestClass(id.slice(11));
    } else if (id.startsWith("test-weapon:")) {
      this.setTestWeapon(id.slice(12));
    } else if (id === "test-all-skills") {
      this.toggleTestAllSkills();
    } else if (id === "name") {
      this.focusName();
    } else if (id.startsWith("role:")) {
      this.setRole(id.slice(5));
    } else if (id.startsWith("category:")) {
      this.selectCategory(id.slice(9));
    } else if (id.startsWith("pal:")) {
      this.selectItem(id.slice(4));
    } else if (id.startsWith("stage:")) {
      this.toggleStage(Number(id.slice(6)));
    } else if (id === "cols-") {
      this.editor.setSize(this.editor.cols - 1, this.editor.rows);
    } else if (id === "cols+") {
      this.editor.setSize(this.editor.cols + 1, this.editor.rows);
    } else if (id === "rows-") {
      this.editor.setSize(this.editor.cols, this.editor.rows - 1);
    } else if (id === "rows+") {
      this.editor.setSize(this.editor.cols, this.editor.rows + 1);
    } else if (id === "eraser") {
      this.toggleEraser();
    } else if (id === "undo") {
      this.editor.undo();
      this.pathStart = null;
    } else if (id === "redo") {
      this.editor.redo();
      this.pathStart = null;
    } else if (id === "clear") {
      this.editor.clear();
      this.pathStart = null;
    } else if (id === "save") {
      this.save();
    } else if (id === "library") {
      this.openLibrary();
    } else if (id === "new") {
      this.newRoom();
    } else if (id === "back") {
      return this.requestBack();
    } else if (id === "export") {
      return { type: "copy", text: this.exportText(), filename: this.editor.name + ".txt" };
    } else if (id === "export-all") {
      const text = this.exportAllText();
      if (text === null) {
        this.say("There are no saved rooms to export yet.");
        return null;
      }
      return { type: "copy", text, filename: "my-rooms.txt" };
    } else if (id === "test") {
      const problems = this.problems();
      if (problems.length > 0) {
        this.say("Fix this before testing: " + problems[0]);
        return null;
      }
      return {
        type: "test",
        template: this.editor.toTemplate(),
        loadout: {
          mageClass: this.testClass,
          weapon: this.testWeapon,
          allSkills: this.testAllSkills
        }
      };
    }
    return null;
  }

  // A key press. Returns { handled, effect }: handled says whether the key meant something here (so
  // the page should not act on it too), effect is what the sketch should do, as for handleWidget.
  handleKey({ key, keyCode, ctrl = false, shift = false }) {
    const done = (effect = null) => ({ handled: true, effect });
    if (this.testLoadoutOpen) {
      if (keyCode === 27) {
        this.closeTestLoadout();
        return done();
      }
      return { handled: false, effect: null };
    }
    if (this.mode === "library") {
      if (keyCode === 38 || keyCode === 87) {
        this.moveLibrary(-1);
      } else if (keyCode === 40 || keyCode === 83) {
        this.moveLibrary(1);
      } else if (keyCode === 13) {
        this.openLibraryRow(this.libraryIndex);
      } else if (keyCode === 46 || keyCode === 8) {
        this.deleteLibraryRow(this.libraryIndex);
      } else if (keyCode === 27) {
        this.mode = "edit";
      } else {
        return { handled: false, effect: null };
      }
      return done();
    }
    if (this.nameFocused) {
      if (keyCode === 13 || keyCode === 27 || keyCode === 9) {
        this.nameFocused = false;
        this.nameSelected = false;
      } else if (keyCode === 8) {
        this.backspaceName();
      } else if (typeof key === "string" && key.length === 1 && !ctrl) {
        this.typeName(key);
      } else {
        return { handled: false, effect: null };
      }
      return done();
    }
    if (ctrl && keyCode === 90) {
      if (shift) {
        this.editor.redo();
      } else {
        this.editor.undo();
      }
      this.pathStart = null;
      return done();
    }
    if (ctrl && keyCode === 89) {
      this.editor.redo();
      this.pathStart = null;
      return done();
    }
    if (ctrl && keyCode === 83) {
      this.save();
      return done();
    }
    if (keyCode === 27) {
      if (this.pathMode) {
        this.pathMode = false;
        this.pathStart = null;
        return done();
      }
      return done(this.requestBack());
    }
    if (!ctrl && (keyCode === 69)) {
      this.toggleEraser();
      return done();
    }
    return { handled: false, effect: null };
  }
}

// ---- where everything is on the screen

// Everything clickable, and where the room's grid is, for the session as it is now. Widgets are
// { id, x, y, w, h, label, ... } and the grid is { x, y, cell, cols, rows }.
function editorLayout(session) {
  const { editor } = session;
  const widgets = [];
  const add = (id, x, y, w, h, label, extra = {}) => widgets.push({ id, x, y, w, h, label, ...extra });

  add("name", 184, 10, 230, 36, editor.name, { focused: session.nameFocused });
  ROOM_ROLES.forEach((role, i) => {
    add("role:" + role, 430 + i * 60, 10, 56, 36, role.charAt(0).toUpperCase() + role.slice(1), { on: editor.role === role });
  });
  add("cols-", 748, 10, 28, 36, "-");
  add("cols+", 836, 10, 28, 36, "+");
  add("rows-", 884, 10, 28, 36, "-");
  add("rows+", 972, 10, 28, 36, "+");

  EDITOR_PALETTE_CATEGORIES.forEach((category, i) => {
    add("category:" + category.id, 12 + (i % 2) * 84,
      EDITOR_CATEGORY_TOP + Math.floor(i / 2) * EDITOR_CATEGORY_ROW_STEP, 80, 28, category.label,
      { on: session.paletteCategory === category.id });
  });
  const category = EDITOR_PALETTE_CATEGORIES.find((entry) => entry.id === session.paletteCategory);
  const categoryChars = editorCategoryChars(category);
  const paletteItems = EDITOR_PALETTE.filter((item) => categoryChars.includes(item.char));
  paletteItems.forEach((item, i) => {
    const disabledReason = editorPaletteDisabledReason(item, editor);
    add("pal:" + item.char, 12 + (i % 2) * 84,
      EDITOR_PALETTE_TOP + Math.floor(i / 2) * EDITOR_PALETTE_ROW_STEP, 80, EDITOR_PALETTE_ROW_STEP, item.label,
      { char: item.char, on: !session.eraser && session.selected === item.char,
        disabled: disabledReason !== null, disabledReason });
  });
  const x = 1056;
  add("test", x, 64, 212, 44, "Play Test", { primary: true });
  add("save", x, 116, 212, 32, "Save");
  add("export", x, 154, 103, 32, "Export");
  add("export-all", x + 109, 154, 103, 32, "Export all");
  add("undo", x, 192, 103, 32, "Undo", { disabled: editor.undoStack.length === 0 });
  add("redo", x + 109, 192, 103, 32, "Redo", { disabled: editor.redoStack.length === 0 });
  add("eraser", x, 230, 103, 32, "Eraser", { on: session.eraser });
  add("clear", x + 109, 230, 103, 32, "Clear");
  add("test-loadout", x, 268, 212, 32, "Test Loadout");
  add("library", x, 306, 103, 32, "Library");
  add("new", x + 109, 306, 103, 32, "New");
  DUNGEON_DEFINITIONS.forEach((definition, i) => {
    add("stage:" + i, x, 366 + i * 32, 212, 28, definition.name, { on: session.stages[i] === true, checkbox: true });
  });
  add("back", x, 660, 212, 32, "Back to title");

  if (session.testLoadoutOpen) {
    const modalX = 300;
    const modalY = 170;
    add("test-loadout-close", modalX + 548, modalY + 12, 88, 32, "Close");
    EDITOR_TEST_CLASSES.forEach((mageClass, i) => {
      add("test-class:" + mageClass, modalX + 24 + i * 108, modalY + 82, 100, 36, mageClass,
        { on: session.testClass === mageClass });
    });
    Object.keys(WEAPON_DEFS).forEach((weaponName, i) => {
      const weaponLabel = WEAPON_DEFS[weaponName].options.name;
      add("test-weapon:" + weaponName,
        modalX + 24 + (i % 2) * 306,
        modalY + 150 + Math.floor(i / 2) * 44,
        298, 36, weaponLabel, { on: session.testWeapon === weaponName });
    });
    add("test-all-skills", modalX + 24, modalY + 338, 298, 36, "Give all skills",
      { checkbox: true, on: session.testAllSkills });
  }

  const area = EDITOR_GRID_AREA;
  const cell = Math.max(8, Math.floor(Math.min(area.w / editor.cols, area.h / editor.rows)));
  const grid = {
    x: area.x + Math.floor((area.w - cell * editor.cols) / 2),
    y: area.y + Math.floor((area.h - cell * editor.rows) / 2),
    cell,
    cols: editor.cols,
    rows: editor.rows
  };
  return { widgets, grid };
}

function editorContains(box, x, y) {
  return x >= box.x && y >= box.y && x < box.x + box.w && y < box.y + box.h;
}

// What is at a point of the screen: { type: "widget", id }, { type: "cell", col, row } or null.
// A disabled widget is still found (the session explains why it does nothing).
function editorHit(layout, x, y) {
  const widget = layout.widgets.find((w) => editorContains(w, x, y));
  if (widget) {
    return { type: "widget", id: widget.id };
  }
  const { grid } = layout;
  const col = Math.floor((x - grid.x) / grid.cell);
  const row = Math.floor((y - grid.y) / grid.cell);
  if (x >= grid.x && y >= grid.y && col < grid.cols && row < grid.rows) {
    return { type: "cell", col, row };
  }
  return null;
}

// The library list: which rooms show (from first on) and where each row is.
function editorLibraryLayout(session) {
  const count = session.libraryRows().length;
  const first = Math.max(0, Math.min(session.libraryIndex - Math.floor(EDITOR_LIBRARY_ROWS / 2), count - EDITOR_LIBRARY_ROWS));
  const rows = [];
  for (let i = first; i < Math.min(count, first + EDITOR_LIBRARY_ROWS); i++) {
    rows.push({
      index: i,
      x: EDITOR_LIBRARY_AREA.x,
      y: EDITOR_LIBRARY_AREA.y + (i - first) * EDITOR_LIBRARY_ROW_HEIGHT,
      w: EDITOR_LIBRARY_AREA.w,
      h: EDITOR_LIBRARY_ROW_HEIGHT - 4
    });
  }
  return { first, rows, back: { x: 1056, y: 660, w: 212, h: 32 } };
}

// The library row (its index) at a point, "back" for the back button, or null.
function editorLibraryHit(session, x, y) {
  const layout = editorLibraryLayout(session);
  if (editorContains(layout.back, x, y)) {
    return "back";
  }
  const row = layout.rows.find((r) => editorContains(r, x, y));
  return row ? row.index : null;
}
