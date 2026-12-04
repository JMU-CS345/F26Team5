// Weapon affixes and names.

describe("Affixes", function () {
  const spear = WEAPON_BASES.find((b) => b.id === "spear");
  const staff = WEAPON_BASES.find((b) => b.id === "staff");

  function affix(name) {
    return AFFIXES.find((a) => a.name === name);
  }

  it("rolls 0, 1, 2, 3, then 2 plus a unique, with no two of a group", function () {
    const rng = createRng(11);
    const totals = [0, 1, 2, 3, 3];
    for (let n = 0; n < 200; n++) {
      for (const base of [spear, staff]) {
        for (let i = 0; i < RARITIES.length; i++) {
          const rolled = rollAffixes(rng, base, RARITIES[i]);
          expect(rolled.length).toBe(totals[i]);
          expect(new Set(rolled).size).toBe(rolled.length);
          const ordinary = rolled.filter((a) => AFFIXES.includes(a));
          expect(new Set(ordinary.map((a) => a.group)).size).toBe(ordinary.length);
          expect(rolled.length - ordinary.length).toBe(RARITIES[i].uniques);
          if (base.kind === "melee") {
            expect(rolled.every((a) => a.kind !== "ranged")).toBe(true);
          }
        }
      }
    }
  });

  it("names a weapon with prefixes, base and suffix", function () {
    expect(buildWeaponName(spear, [affix("Blazing"), affix("of Reach")]))
      .toBe("Blazing Spear of Reach");
  });

  it("applies every affix to melee and ranged weapons", function () {
    for (const base of [spear, staff]) {
      for (const a of AFFIXES.concat(UNIQUE_AFFIXES)) {
        if (a.apply === undefined || (a.kind !== undefined && a.kind !== base.kind)) {
          continue;
        }
        const weapon = makeGeneratedWeapon(createRng(1), base, RARITIES[0]);
        const before = JSON.stringify(weapon);
        a.apply(weapon);
        expect(JSON.stringify(weapon)).not.toBe(before);
      }
    }
  });

  it("changes the stats it says it does", function () {
    const weapon = makeGeneratedWeapon(createRng(1), staff, RARITIES[0]);
    const { damage, range } = weapon;
    affix("Keen").apply(weapon);
    affix("of Reach").apply(weapon);
    affix("of the Volley").apply(weapon);
    expect(weapon.damage).toBeCloseTo(damage * 1.2);
    expect(weapon.range).toBe(Math.round(range * 1.3));
    expect(weapon.count).toBe(3);
  });

  it("never changes the default sword's frozen moves", function () {
    const weapon = makeGeneratedWeapon(createRng(1), spear, RARITIES[0]);
    affix("of Reach").apply(weapon);
    expect(SWORD_SWING.reaches).toEqual([14, 20, 24, 24, 20, 16]);
    expect(SWORD_RAM.reach).toBe(14);
  });
});
