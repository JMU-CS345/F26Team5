// Specs for where the dungeon dressing's art sits on its sheet (view/dressing-art.js).
describe("dressing art positions", function () {
  const SHEET_COLS = 8;
  const SHEET_ROWS = 6; // 16x16 cells; the decals are below, in pixels

  function expectCell(cell) {
    expect(cell[0]).toBeGreaterThanOrEqual(0);
    expect(cell[0]).toBeLessThan(SHEET_COLS);
    expect(cell[1]).toBeGreaterThanOrEqual(0);
    expect(cell[1]).toBeLessThan(SHEET_ROWS);
  }

  it("loads the sheet from the object folder", function () {
    expect(DRESSING_SHEET).toBe("assets/object/Dressing.png");
  });

  it("has a decal for every kind the area themes use", function () {
    for (const theme of Object.values(AREA_THEMES)) {
      for (const kind of theme.decals) {
        expect(dressingDecalRect(kind)).not.toBeNull();
      }
    }
  });

  it("has no art for an unknown decal", function () {
    expect(dressingDecalRect("nothing")).toBeNull();
  });

  it("puts every decal on the sheet below the cells, 12 pixels square and apart", function () {
    const seen = new Set();
    for (const kind of DRESSING_DECAL_KINDS) {
      const [x, y, w, h] = dressingDecalRect(kind);
      expect(w).toBe(12);
      expect(h).toBe(12);
      expect(y).toBeGreaterThanOrEqual(6 * 16);
      expect(x + w).toBeLessThanOrEqual(SHEET_COLS * 16);
      seen.add(x + "," + y);
    }
    expect(seen.size).toBe(DRESSING_DECAL_KINDS.length);
  });

  it("picks the keg for a powder keg and the barrel for anything else", function () {
    expect(dressingBarrelCell(TILE.KEG)).toEqual([1, 0]);
    expect(dressingBarrelCell(TILE.BARREL)).toEqual([0, 0]);
  });

  it("has a different crystal for every shrine, and a grey one once it is used", function () {
    const cells = new Set();
    for (const kind of Object.keys(SHRINES)) {
      const cell = dressingCrystalCell(kind, false);
      expectCell(cell);
      cells.add(cell.join(","));
      expect(dressingCrystalCell(kind, true)).toEqual(DRESSING_CRYSTAL_USED);
    }
    expect(cells.size).toBe(Object.keys(SHRINES).length);
    expect(cells.has(DRESSING_CRYSTAL_USED.join(","))).toBe(false);
    expect(dressingCrystalCell("unknown", false)).toEqual(DRESSING_CRYSTAL_USED);
  });

  it("covers every shrine color the view uses", function () {
    for (const kind of ["fury", "swiftness", "renewal"]) {
      expect(SHRINES[kind]).toBeDefined();
      expect(DRESSING_CRYSTALS[kind]).toBeDefined();
    }
  });

  it("draws an idle trap plain, a warning with a glow over it, and an active one whole", function () {
    for (const kind of ["spikes", "fire"]) {
      const idle = dressingTrapCells(kind, "idle", 0);
      expect(idle.glow).toBeNull();
      const warn = dressingTrapCells(kind, "warn", 0);
      expect(warn.base).toEqual(idle.base);
      expect(warn.glow).not.toBeNull();
      expectCell(warn.glow);
      const active = dressingTrapCells(kind, "active", 0);
      expect(active.glow).toBeNull();
      expect(active.base).not.toEqual(idle.base);
    }
    expect(dressingTrapCells("spikes", "warn", 0).glow)
      .not.toEqual(dressingTrapCells("fire", "warn", 0).glow);
  });

  it("flickers an active fire trap between two frames", function () {
    const a = dressingTrapCells("fire", "active", 0).base;
    const b = dressingTrapCells("fire", "active", 8).base;
    expect(a).not.toEqual(b);
    expect(dressingTrapCells("fire", "active", 16).base).toEqual(a);
  });

  it("gives each area its own row of torch frames", function () {
    const rows = Object.values(AREA_THEMES).map((theme) => dressingTorchRow(theme.light));
    expect(new Set(rows).size).toBe(rows.length);
    expect(dressingTorchRow([1, 2, 3])).toBe(3);
  });

  it("cycles four torch frames, all on the sheet", function () {
    const light = AREA_THEMES.crypt.light;
    const frames = new Set();
    for (let t = 0; t < 7 * 4; t++) {
      const cell = dressingTorchCell(light, t);
      expectCell(cell);
      frames.add(cell[0]);
    }
    expect(frames.size).toBe(4);
  });

  it("keeps every cell on the sheet", function () {
    [DRESSING_BARREL, DRESSING_KEG, DRESSING_PEDESTAL, DRESSING_TRAP.idle, DRESSING_TRAP.spikes,
      ...DRESSING_TRAP.fire, DRESSING_TRAP.warn.spikes, DRESSING_TRAP.warn.fire].forEach(expectCell);
  });
});
