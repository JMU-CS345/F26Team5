// Weapons dropped by elites and bosses.

describe("Enemy drops", function () {
  it("gives elites and the boss a loot table with a source", function () {
    expect(LOOT_TABLES[ENEMY_TYPES.Bouncer.lootTable].source).toBe("elite");
    expect(LOOT_TABLES[ENEMY_TYPES.ShadowWizardGreen.lootTable].source).toBe("elite");
    expect(LOOT_TABLES[ENEMY_TYPES.DemonKnight.lootTable].source).toBe("boss");
  });

  it("keeps to the source's rarity floor", function () {
    const rng = createRng(8);
    for (let i = 0; i < 200; i++) {
      const [elite] = dropGearFor(createEnemy("Bouncer", 50, 50), 1, rng);
      expect(elite.item.rarity).not.toBe("common");
      expect(elite.collectible).toBe(false);
      const [boss] = dropGearFor(createEnemy("DemonKnight", 50, 50), 1, rng);
      expect(["common", "uncommon"]).not.toContain(boss.item.rarity);
    }
  });

  it("drops nothing for weak enemies or ones that fell", function () {
    expect(dropGearFor(createEnemy("Jelly", 50, 50), 1)).toEqual([]);
    const fallen = createEnemy("Bouncer", 50, 50);
    fallen.fell = true;
    expect(dropGearFor(fallen, 1)).toEqual([]);
  });

  it("puts the weapon in the room when the run removes a dead elite", function () {
    const room = new NormalRoom(0, 0, 640, 400);
    room.getPlayerSpawn = () => ({ x: 300, y: 200 });
    const run = new Run({ start: room }, "Fire");
    const elite = createEnemy("Bouncer", 100, 100);
    elite.health = 0;
    room.enemies = [elite];
    run.update({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) });
    expect(room.items.some((d) => d.item instanceof Weapon)).toBe(true);
  });
});
