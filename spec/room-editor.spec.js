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

  describe("every room that comes with the game", function () {
    it("opens in the editor, has no problems, and comes back out unchanged", function () {
      for (const template of ROOM_TEMPLATES) {
        const opened = new RoomEditor(template);
        expect(opened.problems([])).withContext(template.name).toEqual([]);
        expect(opened.toTemplate()).withContext(template.name).toEqual({
          name: template.name,
          role: template.role || "normal",
          rows: template.rows,
          ...(template.patrols ? { patrols: template.patrols } : {})
        });
      }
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
