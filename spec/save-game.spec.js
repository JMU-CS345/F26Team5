// The saved game: items kept as plain objects and built again, and a whole run saved and restored.

describe("Saved items", function () {
  // The item with its fields as JSON, apart from instanceId, which is always new.
  function describeItem(item) {
    return JSON.stringify({ ...item, instanceId: null });
  }

  // The item after a trip through a save, the JSON text included.
  function roundTrip(item) {
    const entry = itemToSave(item);
    expect(entry).not.toBeNull();
    return itemFromSave(JSON.parse(JSON.stringify(entry)));
  }

  function expectSameItem(item) {
    const copy = roundTrip(item);
    expect(copy.constructor).toBe(item.constructor);
    expect(describeItem(copy)).toBe(describeItem(item));
  }

  it("keeps every handmade weapon", function () {
    for (const name of Object.keys(WEAPON_DEFS)) {
      expectSameItem(createWeapon(name));
    }
  });

  it("keeps every legendary, with its powers", function () {
    for (const legendary of LEGENDARIES) {
      const original = createLegendary(legendary.id);
      const copy = roundTrip(original);
      expect(describeItem(copy)).toBe(describeItem(original));
      expect(copy.onHit).toBe(original.onHit);
      expect(copy.onFire).toBe(original.onFire);
    }
  });

  it("keeps rolled weapons, affixes and all", function () {
    const rng = createRng(11);
    for (let i = 0; i < 100; i++) {
      expectSameItem(generateWeapon(rng, { depth: 6, source: "boss" }));
    }
  });

  it("keeps the weapons a shop sells", function () {
    expectSameItem(createStockItem({ weapon: "hammer", rarity: "rare", seed: 4 }));
  });

  it("keeps armor and potions, the shop's and the debug menu's", function () {
    for (const id of Object.keys(SHOP_ITEMS)) {
      expectSameItem(SHOP_ITEMS[id]());
    }
    expectSameItem(new Helmet({ id: "iron-helm", name: "Iron Helm", defense: 3 }));
  });

  it("cannot keep gold", function () {
    expect(itemToSave(new Gold())).toBeNull();
  });

  it("gives null, never an error, for objects a save would not make", function () {
    const bad = [
      null,
      7,
      "sword",
      {},
      { kind: "spell" },
      { kind: "weapon", name: "Excalibur" },
      { kind: "weapon", name: "toString" },
      { kind: "legendary", id: "nope" },
      { kind: "generated", base: "sword", rarity: "rare", stats: { damage: 2 }, affixes: [] },
      { kind: "generated", base: "nope", rarity: "rare", stats: {}, affixes: [] },
      { kind: "generated", base: "wand", rarity: "rare",
        stats: { damage: 1, cooldown: 25, projectileSpeed: 6, range: 220 }, affixes: ["Sparkly"] },
      { kind: "generated", base: "wand", rarity: "rare", stats: null, affixes: [] },
      { kind: "armor", slot: "feet", id: "boots", name: "Boots", defense: 1 },
      { kind: "armor", slot: "head", id: "cap", name: "Cap", defense: -1 },
      { kind: "consumable", id: "", name: "Potion", healthRestore: 2 }
    ];
    for (const entry of bad) {
      expect(itemFromSave(entry)).toBeNull();
    }
  });
});
