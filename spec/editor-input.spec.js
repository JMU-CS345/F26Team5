// The room editor's session: tools, saving, the library, keys, and where things are on the screen.

describe("EditorSession", function () {
  let storage;
  let session;

  const count = (char) => session.editor.rowsText().join("").split(char).length - 1;
  const key = (keyCode, extra = {}) => session.handleKey({ key: extra.key || "", keyCode, ...extra });

  beforeEach(function () {
    storage = fakeStorage();
    session = new EditorSession(storage);
  });

  describe("painting with the mouse", function () {
    it("paints the selected item where the mouse goes down and drags", function () {
      session.selectItem("J");
      session.pressCell(5, 5);
      session.dragCell(9, 5);
      session.releaseStroke();
      expect(count("J")).toBe(5); // a fast drag leaves no gaps
      expect(session.editor.undoStack.length).toBe(1);
    });

    it("erases with the right button or the eraser", function () {
      session.selectItem("J");
      session.pressCell(5, 5);
      session.pressCell(5, 5, true);
      session.releaseStroke();
      expect(count("J")).toBe(0);
      session.pressCell(6, 6);
      session.releaseStroke();
      session.toggleEraser();
      session.pressCell(6, 6);
      session.releaseStroke();
      expect(count("J")).toBe(0);
    });

    it("says why a tile was refused", function () {
      session.selectItem("J");
      session.pressCell(5, 0);
      session.releaseStroke();
      expect(session.message).toContain("outer wall");
    });

    it("lets the message fade", function () {
      session.say("hello");
      for (let i = 0; i < EDITOR_STATUS_FRAMES; i++) {
        session.tick();
      }
      expect(session.message).toBe("");
    });

    it("only offers a tool the kind of room can use", function () {
      expect(session.selectItem("@")).toBe(false);
      expect(session.selected).not.toBe("@");
      session.setRole("start");
      expect(session.selectItem("@")).toBe(true);
      session.setRole("normal"); // the player tool is not for this kind of room
      expect(session.selected).toBe("#");
    });

    it("only offers wall spikes in rooms with Ballrog", function () {
      session.selectCategory("objects");
      const spikeButton = () => editorLayout(session).widgets.find((item) => item.id === "pal:" + WALL_SPIKE_TOOL);
      expect(spikeButton().disabled).toBe(true);
      expect(spikeButton().disabledReason).toBe("Wall spikes need Ballrog in the room.");
      expect(session.selectItem(WALL_SPIKE_TOOL)).toBe(false);
      session.editor.paint(12, 7, "R");
      expect(spikeButton().disabled).toBe(false);
      expect(spikeButton().disabledReason).toBeNull();
      expect(session.selectItem(WALL_SPIKE_TOOL)).toBe(true);
    });

    it("switches categories and keeps the selected tool in the visible palette", function () {
      expect(session.paletteCategory).toBe("terrain");
      expect(session.handleWidget("category:enemies")).toBeNull();
      expect(session.paletteCategory).toBe("enemies");
      expect(session.selected).toBe("J");
      expect(session.selectItem("D")).toBe(true);
      expect(session.paletteCategory).toBe("enemies");
      expect(session.selectCategory("objects")).toBe(true);
      expect(session.selected).toBe("C");
      expect(session.selectCategory("unknown")).toBe(false);
    });

    it("starts an enemy path by clicking its enemy and clears the path with right-click", function () {
      session.editor.paint(5, 5, "L");
      session.patrolCell(5, 5);
      expect(session.pathMode).toBe(true);
      expect(session.paletteCategory).toBe("enemies");
      session.patrolCell(8, 5);
      session.patrolCell(8, 8);
      expect(session.editor.toTemplate().patrols).toEqual([
        [{ col: 5, row: 5 }, { col: 8, row: 5 }, { col: 8, row: 8 }]
      ]);
      session.patrolCell(5, 5, true);
      expect(session.editor.toTemplate().patrols).toBeUndefined();
      expect(session.editor.cellAt(5, 5)).toBe("L");
    });

    it("uses Escape to finish path editing before leaving the editor", function () {
      session.editor.paint(5, 5, "L");
      session.patrolCell(5, 5);
      expect(key(27)).toEqual({ handled: true, effect: null });
      expect(session.pathMode).toBe(false);
    });

    it("leaves path mode when a different room is opened", function () {
      session.editor.paint(5, 5, "L");
      session.patrolCell(5, 5);
      session.open(new RoomEditor(), [false, false, false], null);
      expect(session.pathMode).toBe(false);
    });
  });

  describe("saving", function () {
    it("keeps the room in storage, and a new session finds it", function () {
      session.editor.setName("first");
      expect(session.save()).toBe(true);
      expect(new EditorSession(storage).library.map((r) => r.name)).toEqual(["first"]);
    });

    it("saves over the same room, and renames it without leaving a copy", function () {
      session.editor.setName("first");
      session.save();
      session.editor.paint(5, 5, "J");
      session.save();
      session.editor.setName("renamed");
      session.save();
      expect(session.library.length).toBe(1);
      expect(session.library[0].name).toBe("renamed");
      expect(session.library[0].rows.join("")).toContain("J");
    });

    it("remembers which dungeons use the room", function () {
      session.editor.setName("first");
      session.toggleStage(1);
      session.save();
      expect(new EditorSession(storage).library[0].stages).toEqual([false, true, false]);
      expect(usableCustomTemplates(loadCustomRooms(storage), 1).length).toBe(1);
      expect(usableCustomTemplates(loadCustomRooms(storage), 0).length).toBe(0);
    });

    it("refuses a missing name, a built-in name and another room's name", function () {
      session.editor.setName("");
      expect(session.save()).toBe(false);
      session.editor.setName("pillars");
      expect(session.save()).toBe(false);
      expect(session.message).toContain("comes with the game");
      session.editor.setName("mine");
      session.save();
      session.newRoom();
      session.editor.setName("mine");
      expect(session.save()).toBe(false);
      expect(session.message).toContain("Another saved room");
    });

    it("saves a room with problems as a draft that dungeons will not use", function () {
      session.editor.setName("draft");
      session.toggleStage(0);
      session.editor.paint(23, 6, "#"); // shut the east door
      session.editor.paint(0, 6, "#"); // and the west one
      expect(session.problems().length).toBeGreaterThan(0);
      expect(session.save()).toBe(true);
      expect(session.message).toContain("cannot be used");
      expect(usableCustomTemplates(session.library, 0)).toEqual([]);
    });

    it("says so when the browser will not keep it, and keeps the room for the session", function () {
      const blocked = new EditorSession(null);
      blocked.editor.setName("kept");
      expect(blocked.save()).toBe(false);
      expect(blocked.message).toContain("Export");
      expect(blocked.library.length).toBe(1);
    });
  });

  describe("unsaved changes", function () {
    it("knows when the room has changed since it was saved", function () {
      session.editor.setName("first");
      session.save();
      expect(session.isDirty()).toBe(false);
      session.editor.paint(5, 5, "J");
      expect(session.isDirty()).toBe(true);
      session.save();
      expect(session.isDirty()).toBe(false);
      session.toggleStage(2);
      expect(session.isDirty()).toBe(true);
    });

    it("asks twice before throwing changes away, and not at all when there are none", function () {
      expect(session.requestBack()).toEqual({ type: "back" });
      session.editor.paint(5, 5, "J");
      expect(session.requestBack()).toBeNull();
      expect(session.message).toContain("not saved");
      expect(session.requestBack()).toEqual({ type: "back" });
    });

    it("lets the second press lapse after a while", function () {
      session.editor.paint(5, 5, "J");
      session.requestBack();
      for (let i = 0; i < EDITOR_GUARD_FRAMES; i++) {
        session.tick();
      }
      expect(session.requestBack()).toBeNull();
    });

    it("protects a new room the same way", function () {
      session.editor.paint(5, 5, "J");
      expect(session.newRoom()).toBe(false);
      expect(count("J")).toBe(1);
      expect(session.newRoom()).toBe(true);
      expect(count("J")).toBe(0);
    });
  });

  describe("the library", function () {
    it("lists saved rooms first, then the ones that come with the game", function () {
      session.editor.setName("first");
      session.save();
      const rows = session.libraryRows();
      expect(rows[0]).toEqual(jasmine.objectContaining({ name: "first", source: "mine", usable: true }));
      expect(rows[1].source).toBe("built-in");
      expect(rows.length).toBe(1 + ROOM_TEMPLATES.length);
    });

    it("opens a saved room to carry on with", function () {
      session.editor.setName("first");
      session.editor.paint(5, 5, "J");
      session.toggleStage(0);
      session.save();
      const other = new EditorSession(storage);
      other.openLibraryRow(0);
      expect(other.editor.name).toBe("first");
      expect(other.editor.cellAt(5, 5)).toBe("J");
      expect(other.stages).toEqual([true, false, false]);
      expect(other.savedName).toBe("first");
      expect(other.isDirty()).toBe(false);
    });

    it("opens a built-in room as a copy under a new name and never changes the original", function () {
      const index = session.libraryRows().findIndex((r) => r.name === "pillars");
      const before = ROOM_TEMPLATES.find((t) => t.name === "pillars").rows.slice();
      session.openLibraryRow(index);
      expect(session.editor.name).toBe("pillars-copy");
      expect(session.savedName).toBeNull();
      session.editor.paint(10, 10, "J");
      session.save();
      expect(session.library.map((r) => r.name)).toEqual(["pillars-copy"]);
      expect(ROOM_TEMPLATES.find((t) => t.name === "pillars").rows).toEqual(before);
    });

    it("deletes only its own rooms, and only after asking twice", function () {
      session.editor.setName("first");
      session.save();
      expect(session.deleteLibraryRow(0)).toBe(false);
      expect(session.library.length).toBe(1);
      expect(session.deleteLibraryRow(0)).toBe(true);
      expect(session.library.length).toBe(0);
      expect(loadCustomRooms(storage)).toEqual([]);
      expect(session.deleteLibraryRow(0)).toBe(false); // that row is a built-in room now
      expect(session.message).toContain("Only your own");
    });

    it("works from the keyboard", function () {
      session.editor.setName("first");
      session.save();
      session.openLibrary();
      expect(session.mode).toBe("library");
      key(40);
      expect(session.libraryIndex).toBe(1);
      key(38);
      key(13);
      expect(session.mode).toBe("edit");
      expect(session.editor.name).toBe("first");
      session.openLibrary();
      key(27);
      expect(session.mode).toBe("edit");
    });
  });

  describe("buttons", function () {
    it("configures a throwaway Play Test loadout", function () {
      session.handleWidget("test-loadout");
      expect(session.testLoadoutOpen).toBe(true);
      session.handleWidget("test-character:frost");
      session.handleWidget("test-weapon:Freezer");
      expect(session.testCharacter).toBe("frost");
      expect(session.testWeapon).toBe("Freezer");
      session.handleWidget("test-loadout-close");
      expect(session.testLoadoutOpen).toBe(false);
      const effect = session.handleWidget("test");
      expect(effect.loadout).toEqual({
        character: "frost",
        weapon: "Freezer"
      });
    });

    it("changes the kind of room and the size", function () {
      session.handleWidget("role:boss");
      expect(session.editor.role).toBe("boss");
      session.handleWidget("cols+");
      session.handleWidget("rows-");
      expect([session.editor.cols, session.editor.rows]).toEqual([25, 14]);
    });

    it("undoes, redoes and clears", function () {
      session.editor.edit(() => session.editor.paint(5, 5, "J"));
      session.handleWidget("undo");
      expect(count("J")).toBe(0);
      session.handleWidget("redo");
      expect(count("J")).toBe(1);
      session.handleWidget("clear");
      expect(count("J")).toBe(0);
    });

    it("asks the sketch to copy the room's text", function () {
      const effect = session.handleWidget("export");
      expect(effect.type).toBe("copy");
      expect(effect.text).toContain('name: "new-room"');
      expect(effect.filename).toBe("new-room.txt");
    });

    it("has nothing to export for all rooms until some are saved", function () {
      expect(session.handleWidget("export-all")).toBeNull();
      expect(session.message).toContain("no saved rooms");
      session.editor.setName("first");
      session.save();
      expect(session.handleWidget("export-all").text).toContain('name: "first"');
    });

    it("starts a Play Test only for a room with no problems", function () {
      expect(session.handleWidget("test")).toEqual(jasmine.objectContaining({
        type: "test",
        template: session.editor.toTemplate(),
        loadout: jasmine.objectContaining({
          character: "pyra",
          weapon: "Fireballer"
        })
      }));
      session.editor.paint(23, 6, "#");
      session.editor.paint(0, 6, "#");
      expect(session.handleWidget("test")).toBeNull();
      expect(session.message).toContain("Fix this before testing");
    });

    it("focuses the name box and stops typing when something else is clicked", function () {
      session.handleWidget("name");
      expect(session.nameFocused).toBe(true);
      session.handleWidget("eraser");
      expect(session.nameFocused).toBe(false);
    });
  });

  describe("keys", function () {
    it("types the name, in an allowed form", function () {
      session.handleWidget("name");
      for (const char of "Big Hall") {
        key(0, { key: char });
      }
      expect(session.editor.name).toBe("big-hall");
      key(8);
      expect(session.editor.name).toBe("big-hal");
      key(13);
      expect(session.nameFocused).toBe(false);
    });

    it("does not treat typing as shortcuts while the name box is open", function () {
      session.handleWidget("name");
      key(69, { key: "e" });
      expect(session.eraser).toBe(false);
      expect(session.editor.name).toBe("e");
    });

    it("replaces the whole name with the first key typed after clicking the name box", function () {
      session.handleWidget("name");
      expect(session.nameSelected).toBe(true);
      key(0, { key: "a" });
      key(0, { key: "b" });
      expect(session.editor.name).toBe("ab");
      expect(session.nameSelected).toBe(false);
    });

    it("empties the name with Backspace right after clicking the name box, then deletes one key at a time", function () {
      session.handleWidget("name");
      key(8);
      expect(session.editor.name).toBe("");
      key(0, { key: "x" });
      key(0, { key: "y" });
      key(8);
      expect(session.editor.name).toBe("x");
    });

    it("keeps the name when the box is left without typing", function () {
      session.handleWidget("name");
      key(13);
      expect(session.editor.name).toBe("new-room");
      expect(session.nameSelected).toBe(false);
    });

    it("undoes with Ctrl+Z, redoes with Ctrl+Y or Ctrl+Shift+Z and saves with Ctrl+S", function () {
      session.editor.edit(() => session.editor.paint(5, 5, "J"));
      expect(key(90, { ctrl: true }).handled).toBe(true);
      expect(count("J")).toBe(0);
      key(89, { ctrl: true });
      expect(count("J")).toBe(1);
      key(90, { ctrl: true });
      key(90, { ctrl: true, shift: true });
      expect(count("J")).toBe(1);
      key(83, { ctrl: true });
      expect(session.library.length).toBe(1);
    });

    it("leaves on Esc, and ignores keys it has no use for", function () {
      expect(key(27).effect).toEqual({ type: "back" });
      expect(key(81)).toEqual({ handled: false, effect: null });
    });
  });
});

