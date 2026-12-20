// Shops: a shopkeeper is an NPC with an inventory of its own, and sells what is in it for gold.
// Model code: no p5 drawing calls, so Jasmine can test it without a canvas.
// Load after npc.js and item-catalog.js, and before house.js and overworld.js.
//
// A shop is written in a house's (or the overworld's) npcs list, next to the NPC's dialogue:
//   { name: "Trader", col: 6, row: 3, dialogue: [...],
//     shop: { stock: [ { item: "HealthPotion", quantity: 5 },
//                      { item: "Freezer", price: 120, chance: 0.5 } ] } }
// Each stock entry names an item from ITEM_CATALOG (item-catalog.js), and can also give:
//   quantity  how many are for sale (default 1)
//   price     the gold each one costs (default: the price in ITEM_CATALOG)
//   chance    0 to 1, the chance it is on the shelf this run (default 1, always). The stock is
//             rolled once, when the run makes the shopkeeper, so every run's shop can differ.
//   affixed   true rolls a generated version of a special melee weapon, with its native element.

// A shopkeeper pays this fraction of an item's price when the player sells it, rounded down.
const SELL_FRACTION = 0.5;

// Checks a shop's stock list and calls bad(message) for each problem. Used by validateNpcList, so a
// bad shop in a house or overworld drawing shows up in the specs.
function validateShopDefinition(shop, bad) {
  if (shop === null || typeof shop !== "object" || !Array.isArray(shop.stock) || shop.stock.length === 0) {
    bad("a shop needs a stock list with at least one item");
    return;
  }
  const seen = new Set();
  shop.stock.forEach((entry, i) => {
    const label = "stock #" + (i + 1) + (entry && entry.item ? " (" + entry.item + ")" : "");
    if (!entry || typeof entry.item !== "string" || !Object.prototype.hasOwnProperty.call(ITEM_CATALOG, entry.item)) {
      bad(label + " is not an item a shop can sell (see ITEM_CATALOG in item-catalog.js)");
      return;
    }
    if (seen.has(entry.item)) {
      bad(entry.item + " is in the stock list twice");
    }
    seen.add(entry.item);
    if (entry.affixed !== undefined && typeof entry.affixed !== "boolean") {
      bad(label + " needs affixed to be true or false");
    }
    if (entry.affixed === true && !WEAPON_BASES.some((base) => base.specialWeapon === entry.item)) {
      bad(label + " can only roll affixes for a special melee weapon");
    }
    if (entry.affixed === true && entry.quantity !== undefined && entry.quantity !== 1) {
      bad(label + " can only stock one generated weapon variant");
    }
    if (entry.quantity !== undefined && (!Number.isInteger(entry.quantity) || entry.quantity < 1)) {
      bad(label + " needs a quantity that is a whole number, 1 or more");
    }
    if (entry.price !== undefined && (!Number.isInteger(entry.price) || entry.price < 1)) {
      bad(label + " needs a price that is a whole number of gold, 1 or more");
    }
    if (entry.chance !== undefined && (typeof entry.chance !== "number" || !(entry.chance > 0 && entry.chance <= 1))) {
      bad(label + " needs a chance above 0 and up to 1");
    }
  });
}

// What the inventory screen shows: this many bag slots. A shop will not sell into a bag that has
// no slot to show the item in. Read when needed, because the controller loads before this file.
function visibleBagSlots() {
  if (typeof INVENTORY_BAG_COLUMNS === "number" && typeof INVENTORY_BAG_ROWS === "number") {
    return INVENTORY_BAG_COLUMNS * INVENTORY_BAG_ROWS;
  }
  return Infinity;
}

function makeShopStockItem(entry, rng) {
  if (entry.affixed !== true) {
    return createCatalogItem(entry.item);
  }
  const base = WEAPON_BASES.find((candidate) => candidate.specialWeapon === entry.item);
  const rarity = rollRarity(rng, { depth: 1, source: "chest" });
  return makeGeneratedWeapon(rng, base, rarity);
}

class Shopkeeper extends Npc {
  // shop is { stock: [...] } as described at the top of this file. rng is a function giving a
  // number from 0 up to 1, so specs can roll the same stock every time.
  constructor(x, y, name, dialogue = [], shop = { stock: [] }, rng = Math.random) {
    super(x, y, name, dialogue);
    this.inventory = new Inventory(); // what is for sale; it has no size limit
    this.prices = new Map(); // item id -> gold each costs
    for (const entry of shop.stock) {
      this._stockEntry(entry, rng);
    }
  }

  _stockEntry(entry, rng) {
    const chance = entry.chance === undefined ? 1 : entry.chance;
    if (chance < 1 && rng() >= chance) {
      return;
    }
    const quantity = entry.quantity === undefined ? 1 : entry.quantity;
    const first = makeShopStockItem(entry, rng);
    this.prices.set(first.id, entry.price === undefined ? ITEM_CATALOG[entry.item].price : entry.price);
    if (first.stackable) {
      this.inventory.add(first, quantity);
      return;
    }
    // Things that do not stack (weapons, artifacts) are one object each, so make one per copy.
    this.inventory.add(first);
    for (let i = 1; i < quantity; i++) {
      this.inventory.add(makeShopStockItem(entry, rng));
    }
  }

