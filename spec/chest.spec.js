// Chests: the template letter, opening once and the loot.

describe("Chest", function () {
  function makeRun() {
    return { room: new NormalRoom(0, 0, 640, 400), stage: 0, chestsSinceRare: 0 };
  }

  it("reads a C in a template as floor with a chest on it", function () {
    const template = parseRoomTemplate({
      name: "chest-test",
      rows: ["###++###", "#......#", "#..C...#", "########"]
    });
    expect(template.chests).toEqual([{ col: 3, row: 2 }]);
    expect(template.grid[2][3]).toBe(TILE.FLOOR);
    const room = new TemplateRoom(0, 0, template);
    expect(room.chests.length).toBe(1);
    expect(room.chests[0].getCenter().x).toBe(3.5 * TILE_SIZE);
  });

  it("has chests in some of the game's rooms", function () {
    expect(ROOM_TEMPLATES.filter((t) => t.rows.join("").includes("C")).length)
      .toBeGreaterThan(2);
    expect(validateRoomTemplates()).toEqual([]);
  });

  it("opens once, dropping gold and one weapon picked up by choice", function () {
    const run = makeRun();
    const chest = new Chest(100, 100);
    expect(chest.open(run, createRng(1))).toBe(true);
    const weapons = run.room.items.filter((d) => d.item instanceof Weapon);
    expect(weapons.length).toBe(1);
    expect(weapons[0].collectible).toBe(false);
    expect(chest.rarity).toBe(weapons[0].item.rarity);
    const gold = run.room.items.filter((d) => d instanceof MoneyDrop)
      .reduce((sum, d) => sum + d.quantity, 0);
    expect(gold).toBeGreaterThanOrEqual(CHEST_MIN_COINS * 10);
    expect(gold).toBeLessThanOrEqual(CHEST_MAX_COINS * 10);
    const count = run.room.items.length;
    expect(chest.open(run, createRng(2))).toBe(false);
    expect(run.room.items.length).toBe(count);
  });

  it("can be opened only from close by", function () {
    const chest = new Chest(100, 100);
    expect(chest.isPlayerNear(new Player(110, 100, "Fire"))).toBe(true);
    expect(chest.isPlayerNear(new Player(200, 100, "Fire"))).toBe(false);
  });

  it("rolls varied weapons", function () {
    const rng = createRng(5);
    const names = new Set();
    for (let i = 0; i < 50; i++) {
      names.add(rollChestWeapon(makeRun(), rng, 1).name);
    }
    expect(names.size).toBeGreaterThan(20);
  });
});

describe("Gear from chests", function () {
  it("rolls a rarity, stays modest and survives a save", function () {
    for (let seed = 1; seed < 200; seed++) {
      const gear = generateArmor(createRng(seed), { depth: 3 });
      expect(gear instanceof Armor).toBeTrue();
      expect(gear.defense).toBeLessThanOrEqual(3);
      expect(itemFromSave(itemToSave(gear)).rarity).toBe(gear.rarity);
    }
  });
});