describe("The room editor's screen layout", function () {
  let session;
  let layout;

  beforeEach(function () {
    session = new EditorSession(fakeStorage());
    layout = editorLayout(session);
  });

  it("fits the whole room in the grid area, as big as it can", function () {
    const { grid } = layout;
    expect(grid.cols).toBe(24);
    expect(grid.cell * grid.cols).toBeLessThanOrEqual(EDITOR_GRID_AREA.w);
    expect(grid.cell * grid.rows).toBeLessThanOrEqual(EDITOR_GRID_AREA.h);
    session.editor.setSize(40, 25);
    const big = editorLayout(session).grid;
    expect(big.cell * 40).toBeLessThanOrEqual(EDITOR_GRID_AREA.w);
    expect(big.cell * 25).toBeLessThanOrEqual(EDITOR_GRID_AREA.h);
  });

  it("shows each category and only its palette items, with a button for every action", function () {
    const ids = layout.widgets.map((w) => w.id);
    const categorizedChars = EDITOR_PALETTE_CATEGORIES.flatMap(editorCategoryChars);
    expect(new Set(categorizedChars).size).toBe(EDITOR_PALETTE.length);
    expect(categorizedChars.slice().sort()).toEqual(EDITOR_PALETTE.map((item) => item.char).sort());
    for (const category of EDITOR_PALETTE_CATEGORIES) {
      expect(ids).toContain("category:" + category.id);
    }
    for (const char of editorCategoryChars(EDITOR_PALETTE_CATEGORIES[0])) {
      expect(ids).toContain("pal:" + char);
    }
    expect(ids).not.toContain("pal:J");
    for (const category of EDITOR_PALETTE_CATEGORIES) {
      session.selectCategory(category.id);
      const categoryIds = editorLayout(session).widgets.map((w) => w.id);
      for (const char of editorCategoryChars(category)) {
        expect(categoryIds).toContain("pal:" + char);
      }
      expect(categoryIds).not.toContain("path");
    }
    for (const id of ["name", "test", "save", "export", "export-all", "undo", "redo", "eraser", "clear",
      "library", "new", "test-loadout", "back", "role:start", "role:normal", "role:boss", "role:key", "role:chest",
      "cols-", "cols+", "rows-", "rows+",
      "stage:0", "stage:1", "stage:2"]) {
      expect(ids).toContain(id);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps every widget on the screen and none on top of another", function () {
    for (const w of layout.widgets) {
      expect(w.x).toBeGreaterThanOrEqual(0);
      expect(w.y).toBeGreaterThanOrEqual(0);
      expect(w.x + w.w).toBeLessThanOrEqual(1280);
      expect(w.y + w.h).toBeLessThanOrEqual(720);
    }
    for (let i = 0; i < layout.widgets.length; i++) {
      for (let j = i + 1; j < layout.widgets.length; j++) {
        const a = layout.widgets[i];
        const b = layout.widgets[j];
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(apart).withContext(a.id + " and " + b.id).toBe(true);
      }
    }
  });

  it("keeps the grid clear of the widgets", function () {
    const { grid } = layout;
    for (const w of layout.widgets) {
      const apart = w.x + w.w <= grid.x || grid.x + grid.cell * grid.cols <= w.x
        || w.y + w.h <= grid.y || grid.y + grid.cell * grid.rows <= w.y;
      expect(apart).withContext(w.id).toBe(true);
    }
  });

  it("finds the widget or the tile at a point", function () {
    const play = layout.widgets.find((w) => w.id === "test");
    expect(editorHit(layout, play.x + 3, play.y + 3)).toEqual({ type: "widget", id: "test" });
    const category = layout.widgets.find((w) => w.id === "category:markers");
    expect(editorHit(layout, category.x + 3, category.y + 3))
      .toEqual({ type: "widget", id: "category:markers" });
    const { grid } = layout;
    expect(editorHit(layout, grid.x + 2, grid.y + 2)).toEqual({ type: "cell", col: 0, row: 0 });
    expect(editorHit(layout, grid.x + grid.cell * 3 + 1, grid.y + grid.cell * 2 + 1)).toEqual({ type: "cell", col: 3, row: 2 });
    expect(editorHit(layout, grid.x + grid.cell * grid.cols - 1, grid.y + grid.cell * grid.rows - 1))
      .toEqual({ type: "cell", col: 23, row: 14 });
    expect(editorHit(layout, grid.x + grid.cell * grid.cols + 1, grid.y)).toBeNull();
    expect(editorHit(layout, 5, 700)).toBeNull();
  });

  it("offers the key and the locked chest only in the kind of room that has them", function () {
    const byId = (id) => editorLayout(session).widgets.find((w) => w.id === id);
    session.selectCategory("objects");
    expect(byId("pal:k").disabled).toBe(true);
    expect(byId("pal:$").disabled).toBe(true);
    session.setRole("key");
    expect(byId("pal:k").disabled).toBe(false);
    expect(byId("pal:$").disabled).toBe(true);
    session.setRole("chest");
    expect(byId("pal:k").disabled).toBe(true);
    expect(byId("pal:$").disabled).toBe(false);
  });

  it("marks what is selected and what the kind of room cannot use", function () {
    const byId = (id) => editorLayout(session).widgets.find((w) => w.id === id);
    expect(byId("pal:#").on).toBe(true);
    session.selectCategory("markers");
    expect(byId("pal:@").disabled).toBe(true);
    expect(byId("role:normal").on).toBe(true);
    session.setRole("start");
    expect(byId("pal:@").disabled).toBe(false);
    session.toggleEraser();
    expect(byId("eraser").on).toBe(true);
    expect(byId("pal:@").on).toBe(false);
  });

  it("lays out the library and finds its rows", function () {
    session.openLibrary();
    const library = editorLibraryLayout(session);
    expect(library.rows.length).toBe(EDITOR_LIBRARY_ROWS);
    const second = library.rows[1];
    expect(editorLibraryHit(session, second.x + 5, second.y + 5)).toBe(1);
    expect(editorLibraryHit(session, library.back.x + 3, library.back.y + 3)).toBe("back");
    expect(editorLibraryHit(session, 5, 5)).toBeNull();
  });

  it("scrolls the library to keep the chosen room on the screen", function () {
    session.openLibrary();
    session.moveLibrary(30);
    const library = editorLibraryLayout(session);
    expect(library.rows.some((r) => r.index === session.libraryIndex)).toBe(true);
    expect(library.first).toBeGreaterThan(0);
  });
});

describe("The editor in the game", function () {
  it("opens from the title screen and goes back to it", function () {
    const game = new Game();
    expect(game.isEditor()).toBe(false);
    expect(game.openEditor()).toBe(true);
    expect(game.isEditor()).toBe(true);
    expect(game.isTitle()).toBe(false);
    expect(game.openEditor()).toBe(false); // already open
    expect(game.closeEditor()).toBe(true);
    expect(game.isTitle()).toBe(true);
    expect(game.closeEditor()).toBe(false);
  });

  it("does not open from anywhere but the title screen", function () {
    const game = newGameAtModel();
    expect(game.openEditor()).toBe(false);
    expect(game.isEditor()).toBe(false);
  });

  it("has an entry on the title menu", function () {
    let opened = 0;
    const menu = buildTitleMenu({ editor: () => opened++ });
    const item = menu.items.find((i) => i.label === "Room Editor");
    expect(item.disabled).not.toBe(true);
    item.action();
    expect(opened).toBe(1);
  });

  it("keeps Tab from moving the browser's focus away during Play Test", function () {
    const escape = window.ESCAPE;
    window.ESCAPE = 27; // p5 only defines it while a sketch runs
    editorTest = { run: { player: new Player(0, 0) } };
    bindings = new KeyBindings();
    expect(editorTestKey("Tab", 9)).toBe(true);
    editorTest = null;
    delete window.bindings;
    window.ESCAPE = escape;
  });

  it("shows the hotbar in Play Test, for the skill and burst it plays with", function () {
    const game = new Game();
    expect(game.showsHotbar()).toBe(false);
    game.openEditor();
    expect(game.showsHotbar()).toBe(true);
  });
});
