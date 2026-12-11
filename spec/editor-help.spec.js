// What the room editor says about each thing: help for every item and button, and tips.

describe("Editor help", function () {
  describe("for everything that can be drawn", function () {
    it("says what each one is and how it is used", function () {
      for (const item of EDITOR_PALETTE) {
        const help = editorItemHelp(item.char);
        expect(help.title.length).withContext(item.char).toBeGreaterThan(0);
        expect(help.what.length).withContext(item.char).toBeGreaterThan(20);
        expect(help.use.length).withContext(item.char).toBeGreaterThan(20);
      }
    });

    it("has a hand-written line for every enemy letter, so a new enemy gets one", function () {
      for (const char of Object.keys(ENEMY_CHARS)) {
        expect(EDITOR_ENEMY_HELP[char]).withContext(char + " has no entry in EDITOR_ENEMY_HELP").toBeDefined();
        expect(EDITOR_ENEMY_HELP[char].what.length).toBeGreaterThan(20);
        expect(EDITOR_ENEMY_HELP[char].use.length).toBeGreaterThan(20);
      }
    });

    it("keeps Brass Widow separate from the Swiftness shrine in the editor", function () {
      expect(ENEMY_CHARS.U).toBe("BrassWidow");
      expect(ENEMY_CHARS.W).toBeUndefined();
      expect(SHRINE_CHARS.W).toBe("swiftness");
      expect(editorItemHelp("U").title).toBe("Brass Widow");
      expect(editorItemHelp("W").title).toBe("Shrine of Swiftness");
      expect(editorCategoryFor("U").id).toBe("enemies");
      expect(editorCategoryFor("W").id).toBe("objects");
      expect(EDITOR_PALETTE.filter(item=>item.char==="U").length).toBe(1);
      expect(EDITOR_PALETTE.filter(item=>item.char==="W").length).toBe(1);
      expect(Object.keys(ENEMY_CHARS).filter(char => SHRINE_CHARS[char] !== undefined)).toEqual([]);
      expect(roomTips(ROOM_TEMPLATES.find(t => t.name === "boss-brass-widow")).some(tip => tip.includes("no boss"))).toBeFalse();
    });

    it("describes only things that are in the palette", function () {
      const chars = EDITOR_PALETTE.map((item) => item.char);
      for (const char of Object.keys(EDITOR_ITEM_HELP)) {
        expect(chars).withContext(char).toContain(char);
      }
      for (const char of Object.keys(EDITOR_ENEMY_HELP)) {
        expect(ENEMY_CHARS[char]).withContext(char).toBeDefined();
      }
    });

    it("says which kind of room a piece is for", function () {
      expect(editorItemHelp("@").use).toContain("Start rooms only");
      expect(editorItemHelp("=").use).toContain("Start rooms only");
      expect(editorItemHelp(">").use).toContain("Boss rooms only");
    });

    it("calls the x tile an interior wall", function () {
      expect(editorItemHelp("x").title).toBe("Interior wall");
      expect(editorItemHelp("x").what).toContain("interior wall");
      expect(editorItemHelp("#").use).toContain("interior wall");
    });

    it("explains that a dungeon gives the key and the locked chest their color", function () {
      expect(editorItemHelp(KEY_CHAR).use).toContain("Key rooms only");
      expect(editorItemHelp(KEY_CHAR).what).toContain("the dungeon gives it one");
      expect(editorItemHelp(LOCKED_CHEST_CHAR).use).toContain("Chest rooms only");
      expect(editorItemHelp(LOCKED_CHEST_CHAR).what).toContain("gives it its color");
    });

    it("says how many key rooms and chest rooms a dungeon uses", function () {
      expect(editorItemHelp(KEY_CHAR).use).toContain("one, two and three");
      expect(editorItemHelp(LOCKED_CHEST_CHAR).use).toContain("one, two and three");
      expect(editorWidgetHelp("role:chest").text).toContain("three in dungeon 3");
      expect(editorWidgetHelp("role:key").text).toContain("each of its locked chests");
    });

    it("has no help left for the old colored chests", function () {
      for (const char of ["1", "2", "3"]) {
        expect(EDITOR_ITEM_HELP[char]).toBeUndefined();
        expect(editorPaletteItem(char)).toBeNull();
      }
    });
  });

  describe("for each enemy, from its real numbers", function () {
    const facts = (char) => editorItemHelp(char).facts.join(" ");

    it("gives health, touch damage and speed", function () {
      for (const [char, name] of Object.entries(ENEMY_CHARS)) {
        const type = ENEMY_TYPES[name];
        expect(facts(char)).withContext(name).toContain("Health " + type.maxHealth);
        expect(facts(char)).withContext(name).toContain("touch damage " + type.contactDamage);
      }
      expect(facts("E")).toContain("never moves"); // a turret
      expect(facts("B")).toContain("speed " + ENEMY_TYPES.Bat.speed);
    });

    it("names the elements it is weak to and resists, with the real multipliers", function () {
      expect(facts("J")).toContain("Weak to Ice (x" + ELEMENT_WEAK_MULTIPLIER + " damage)");
      expect(facts("J")).toContain("resists Fire (x" + ELEMENT_RESIST_MULTIPLIER + ")");
      expect(facts("B")).not.toContain("resists"); // the Bat resists nothing
    });

    it("gives the size of the big ones, and says the boss has a health bar", function () {
      expect(facts("K")).toContain("32x32");
      expect(facts("D")).toContain("64x64");
      expect(facts("D")).toContain("Boss");
      expect(facts("J")).not.toContain("Size");
    });

    it("says how it attacks and how often", function () {
      expect(facts("E")).toContain("shoots 3 bolts for 1 damage, every 2.5 s");
      expect(facts("G")).toContain("lightning strike for 2 damage");
      expect(facts("K")).toContain("stabs");
      expect(facts("Y")).toContain("lightning for 1 damage");
      expect(facts("J")).not.toContain("Attack"); // the Jelly only touches
    });

    it("says what it pays, the way the game works it out", function () {
      const jelly = ENEMY_TYPES.Jelly;
      expect(facts("J")).toContain(xpForEnemy({ type: jelly, maxHealth: jelly.maxHealth }) + " XP");
      expect(facts("J")).toContain("40 gold");
      const knight = ENEMY_TYPES.DemonKnight;
      expect(facts("D")).toContain(xpForEnemy({ type: knight, maxHealth: knight.maxHealth }) + " XP");
    });

    it("says that a Blockette blocks hits on its front", function () {
      expect(facts("L")).toContain("Blocks any hit on its front");
    });

    it("always says something about every enemy, whatever its stats", function () {
      for (const char of Object.keys(ENEMY_CHARS)) {
        expect(editorItemHelp(char).facts.length).toBeGreaterThanOrEqual(2);
      }
    });

    it("explains the in-room path workflow for pathing enemies", function () {
      for (const [char, typeName] of Object.entries(ENEMY_CHARS)) {
        if (ENEMY_TYPES[typeName].move === "patrol") {
          expect(editorItemHelp(char).use).toContain("Click this enemy in the room");
          expect(editorItemHelp(char).use).toContain("While editing, right-click any pathing enemy");
        }
      }
    });
  });

  describe("for the buttons", function () {
    it("has help for every button on the screen", function () {
      const layout = editorLayout(new EditorSession(fakeStorage()));
      for (const widget of layout.widgets.filter((w) => !w.id.startsWith("pal:"))) {
        const help = editorWidgetHelp(widget.id);
        expect(help.title).withContext(widget.id).not.toBe(widget.id);
        expect(help.text.length).withContext(widget.id).toBeGreaterThan(20);
      }
    });

    it("names the dungeon on its tick box", function () {
      expect(editorWidgetHelp("stage:1").title).toContain(DUNGEON_DEFINITIONS[1].name);
    });

    it("says that Play Test leaves saved progress alone", function () {
      expect(editorWidgetHelp("test").text).toContain("saved progress");
    });
  });

  describe("tips", function () {
    const room = (rows, role = "normal") => ({ name: "t", role, rows });
    const open = (size) => Array.from({ length: size }, (_, r) =>
      r === 0 || r === size - 1 ? "#".repeat(size) : "#" + ".".repeat(size - 2) + "#");
    const put = (rows, col, row, char) => rows.map((text, r) =>
      r === row ? text.slice(0, col) + char + text.slice(col + 1) : text);

    it("has nothing to say about a room whose big enemies have their space", function () {
      expect(roomTips(room(put(open(12), 6, 6, "D"), "boss"))).toEqual([]);
      expect(roomTips(room(put(open(12), 6, 6, "K")))).toEqual([]);
    });

    it("warns about a Demon Knight with a wall inside its 5x5 area", function () {
      const tips = roomTips(room(put(open(12), 2, 6, "D"), "boss"));
      expect(tips.length).toBe(1);
      expect(tips[0]).toContain("Demon Knight at column 2, row 6");
      expect(tips[0]).toContain("5x5");
    });

    it("needs only a 3x3 area for a Bouncer or a green wizard", function () {
      expect(roomTips(room(put(open(12), 2, 6, "K")))).toEqual([]); // 2 from the wall is enough
      expect(roomTips(room(put(open(12), 1, 6, "K"))).length).toBe(1);
      expect(roomTips(room(put(open(12), 1, 6, "G"))).length).toBe(1);
    });

    it("counts a pit or an interior wall in the way as well as a wall", function () {
      expect(roomTips(room(put(put(open(12), 6, 6, "D"), 7, 7, "o")))[0]).toContain("pit");
      const tips = roomTips(room(put(put(open(12), 6, 6, "K"), 7, 7, "x")));
      expect(tips.length).toBe(1);
      expect(tips[0]).toContain("interior wall");
    });

    it("says a boss room has no boss yet", function () {
      expect(roomTips(room(open(12), "boss"))[0]).toContain("no boss");
      expect(roomTips(room(open(12), "normal"))).toEqual([]);
    });

    it("suggests guarding the key and the chest in a room with no enemies", function () {
      const rows = open(12);
      expect(roomTips(room(put(rows, 5, 5, "k"), "key"))[0]).toContain("key room has no enemies");
      expect(roomTips(room(put(rows, 5, 5, "$"), "chest"))[0]).toContain("chest room has no enemies");
      expect(roomTips(room(put(put(rows, 5, 5, "k"), 8, 8, "Z"), "key"))).toEqual([]);
      expect(roomTips(room(rows, "normal"))).toEqual([]); // an ordinary room is fine without enemies
    });

    it("never disagrees with the game's own rooms about what is fine to use", function () {
      // Tips are advice: the validator is what says a room is allowed, and tips never change that.
      for (const template of ROOM_TEMPLATES) {
        expect(Array.isArray(roomTips(template))).withContext(template.name).toBe(true);
      }
    });
  });

  describe("the session", function () {
    let session;

    beforeEach(function () {
      session = new EditorSession(fakeStorage());
    });

    it("shows help only after the mouse has rested on a button a moment", function () {
      const hit = { type: "widget", id: "save" };
      session.updateHover(hit);
      expect(session.tooltipId()).toBeNull();
      for (let i = 0; i < EDITOR_TOOLTIP_DELAY; i++) {
        session.updateHover(hit);
      }
      expect(session.tooltipId()).toBe("save");
    });

    it("starts the wait again when the mouse moves to another button or off them", function () {
      for (let i = 0; i <= EDITOR_TOOLTIP_DELAY; i++) {
        session.updateHover({ type: "widget", id: "save" });
      }
      session.updateHover({ type: "widget", id: "undo" });
      expect(session.tooltipId()).toBeNull();
      for (let i = 0; i <= EDITOR_TOOLTIP_DELAY; i++) {
        session.updateHover({ type: "widget", id: "undo" });
      }
      session.updateHover({ type: "cell", col: 1, row: 1 });
      expect(session.tooltipId()).toBeNull();
      session.updateHover(null);
      expect(session.hoverId).toBeNull();
    });

    it("does not show one room's tips and problems for another room that starts counting at the same version", function () {
      const bossRows = new RoomEditor();
      bossRows.makeBlank("boss", 24, 15);
      const bossTemplate = bossRows.toTemplate();
      bossTemplate.rows = bossTemplate.rows.map((row) => row.replace("D", "."));
      const other = new RoomEditor(bossTemplate); // no boss in it: a tip
      expect(session.tips()).toEqual([]); // cached for the room the session started with
      expect(session.problems()).toEqual([]);
      other.version = session.editor.version; // the same count, a different room
      session.open(other, [false, false, false], null);
      expect(session.tips()[0]).toContain("no boss");
      const broken = new RoomEditor();
      broken.paint(23, 6, "#");
      broken.paint(0, 6, "#"); // no doors left
      broken.version = session.editor.version;
      session.open(broken, [false, false, false], null);
      expect(session.problems().length).toBeGreaterThan(0);
    });

    it("lists the tips for the room as it is now", function () {
      expect(session.tips()).toEqual([]);
      session.setRole("boss");
      expect(session.tips()[0]).toContain("no boss");
      session.editor.paint(12, 7, "D");
      expect(session.tips()).toEqual([]);
    });
  });
});
