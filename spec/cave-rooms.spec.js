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

// The outline shapes, the stalagmites and the always-open doors.
describe("Cave shapes and stalagmites", () => {
  const seeds = [];
  for (let s = 1; s <= 15; s++) {
    seeds.push(s);
  }

  it("come in every shape in CAVE_SHAPES, each passing the room template rules", () => {
    for (const shape of CAVE_SHAPES) {
      for (const seed of seeds) {
        const cave = generateCaveTemplate(createRng(seed), "cave", "JZSB", null, shape);
        expect(cave.shape).toBe(shape);
        expect(validateRoomTemplates([cave])).withContext(shape + " seed " + seed).toEqual([]);
      }
    }
  });

  it("refuse a shape that does not exist", () => {
    expect(() => generateCaveTemplate(createRng(1), "cave", "JZSB", null, "square")).toThrow();
  });

  it("are not plain rectangles: solid rock is left in the corners", () => {
    for (const shape of CAVE_SHAPES) {
      for (const seed of seeds) {
        const { rows } = generateCaveTemplate(createRng(seed), "cave", "JZSB", null, shape);
        const corners = [[2, 2], [2, rows[0].length - 3], [rows.length - 3, 2],
          [rows.length - 3, rows[0].length - 3]];
        const rock = corners.filter(([r, c]) => rows[r][c] === "#").length;
        expect(rock).withContext(shape + " seed " + seed).toBeGreaterThan(0);
      }
    }
  });

  it("pick different shapes when none is asked for", () => {
    const shapes = new Set();
    for (let seed = 1; seed <= 40; seed++) {
      shapes.add(generateCaveTemplate(createRng(seed), "cave").shape);
    }
    expect(shapes.size).toBeGreaterThanOrEqual(5);
  });

  it("are open: most of the room is floor, with stalagmites rather than thick walls inside", () => {
    for (const shape of CAVE_SHAPES) {
      for (const seed of seeds) {
        const { rows } = generateCaveTemplate(createRng(seed), "cave", "JZSB", null, shape);
        const text = rows.join("");
        const stalagmites = (text.match(/x/g) || []).length;
        const floor = (text.match(/[^#+x]/g) || []).length;
        expect(stalagmites).withContext(shape + " seed " + seed).toBeGreaterThanOrEqual(8);
        expect(floor / text.length).withContext(shape + " seed " + seed).toBeGreaterThan(0.3);
      }
    }
  });

  it("stand stalagmites one tile tall, with walkable floor above for the tip, away from doors and walls", () => {
    for (const seed of seeds) {
      const cave = generateCaveTemplate(createRng(seed), "cave", "JZSB");
      const parsed = parseRoomTemplate(cave);
      const at = (r, c) => (cave.rows[r] || "")[c];
      for (let r = 0; r < cave.rows.length; r++) {
        for (let c = 0; c < cave.rows[0].length; c++) {
          if (at(r, c) !== "x") continue;
          expect(["#", "+", "x"]).not.toContain(at(r - 1, c));
          expect(at(r + 1, c)).not.toBe("x");
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              expect(["#", "+"]).not.toContain(at(r + dr, c + dc));
            }
          }
          for (const door of parsed.doors) {
            for (const t of door.tiles) {
              expect(Math.hypot(t.row - r, t.col - c)).toBeGreaterThanOrEqual(CAVE_PILLAR_DOOR_GAP);
            }
          }
        }
      }
    }
  });

  it("have solid stalagmite feet of one tile (16x16) and a walkable tile above each", () => {
    for (const seed of seeds) {
      const cave = generateCaveTemplate(createRng(seed), "cave", "JZSB");
      const room = new TemplateRoom(0, 0, parseRoomTemplate(cave));
      const tips = getCaveStalagmiteTips(room);
      expect(tips.length).toBeGreaterThan(0);
      for (const { col, row } of tips) {
        expect(TILE_PROPERTIES[room.getTile(col, row)].solid).toBe(false);
        expect(room.getTile(col, row + 1)).toBe(TILE.INTERIOR_WALL);
        expect(TILE_PROPERTIES[room.getTile(col, row + 1)].solid).toBe(true);
      }
    }
  });

  it("never put an enemy on the tile above a stalagmite", () => {
    for (const seed of seeds) {
      const cave = generateCaveTemplate(createRng(seed), "cave", "JZSB");
      const parsed = parseRoomTemplate(cave);
      for (const spawn of parsed.spawns) {
        expect(cave.rows[spawn.row + 1][spawn.col]).not.toBe("x");
      }
    }
  });

  it("keep their doors open even with enemies alive, unlike other rooms", () => {
    for (const seed of [1, 2, 3]) {
      const dungeon = generateDungeon({ seed, roomCount: 12, caveChance: 1, maxCaves: 1 });
      const cave = dungeon.rooms.find((r) => r.isCave);
      const exitTiles = (room) => room.exits.flatMap((e) => e.tiles);
      cave.onEnter();
      expect(cave.enemies.some((e) => !e.isDead())).toBe(true);
      expect(exitTiles(cave).length).toBeGreaterThan(0);
      expect(exitTiles(cave).every((t) => cave.getTile(t.col, t.row) === TILE.DOOR_OPEN)).toBe(true);
      cave.closeDoors();
      expect(exitTiles(cave).every((t) => cave.getTile(t.col, t.row) === TILE.DOOR_OPEN)).toBe(true);

      const other = dungeon.rooms.find((r) => !r.isCave && r.role === "normal" && r.template.spawns.length > 0);
      other.onEnter();
      expect(exitTiles(other).every((t) => other.getTile(t.col, t.row) === TILE.DOOR_CLOSED)).toBe(true);
    }
  });
});

describe("Cave tile art choices", () => {
  it("gives every floor tile one of the 5 floor kinds, the same every time, mostly plain", () => {
    let plain = 0;
    for (let col = 0; col < 40; col++) {
      for (let row = 0; row < 40; row++) {
        const kind = getCaveFloorVariant(col, row);
        expect(kind).toBe(getCaveFloorVariant(col, row));
        expect(kind).toBeGreaterThanOrEqual(0);
        expect(kind).toBeLessThan(CAVE_FLOOR_VARIANTS);
        if (kind === 0) plain++;
      }
    }
    expect(plain / 1600).toBeGreaterThan(0.4);
    expect(plain / 1600).toBeLessThan(0.6);
  });

  it("gives every stalagmite one of the 4 kinds, the same every time", () => {
    for (let col = 0; col < 20; col++) {
      for (let row = 0; row < 20; row++) {
        const kind = getCaveStalagmiteVariant(col, row);
        expect(kind).toBe(getCaveStalagmiteVariant(col, row));
        expect(kind).toBeGreaterThanOrEqual(0);
        expect(kind).toBeLessThan(CAVE_STALAGMITE_VARIANTS);
      }
    }
  });

  it("puts a stalagmite tip on the tile above a foot, layered over what is there", () => {
    const room = new NormalRoom(0, 0, 160, 160);
    room.setTile(4, 5, TILE.INTERIOR_WALL); // floor above: the usual tip
    room.setTile(7, 5, TILE.INTERIOR_WALL);
    room.setTile(7, 4, TILE.BARREL); // a barrel behind the stalagmite still gets the tip over it
    room.setTile(8, 5, TILE.INTERIOR_WALL);
    room.setTile(8, 4, TILE.INTERIOR_WALL); // another stalagmite's foot behind this one
    const tips = getCaveStalagmiteTips(room);
    expect(tips.map((t) => t.col + "," + t.row)).toEqual(["8,3", "4,4", "7,4", "8,4"]);
    expect(tips.find((t) => t.col === 4).variant).toBe(getCaveStalagmiteVariant(4, 5));
    // the tip over the foot behind is drawn after that foot's own tip, so it ends up in front
    expect(tips.map((t) => t.row)).toEqual(tips.map((t) => t.row).slice().sort((a, b) => a - b));
  });

  it("leaves a stalagmite without a tip only where a wall or door is above its foot", () => {
    const room = new NormalRoom(0, 0, 160, 160);
    room.setTile(5, 1, TILE.INTERIOR_WALL); // the wall ring is above it
    expect(getCaveStalagmiteTips(room)).toEqual([]);
  });

  it("has an open door piece on CaveDoor.png for each tile of each side", () => {
    const cells = new Set();
    for (const side of ["N", "E", "S", "W"]) {
      for (const index of [0, 1]) {
        const [col, row] = caveDoorArtCell({ side, closed: false, index });
        expect(col).toBeGreaterThanOrEqual(0);
        expect(col).toBeLessThan(4);
        expect(row).toBeGreaterThanOrEqual(0);
        expect(row).toBeLessThan(2);
        cells.add(col + "," + row);
      }
    }
    expect(cells.size).toBe(8);
  });

  it("draws a cave door the same open whether the tile is open or closed", () => {
    const closed = { side: "N", closed: true, index: 0 };
    expect(caveDoorArtCell(closed)).toEqual(caveDoorArtCell({ side: "N", closed: false, index: 0 }));
  });
});
