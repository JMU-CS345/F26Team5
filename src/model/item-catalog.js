// The item catalog: every named item the game can hand out outside of loot tables, written once.
// Shops sell from it (model/shop.js), the debug menu gives from it, and the first dungeon's
// starting pickups are made from it. Weapons are defined in weapons.js (createWeapon); this table
// holds a row for each one that can be bought, so its price lives here too.
// No p5 drawing calls, so Jasmine can test it without a canvas.
// Load after items.js, inventory.js and weapons.js, and before player.js (which gives the starting
// armor).
//
// To add an item: add a row. make() must build a NEW item each time it is called, because things
// that do not stack (weapons, armor) are one object each. price is the gold a shop charges (a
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
  ApprenticeHood: {
    price: 200,
    make: () => new Helmet({ id: "apprentice-hood", name: "Apprentice Hood", defense: 1 })
  },
  ApprenticeRobe: {
    price: 300,
    make: () => new ChestArmor({
      id: "apprentice-robe",
      name: "Apprentice Robe",
      defense: 1,
      description: "A light robe with basic protection."
    })
  },
  ApprenticeTrousers: {
    price: 250,
    make: () => new LegArmor({ id: "apprentice-trousers", name: "Apprentice Trousers", defense: 1 })
  },
  IronHelm: {
    price: 600,
    make: () => new Helmet({ id: "iron-helm", name: "Iron Helm", defense: 3 })
  },
  IronChestplate: {
    price: 1000,
    make: () => new ChestArmor({ id: "iron-chestplate", name: "Iron Chestplate", defense: 5 })
  },
  IronGreaves: {
    price: 750,
    make: () => new LegArmor({ id: "iron-greaves", name: "Iron Greaves", defense: 3 })
  },
  EmberHat: {
    price: 250,
    make: () => new Helmet({
      id: "ember-hat",
      name: "Ember Hat",
      defense: 1,
      statBonuses: { resolve: 1 },
      description: "The Fire mage's starting hat."
    })
  },
  EmberRobe: {
    price: 350,
    make: () => new ChestArmor({
      id: "ember-robe",
      name: "Ember Robe",
      defense: 1,
      statBonuses: { resolve: 1 },
      description: "The Fire mage's starting robe."
    })
  },
  EmberLeggings: {
    price: 300,
    make: () => new LegArmor({
      id: "ember-leggings",
      name: "Ember Leggings",
      defense: 1,
      statBonuses: { resolve: 1 },
      description: "The Fire mage's starting leggings."
    })
  },
  FrostHat: {
    price: 250,
    make: () => new Helmet({
      id: "frost-hat",
      name: "Frost Hat",
      defense: 1,
      statBonuses: { constitution: 1 },
      description: "The Ice mage's starting hat."
    })
  },
  FrostRobe: {
    price: 350,
    make: () => new ChestArmor({
      id: "frost-robe",
      name: "Frost Robe",
      defense: 1,
      statBonuses: { constitution: 1 },
      description: "The Ice mage's starting robe."
    })
  },
  FrostLeggings: {
    price: 300,
    make: () => new LegArmor({
      id: "frost-leggings",
      name: "Frost Leggings",
      defense: 1,
      statBonuses: { constitution: 1 },
      description: "The Ice mage's starting leggings."
    })
  },
  DreamHat: {
    price: 250,
    make: () => new Helmet({
      id: "dream-hat",
      name: "Dream Hat",
      defense: 1,
      statBonuses: { intelligence: 1 },
      description: "The Electric mage's starting hat."
    })
  },
  DreamRobe: {
    price: 350,
    make: () => new ChestArmor({
      id: "dream-robe",
      name: "Dream Robe",
      defense: 1,
      statBonuses: { intelligence: 1 },
      description: "The Electric mage's starting robe."
    })
  },
  DreamLeggings: {
    price: 300,
    make: () => new LegArmor({
      id: "dream-leggings",
      name: "Dream Leggings",
      defense: 1,
      statBonuses: { intelligence: 1 },
      description: "The Electric mage's starting leggings."
    })
  },
  DefaultSword: { price: 300, make: () => createWeapon("DefaultSword") },
  IceSpike: { price: 900, make: () => createWeapon("IceSpike") },
  BurnBall: { price: 900, make: () => createWeapon("BurnBall") },
  BrainstormFist: { price: 900, make: () => createWeapon("BrainstormFist") },
  Fireballer: { price: 750, make: () => createWeapon("Fireballer") },
  Freezer: { price: 750, make: () => createWeapon("Freezer") },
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

// The hat, robe and leggings each class starts the run wearing, as names in ITEM_CATALOG.
const STARTING_ARMOR = Object.freeze({
  Fire: Object.freeze(["EmberHat", "EmberRobe", "EmberLeggings"]),
  Ice: Object.freeze(["FrostHat", "FrostRobe", "FrostLeggings"]),
  Electric: Object.freeze(["DreamHat", "DreamRobe", "DreamLeggings"])
});

// Puts a class's starting armor on the player. A player with no class (or an unknown one) gets
// nothing. Like the starting weapons, each piece is added to the bag and then equipped.
function giveStartingArmor(inventory, mageClass) {
  const names = STARTING_ARMOR[mageClass];
  if (names === undefined) {
    return;
  }
  for (const name of names) {
    const piece = createCatalogItem(name);
    inventory.add(piece);
    inventory.equip(piece);
  }
}
