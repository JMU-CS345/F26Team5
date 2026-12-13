// The room editor's document: painting rules, doors, roles, size, undo and Play Test.

describe("RoomEditor", function () {
  let editor;

  const count = (char) => editor.rowsText().join("").split(char).length - 1;

  beforeEach(function () {
    editor = new RoomEditor();
  });

  describe("a new room", function () {
    it("is a walled 24x15 room that already passes the validator", function () {
      expect(editor.cols).toBe(EDITOR_DEFAULT_COLS);
      expect(editor.rows).toBe(EDITOR_DEFAULT_ROWS);
      expect(editor.problems([])).toEqual([]);
    });

    it("is valid as every kind of room", function () {
      for (const role of ROOM_ROLES) {
        editor.makeBlank(role, 24, 15);
        expect(editor.problems([])).withContext(role).toEqual([]);
      }
    });

    it("has the piece its kind needs: a key room's k and a chest room's $", function () {
      editor.makeBlank("key", 24, 15);
      expect(count("k")).toBe(1);
      expect(count("$")).toBe(0);
      editor.makeBlank("chest", 24, 15);
      expect(count("$")).toBe(1);
      expect(count("k")).toBe(0);
    });

    it("is also valid as a start room and as a boss room", function () {
      for (const role of ["start", "boss"]) {
        editor.makeBlank(role, 24, 15);
        expect(editor.problems([])).toEqual([]);
      }
      editor.makeBlank("start", 24, 15);
      expect(count("@")).toBe(1);
      expect(count("=")).toBe(2);
      editor.makeBlank("boss", 24, 15);
      expect(count(">")).toBe(2);
      expect(count("D")).toBe(1);
    });
  });

  describe("Editor placement footprint", function () {
    it("uses each enemy's hitbox size in tiles and defaults other items to one tile", function () {
      expect(editorPlacementFootprint("J")).toEqual({ cols: 1, rows: 1 });
      expect(editorPlacementFootprint("M")).toEqual({ cols: 2, rows: 2 });
      expect(editorPlacementFootprint("D")).toEqual({ cols: 4, rows: 4 });
      expect(editorPlacementFootprint("#")).toEqual({ cols: 1, rows: 1 });
    });
  });

  describe("every room that comes with the game", function () {
    it("opens in the editor, has no problems, and comes back out unchanged", function () {
      for (const template of ROOM_TEMPLATES) {
        const opened = new RoomEditor(template);
        expect(opened.problems([])).withContext(template.name).toEqual([]);
        expect(opened.toTemplate()).withContext(template.name).toEqual({
          name: template.name,
          role: template.role || "normal",
          rows: template.rows,
          ...(template.wallSpikes ? { wallSpikes: template.wallSpikes } : {}),
          ...(template.patrols ? { patrols: template.patrols } : {})
        });
      }
    });

    it("keeps Ballrog's built-in wall spikes in the preview template", function () {
      const template = ROOM_TEMPLATES.find((room) => room.name === "ballrog-den");
      const opened = new RoomEditor(template);
      expect(opened.toTemplate().wallSpikes).toEqual(template.wallSpikes);
    });

    it("places and erases wall spikes on any clear wall tile, with undo support", function () {
      const template = ROOM_TEMPLATES.find((room) => room.name === "ballrog-den");
      editor = new RoomEditor(template);
      expect(editor.cellAt(10, 0)).toBe("#");
      expect(editor.edit(() => editor.paint(10, 0, WALL_SPIKE_TOOL))).toBe(true);
      expect(editor.cellAt(10, 0)).toBe("#");
      expect(parseRoomTemplate(editor.toTemplate()).wallSpikes)
        .toContain({ side: "N", col: 10, row: 0 });
      expect(editor.undo()).toBe(true);
      expect(parseRoomTemplate(editor.toTemplate()).wallSpikes)
        .not.toContain({ side: "N", col: 10, row: 0 });
      expect(editor.redo()).toBe(true);
      expect(editor.erase(10, 0)).toBe(true);
      expect(parseRoomTemplate(editor.toTemplate()).wallSpikes)
        .not.toContain({ side: "N", col: 10, row: 0 });
    });

    it("does not allow wall spikes in rooms without Ballrog or on doorways", function () {
      expect(editor.paint(5, 0, WALL_SPIKE_TOOL)).toBe(false);
      expect(editor.message).toContain("Ballrog");
      const template = ROOM_TEMPLATES.find((room) => room.name === "ballrog-den");
      editor = new RoomEditor(template);
      expect(editor.paint(14, 0, WALL_SPIKE_TOOL)).toBe(false);
      expect(editor.message).toContain("doorways");
      const noBallrog = {
        ...template,
        rows: template.rows.map((row) => row.replace("R", "."))
      };
      expect(parseRoomTemplate(noBallrog).wallSpikes).toEqual([]);
      expect(validateRoomTemplates([noBallrog])).toContain("ballrog-den: wall spikes need Ballrog in the room");
    });
  });

  describe("painting", function () {
    it("paints and erases tiles inside the room", function () {
      expect(editor.paint(5, 5, "J")).toBe(true);
      expect(editor.cellAt(5, 5)).toBe("J");
      expect(editor.paint(5, 5, "J")).toBe(false); // already there
      expect(editor.erase(5, 5)).toBe(true);
      expect(editor.cellAt(5, 5)).toBe(".");
      expect(editor.erase(5, 5)).toBe(false);
    });

    it("ignores clicks outside the room and characters that are not in the palette", function () {
      expect(editor.paint(-1, 3, "#")).toBe(false);
      expect(editor.paint(99, 3, "#")).toBe(false);
      expect(editor.paint(5, 5, "?")).toBe(false);
    });

    it("keeps the outer wall for walls and doors", function () {
      expect(editor.paint(5, 0, "J")).toBe(false);
      expect(editor.message).toContain("outer wall");
      expect(editor.paint(5, 0, ".")).toBe(false);
      expect(editor.cellAt(5, 0)).toBe("#");
    });

    it("keeps the tiles just inside a door clear", function () {
      // the default east door is on rows 6 and 7
      expect(editor.paint(22, 6, "J")).toBe(false);
      expect(editor.message).toContain("inside a door");
      expect(editor.paint(22, 6, ".")).toBe(false); // already floor: allowed, nothing to do
      expect(editor.message).toBe("");
    });

    it("keeps only one player start", function () {
      editor.makeBlank("start", 24, 15);
      const before = count("@");
      editor.paint(10, 10, "@");
      editor.paint(12, 10, "@");
      expect(before).toBe(1);
      expect(count("@")).toBe(1);
      expect(editor.cellAt(12, 10)).toBe("@");
    });

    it("refuses what the kind of room cannot have", function () {
      expect(editor.paint(10, 10, "@")).toBe(false);
      expect(editor.message).toContain("start");
      expect(editor.paint(5, 0, ">")).toBe(false);
      expect(editor.message).toContain("boss");
      expect(editor.paint(10, 10, "k")).toBe(false);
      expect(editor.message).toContain("key rooms");
      expect(editor.paint(10, 10, "$")).toBe(false);
      expect(editor.message).toContain("chest rooms");
    });

    it("keeps only one key in a key room and one locked chest in a chest room, moving it when placed again", function () {
      editor.makeBlank("key", 24, 15);
      editor.paint(5, 5, "k");
      editor.paint(9, 9, "k");
      expect(count("k")).toBe(1);
      expect(editor.cellAt(9, 9)).toBe("k");
      editor.makeBlank("chest", 24, 15);
      editor.paint(5, 5, "$");
      editor.paint(9, 9, "$");
      expect(count("$")).toBe(1);
      expect(editor.cellAt(9, 9)).toBe("$");
    });

    it("allows hazard placement and keeps only one shrine in the room", function () {
      for (const char of ["b", "q", "^", "!", "F", "W", "N"]) {
        expect(editorPaletteItem(char)).not.toBeNull();
      }
      editor.paint(5, 5, "F");
      editor.paint(7, 7, "W");
      expect(count("F")).toBe(0);
      expect(count("W")).toBe(1);
      editor.paint(9, 9, "N");
      expect(count("W")).toBe(0);
      expect(count("N")).toBe(1);
    });

    it("has no old colored locked chests to paint", function () {
      expect(editor.paint(5, 5, "1")).toBe(false);
      expect(editor.cellAt(5, 5)).toBe(".");
    });
  });

  describe("doors", function () {
    it("puts a two-tile door on the wall and clears the floor inside it", function () {
      editor.paint(8, 10, "x");
      expect(editor.paint(5, 0, "+")).toBe(true);
      expect(editor.cellAt(5, 0)).toBe("+");
      expect(editor.cellAt(6, 0)).toBe("+");
      expect(editor.cellAt(5, 1)).toBe(".");
      expect(editor.problems([])).toEqual([]);
    });

    it("slides a door that would stick out past the corner", function () {
      expect(editor.paint(22, 0, "+")).toBe(true);
      expect(editor.cellAt(21, 0)).toBe("+");
      expect(editor.cellAt(22, 0)).toBe("+");
      expect(editor.cellAt(23, 0)).toBe("#");
    });

    it("refuses a corner and a door touching another door", function () {
      expect(editor.paint(0, 0, "+")).toBe(false);
      expect(editor.message).toContain("corner");
      editor.paint(5, 0, "+");
      const before = editor.rowsText();
      expect(editor.paint(7, 0, "+")).toBe(false);
      expect(editor.message).toContain("wall tile between");
      expect(editor.rowsText()).toEqual(before);
      expect(editor.paint(8, 0, "+")).toBe(true);
    });

    it("turns the whole door back to wall when either tile is erased", function () {
      editor.paint(5, 0, "+");
      expect(editor.erase(6, 0)).toBe(true);
      expect(editor.cellAt(5, 0)).toBe("#");
      expect(editor.cellAt(6, 0)).toBe("#");
      expect(editor.erase(6, 0)).toBe(false);
    });

    it("turns a door into wall when it is painted over with wall", function () {
      expect(editor.paint(23, 6, "#")).toBe(true);
      expect(editor.cellAt(23, 7)).toBe("#");
    });

    it("keeps one way out and one next-area door, moving it when placed again", function () {
      editor.setRole("start");
      editor.paint(15, 14, "=");
      expect(count("=")).toBe(2);
      expect(editor.cellAt(15, 14)).toBe("=");
      expect(editor.cellAt(2, 14)).toBe("#");
      editor.setRole("boss");
      expect(count("=")).toBe(0);
      editor.paint(10, 14, ">");
      expect(count(">")).toBe(2);
    });
  });

  describe("kinds of room", function () {
    it("gives a start room its @ and way out, and takes them away again", function () {
      expect(editor.setRole("start")).toBe(true);
      expect(count("@")).toBe(1);
      expect(count("=")).toBe(2);
      expect(editor.problems([])).toEqual([]);
      editor.setRole("normal");
      expect(count("@")).toBe(0);
      expect(count("=")).toBe(0);
      expect(editor.problems([])).toEqual([]);
    });

    it("gives a boss room its next-area door", function () {
      editor.setRole("boss");
      expect(count(">")).toBe(2);
      expect(editor.problems([])).toEqual([]);
      editor.setRole("normal");
      expect(count(">")).toBe(0);
    });

    it("gives a key room its k and a chest room its $, and takes them away again", function () {
      editor.setRole("key");
      expect(count("k")).toBe(1);
      expect(editor.problems([])).toEqual([]);
      editor.setRole("chest");
      expect(count("k")).toBe(0);
      expect(count("$")).toBe(1);
      expect(editor.problems([])).toEqual([]);
      editor.setRole("normal");
      expect(count("$")).toBe(0);
      expect(editor.problems([])).toEqual([]);
    });

    it("moves between every pair of kinds of room without ever making a bad room", function () {
      for (const from of ROOM_ROLES) {
        for (const to of ROOM_ROLES) {
          editor.makeBlank(from, 24, 15);
          editor.setRole(to);
          expect(editor.problems([])).withContext(from + " to " + to).toEqual([]);
        }
      }
    });

    it("does nothing for the role it already has or one that does not exist", function () {
      expect(editor.setRole("normal")).toBe(false);
      expect(editor.setRole("wizard")).toBe(false);
    });
  });

  describe("size", function () {
    it("grows and shrinks, keeping the tiles and the doors", function () {
      editor.paint(5, 5, "J");
      expect(editor.setSize(30, 18)).toBe(true);
      expect([editor.cols, editor.rows]).toEqual([30, 18]);
      expect(editor.cellAt(5, 5)).toBe("J");
      expect(editor.cellAt(29, 6)).toBe("+"); // the east door moved with the wall
      expect(editor.problems([])).toEqual([]);
      editor.setSize(12, 10);
      expect(editor.cellAt(5, 5)).toBe("J");
      expect(editor.problems([])).toEqual([]);
    });

    it("stays within what a room may be", function () {
      editor.setSize(100, 100);
      expect([editor.cols, editor.rows]).toEqual([SCREEN_COLS, SCREEN_ROWS]);
      editor.setSize(1, 1);
      expect([editor.cols, editor.rows]).toEqual([EDITOR_MIN_COLS, EDITOR_MIN_ROWS]);
      expect(editor.setSize(8, 8)).toBe(false);
    });

    it("never leaves a door cut to one tile", function () {
      editor.setSize(24, 8); // the east and west doors (rows 6 and 7) lose a row
      expect(editor.problems([]).some((p) => p.includes("tiles wide"))).toBe(false);
    });

    it("keeps a start room's pieces when it is made smaller", function () {
      editor.setRole("start");
      editor.setSize(10, 8);
      expect(count("@")).toBe(1);
      expect(count("=")).toBe(2);
    });
  });

  describe("history", function () {
    it("undoes and redoes a whole stroke as one step", function () {
      editor.beginEdit();
      editor.paint(3, 3, "J");
      editor.paint(4, 3, "J");
      editor.paint(5, 3, "J");
      editor.endEdit();
      expect(count("J")).toBe(3);
      expect(editor.undo()).toBe(true);
      expect(count("J")).toBe(0);
      expect(editor.redo()).toBe(true);
      expect(count("J")).toBe(3);
      expect(editor.redo()).toBe(false);
    });

    it("does not count a stroke that changed nothing", function () {
      editor.beginEdit();
      editor.paint(3, 3, ".");
      editor.endEdit();
      expect(editor.undoStack.length).toBe(0);
      expect(editor.undo()).toBe(false);
    });

    it("drops what could be redone when something new is drawn", function () {
      editor.edit(() => editor.paint(3, 3, "J"));
      editor.undo();
      editor.edit(() => editor.paint(4, 4, "Z"));
      expect(editor.redo()).toBe(false);
    });

    it("undoes a change of kind or size", function () {
      editor.setRole("start");
      editor.setSize(30, 15);
      editor.undo();
      expect(editor.cols).toBe(24);
      editor.undo();
      expect(editor.role).toBe("normal");
      expect(count("@")).toBe(0);
    });

    it("keeps at most the limit of steps", function () {
      for (let i = 0; i < EDITOR_UNDO_LIMIT + 20; i++) {
        editor.edit(() => editor.paint(3 + (i % 10), 3 + Math.floor(i / 10) % 5, i % 2 === 0 ? "J" : "Z"));
      }
      expect(editor.undoStack.length).toBeLessThanOrEqual(EDITOR_UNDO_LIMIT);
    });
  });

  describe("clearing and patrols", function () {
    it("empties the inside but keeps the doors", function () {
      editor.paint(5, 5, "J");
      editor.paint(8, 8, "x");
      editor.clear();
      expect(count("J") + count("x")).toBe(0);
      expect(count("+")).toBe(4);
      expect(editor.problems([])).toEqual([]);
    });

    it("keeps a room's patrol routes while their Blockettes are there, and drops them when not", function () {
      const withRoute = ROOM_TEMPLATES.find((t) => t.patrols && t.patrols.length > 0);
      const opened = new RoomEditor(withRoute);
      expect(opened.toTemplate().patrols).toEqual(withRoute.patrols);
      const start = withRoute.patrols[0][0];
      opened.erase(start.col, start.row);
      expect(opened.toTemplate().patrols || []).not.toContain(withRoute.patrols[0]);
      expect(opened.problems([])).toEqual([]);
    });

    it("draws an ordered route for each Blockette and includes it in the room template", function () {
      editor.paint(5, 5, "L");
      editor.paint(15, 5, "L");
      expect(editor.addPatrolStop(5, 5, 8, 5, true)).toBe(true);
      expect(editor.addPatrolStop(5, 5, 8, 8)).toBe(true);
      expect(editor.addPatrolStop(15, 5, 18, 5, true)).toBe(true);
      expect(editor.toTemplate().patrols).toEqual([
        [{ col: 5, row: 5 }, { col: 8, row: 5 }, { col: 8, row: 8 }],
        [{ col: 15, row: 5 }, { col: 18, row: 5 }]
      ]);
    });

    it("refuses an unwalkable or repeated stop and can undo and clear a route", function () {
      editor.paint(5, 5, "L");
      editor.addPatrolStop(5, 5, 8, 5, true);
      expect(editor.addPatrolStop(5, 5, 8, 5)).toBe(false);
      expect(editor.message).toContain("different tile");
      expect(editor.addPatrolStop(5, 5, 8, 6)).toBe(true); // plain floor
      expect(editor.addPatrolStop(5, 5, 9, 0)).toBe(false);
      expect(editor.message).toContain("walkable");
      expect(editor.undo()).toBe(true);
      expect(editor.toTemplate().patrols[0]).toEqual([{ col: 5, row: 5 }, { col: 8, row: 5 }]);
      expect(editor.clearPatrol(5, 5)).toBe(true);
      expect(editor.cellAt(5, 5)).toBe("L");
      expect(editor.toTemplate().patrols).toBeUndefined();
    });
  });

  describe("Play Test room", function () {
    const idle = () => ({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) });

    it("puts the player just inside the first door when there is no @", function () {
      const room = buildEditorTestRoom(editor.toTemplate(), 0, 0);
      const spawn = room.getPlayerSpawn();
      const col = Math.floor(spawn.x / room.tileSize);
      const row = Math.floor(spawn.y / room.tileSize);
      expect(room.tileGrid[row][col]).toBe(TILE.FLOOR);
      expect(col).toBe(22); // just inside the east door, the first one found (north, east, south, west)
    });

    it("puts the player on the @ of a start room", function () {
      editor.setRole("start");
      const at = editor.rowsText().findIndex((row) => row.includes("@"));
      const room = buildEditorTestRoom(editor.toTemplate(), 0, 0);
      expect(Math.floor(room.getPlayerSpawn().y / room.tileSize)).toBe(at);
    });

    it("plays in a real run: enemies stand where they were drawn and the doors stay shut", function () {
      editor.paint(10, 5, "J");
      editor.paint(12, 9, "Z");
      const room = buildEditorTestRoom(editor.toTemplate(), 0, 0);
      const run = new Run({ start: room, rooms: [room], entryPoint: () => room.getPlayerSpawn() },
        "Fire", PLAYER_MODEL_NAMES[0], makeAppearance(), null, null, null, new Profile(), 0);
      expect(room.enemies.length).toBe(2);
      for (let frame = 0; frame < 120; frame++) {
        run.update(idle());
      }
      expect(run.room).toBe(room);
      expect(room.exits).toEqual([]);
    });

    it("runs the spike and fire traps drawn in the editor, which have no dungeon area", function () {
      editor.paint(8, 8, "^");
      editor.paint(12, 8, "!");
      for (const [col, kind] of [[8, "spikes"], [12, "fire"]]) {
        const room = buildEditorTestRoom(editor.toTemplate(), 0, 0);
        expect(room.area).toBeNull();
        expect(room.traps.map((trap) => trap.kind).sort()).toEqual(["fire", "spikes"]);
        const run = new Run({ start: room, rooms: [room], entryPoint: () => room.getPlayerSpawn() },
          "Fire", PLAYER_MODEL_NAMES[0], makeAppearance(), null, null, null, new Profile(), 0);
        const before = run.player.health;
        let hurt = false;
        for (let frame = 0; frame < TRAP_CYCLE + 10 && !hurt; frame++) {
          run.player.pos.x = room.x + col * room.tileSize;
          run.player.pos.y = room.y + 8 * room.tileSize;
          run.update(idle());
          hurt = run.player.health < before;
        }
        expect(room.hazardFrame).toBeGreaterThan(0);
        expect(hurt).withContext(kind).toBe(true);
      }
    });

    it("sets off the powder kegs drawn in the editor in a chain", function () {
      editor.paint(8, 8, "q");
      editor.paint(9, 8, "q");
      const room = buildEditorTestRoom(editor.toTemplate(), 0, 0);
      const run = new Run({ start: room, rooms: [room], entryPoint: () => room.getPlayerSpawn() },
        "Fire", PLAYER_MODEL_NAMES[0], makeAppearance(), null, null, null, new Profile(), 0);
      breakTile(run, 8, 8);
      expect(room.pendingBlasts.length).toBe(1);
      for (let frame = 0; frame < KEG_CHAIN_DELAY + 2; frame++) {
        updateHazards(run);
      }
      expect(room.getTile(9, 8)).toBe(TILE.FLOOR);
    });

    it("places the Big Jelly from the editor palette", function () {
      expect(editorPaletteItem("M")).toEqual(jasmine.objectContaining({ label: "Big Jelly" }));
      editor.paint(10, 5, "M");
      const room = buildEditorTestRoom(editor.toTemplate(), 0, 0);
      new Run({ start: room, rooms: [room], entryPoint: () => room.getPlayerSpawn() },
        "Fire", PLAYER_MODEL_NAMES[0], makeAppearance(), null, null, null, new Profile(), 0);
      expect(room.enemies.some((enemy) => enemy.typeName === "BigJelly")).toBe(true);
    });

    it("builds barrels, kegs, traps and a shrine from the room drawing", function () {
      editor.paint(5, 5, "b");
      editor.paint(6, 5, "q");
      editor.paint(8, 5, "^");
      editor.paint(9, 5, "^");
      editor.paint(10, 5, "!");
      editor.paint(12, 5, "W");
      expect(editor.problems([])).toEqual([]);
      const room = buildEditorTestRoom(editor.toTemplate(), 0, 0);
      expect(room.getTile(5, 5)).toBe(TILE.BARREL);
      expect(room.getTile(6, 5)).toBe(TILE.KEG);
      expect(room.traps).toEqual([
        makeTrap("spikes", [{ col: 8, row: 5 }, { col: 9, row: 5 }], 0),
        makeTrap("fire", [{ col: 10, row: 5 }], 0)
      ]);
      expect(room.shrine).toEqual(jasmine.objectContaining({
        kind: "swiftness", col: 12, row: 5
      }));
    });

    it("stands a red key where the k is, in a key room", function () {
      editor.makeBlank("key", 24, 15);
      const room = buildEditorTestRoom(editor.toTemplate(), 0, 0);
      expect(room.items.length).toBe(1);
      expect(room.items[0].item instanceof Key).toBe(true);
      expect(room.items[0].item.color).toBe("red");
      expect(room.chests).toEqual([]);
    });

    it("stands a red locked chest where the $ is, in a chest room, and it opens for a red key", function () {
      editor.makeBlank("chest", 24, 15);
      const room = buildEditorTestRoom(editor.toTemplate(), 0, 0);
      expect(room.chests.length).toBe(1);
      expect(room.chests[0].lockColor).toBe("red");
      const run = new Run({ start: room, rooms: [room], entryPoint: () => room.getPlayerSpawn() },
        "Fire", PLAYER_MODEL_NAMES[0], makeAppearance(), null, null, null, new Profile(), 0);
      run.player.inventory.add(createKey("red"));
      const chest = room.chests[0];
      run.player.pos.x = chest.x;
      run.player.pos.y = chest.y + chest.size;
      expect(chest.open(run, createRng(1))).toBe(true);
    });

    it("lets a boss room be played to the end without anywhere to go on to", function () {
      editor.setRole("boss");
      const room = buildEditorTestRoom(editor.toTemplate(), 0, 0);
      const run = new Run({ start: room, rooms: [room], entryPoint: () => room.getPlayerSpawn() },
        "Fire", PLAYER_MODEL_NAMES[0], makeAppearance(), null, null, null, new Profile(), 0);
      expect(run.advance()).toBe(false);
      expect(run.leaveDungeon()).toBe(false);
      expect(run.room).toBe(room);
    });
  });
});
