// Cave rooms (cave-generator.js): made fresh from the dungeon's seed, bigger than the screen.
describe("Cave rooms", () => {
  const caveFor = (seed, letters = "JZSB") =>
    generateCaveTemplate(createRng(seed), "cave", letters);
  const seeds = [];
  for (let s = 1; s <= 30; s++) {
    seeds.push(s);
  }

  it("pass the room template rules", () => {
    for (const seed of seeds) {
      expect(validateRoomTemplates([caveFor(seed)])).withContext("seed " + seed).toEqual([]);
    }
  });

  it("are bigger than the view on both axes", () => {
    for (const seed of seeds) {
      const cave = caveFor(seed);
      expect(cave.rows[0].length * TILE_SIZE).toBeGreaterThan(640);
      expect(cave.rows.length * TILE_SIZE).toBeGreaterThan(360);
    }
  });

  it("have one door per side, far apart", () => {
    for (const seed of seeds) {
      const doors = parseRoomTemplate(caveFor(seed)).doors;
      expect(doors.map((d) => d.side).sort()).toEqual(["E", "N", "S", "W"]);
      for (const a of doors) {
        for (const b of doors) {
          if (a === b) continue;
          const gap = Math.hypot(a.tiles[0].col - b.tiles[0].col, a.tiles[0].row - b.tiles[0].row);
          expect(gap).toBeGreaterThanOrEqual(10);
        }
      }
    }
  });

  it("keep enemies away from the doors and use only the letters asked for", () => {
    for (const seed of seeds) {
      const parsed = parseRoomTemplate(caveFor(seed, "JT"));
      expect(parsed.spawns.length).toBeGreaterThan(0);
      for (const spawn of parsed.spawns) {
        expect(["Jelly", "SparkBark"]).toContain(spawn.type);
        for (const door of parsed.doors) {
          for (const t of door.tiles) {
            expect(Math.hypot(spawn.col - t.col, spawn.row - t.row)).toBeGreaterThanOrEqual(6);
          }
        }
      }
    }
  });

  it("come out the same for the same seed", () => {
    expect(caveFor(12).rows).toEqual(caveFor(12).rows);
    expect(caveFor(12).rows).not.toEqual(caveFor(13).rows);
  });

  it("are placed by generateDungeon up to maxCaves, without overlapping other rooms", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      for (const maxCaves of [1, 2]) {
        const dungeon = generateDungeon({ seed, roomCount: 12, caveChance: 1, maxCaves });
        const caves = dungeon.rooms.filter((r) => r.isCave);
        expect(caves.length).withContext("seed " + seed).toBe(maxCaves);
        expect(caves.every((r) => r.role === "normal" && r.exits.length > 0)).toBe(true);
        const boxes = dungeon.rooms.map((r) =>
          ({ wx: r.worldCol, wy: r.worldRow, template: r.template }));
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            expect(boxesOverlap(boxes[i], boxes[j])).toBe(false);
          }
        }
      }
    }
  });

  it("never appear when caveChance is 0", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      expect(generateDungeon({ seed, roomCount: 12 }).rooms.some((r) => r.isCave)).toBe(false);
    }
  });

  it("leave every dungeon definition working", () => {
    expect(validateDungeonDefinitions()).toEqual([]);
    for (let seed = 1; seed <= 20; seed++) {
      for (let stage = 0; stage < DUNGEON_DEFINITIONS.length; stage++) {
        expect(() => generateDungeonFor(stage, { seed })).not.toThrow();
      }
    }
  });

  it("rejects cave letters that are too big for a cave", () => {
    const bad = { ...DUNGEON_DEFINITIONS[0], caveEnemies: "JD" };
    expect(validateDungeonDefinitions([bad]).join()).toContain("caveEnemies");
  });

  it("scroll the camera as the player walks across", () => {
    const room = new TemplateRoom(320, 160, parseRoomTemplate(caveFor(4)));
    const camera = new Camera(640, 360);
    camera.follow(room.x + 100, room.y + 100, room);
    const leftX = camera.x;
    const topY = camera.y;
    camera.follow(room.x + room.width - 100, room.y + room.height - 100, room);
    expect(camera.x).toBeGreaterThan(leftX);
    expect(camera.y).toBeGreaterThan(topY);
  });
});
