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

describe("catalog relics", function () {
  it("make an artifact for each slot, rolled new every time", function () {
    for (const slot of ARTIFACT_SLOTS) {
      const name = "Relic" + ARTIFACT_SLOT_DEFS[slot].name;
      const item = createCatalogItem(name);
      expect(item instanceof ArtifactItem).toBe(true);
      expect(item.artifact.slot).toBe(slot);
      expect(item.id).toBe("artifact-" + slot);
      expect(item.maxStackSize).toBe(1);
    }
  });

  it("are listed with their stats on the inventory screen", function () {
    const item = createCatalogItem("RelicTrowel");
    const lines = inventoryItemInformation(item);
    expect(lines).toContain("Main: ATK +" + formatStat(getMainStatValue(item.artifact)));
  });
});
