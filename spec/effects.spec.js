describe("Combat effects", function () {
  it("ends each effect after its frames", function () {
    for (const kind of Object.keys(EFFECT_FRAMES)) {
      const effects = new Effects();
      effects.add(kind, 1, 2);
      for (let i = 1; i < EFFECT_FRAMES[kind]; i++) {
        effects.update();
      }
      expect(effects.list[0].age).toBe(EFFECT_FRAMES[kind] - 1);
      effects.update();
      expect(effects.list).toEqual([]);
    }
  });

  it("refuses an unknown effect", function () {
    expect(() => new Effects().add("boom", 0, 0)).toThrowError(RangeError);
  });
});
