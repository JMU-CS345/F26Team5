// Bad-luck protection for chests.

describe("Bad-luck protection", function () {
  const common = () => 0; // always the first, worst choice

  it("counts chests without a rare, guarantees one after 4 and resets", function () {
    const run = { chestsSinceRare: 0 };
    for (let i = 1; i <= BAD_LUCK_CHESTS; i++) {
      expect(rollChestWeapon(run, common, 1).rarity).toBe("common");
      expect(run.chestsSinceRare).toBe(i);
    }
    expect(rollChestWeapon(run, common, 1).rarity).toBe("rare");
    expect(run.chestsSinceRare).toBe(0);
  });

  it("never rolls below the floor", function () {
    const rng = createRng(4);
    for (let i = 0; i < 300; i++) {
      expect(["rare", "epic", "legendary"])
        .toContain(generateWeapon(rng, { floor: "rare" }).rarity);
    }
  });
});
