describe("Palette", function () {
  const entries = Object.entries(PALETTE);

  it("has about 32 colors", function () {
    expect(entries.length).toBeGreaterThanOrEqual(28);
    expect(entries.length).toBeLessThanOrEqual(36);
  });

  it("holds only valid colors", function () {
    for (const [name, color] of entries) {
      expect(color.length).withContext(name).toBe(3);
      for (const part of color) {
        expect(Number.isInteger(part) && part >= 0 && part <= 255).withContext(name).toBe(true);
      }
    }
  });

  it("gives each color one name, whatever the capitals", function () {
    expect(new Set(entries.map(([name]) => name.toLowerCase())).size).toBe(entries.length);
    expect(new Set(entries.map(([, color]) => color.join())).size).toBe(entries.length);
  });
});
