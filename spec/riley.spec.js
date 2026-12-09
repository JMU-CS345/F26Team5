// Riley, the CS professor: an easter egg that only the room editor can place, and that must never
// turn up on its own (editorOnly in enemy-types.js).

describe("Riley", function () {
  const rileyChar = Object.keys(ENEMY_CHARS).find((ch) => ENEMY_CHARS[ch] === "Riley");

  describe("in the room editor", function () {
    it("is an editor-only enemy with a letter, a label, help and art", function () {
      expect(ENEMY_TYPES.Riley.editorOnly).toBe(true);
      expect(rileyChar).toBe("R");
      expect(editorPaletteItem("R").label).toBe("Riley");
      const help = editorItemHelp("R");
      expect(help.title).toBe("Riley");
      expect(help.facts.length).toBeGreaterThan(0);
      expect(ENEMY_ART.Riley.sprite.frames.length).toBeGreaterThan(0);
      expect(editorCategoryChars(EDITOR_PALETTE_CATEGORIES[3])).toContain("R");
      expect(editorPlacementFootprint("R")).toEqual({ cols: 1, rows: 1 });
    });

    it("passes the enemy table and art checks", function () {
      expect(validateEnemyTypes()).toEqual([]);
      expect(validateEnemyArt()).toEqual([]);
    });

    it("can be painted, undone and refused where it does not fit", function () {
      const editor = new RoomEditor();
      editor.edit(() => editor.paint(5, 5, "R"));
      expect(editor.cellAt(5, 5)).toBe("R");
      expect(editor.problems([])).toEqual([]);
      editor.undo();
      expect(editor.cellAt(5, 5)).toBe(".");
      expect(editor.paint(0, 0, "R")).toBe(false); // a corner of the outer wall
      expect(editor.cellAt(0, 0)).toBe("#");
    });
  });

  describe("saved and played in a custom room", function () {
    const riley = () => {
      const editor = new RoomEditor();
      editor.paint(8, 6, "R");
      return { ...editor.toTemplate(), name: "riley-room", stages: [false, false, false] };
    };

    it("is kept in storage and read back with his letter", function () {
      const storage = fakeStorage();
      expect(saveCustomRooms(storage, [riley()])).toBe(true);
      const back = loadCustomRooms(storage);
      expect(back.length).toBe(1);
      expect(back[0].rows.join("")).toContain("R");
      expect(roomProblems(customRoomTemplate(back[0]), [])).toEqual([]);
    });

    it("spawns as a Riley in the real room, who attacks the player", function () {
      const template = parseRoomTemplate(customRoomTemplate(riley()));
      expect(template.spawns.map((s) => s.type)).toEqual(["Riley"]);
      const room = new TemplateRoom(0, 0, template);
      room.spawnEnemies();
      expect(room.enemies.map((e) => e.typeName)).toEqual(["Riley"]);
      const player = new Player(0, 0);
      const professor = room.enemies[0];
      professor.spawnTimer = 0;
      placePlayerRightOf(professor, player, 100);
      professor.attackTimer = 0;
      expect(tryAttackThroughWindup(professor, player).length).toBe(2);
    });

    it("is dropped, with the room, when the saved room is damaged", function () {
      const storage = fakeStorage();
      storage.setItem(CUSTOM_ROOMS_KEY, JSON.stringify({ rooms: [{ name: "x", role: "normal", rows: [5] }] }));
      expect(loadCustomRooms(storage)).toEqual([]);
    });

    it("is refused in a room with no space, like any enemy: walls are not floor", function () {
      const template = riley();
      template.rows = template.rows.map((row, i) => i === 0 ? row.replace("#", "R") : row);
      expect(roomProblems(customRoomTemplate(template), []).length).toBeGreaterThan(0);
    });
  });

  describe("never appears on his own", function () {
    it("is left out of naturalEnemyTypeNames and NATURAL_ENEMY_CHARS, and nothing else is", function () {
      expect(naturalEnemyTypeNames()).not.toContain("Riley");
      expect(NATURAL_ENEMY_CHARS).not.toContain("R");
      expect(naturalEnemyTypeNames().length).toBe(ENEMY_TYPE_NAMES.length - 1);
      expect(naturalEnemyTypeNames()).toContain("Jelly");
      expect(naturalEnemyTypeNames({ A: {}, B: { editorOnly: true }, C: { editorOnly: false } })).toEqual(["A", "C"]);
    });

    it("is in no built-in room, cave letter list, summon or split", function () {
      for (const template of ROOM_TEMPLATES) {
        expect(template.rows.join("")).withContext(template.name).not.toContain("R");
      }
      expect(CAVE_ENEMY_LETTERS).not.toContain("R");
      for (const definition of DUNGEON_DEFINITIONS) {
        expect(definition.caveEnemies).not.toContain("R");
      }
      for (const name of naturalEnemyTypeNames()) {
        const type = ENEMY_TYPES[name];
        const minions = [];
        for (const attack of [type.attack, ...(type.phases || []).map((p) => p.attack)]) {
          if (attack && attack.summon) {
            minions.push(attack.summon.minion);
          }
        }
        if (type.splitOnDeath) {
          minions.push(type.splitOnDeath.minion);
        }
        expect(minions).withContext(name).not.toContain("Riley");
      }
      expect(FINAL_BOSS_TYPE).not.toBe("Riley");
    });

    it("never spawns from the real generators: every dungeon, 60 seeds, all rooms and caves", function () {
      let rooms = 0;
      DUNGEON_DEFINITIONS.forEach((definition, stage) => {
        for (let seed = 1; seed <= 60; seed++) {
          const dungeon = generateDungeonFor(stage, { seed });
          for (const room of dungeon.rooms) {
            rooms++;
            const label = definition.name + " seed " + seed + " " + room.template.name;
            expect(room.template.spawns.map((s) => s.type)).withContext(label).not.toContain("Riley");
            room.spawnEnemies();
            expect(room.enemies.map((e) => e.typeName)).withContext(label).not.toContain("Riley");
          }
        }
      });
      expect(rooms).toBeGreaterThan(1000);
    });

    it("is filtered out of a cave even when a dungeon asks for him", function () {
      for (let seed = 1; seed <= 20; seed++) {
        const cave = generateCaveTemplate(createRng(seed), "cave", "RJ");
        expect(cave.rows.join("")).not.toContain("R");
        expect(cave.rows.join("")).toContain("J");
      }
      const onlyRiley = generateCaveTemplate(createRng(3), "cave", "R");
      expect(onlyRiley.rows.join("")).not.toContain("R");
      expect(validateRoomTemplates([onlyRiley])).toEqual([]);
    });

    it("is refused by the checks on enemy tables and dungeon definitions", function () {
      const types = { ...ENEMY_TYPES };
      types.Jelly = { ...ENEMY_TYPES.Jelly, splitOnDeath: { minion: "Riley", count: 2 } };
      expect(validateEnemyTypes(types).join()).toContain("splitOnDeath");
      types.Jelly = { ...ENEMY_TYPES.Jelly, editorOnly: "yes" };
      expect(validateEnemyTypes(types).join()).toContain("editorOnly must be true or false");

      const dungeons = DUNGEON_DEFINITIONS.map((d) => ({ ...d }));
      expect(validateDungeonDefinitions(dungeons)).toEqual([]);
      const rooms = ROOM_TEMPLATES.slice();
      const tainted = { ...rooms.find((t) => t.name === "pillars"), rows: undefined };
      tainted.rows = rooms.find((t) => t.name === "pillars").rows.map((r, i) => i === 3 ? r.replace(".", "R") : r);
      rooms[rooms.findIndex((t) => t.name === "pillars")] = tainted;
      expect(validateDungeonDefinitions(dungeons, rooms).join()).toContain("editor-only enemy");
    });
  });
});
