// Specs for the overworld's tile art: it is used when loaded, and the plain shapes are the fallback.
describe("overworld tile art", function () {
  // A drawing surface that records what was drawn on it.
  function fakeGraphics() {
    const calls = [];
    const record = (name) => (...args) => calls.push({ name, args });
    return { calls, fill: record("fill"), rect: record("rect"), circle: record("circle"), image: record("image") };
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
      overworldImages.houseDoor = FAKE_ART;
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

    it("draws the left half of a door on the left tile and the right half on the right", function () {
      const room = rowRoom([TILE.HOUSE_DOOR, TILE.HOUSE_DOOR]);
      const left = fakeGraphics();
      const right = fakeGraphics();
      drawOverworldTile(left, room, 0, 0);
      drawOverworldTile(right, room, 1, 0);
      const door = (g) => g.calls.filter((c) => c.name === "image" && c.args[0] === overworldImages.houseDoor);
      expect(door(left)[0].args[5]).toBe(0);
      expect(door(right)[0].args[5]).toBe(16);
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
