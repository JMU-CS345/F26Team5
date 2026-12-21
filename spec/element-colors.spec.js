describe("Element colors", function () {
  it("has a color for every element", function () {
    for (const element of ["Fire", "Ice", "Electric", "Water", "Wind", "Earth"]) {
      expect(getElementColor(element).length).toBe(3);
    }
  });

  it("has none for no element", function () {
    expect(getElementColor(null)).toBeNull();
  });

  it("tints by a running effect only", function () {
    const statuses = new StatusEffects();
    expect(statuses.getTintElement()).toBeNull();
    statuses.apply("Ice");
    expect(statuses.getTintElement()).toBe("Ice");
  });
});
