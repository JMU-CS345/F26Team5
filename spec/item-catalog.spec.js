// The item catalog: the one place named items are defined.
// Shared helpers live in helpers.js.

describe("ITEM_CATALOG", function () {
  const names = Object.keys(ITEM_CATALOG);

  it("defines a normal potion distinct from the small health potion", function () {
    const small = createCatalogItem("HealthPotion");
    const normal = createCatalogItem("NormalPotion");
    expect(normal.id).toBe("normal-potion");
    expect(normal.name).toBe("Health Potion");
    expect(small.name).toBe("Small Health Potion");
    expect(normal.healthRestore).toBeGreaterThan(small.healthRestore);
    expect(ITEM_CATALOG.NormalPotion.price).toBeGreaterThan(ITEM_CATALOG.HealthPotion.price);
  });

  it("gives every item a whole-number price above 0", function () {
    for (const name of names) {
      expect(Number.isInteger(ITEM_CATALOG[name].price)).toBe(true);
      expect(ITEM_CATALOG[name].price).toBeGreaterThan(0);
    }
  });

  it("makes an Item for every row, with a name, and a brand new one each time", function () {
    for (const name of names) {
      const first = createCatalogItem(name);
      expect(first instanceof Item).toBe(true);
      expect(first.name.length).toBeGreaterThan(0);
      expect(createCatalogItem(name)).not.toBe(first);
    }
  });

  it("gives every row its own item id, so an id finds one price", function () {
    const ids = names.map((name) => createCatalogItem(name).id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("finds a price by item id", function () {
    for (const name of names) {
      expect(catalogPriceOf(createCatalogItem(name))).toBe(ITEM_CATALOG[name].price);
    }
  });

  it("knows no price for an item that is not in it, or for gold", function () {
    expect(catalogPriceOf(new Item({ id: "rock", name: "Rock" }))).toBe(null);
    expect(catalogPriceOf(new Gold())).toBe(null);
  });

  it("refuses an unknown name, including names every object has", function () {
    expect(function () { createCatalogItem("Nonsense"); }).toThrowError(RangeError);
    expect(function () { createCatalogItem("toString"); }).toThrowError(RangeError);
  });

  it("has a row for every weapon in weapons.js, so each one can be bought", function () {
    for (const weaponName of Object.keys(WEAPON_DEFS)) {
      expect(names).toContain(weaponName);
    }
  });

  it("is what the debug menu hands out", function () {
    const catalogIds = names.map((name) => createCatalogItem(name).id);
    for (const entry of DEBUG_ITEMS) {
      expect(catalogIds).toContain(entry.make().id);
    }
  });
});

describe("starting armor", function () {
  const classes = ["Fire", "Ice", "Electric"];

  it("is a hat, a robe and leggings for each class", function () {
    for (const mageClass of classes) {
      const pieces = STARTING_ARMOR[mageClass].map((name) => createCatalogItem(name));
      expect(pieces.length).toBe(3);
      expect(pieces[0] instanceof Helmet).toBe(true);
      expect(pieces[1] instanceof ChestArmor).toBe(true);
      expect(pieces[2] instanceof LegArmor).toBe(true);
    }
  });

  it("is different for each class", function () {
    const ids = classes.flatMap((c) => STARTING_ARMOR[c].map((name) => createCatalogItem(name).id));
    expect(new Set(ids).size).toBe(9);
  });

  it("is worn by a new player of that class, and the bag is left empty", function () {
    for (const mageClass of classes) {
      const player = new Player(0, 0, mageClass);
      const worn = player.inventory.equipment;
      expect(worn.head.item.id).toBe(createCatalogItem(STARTING_ARMOR[mageClass][0]).id);
      expect(worn.body.item.id).toBe(createCatalogItem(STARTING_ARMOR[mageClass][1]).id);
      expect(worn.legs.item.id).toBe(createCatalogItem(STARTING_ARMOR[mageClass][2]).id);
      expect(player.inventory.contents().length).toBe(0);
    }
  });

  it("is not given to a player with no class, or an unknown one", function () {
    for (const mageClass of [null, "Banana"]) {
      const inventory = new PlayerInventory();
      giveStartingArmor(inventory, mageClass);
      expect(inventory.equipment.head).toBe(null);
      expect(inventory.contents().length).toBe(0);
    }
  });

  it("is a new set for every player", function () {
    const first = new Player(0, 0, "Fire").inventory.equipment.body.item;
    const second = new Player(0, 0, "Fire").inventory.equipment.body.item;
    expect(first).not.toBe(second);
  });
});

describe("armor stat bonuses", function () {
  it("default to none, and are kept as given", function () {
    expect(new Helmet({ id: "hat", name: "Hat" }).statBonuses).toEqual({});
    expect(new Helmet({ id: "hat", name: "Hat", statBonuses: { resolve: 2 } }).statBonuses).toEqual({ resolve: 2 });
  });

  it("must be an object of numbers", function () {
    expect(() => new Helmet({ id: "hat", name: "Hat", statBonuses: { resolve: "lots" } })).toThrowError(TypeError);
    expect(() => new Helmet({ id: "hat", name: "Hat", statBonuses: 3 })).toThrowError(TypeError);
    expect(() => new Helmet({ id: "hat", name: "Hat", statBonuses: null })).toThrowError(TypeError);
  });

  it("only ever name stats that exist, in every catalog item", function () {
    for (const name of Object.keys(ITEM_CATALOG)) {
      const item = createCatalogItem(name);
      for (const statName of Object.keys(item.statBonuses || {})) {
        expect(Object.keys(BASE_STATS)).toContain(statName);
      }
    }
  });

  it("make each class's set raise that class's own element stat, one point a piece", function () {
    for (const [mageClass, names] of Object.entries(STARTING_ARMOR)) {
      for (const name of names) {
        expect(createCatalogItem(name).statBonuses).toEqual({ [ELEMENT_STAT[mageClass]]: 1 });
      }
    }
  });

  it("are listed on the inventory screen", function () {
    const lines = inventoryItemInformation(createCatalogItem("EmberHat"));
    expect(lines).toContain("Resolve: +1");
    expect(inventoryItemInformation(createCatalogItem("IronHelm")).some((l) => l.includes("+"))).toBe(false);
  });
});

describe("applyStatBonuses", function () {
  const base = { health: 5, speed: 2, resolve: 1, constitution: 1, intelligence: 1 };

  it("adds up the bonuses of every piece, without changing the stats it was given", function () {
    const pieces = [
      new Helmet({ id: "a", name: "A", statBonuses: { resolve: 1, health: 1 } }),
      new ChestArmor({ id: "b", name: "B", statBonuses: { resolve: 2 } })
    ];
    expect(applyStatBonuses(base, pieces)).toEqual({ health: 6, speed: 2, resolve: 4, constitution: 1, intelligence: 1 });
    expect(base.resolve).toBe(1);
  });

  it("skips a bonus to a stat that does not exist, and armor with no bonuses", function () {
    const pieces = [new Helmet({ id: "a", name: "A", statBonuses: { luck: 9 } }), new LegArmor({ id: "b", name: "B" })];
    expect(applyStatBonuses(base, pieces)).toEqual(base);
  });
});

describe("a player wearing armor", function () {
  it("starts with the class stat plus the set: 3 + 3 = 6", function () {
    expect(new Player(0, 0, "Fire").stats.resolve).toBe(6);
    expect(new Player(0, 0, "Ice").stats.constitution).toBe(6);
    expect(new Player(0, 0, "Electric").stats.intelligence).toBe(6);
    expect(new Player(0, 0, "Fire").stats.constitution).toBe(1);
  });

  it("loses a bonus the moment a piece comes off, and gets it back when it goes on", function () {
    const player = new Player(0, 0, "Fire");
    const robe = player.inventory.unequip("body");
    expect(player.stats.resolve).toBe(5);
    expect(player.getDamage(1, "Fire")).toBeCloseTo((1 + 4 * DAMAGE_PER_STAT_POINT) * CLASS_DAMAGE_BONUS);
    player.inventory.equip(robe);
    expect(player.stats.resolve).toBe(6);
  });

  it("walks faster and has more health from armor that gives them", function () {
    const player = new Player(0, 0, "Fire");
    const boots = new LegArmor({ id: "boots", name: "Boots", statBonuses: { speed: 0.5, health: 2 } });
    player.inventory.add(boots);
    const before = { speed: player.speed, maxHealth: player.maxHealth };
    player.inventory.equip(boots);
    expect(player.speed).toBe(before.speed + 0.5); // the Ember Leggings had no speed bonus
    expect(player.maxHealth).toBe(before.maxHealth + 2);
  });

  it("is not healed by putting on armor that raises its maximum health", function () {
    const player = new Player(0, 0, "Fire");
    player.inventory.add(new Helmet({ id: "big", name: "Big Hat", statBonuses: { health: 3 } }));
    player.inventory.equip("big");
    expect(player.maxHealth).toBe(BASE_STATS.health + 3);
    expect(player.health).toBe(BASE_STATS.health); // wearing it does not heal
  });

  it("never shows more health than its maximum once armor that raised it comes off", function () {
    const player = new Player(0, 0, "Fire");
    const hat = new Helmet({ id: "big", name: "Big Hat", statBonuses: { health: 3 } });
    player.inventory.add(hat);
    player.inventory.equip(hat);
    player.health = player.maxHealth; // full, at 8
    player.inventory.unequip("head");
    expect(player.maxHealth).toBe(BASE_STATS.health);
    expect(player.health).toBe(BASE_STATS.health);
  });
});
