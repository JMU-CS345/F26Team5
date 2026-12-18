// Specs for the overworld's tile art: it is drawn from its sheets when they are loaded, and a flat
// square is the fallback when they are not.
describe("overworld tile art", function () {
  // A drawing surface that records what was drawn on it.
  function fakeGraphics() {
    const calls = [];
    const record = (name) => (...args) => calls.push({ name, args });
    const g = { calls };
    for (const name of ["fill", "rect", "circle", "image", "push", "pop", "translate", "scale"]) {
      g[name] = record(name);
    }
    return g;
  }

  // A room that is one row of the given tiles. Tiles outside the row are forest.
  function rowRoom(tiles, theme, entrances = []) {
    return { tileSize: 16, theme, entrances, getTile: (c, r) => (r === 0 ? tiles[c] : TILE.WALL) };
  }

  // A room with a house: its tiles by row, one string per row ("R" roof, "D" door, "." grass).
  function houseRoom(rows, theme) {
    const types = { R: TILE.HOUSE, D: TILE.HOUSE_DOOR, ".": TILE.FLOOR };
    return {
      tileSize: 16, theme, entrances: [],
      getTile: (c, r) => (rows[r] && rows[r][c] ? types[rows[r][c]] : TILE.WALL)
    };
  }

  const SHEETS = ["grass", "forest", "rock", "house", "houseInside", "landmarks"];
  let saved;

  function loadFakeSheets() {
    for (const key of SHEETS) overworldImages[key] = { name: key }; // its own object, to tell them apart
    overworldImages.houseDoor = { name: "houseDoor" };
  }

  function imagesOf(g, key) {
    return g.calls.filter((c) => c.name === "image" && c.args[0] === overworldImages[key]);
  }

  beforeEach(function () {
    saved = { ...overworldImages };
    for (const key of Object.keys(overworldImages)) delete overworldImages[key];
  });

  afterEach(function () {
    for (const key of Object.keys(overworldImages)) delete overworldImages[key];
    Object.assign(overworldImages, saved);
  });

  describe("without art loaded", function () {
    it("draws every kind of tile as one flat square", function () {
      const tiles = [TILE.FLOOR, TILE.WALL, TILE.INTERIOR_WALL, TILE.HOUSE, TILE.HOUSE_DOOR,
        TILE.DUNGEON_ENTRANCE, TILE.DOMAIN_ENTRANCE, TILE.SPIRE_ENTRANCE, TILE.WAYPOINT];
      for (const type of tiles) {
        const g = fakeGraphics();
        drawOverworldTile(g, rowRoom([type]), 0, 0);
        expect(g.calls.some((c) => c.name === "image")).toBe(false);
        const squares = g.calls.filter((c) => c.name === "rect");
        expect(squares.length).toBeGreaterThan(0);
        expect(squares.every((c) => c.args[2] === 16 && c.args[3] === 16)).toBe(true);
      }
    });

    it("draws each area's grass in its own color", function () {
      const colors = ["meadow", "autumn", "ashen"].map((theme) => {
        const g = fakeGraphics();
        drawOverworldTile(g, rowRoom([TILE.FLOOR], theme), 0, 0);
        return g.calls.find((c) => c.name === "fill").args.join();
      });
      expect(new Set(colors).size).toBe(3);
    });

    it("draws a house door, and the inside of a house, as flat squares", function () {
      const g = fakeGraphics();
      drawOverworldTile(g, rowRoom([TILE.HOUSE_DOOR, TILE.HOUSE_DOOR]), 0, 0);
      expect(g.calls.some((c) => c.name === "image")).toBe(false);
      for (const type of [TILE.FLOOR, TILE.WALL, TILE.HOUSE_DOOR, TILE.INTERIOR_WALL]) {
        const inside = fakeGraphics();
        drawHouseTile(inside, rowRoom([type]), 0, 0);
        expect(inside.calls.some((c) => c.name === "image")).toBe(false);
        expect(inside.calls.filter((c) => c.name === "rect").length).toBe(1);
      }
    });

    it("draws a start room's way out as plain grass", function () {
      const g = fakeGraphics();
      drawOverworldExitTile(g, { tileSize: 16, overworldExit: { side: "N" } }, 0, 0);
      expect(g.calls.filter((c) => c.name === "rect").length).toBe(1);
    });
  });

  describe("with art loaded", function () {
    beforeEach(loadFakeSheets);

    it("draws grass from the row for its area, one 16x16 variant of four", function () {
      for (const [theme, row] of [["meadow", 0], ["autumn", 16], ["ashen", 32], [undefined, 0]]) {
        const g = fakeGraphics();
        drawOverworldTile(g, rowRoom([TILE.FLOOR], theme), 0, 0);
        const images = imagesOf(g, "grass");
        expect(images.length).toBe(1);
        const [, , , w, h, sx, sy, sw, sh] = images[0].args;
        expect([w, h, sy, sw, sh]).toEqual([16, 16, row, 16, 16]);
        expect([0, 16, 32, 48]).toContain(sx);
        expect(g.calls.some((c) => c.name === "rect")).toBe(false);
      }
    });

    it("picks the same grass variant for the same tile every time", function () {
      const a = fakeGraphics();
      const b = fakeGraphics();
      drawOverworldTile(a, rowRoom([TILE.FLOOR]), 0, 0);
      drawOverworldTile(b, rowRoom([TILE.FLOOR]), 0, 0);
      expect(a.calls).toEqual(b.calls);
    });

    it("draws the forest edge from the forest sheet", function () {
      const g = fakeGraphics();
      drawOverworldTile(g, rowRoom([TILE.WALL], "autumn"), 0, 0);
      const [forest] = imagesOf(g, "forest");
      const [, , , , , sx, sy] = forest.args;
      expect(sy).toBe(16);
      expect(sx).toBeLessThan(64);
    });

    it("draws a tree over grass, from the right of the forest sheet", function () {
      const g = fakeGraphics();
      drawOverworldTile(g, rowRoom([TILE.INTERIOR_WALL], "ashen"), 0, 0);
      expect(imagesOf(g, "grass").length).toBe(1);
      const trees = imagesOf(g, "forest");
      expect(trees.length).toBe(1);
      const [, , , , , sx, sy] = trees[0].args;
      expect(sx).toBeGreaterThanOrEqual(64);
      expect(sy).toBe(32);
    });

    it("draws a boulder instead of a tree near a dungeon entrance", function () {
      const entrances = [{ tiles: [{ col: 2, row: 0 }] }];
      const g = fakeGraphics();
      drawOverworldTile(g, rowRoom([TILE.INTERIOR_WALL], "meadow", entrances), 0, 0);
      expect(imagesOf(g, "rock").length).toBe(1);
      expect(imagesOf(g, "forest").length).toBe(0);
    });

    it("draws a cave's stone lip on its top row and the dark inside below", function () {
      const room = {
        tileSize: 16, theme: "meadow", entrances: [],
        getTile: (c, r) => (r === 1 || r === 2 ? TILE.DUNGEON_ENTRANCE : TILE.FLOOR)
      };
      const top = fakeGraphics();
      const below = fakeGraphics();
      drawOverworldTile(top, room, 0, 1);
      drawOverworldTile(below, room, 0, 2);
      expect(imagesOf(top, "landmarks")[0].args.slice(5, 7)).toEqual([0, 0]);
      expect(imagesOf(below, "landmarks")[0].args.slice(5, 7)).toEqual([16, 0]);
    });

    it("draws the dig pit, the rift and the waypoint from the landmarks sheet", function () {
      const expected = [[TILE.DOMAIN_ENTRANCE, 32, 0], [TILE.SPIRE_ENTRANCE, 48, 0], [TILE.WAYPOINT, 64, 0]];
      for (const [type, sx, sy] of expected) {
        const g = fakeGraphics();
        drawOverworldTile(g, rowRoom([type]), 0, 0);
        expect(imagesOf(g, "landmarks")[0].args.slice(5, 7)).toEqual([sx, sy]);
      }
    });

    it("sets the waypoint on grass", function () {
      const g = fakeGraphics();
      drawOverworldTile(g, rowRoom([TILE.WAYPOINT]), 0, 0);
      expect(imagesOf(g, "grass").length).toBe(1);
    });

    it("draws the step of a start room's way out on the side that faces in", function () {
      const sxFor = { N: 80, S: 96, W: 112, E: 128 };
      for (const side of ["N", "S", "W", "E"]) {
        const g = fakeGraphics();
        drawOverworldExitTile(g, { tileSize: 16, overworldExit: { side } }, 0, 0);
        expect(imagesOf(g, "grass").length).toBe(1);
        expect(imagesOf(g, "landmarks")[0].args[5]).toBe(sxFor[side]);
      }
    });

    describe("houses", function () {

      function house(rows) {
        return houseRoom(rows, "meadow");
      }

      // A house three tiles wide: two rows of roof and a wall row.
      const ROWS = ["RRR", "RRR", "RRR"];

      function cellAt(room, col, row) {
        const g = fakeGraphics();
        drawHouseOutside(g, room, col, row, 0, 0, 16);
        const [house] = imagesOf(g, "house");
        return house.args.slice(5, 7).map((v) => v / 16);
      }

      it("draws the ridge on the top row and the plain roof below it", function () {
        const room = house(ROWS);
        expect(cellAt(room, 1, 0)[0]).toBe(4); // ridge, no end
        expect(cellAt(room, 1, 1)[0]).toBe(0); // plain
      });

      it("ends the roof on the left and the right", function () {
        const room = house(ROWS);
        expect(cellAt(room, 0, 1)[0]).toBe(2); // no roof to the left
        expect(cellAt(room, 2, 1)[0]).toBe(1); // none to the right
        expect(cellAt(room, 0, 0)[0]).toBe(6); // the corner
      });

      it("shifts the shingles on alternate rows", function () {
        const room = house(["RRR", "RRR", "RRR", "RRR"]);
        expect(cellAt(room, 1, 1)[1]).toBe(1);
        expect(cellAt(room, 1, 2)[1]).toBe(0);
      });

      it("draws the front wall on the last row, with windows on alternate tiles", function () {
        const room = house(ROWS);
        const wallRow = 2; // nothing below it, so it is the wall, not a roof
        const wall = (col) => cellAt(room, col, wallRow);
        expect(wall(0)[1]).toBe(2);
        expect([wall(0)[0] >= 4, wall(1)[0] >= 4, wall(2)[0] >= 4]).toEqual([true, false, true]);
        expect(wall(0)[0] % 4).toBe(2); // left end
        expect(wall(2)[0] % 4).toBe(1); // right end
      });

      it("keeps the same piece for the same tile every time", function () {
        const room = house(ROWS);
        expect(cellAt(room, 1, 1)).toEqual(cellAt(room, 1, 1));
      });

      it("draws a flat square of roof or wall when the house sheet is missing", function () {
        delete overworldImages.house;
        const room = house(ROWS);
        const roof = fakeGraphics();
        const wall = fakeGraphics();
        drawHouseOutside(roof, room, 1, 0, 0, 0, 16);
        drawHouseOutside(wall, room, 1, 2, 0, 0, 16);
        expect(roof.calls.find((c) => c.name === "fill").args).toEqual(OVERWORLD_FLAT.roof);
        expect(wall.calls.find((c) => c.name === "fill").args).toEqual(OVERWORLD_FLAT.wall);
      });
    });

    describe("the inside of a house", function () {
      it("draws the floor, walls, mat and furniture from the house interior sheet", function () {
        for (const type of [TILE.FLOOR, TILE.WALL, TILE.HOUSE_DOOR, TILE.INTERIOR_WALL]) {
          const g = fakeGraphics();
          drawHouseTile(g, rowRoom([type]), 0, 0);
          expect(imagesOf(g, "houseInside").length).toBe(1);
          expect(g.calls.some((c) => c.name === "rect")).toBe(false);
        }
      });

      it("puts the mat at the door and furniture on interior wall tiles", function () {
        const mat = fakeGraphics();
        drawHouseTile(mat, rowRoom([TILE.HOUSE_DOOR]), 0, 0);
        expect(imagesOf(mat, "houseInside")[0].args[5]).toBe(96);
        const furniture = fakeGraphics();
        drawHouseTile(furniture, rowRoom([TILE.INTERIOR_WALL]), 0, 0);
        expect([112, 128]).toContain(imagesOf(furniture, "houseInside")[0].args[5]);
      });
    });

    // HouseDoor.png is not a left and right pair: each 16x32 column is a whole door (closed, ajar).
    it("draws the whole closed door on both tiles, standing one tile up", function () {
      const room = rowRoom([TILE.HOUSE_DOOR, TILE.HOUSE_DOOR]);
      for (const col of [0, 1]) {
        const g = fakeGraphics();
        drawOverworldTile(g, room, col, 0);
        const [door] = imagesOf(g, "houseDoor");
        const [, , y, w, h, sx, sy, sw, sh] = door.args;
        expect([y, w, h]).toEqual([-16, 16, 32]);
        expect([sx, sy, sw, sh]).toEqual([0, 0, 16, 32]);
      }
    });

    it("mirrors the right-hand door so the knobs meet in the middle", function () {
      const room = rowRoom([TILE.HOUSE_DOOR, TILE.HOUSE_DOOR]);
      const left = fakeGraphics();
      const right = fakeGraphics();
      drawOverworldTile(left, room, 0, 0);
      drawOverworldTile(right, room, 1, 0);
      expect(left.calls.some((c) => c.name === "scale")).toBe(false);
      // flipped about the middle of its own tile, x = 16 to 32
      expect(right.calls.find((c) => c.name === "translate").args).toEqual([48, 0]);
      expect(right.calls.find((c) => c.name === "scale").args).toEqual([-1, 1]);
    });
  });

  it("falls back to a flat square for a sheet that failed to load, and keeps the rest", function () {
    loadFakeSheets();
    delete overworldImages.forest;
    const g = fakeGraphics();
    drawOverworldTile(g, rowRoom([TILE.WALL, TILE.FLOOR]), 0, 0);
    expect(g.calls.some((c) => c.name === "image")).toBe(false);
    expect(g.calls.filter((c) => c.name === "rect").length).toBe(1);
    const grass = fakeGraphics();
    drawOverworldTile(grass, rowRoom([TILE.WALL, TILE.FLOOR]), 1, 0);
    expect(imagesOf(grass, "grass").length).toBe(1);
  });
});
