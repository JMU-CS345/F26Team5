// Town shops: what is for sale, buying it and the buy menu. A house template with a
// shop: { merchant, stock } entry is a shop (see overworld-map.js). Each stock entry has a price
// and either item (a key of SHOP_ITEMS) or weapon (a base id) with a rarity and a seed. The shop
// never runs out. No p5 drawing calls. Load after menu.js, items.js and weapon-gen.js.

const SHOP_ITEMS = Object.freeze({
  "health-potion": () => new Consumable({
    id: "health-potion",
    name: "Health Potion",
    maxStackSize: 5,
    healthRestore: 2,
    description: "A small restorative potion."
  }),
  "apprentice-robe": () => new ChestArmor({
    id: "apprentice-robe",
    name: "Apprentice Robe",
    defense: 1,
    description: "A light robe with basic protection."
  }),
  "leather-cap": () => new Helmet({ id: "leather-cap", name: "Leather Cap", defense: 0.5 }),
  "trail-greaves": () => new LegArmor({ id: "trail-greaves", name: "Trail Greaves", defense: 0.5 })
});

// A new copy of what a stock entry sells. The seed makes a weapon the same every time.
function createStockItem(entry) {
  if (entry.item !== undefined) {
    return SHOP_ITEMS[entry.item]();
  }
  const base = WEAPON_BASES.find((b) => b.id === entry.weapon);
  const rarity = RARITIES.find((r) => r.id === entry.rarity);
  return makeGeneratedWeapon(createRng(entry.seed), base, rarity);
}

// Takes the gold and adds the item, if the player can pay. Returns the message to show.
function buyStock(inventory, entry) {
  const item = createStockItem(entry);
  if (inventory.gold < entry.price) {
    return "Not enough gold for " + item.name + ".";
  }
  if (!inventory.canAdd(item)) {
    return "Your bag is full.";
  }
  inventory.remove("gold", entry.price);
  inventory.add(item);
  return "Bought " + item.name + ".";
}

// One row per stock entry, then Talk and Leave. onBuy(entry) and onTalk() run on confirm, and
// onLeave also on back.
function buildShopMenu(stock, onBuy, onTalk, onLeave) {
  const rows = stock.map((entry) => ({
    label: createStockItem(entry).name + " - " + entry.price + " gold",
    action: () => onBuy(entry)
  }));
  return new Menu([
    ...rows,
    { label: "Talk", action: onTalk },
    { label: "Leave", action: onLeave }
  ], onLeave);
}