  // The gold one of this item costs.
  priceOf(item) {
    return this.prices.has(item.id) ? this.prices.get(item.id) : item.value;
  }

  // What is on the shelves, one row per kind of item, in stock-list order:
  // [{ item, quantity, price }]. A kind that has sold out is gone from the list.
  getForSale() {
    const rows = [];
    for (const entry of this.inventory.contents()) {
      const row = rows.find((r) => r.item.id === entry.item.id);
      if (row === undefined) {
        rows.push({ item: entry.item, quantity: entry.quantity, price: this.priceOf(entry.item) });
      } else {
        row.quantity += entry.quantity;
      }
    }
    return rows;
  }

  // The gold this shopkeeper pays for one of the item: SELL_FRACTION of what it charges for it (or
  // what the catalog says, for something it does not stock), rounded down. 0 means it will not buy
  // it: gold, and anything no shop prices.
  sellPriceOf(item) {
    if (item instanceof Gold) {
      return 0;
    }
    const full = this.prices.has(item.id) ? this.prices.get(item.id) : catalogPriceOf(item);
    return full === null ? 0 : Math.floor(full * SELL_FRACTION);
  }

  // What the seller (a PlayerInventory) could sell: one row per kind of item in their bag, in bag
  // order, [{ item, quantity, price }] with price being the gold paid for each. Equipped items are
  // not in the bag, so they are not listed. Things the shop will not buy are left out.
  getBuyable(seller) {
    const rows = [];
    for (const entry of seller.contents()) {
      const price = this.sellPriceOf(entry.item);
      if (price < 1) {
        continue;
      }
      const row = rows.find((r) => r.item.id === entry.item.id);
      if (row === undefined) {
        rows.push({ item: entry.item, quantity: entry.quantity, price });
      } else {
        row.quantity += entry.quantity;
      }
    }
    return rows;
  }

  // Buys one of the item with this id from the seller's bag: it goes on the shelves, where it can
  // be bought back, and the seller is paid. Returns { success, reason, item, price } where reason
  // is "ok" or "notWanted" (the seller has none, or the shop will not buy it).
  sell(seller, itemId) {
    const row = this.getBuyable(seller).find((r) => r.item.id === itemId);
    if (row === undefined) {
      return { success: false, reason: "notWanted", item: null, price: 0 };
    }
    const result = { success: false, reason: "ok", item: row.item, price: row.price };
    if (!seller.transferTo(this.inventory, row.item, 1)) {
      result.reason = "notWanted";
      return result;
    }
    if (!this.prices.has(row.item.id)) {
      this.prices.set(row.item.id, catalogPriceOf(row.item)); // on sale at the usual price
    }
    seller.add(new Gold(), row.price);
    result.success = true;
    return result;
  }

  isSoldOut() {
    return this.getForSale().length === 0;
  }

  // Is there a bag slot for one of this item: a stack with room, or a free slot the inventory
  // screen can show?
  _bagHasRoomFor(buyer, item) {
    if (!buyer.canAdd(item, 1)) {
      return false;
    }
    const entries = buyer.contents();
    const joinsStack = item.stackable
      && entries.some((e) => item.isStackCompatible(e.item) && e.quantity < e.item.maxStackSize);
    return joinsStack || entries.length < visibleBagSlots();
  }

  // Sells one of the item with this id to the buyer (a PlayerInventory): the item moves to their bag
  // and the price comes out of their gold. Nothing changes unless it all works.
  // Returns { success, reason, item, price } where reason is "ok", "soldOut", "gold" (cannot
  // afford it) or "bagFull".
  buy(buyer, itemId) {
    const row = this.getForSale().find((r) => r.item.id === itemId);
    if (row === undefined) {
      return { success: false, reason: "soldOut", item: null, price: 0 };
    }
    const result = { success: false, reason: "ok", item: row.item, price: row.price };
    if (buyer.quantityOf("gold") < row.price) {
      result.reason = "gold";
      return result;
    }
    if (!this._bagHasRoomFor(buyer, row.item) || !this.inventory.transferTo(buyer, row.item, 1)) {
      result.reason = "bagFull";
      return result;
    }
    buyer.remove("gold", row.price);
    result.success = true;
    return result;
  }
}

// Makes the NPC a template line describes (see the npcs lists in overworld-map.js): a Shopkeeper
// when it has a shop, a Trainer when it has trainer: true, an ordinary Npc when it has neither. x and y are its position in pixels.
function createNpcFromTemplate(def, x, y, rng = Math.random) {
  let npc;
  if (def.trainer === true) {
    npc = new Trainer(x, y, def.name, def.dialogue);
  } else if (def.shop !== undefined) {
    npc = new Shopkeeper(x, y, def.name, def.dialogue, def.shop, rng);
  } else {
    npc = new Npc(x, y, def.name, def.dialogue);
  }
  // Story acts the NPC is around for (see isNpcPresent in story.js); without the list, always.
  if (Array.isArray(def.stages)) {
    npc.stages = def.stages.slice();
  }
  return npc;
}
