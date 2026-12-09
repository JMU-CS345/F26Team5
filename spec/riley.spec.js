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


  describe("his calculator and symbols", function () {
    const names = ENEMY_TYPES.Riley.attack.symbols;
    const volleys = (seed, n) => {
      const professor = createEnemy("Riley", 100, 100);
      professor.rng = makeRng(seed);
      const player = new Player(0, 0);
      const out = [];
      for (let i = 0; i < n; i++) {
        placePlayerRightOf(professor, player, 100);
        professor.attackTimer = 0;
        professor.state = "idle";
        out.push(tryAttackThroughWindup(professor, player).map((shot) => shot.symbol));
      }
      return out;
    };

    it("has twenty different symbols, each with a picture in the same order", function () {
      expect(names.length).toBe(20);
      expect(new Set(names).size).toBe(20);
      for (const wanted of ["integral", "sigma", "zeta", "epsilon", "pi", "delta", "infinity", "sqrt",
        "partial", "braces", "angles", "arrow", "bigO", "lambda", "xor", "null", "binary", "hash",
        "andand", "oror"]) {
        expect(names).toContain(wanted);
      }
      expect(ENEMY_ART.Riley.projectile.symbolNames).toEqual(names);
      expect(ENEMY_ART.Riley.projectile.frames.length).toBe(names.length);
      const cells = ENEMY_ART.Riley.projectile.frames.map((f) => f.x + "," + f.y);
      expect(new Set(cells).size).toBe(names.length);
    });

    it("gives every shot a valid symbol, and no two in a row the same", function () {
      const all = volleys(7, 300);
      let previous = null;
      for (const volley of all) {
        expect(volley.length).toBe(2);
        for (const symbol of volley) {
          expect(names).toContain(symbol);
          expect(symbol).not.toBe(previous);
          previous = symbol;
        }
      }
      expect(new Set(all.flat()).size).toBe(names.length); // every one turns up
    });

    it("picks the same symbols for the same rng, and other ones for another", function () {
      expect(volleys(5, 20)).toEqual(volleys(5, 20));
      expect(volleys(5, 20)).not.toEqual(volleys(6, 20));
    });

    it("keeps his damage, speed and shot count", function () {
      const shot = volleys(1, 1)[0];
      expect(shot.length).toBe(2);
      expect(ENEMY_TYPES.Riley.attack.damage).toBe(1);
      expect(ENEMY_TYPES.Riley.attack.count).toBe(2);
      expect(ENEMY_TYPES.Riley.attack.cooldown).toBe(130);
    });

    it("is refused when the symbols are not a list of names", function () {
      for (const symbols of [[], "pi", [1], [""]]) {
        const types = { ...ENEMY_TYPES, Riley: { ...ENEMY_TYPES.Riley,
          attack: { ...ENEMY_TYPES.Riley.attack, symbols } } };
        expect(validateEnemyTypes(types).join()).withContext(JSON.stringify(symbols)).toContain("symbols");
      }
      const art = { ...ENEMY_ART, Riley: { ...ENEMY_ART.Riley,
        projectile: { ...ENEMY_ART.Riley.projectile, symbolNames: ["pi"] } } };
      expect(validateEnemyArt(art).join()).toContain("symbolNames");
    });

    it("draws every symbol, and a shot with no or an unknown symbol, without error", function () {
      const calls = [];
      const saved = {};
      const fakes = { push() {}, pop() {}, translate() {}, rotate() {}, noTint() {},
        image(...args) { calls.push(args); } };
      for (const key of Object.keys(fakes)) {
        saved[key] = window[key];
        window[key] = fakes[key];
      }
      const hadSheet = enemySheets[RILEY_SHEET];
      enemySheets[RILEY_SHEET] = {};
      try {
        const shots = [...names, undefined, "not-a-symbol"].map((symbol) => {
          const shot = new Projectile(50, 50, new p5.Vector(1, 0), 1, 2);
          shot.shooter = "Riley";
          shot.symbol = symbol;
          return shot;
        });
        for (const shot of shots) {
          expect(() => drawEnemyProjectile(shot)).not.toThrow();
        }
        expect(calls.length).toBe(shots.length);
        names.forEach((name, i) => {
          const frame = ENEMY_ART.Riley.projectile.frames[i];
          expect(calls[i].slice(5)).withContext(name).toEqual([frame.x, frame.y, frame.w, frame.h]);
        });
      } finally {
        for (const key of Object.keys(fakes)) {
          window[key] = saved[key];
        }
        enemySheets[RILEY_SHEET] = hadSheet;
      }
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
