// The item catalog: every named item the game can hand out outside of loot tables, written once.
// Shops sell from it (model/shop.js), the debug menu gives from it, and the first dungeon's
// starting pickups are made from it. Weapons are defined in weapons.js (createWeapon); this table
// holds a row for each one that can be bought, so its price lives here too.
// No p5 drawing calls, so Jasmine can test it without a canvas.
// Load after items.js, inventory.js, weapons.js, rng.js and artifact-system.js.
//
// To add an item: add a row. make() must build a NEW item each time it is called, because things
// that do not stack (weapons, artifacts) are one object each. price is the gold a shop charges (a
// shop's stock entry can set its own); it must be a whole number above 0.
const ITEM_CATALOG = Object.freeze({
  HealthPotion: {
    price: 150,
    make: () => new Consumable({
      id: "health-potion",
      name: "Small Health Potion",
      maxStackSize: 5,
      healthRestore: 2,
      description: "A small restorative potion."
    })
  },
  NormalPotion: {
    price: 250,
    make: () => new Consumable({
      id: "normal-potion",
      name: "Health Potion",
      maxStackSize: 5,
      healthRestore: 4,
      description: "A restorative potion."
    })
  },
  RelicTrowel: { price: 400, make: () => new ArtifactItem(rollArtifact(Math.random, "trowel")) },
  RelicBrush: { price: 350, make: () => new ArtifactItem(rollArtifact(Math.random, "brush")) },
  RelicLantern: { price: 350, make: () => new ArtifactItem(rollArtifact(Math.random, "lantern")) },
  RelicSkull: { price: 500, make: () => new ArtifactItem(rollArtifact(Math.random, "skull")) },
  DefaultSword: { price: 300, make: () => createWeapon("DefaultSword") },
  IceSpike: { price: 900, make: () => createWeapon("IceSpike") },
  BurnBall: { price: 900, make: () => createWeapon("BurnBall") },
  BrainstormFist: { price: 900, make: () => createWeapon("BrainstormFist") },
  Fireballer: { price: 750, make: () => createWeapon("Fireballer") },
  Freezer: { price: 750, make: () => createWeapon("Freezer") },
  Tidecaller: { price: 750, make: () => createWeapon("Tidecaller") },
  Dreamcatcher: { price: 750, make: () => createWeapon("Dreamcatcher") }
});

// A new copy of a catalog item, by its name in ITEM_CATALOG.
function createCatalogItem(name) {
  const def = Object.prototype.hasOwnProperty.call(ITEM_CATALOG, name) ? ITEM_CATALOG[name] : undefined;
  if (def === undefined) {
    throw new RangeError("unknown catalog item: " + name);
  }
  return def.make();
}

let catalogPricesById = null; // built the first time it is needed

// The catalog price of an item, found by its id (the catalog is keyed by name). null for an item
// that is not in the catalog.
function catalogPriceOf(item) {
  if (catalogPricesById === null) {
    catalogPricesById = new Map();
    for (const def of Object.values(ITEM_CATALOG)) {
      catalogPricesById.set(def.make().id, def.price);
    }
  }
  return catalogPricesById.has(item.id) ? catalogPricesById.get(item.id) : null;
}
