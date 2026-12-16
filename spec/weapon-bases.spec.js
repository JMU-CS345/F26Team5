// The random weapon base table.

describe("Weapon bases", function () {
  it("has the standard and special melee bases plus five ranged bases, all valid", function () {
    expect(WEAPON_BASES.filter((b) => b.kind === "melee").map((b) => b.name))
      .toEqual([
        "Dagger", "Sword", "Spear", "Axe", "Hammer",
        "Ice Spike", "Burn Ball", "Brainstorm Fist"
      ]);
    expect(WEAPON_BASES.filter((b) => b.kind === "ranged").map((b) => b.name))
      .toEqual(["Wand", "Staff", "Tome", "Orb", "Scepter"]);
    for (const base of WEAPON_BASES) {
      expect(validateWeaponBase(base)).toEqual([]);
    }
  });

  it("gives every base all of its stat ranges", function () {
    for (const base of WEAPON_BASES) {
      for (const stat of WEAPON_BASE_STATS[base.kind]) {
        expect(base[stat].length).toBe(2);
      }
    }
  });

  it("keeps the special weapons' native element and identifies their handmade attack", function () {
    expect(WEAPON_BASES.filter((base) => base.specialWeapon).map((base) =>
      [base.specialWeapon, base.element]
    )).toEqual([
      ["IceSpike", "Ice"],
      ["BurnBall", "Fire"],
      ["BrainstormFist", "Electric"]
    ]);
  });

  it("reports a missing or backwards range and a bad kind", function () {
    const dagger = WEAPON_BASES[0];
    expect(validateWeaponBase({ ...dagger, damage: undefined }).length).toBe(1);
    expect(validateWeaponBase({ ...dagger, reach: [5, 1] }).length).toBe(1);
    expect(validateWeaponBase({ ...dagger, kind: "thrown" }).length).toBe(1);
  });
});
