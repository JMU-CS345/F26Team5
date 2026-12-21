// Specs from the playtest pass: every boss a dungeon can end in pays like a boss, and a big boss room is
// picked as often as the small ones in its pool.
describe("Playtest polish", () => {
  describe("boss rewards", () => {
    it("pays every boss in a dungeon's boss pool from the boss loot table", () => {
      DUNGEON_DEFINITIONS.forEach((definition) => {
        definition.bossPool.forEach((entry) => {
          expect(ENEMY_TYPES[entry.type].lootTable).withContext(entry.type).toBe("boss");
        });
      });
    });

    it("pays the Guardener and the Ballrog three times what an elite pays in gold and experience", () => {
      ["Guardener", "Ballrog"].forEach((name) => {
        expect(LOOT_TABLES[ENEMY_TYPES[name].lootTable].goldMultiplier).toBe(3);
        expect(LOOT_TABLES[ENEMY_TYPES[name].lootTable].xpMultiplier).toBe(3);
        expect(xpForEnemy(createEnemy(name, 0, 0))).toBeGreaterThan(xpForEnemy(createEnemy("Bouncer", 0, 0)));
      });
    });

    it("drops a boss-quality weapon when the Guardener or the Ballrog dies", () => {
      ["Guardener", "Ballrog"].forEach((name) => {
        const rng = createRng(5);
        for (let i = 0; i < 100; i++) {
          const [drop] = dropGearFor(createEnemy(name, 50, 50), 1, rng);
          expect(["common", "uncommon"]).not.toContain(drop.item.rarity);
        }
      });
    });
  });

  describe("boss room choice", () => {
    it("picks each boss room of a pool entry about equally often, even a big one", () => {
      // The Ember Vault's Demon Knight can be fought in three rooms; the biggest used to come up rarely.
      const counts = { "boss-demon": 0, "boss-pits": 0, "boss-court": 0 };
      const demonOnly = [{ type: "DemonKnight", rooms: ["boss-demon", "boss-pits", "boss-court"] }];
      const runs = 150;
      for (let seed = 1; seed <= runs; seed++) {
        counts[generateDungeonFor(2, { seed, bossPool: demonOnly }).boss.template.name]++;
      }
      const fair = runs / 3;
      Object.values(counts).forEach((n) => {
        expect(n).toBeGreaterThan(fair * 0.55);
        expect(n).toBeLessThan(fair * 1.45);
      });
    });

    it("still makes the same dungeon for the same seed", () => {
      const a = generateDungeonFor(2, { seed: 9 });
      const b = generateDungeonFor(2, { seed: 9 });
      expect(a.rooms.map((r) => r.template.name)).toEqual(b.rooms.map((r) => r.template.name));
    });
  });
});
