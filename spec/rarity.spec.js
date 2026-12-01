// Rarity tiers and how often each drops.

describe("Rarity", function () {
  function count(seed, options) {
    const rng = createRng(seed);
    const counts = { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 };
    for (let i = 0; i < 10000; i++) {
      counts[rollRarity(rng, options).id]++;
    }
    return counts;
  }

  it("has five tiers, each with a color", function () {
    expect(RARITIES.map((r) => r.id))
      .toEqual(["common", "uncommon", "rare", "epic", "legendary"]);
    for (const rarity of RARITIES) {
      expect(rarity.color.length).toBe(3);
    }
  });

  it("uses the table weights for a depth 1 chest", function () {
    expect(getRarityWeights(1, "chest")).toEqual([60, 25, 10, 4, 1]);
    const counts = count(7, { depth: 1, source: "chest" });
    expect(Math.abs(counts.common - 6000)).toBeLessThan(200);
    expect(Math.abs(counts.uncommon - 2500)).toBeLessThan(200);
    expect(Math.abs(counts.rare - 1000)).toBeLessThan(150);
    expect(Math.abs(counts.legendary - 100)).toBeLessThan(50);
    expect(count(7, { depth: 1, source: "chest" })).toEqual(counts);
  });

  it("drops better tiers deeper and from stronger sources", function () {
    const shallow = count(7, { depth: 1, source: "chest" });
    expect(count(7, { depth: 5, source: "chest" }).common).toBeLessThan(shallow.common);
    expect(count(7, { depth: 1, source: "elite" }).common).toBeLessThan(shallow.common);
  });

  it("never gives a boss drop below rare", function () {
    const counts = count(9, { depth: 1, source: "boss" });
    expect(counts.common + counts.uncommon).toBe(0);
  });

  it("refuses an unknown source", function () {
    expect(() => getRarityWeights(1, "barrel")).toThrowError(RangeError);
  });
});
