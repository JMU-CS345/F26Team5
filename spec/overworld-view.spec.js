// Specs for the overworld's tile art: it is used when loaded, and the plain shapes are the fallback.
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

  // A room that is one row of the given tiles.
  function rowRoom(tiles, theme) {
    return { tileSize: 16, theme, entrances: [], getTile: (c, r) => (r === 0 ? tiles[c] : TILE.WALL) };
  }

  const FAKE_ART = { width: 64, height: 16 };
  let saved;

  beforeEach(function () {
    saved = { ...overworldImages };
    for (const key of Object.keys(overworldImages)) delete overworldImages[key];
  });

  afterEach(function () {
    for (const key of Object.keys(overworldImages)) delete overworldImages[key];
    Object.assign(overworldImages, saved);
  });

  describe("without art loaded", function () {
    it("draws grass with plain shapes", function () {
      const g = fakeGraphics();
      drawOverworldTile(g, rowRoom([TILE.FLOOR]), 0, 0);
      expect(g.calls.some((c) => c.name === "image")).toBe(false);
      expect(g.calls.some((c) => c.name === "rect")).toBe(true);
    });

    it("draws a house door with plain shapes", function () {
      const g = fakeGraphics();
      drawOverworldTile(g, rowRoom([TILE.HOUSE_DOOR, TILE.HOUSE_DOOR]), 0, 0);
      expect(g.calls.some((c) => c.name === "image")).toBe(false);
      expect(g.calls.filter((c) => c.name === "rect").length).toBeGreaterThan(4);
    });
  });

  describe("with art loaded", function () {
    beforeEach(function () {
      overworldImages.grass = FAKE_ART;
      overworldImages.houseDoor = { width: 32, height: 32 }; // its own object, to tell them apart
    });

    it("draws grass from one 16x16 variant of the sheet", function () {
      const g = fakeGraphics();
      drawOverworldTile(g, rowRoom([TILE.FLOOR]), 0, 0);
      const images = g.calls.filter((c) => c.name === "image");
      expect(images.length).toBe(1);
      const [img, , , w, h, sx, sy, sw, sh] = images[0].args;
      expect(img).toBe(overworldImages.grass);
      expect([w, h, sy, sw, sh]).toEqual([16, 16, 0, 16, 16]);
      expect([0, 16, 32, 48]).toContain(sx);
    });

    it("picks the same grass variant for the same tile every time", function () {
      const a = fakeGraphics();
      const b = fakeGraphics();
      drawOverworldTile(a, rowRoom([TILE.FLOOR]), 0, 0);
      drawOverworldTile(b, rowRoom([TILE.FLOOR]), 0, 0);
      expect(a.calls).toEqual(b.calls);
    });

    it("keeps the drawn grass for themes the art does not suit", function () {
      const g = fakeGraphics();
      drawOverworldTile(g, rowRoom([TILE.FLOOR], "autumn"), 0, 0);
      expect(g.calls.some((c) => c.name === "image")).toBe(false);
    });

    // HouseDoor.png is not a left and right pair: each 16x32 column is a whole door (closed, ajar).
    it("draws the whole closed door on both tiles, standing one tile up", function () {
      const room = rowRoom([TILE.HOUSE_DOOR, TILE.HOUSE_DOOR]);
      for (const col of [0, 1]) {
        const g = fakeGraphics();
        drawOverworldTile(g, room, col, 0);
        const door = g.calls.find(
          (c) => c.name === "image" && c.args[0] === overworldImages.houseDoor);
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

  it("falls back to shapes when only one of the images loaded", function () {
    overworldImages.grass = FAKE_ART; // no houseDoor
    const g = fakeGraphics();
    drawOverworldTile(g, rowRoom([TILE.HOUSE_DOOR]), 0, 0);
    expect(g.calls.some((c) => c.name === "image" && c.args[0] === overworldImages.houseDoor)).toBe(false);
    expect(g.calls.filter((c) => c.name === "rect").length).toBeGreaterThan(2);
  });
});
