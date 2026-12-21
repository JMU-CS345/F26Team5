// Specs for where the overworld's art sits on its sheets (view/overworld-art.js).
describe("overworld art positions", function () {
  const SHEET_CELLS = {
    grass: { cols: 4, rows: 3 }, forest: { cols: 8, rows: 3 }, rock: { cols: 4, rows: 1 },
    house: { cols: 8, rows: 3 }, houseInside: { cols: 9, rows: 1 }, landmarks: { cols: 9, rows: 1 }
  };

  function expectInside(sheet, cell) {
    const { cols, rows } = SHEET_CELLS[sheet];
    expect(cell[0]).toBeGreaterThanOrEqual(0);
    expect(cell[0]).toBeLessThan(cols);
    expect(cell[1]).toBeGreaterThanOrEqual(0);
    expect(cell[1]).toBeLessThan(rows);
  }

  it("loads every sheet from the overworld folder", function () {
    for (const path of Object.values(OVERWORLD_SHEETS)) {
      expect(path.startsWith("assets/tiles/overworld/")).toBe(true);
      expect(path.endsWith(".png")).toBe(true);
    }
  });

  it("gives each area its own row, and the meadow to an unknown one", function () {
    expect(overworldThemeRow("meadow")).toBe(0);
    expect(overworldThemeRow("autumn")).toBe(1);
    expect(overworldThemeRow("ashen")).toBe(2);
    expect(overworldThemeRow(undefined)).toBe(0);
    expect(overworldThemeRow("nowhere")).toBe(0);
  });

  it("keeps grass, forest edge, trees and rocks on their sheets for every area and variant", function () {
    for (const theme of OVERWORLD_ART_THEMES) {
      for (let variant = 0; variant < OVERWORLD_VARIANTS; variant++) {
        expectInside("grass", overworldGrassCell(theme, variant));
        expectInside("forest", overworldForestCell(theme, variant));
        expectInside("forest", overworldTreeCell(theme, variant));
        expectInside("rock", overworldRockCell(variant));
        expectInside("houseInside", overworldFloorCell(variant));
      }
    }
  });

  it("puts trees to the right of the forest edge on the same row", function () {
    for (const theme of OVERWORLD_ART_THEMES) {
      const wall = overworldForestCell(theme, 0);
      const tree = overworldTreeCell(theme, 0);
      expect(tree[1]).toBe(wall[1]);
      expect(tree[0]).toBeGreaterThanOrEqual(OVERWORLD_VARIANTS);
    }
  });

  it("wraps a variant that is too big back onto the sheet", function () {
    expect(overworldGrassCell("meadow", 5)).toEqual(overworldGrassCell("meadow", 1));
    expect(overworldTreeCell("autumn", 6)).toEqual(overworldTreeCell("autumn", 2));
  });

  it("picks a different roof piece for every way a roof tile can meet its neighbours", function () {
    const seen = new Set();
    for (const noAbove of [false, true]) {
      for (const noLeft of [false, true]) {
        for (const noRight of [false, true]) {
          const cell = overworldRoofCell(noAbove, noLeft, noRight, 0);
          expectInside("house", cell);
          seen.add(cell.join());
        }
      }
    }
    expect(seen.size).toBe(8);
  });

  it("shifts the shingles on alternate roof rows", function () {
    expect(overworldRoofCell(false, false, false, 0)[1]).toBe(0);
    expect(overworldRoofCell(false, false, false, 1)[1]).toBe(1);
    expect(overworldRoofCell(false, false, false, 2)[1]).toBe(0);
  });

  it("keeps front wall pieces on their own row, with the windowed ones to the right", function () {
    const seen = new Set();
    for (const leftEnd of [false, true]) {
      for (const rightEnd of [false, true]) {
        for (const windowed of [false, true]) {
          const cell = overworldWallCell(leftEnd, rightEnd, windowed);
          expectInside("house", cell);
          expect(cell[1]).toBe(2);
          expect(cell[0] >= 4).toBe(windowed);
          seen.add(cell.join());
        }
      }
    }
    expect(seen.size).toBe(8);
  });

  it("keeps the inside of a house and the landmarks on their sheets", function () {
    expectInside("houseInside", overworldLogWallCell(0));
    expectInside("houseInside", overworldLogWallCell(1));
    expectInside("houseInside", OVERWORLD_HOUSE_MAT);
    for (const piece of OVERWORLD_HOUSE_FURNITURE) expectInside("houseInside", piece);
    for (const piece of [OVERWORLD_LANDMARKS.caveLip, OVERWORLD_LANDMARKS.cave,
      OVERWORLD_LANDMARKS.digPit, OVERWORLD_LANDMARKS.spireRift, OVERWORLD_LANDMARKS.waypoint,
      ...Object.values(OVERWORLD_LANDMARKS.exitStep)]) {
      expectInside("landmarks", piece);
    }
  });

  it("gives every side of a start room's way out its own step", function () {
    const steps = ["N", "S", "W", "E"].map((side) => OVERWORLD_LANDMARKS.exitStep[side].join());
    expect(new Set(steps).size).toBe(4);
  });

  it("turns a cell into pixels on the sheet", function () {
    expect(overworldCellRect([0, 0])).toEqual({ sx: 0, sy: 0, size: 16 });
    expect(overworldCellRect([3, 2])).toEqual({ sx: 48, sy: 32, size: 16 });
  });
});
