// generateWeapon: the one function chests and drops use.

describe("generateWeapon", function () {
  function describeWeapon(weapon) {
    return JSON.stringify({ ...weapon, instanceId: null });
  }

  it("gives the same weapon for the same seed, depth and source", function () {
    for (let seed = 0; seed < 50; seed++) {
      const options = { depth: 3, source: "elite" };
      expect(describeWeapon(generateWeapon(createRng(seed), options)))
        .toBe(describeWeapon(generateWeapon(createRng(seed), options)));
    }
  });

  it("returns real weapons with in-range stats, a rarity, affixes and known art", function () {
    const rng = createRng(21);
    const rarities = new Set();
    const bases = new Set();
    for (let i = 0; i < 2000; i++) {
      const weapon = generateWeapon(rng, { depth: 4, source: "chest" });
      const base = WEAPON_BASES.find((b) => b.id === weapon.baseId);
      const rarity = RARITIES.find((r) => r.id === weapon.rarity);
      bases.add(base.id);
      rarities.add(rarity.id);
      if (weapon.legendaryId !== undefined) {
        expect(rarity.id).toBe("legendary"); // handmade, so no rolled stats or affixes
        continue;
      }
      if (base.kind === "melee") {
        expect(weapon instanceof MeleeWeapon).toBe(true);
        if (base.specialWeapon === "BurnBall") {
          expect(weapon.swing).toBeNull();
          expect(weapon.chargeAttack.kind).toBe("fireDash");
        } else if (base.specialWeapon === "BrainstormFist") {
          expect(weapon.repeatWhileHeld).toBeTrue();
          expect(weapon.swing.reaches.length).toBeGreaterThan(0);
        } else {
          expect(weapon.swing.reaches.length).toBe(SWORD_SWING.reaches.length);
        }
      } else {
        expect(weapon instanceof ProjectileWeapon).toBe(true);
        expect(typeof WEAPON_ART[weapon.art].projectile.sheet).toBe("string");
      }
      expect(WEAPON_ART[weapon.art]).toBeDefined();
      expect(weapon.affixes.length).toBe(rarity.affixes + rarity.uniques);
      for (const stat of WEAPON_BASE_STATS[base.kind]) {
        expect(weapon.baseStats[stat]).toBeGreaterThanOrEqual(base[stat][0]);
        expect(weapon.baseStats[stat]).toBeLessThanOrEqual(base[stat][1]);
      }
      if (weapon.affixes.length === 0) {
        expect(weapon.damage).toBe(weapon.baseStats.damage);
        expect(weapon.element).toBe(base.specialWeapon ? base.element : null);
      }
    }
    expect(rarities.size).toBe(5);
    expect(bases.size).toBe(13);
  });

  it("rolls all three special melee weapons with their native element and working affixes", function () {
    const rng = createRng(901);
    const found = new Set();
    for (let i = 0; i < 1000; i++) {
      const weapon = generateWeapon(rng, { depth: 4, source: "chest" });
      if (weapon.baseId === undefined) {
        continue; // handmade legendary
      }
      const base = WEAPON_BASES.find((candidate) => candidate.id === weapon.baseId);
      if (!base.specialWeapon) {
        continue;
      }
      found.add(base.specialWeapon);
      expect(weapon.element).toBe(base.element);
      expect(weapon.affixes).not.toContain("Blazing");
      expect(weapon.affixes).not.toContain("Frozen");
      expect(weapon.affixes).not.toContain("Shocking");
      expect(weapon.art).toBe(createWeapon(base.specialWeapon).art);
    }
    expect(found).toEqual(new Set(["IceSpike", "BurnBall", "BrainstormFist"]));
  });
});

describe("buildGeneratedWeapon", function () {
  it("builds the same weapon from a rolled weapon's base, rarity, stats and affixes", function () {
    const rng = createRng(7);
    const findAffix = (name) => AFFIXES.concat(UNIQUE_AFFIXES).find((a) => a.name === name);
    for (let i = 0; i < 200; i++) {
      const base = WEAPON_BASES[i % WEAPON_BASES.length];
      // every base with every rarity; a shop can sell a rolled "legendary"
      const rarity = RARITIES[Math.floor(i / WEAPON_BASES.length) % RARITIES.length];
      const rolled = makeGeneratedWeapon(rng, base, rarity);
      const rebuilt = buildGeneratedWeapon(base, rarity, rolled.baseStats, rolled.affixes.map(findAffix));
      expect(JSON.stringify({ ...rebuilt, instanceId: null }))
        .toBe(JSON.stringify({ ...rolled, instanceId: null }));
      expect(rebuilt.constructor).toBe(rolled.constructor);
    }
  });
});
