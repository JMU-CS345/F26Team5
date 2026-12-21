// Shopkeepers, the shop screen's state and its keys.
// Shared helpers live in helpers.js.

// A player's bag with this much gold in it.
function bagWithGold(gold) {
  const bag = new PlayerInventory();
  if (gold > 0) {
    bag.add(new Gold(), gold);
  }
  return bag;
}

function makeShopkeeper(stock, rng) {
  return new Shopkeeper(10, 20, "Trader", ["Welcome!"], { stock }, rng);
}

describe("Shopkeeper", function () {
  it("is an NPC that talks like any other", function () {
    const keeper = makeShopkeeper([{ item: "HealthPotion" }]);
    expect(keeper instanceof Npc).toBe(true);
    expect(keeper.name).toBe("Trader");
    expect(keeper.pos.x).toBe(10);
    expect(keeper.getDialoguePages()).toEqual(["Welcome!"]);
  });

  describe("stock", function () {
    it("lists one row per kind of item, in stock-list order, with the default prices", function () {
      const keeper = makeShopkeeper([
        { item: "RelicBrush" },
        { item: "HealthPotion", quantity: 3 }
      ]);
      const rows = keeper.getForSale();
      expect(rows.map((r) => r.item.id)).toEqual(["artifact-brush", "health-potion"]);
      expect(rows.map((r) => r.quantity)).toEqual([1, 3]);
      expect(rows[0].price).toBe(ITEM_CATALOG.RelicBrush.price);
      expect(rows[1].price).toBe(ITEM_CATALOG.HealthPotion.price);
    });

    it("uses the price on the stock entry when it has one", function () {
      const keeper = makeShopkeeper([{ item: "HealthPotion", price: 7 }]);
      expect(keeper.getForSale()[0].price).toBe(7);
    });

    it("keeps several copies of something that does not stack as one row", function () {
      const keeper = makeShopkeeper([{ item: "Freezer", quantity: 3 }]);
      const rows = keeper.getForSale();
      expect(rows.length).toBe(1);
      expect(rows[0].quantity).toBe(3);
      expect(keeper.inventory.size).toBe(3); // three separate weapons on the shelf
    });

    it("rolls a special weapon with its native attack, element and affixes", function () {
      const keeper = makeShopkeeper([{ item: "IceSpike", affixed: true }], () => 0.75);
      const row = keeper.getForSale()[0];
      expect(row.item.baseId).toBe("ice-spike");
      expect(row.item.rarity).toBe("uncommon");
      expect(row.item.affixes.length).toBe(1);
      expect(row.item.element).toBe("Ice");
      expect(row.item.chargeAttack.kind).toBe("iceStab");
      expect(row.price).toBe(ITEM_CATALOG.IceSpike.price);
    });

    it("keeps one row even when a stack is bigger than one slot holds", function () {
      const keeper = makeShopkeeper([{ item: "HealthPotion", quantity: 8 }]);
      expect(keeper.getForSale().length).toBe(1);
      expect(keeper.getForSale()[0].quantity).toBe(8);
    });

    it("rolls chance with the rng: on the shelf when the roll is under it, left off when not", function () {
      const stock = [{ item: "Freezer", chance: 0.5 }];
      expect(makeShopkeeper(stock, () => 0.1).getForSale().length).toBe(1);
      expect(makeShopkeeper(stock, () => 0.9).getForSale().length).toBe(0);
    });

    it("always stocks entries with no chance, without touching the rng", function () {
      let rolls = 0;
      const keeper = makeShopkeeper([{ item: "HealthPotion" }], () => { rolls++; return 0.99; });
      expect(keeper.getForSale().length).toBe(1);
      expect(rolls).toBe(0);
    });

    it("stocks the same shop every time for the same rng", function () {
      const stock = [
        { item: "Fireballer", chance: 0.5 },
        { item: "Freezer", chance: 0.5 },
        { item: "Dreamcatcher", chance: 0.5 },
        { item: "DefaultSword", chance: 0.5 }
      ];
      const ids = (seed) => makeShopkeeper(stock, makeRng(seed)).getForSale().map((r) => r.item.id);
      expect(ids(42)).toEqual(ids(42));
    });

    it("can sell out of everything", function () {
      const keeper = makeShopkeeper([{ item: "Freezer" }]);
      const buyer = bagWithGold(750);
      expect(keeper.isSoldOut()).toBe(false);
      keeper.buy(buyer, "freezer");
      expect(keeper.isSoldOut()).toBe(true);
    });

    it("refuses to make an item it does not know", function () {
      expect(function () { createCatalogItem("Nonsense"); }).toThrowError(RangeError);
    });
  });

  describe("buy", function () {
    it("moves the item to the buyer's bag and takes the price from their gold", function () {
      const keeper = makeShopkeeper([{ item: "HealthPotion", quantity: 3, price: 20 }]);
      const buyer = bagWithGold(100);
      const result = keeper.buy(buyer, "health-potion");
      expect(result.success).toBe(true);
      expect(result.reason).toBe("ok");
      expect(result.price).toBe(20);
      expect(result.item.name).toBe("Small Health Potion");
      expect(buyer.gold).toBe(80);
      expect(buyer.quantityOf("health-potion")).toBe(1);
      expect(keeper.getForSale()[0].quantity).toBe(2);
    });

    it("sells one at a time, and the potions stack in the bag", function () {
      const keeper = makeShopkeeper([{ item: "HealthPotion", quantity: 3, price: 10 }]);
      const buyer = bagWithGold(100);
      keeper.buy(buyer, "health-potion");
      keeper.buy(buyer, "health-potion");
      expect(buyer.quantityOf("health-potion")).toBe(2);
      expect(buyer.contents().length).toBe(1);
      expect(buyer.gold).toBe(80);
    });

    it("gives a buyer the actual relic or weapon, ready to equip", function () {
      const keeper = makeShopkeeper([{ item: "RelicBrush" }, { item: "Freezer" }]);
      const buyer = bagWithGold(2000);
      keeper.buy(buyer, "artifact-brush");
      keeper.buy(buyer, "freezer");
      expect(buyer.findById("artifact-brush")[0].item instanceof ArtifactItem).toBe(true);
      expect(buyer.findById("freezer")[0].item instanceof ProjectileWeapon).toBe(true);
    });

    it("sells every copy of something that does not stack, each one a different object", function () {
      const keeper = makeShopkeeper([{ item: "Freezer", quantity: 2 }]);
      const buyer = bagWithGold(1500);
      keeper.buy(buyer, "freezer");
      keeper.buy(buyer, "freezer");
      const bought = buyer.findById("freezer");
      expect(bought.length).toBe(2);
      expect(bought[0].item).not.toBe(bought[1].item);
      expect(keeper.getForSale()).toEqual([]);
    });

    it("says \"gold\" and changes nothing when the buyer cannot afford it", function () {
      const keeper = makeShopkeeper([{ item: "Freezer", price: 100 }]);
      const buyer = bagWithGold(99);
      const result = keeper.buy(buyer, "freezer");
      expect(result.success).toBe(false);
      expect(result.reason).toBe("gold");
      expect(result.price).toBe(100);
      expect(buyer.gold).toBe(99);
      expect(buyer.quantityOf("freezer")).toBe(0);
      expect(keeper.getForSale()[0].quantity).toBe(1);
    });

    it("lets a buyer spend every last coin", function () {
      const keeper = makeShopkeeper([{ item: "Freezer", price: 100 }]);
      const buyer = bagWithGold(100);
      expect(keeper.buy(buyer, "freezer").success).toBe(true);
      expect(buyer.gold).toBe(0);
    });

    it("says \"bagFull\" and changes nothing when the bag has no slot to show the item in", function () {
      const keeper = makeShopkeeper([{ item: "Freezer" }]);
      const buyer = bagWithGold(750);
      for (let i = 0; i < visibleBagSlots(); i++) {
        buyer.add(createWeapon("DefaultSword"));
      }
      const result = keeper.buy(buyer, "freezer");
      expect(result.success).toBe(false);
      expect(result.reason).toBe("bagFull");
      expect(buyer.gold).toBe(750);
      expect(buyer.quantityOf("freezer")).toBe(0);
      expect(keeper.getForSale().length).toBe(1);
    });

    it("still sells a potion to a full bag when it fits in a potion stack already there", function () {
      const keeper = makeShopkeeper([{ item: "HealthPotion", quantity: 2, price: 10 }]);
      const buyer = bagWithGold(50);
      buyer.add(createCatalogItem("HealthPotion")); // a stack of one potion
      for (let i = 0; i < visibleBagSlots() - 1; i++) {
        buyer.add(createWeapon("DefaultSword"));
      }
      expect(keeper.buy(buyer, "health-potion").success).toBe(true);
      expect(buyer.quantityOf("health-potion")).toBe(2);
    });

    it("says \"soldOut\" for something it does not have", function () {
      const keeper = makeShopkeeper([{ item: "Freezer" }]);
      const buyer = bagWithGold(500);
      const result = keeper.buy(buyer, "fireballer");
      expect(result.success).toBe(false);
      expect(result.reason).toBe("soldOut");
      expect(buyer.gold).toBe(500);
    });

describe("createNpcFromTemplate", function () {
  it("makes a plain Npc when the template has no shop", function () {
    const npc = createNpcFromTemplate({ name: "Elder", dialogue: ["Hi"] }, 5, 6);
    expect(npc instanceof Npc).toBe(true);
    expect(npc instanceof Shopkeeper).toBe(false);
    expect(npc.pos.x).toBe(5);
    expect(npc.pos.y).toBe(6);
  });

  it("makes a Shopkeeper when the template has a shop", function () {
    const npc = createNpcFromTemplate(
      { name: "Trader", dialogue: ["Hi"], shop: { stock: [{ item: "HealthPotion" }] } }, 5, 6
    );
    expect(npc instanceof Shopkeeper).toBe(true);
    expect(npc.getForSale().length).toBe(1);
    expect(npc.getDialoguePages()).toEqual(["Hi"]);
  });
});

describe("validateShopDefinition", function () {
  function problemsFor(shop) {
    const problems = [];
    validateShopDefinition(shop, (message) => problems.push(message));
    return problems;
  }

  it("accepts a good shop", function () {
    expect(problemsFor({ stock: [{ item: "HealthPotion", quantity: 2, price: 10, chance: 0.5 }] })).toEqual([]);
    expect(problemsFor({ stock: [{ item: "IceSpike", affixed: true }] })).toEqual([]);
  });

  it("needs a stock list with something in it", function () {
    expect(problemsFor({}).length).toBe(1);
    expect(problemsFor({ stock: [] }).length).toBe(1);
    expect(problemsFor(null).length).toBe(1);
  });

  it("rejects an item the shop cannot make", function () {
    expect(problemsFor({ stock: [{ item: "Nonsense" }] }).length).toBe(1);
  });

  it("rejects a bad quantity, price or chance", function () {
    expect(problemsFor({ stock: [{ item: "HealthPotion", quantity: 0 }] }).length).toBe(1);
    expect(problemsFor({ stock: [{ item: "HealthPotion", quantity: 1.5 }] }).length).toBe(1);
    expect(problemsFor({ stock: [{ item: "HealthPotion", price: 0 }] }).length).toBe(1);
    expect(problemsFor({ stock: [{ item: "HealthPotion", chance: 0 }] }).length).toBe(1);
    expect(problemsFor({ stock: [{ item: "HealthPotion", chance: 1.5 }] }).length).toBe(1);
  });

  it("only rolls affixed special melee weapons one at a time", function () {
    expect(problemsFor({ stock: [{ item: "HealthPotion", affixed: true }] }).length).toBe(1);
    expect(problemsFor({ stock: [{ item: "IceSpike", affixed: "yes" }] }).length).toBe(1);
    expect(problemsFor({ stock: [{ item: "BurnBall", affixed: true, quantity: 2 }] }).length).toBe(1);
  });

  it("rejects the same item listed twice", function () {
    expect(problemsFor({ stock: [{ item: "HealthPotion" }, { item: "HealthPotion" }] }).length).toBe(1);
  });

  it("is checked for every NPC in a drawing's npcs list", function () {
    const problems = [];
    validateNpcList(
      [{ name: "Trader", col: 1, row: 1, shop: { stock: [{ item: "Nonsense" }] } }],
      () => true,
      (message) => problems.push(message)
    );
    expect(problems.length).toBe(1);
    expect(problems[0]).toContain("Trader");
  });
});

describe("the shops in the game", function () {
  function shopkeepersIn(world) {
    return [...world.npcs, ...world.houses.flatMap((h) => h.npcs)].filter((n) => n instanceof Shopkeeper);
  }

  it("are all written well", function () {
    expect(validateOverworldTemplates()).toEqual([]);
  });

  it("are in a house in each overworld, with something on the shelves", function () {
    for (const world of createOverworlds(320, 160)) {
      const keepers = shopkeepersIn(world);
      expect(keepers.length).toBeGreaterThan(0);
      for (const keeper of keepers) {
        expect(keeper.getForSale().length).toBeGreaterThan(0);
      }
    }
  });

  it("have prices a player can reach: every row costs gold, a whole number of it", function () {
    for (const world of createOverworlds(320, 160)) {
      for (const keeper of shopkeepersIn(world)) {
        for (const row of keeper.getForSale()) {
          expect(Number.isInteger(row.price)).toBe(true);
          expect(row.price).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe("ShopMenu", function () {
  let menu;
  let keeper;
  beforeEach(function () {
    menu = new ShopMenu();
    keeper = makeShopkeeper([
      { item: "HealthPotion", quantity: 2, price: 10 },
      { item: "RelicBrush", price: 20 },
      { item: "Freezer", price: 30 }
    ]);
  });

  it("starts closed, with nothing to show", function () {
    expect(menu.isActive()).toBe(false);
    expect(menu.getRows()).toEqual([]);
    expect(menu.getHighlightedRow()).toBe(null);
    expect(menu.getSpeakerName()).toBe("");
  });

  it("opens on a shopkeeper's shelves, highlighting the first row", function () {
    expect(menu.open(keeper)).toBe(true);
    expect(menu.isActive()).toBe(true);
    expect(menu.getSpeakerName()).toBe("Trader");
    expect(menu.getRows().length).toBe(3);
    expect(menu.getHighlightedRow().item.id).toBe("health-potion");
  });

  it("will not open for an ordinary NPC or nothing", function () {
    expect(menu.open(new Npc(0, 0, "Elder"))).toBe(false);
    expect(menu.open(null)).toBe(false);
    expect(menu.isActive()).toBe(false);
  });

  it("closes and forgets the shop", function () {
    menu.open(keeper);
    menu.moveCursor(1);
    menu.close();
    expect(menu.isActive()).toBe(false);
    expect(menu.index).toBe(0);
    expect(menu.getRows()).toEqual([]);
  });

  it("moves the highlight and wraps round at both ends", function () {
    menu.open(keeper);
    menu.moveCursor(1);
    expect(menu.getHighlightedRow().item.id).toBe("artifact-brush");
    menu.moveCursor(1);
    menu.moveCursor(1);
    expect(menu.getHighlightedRow().item.id).toBe("health-potion");
    menu.moveCursor(-1);
    expect(menu.getHighlightedRow().item.id).toBe("freezer");
  });

  it("cannot move when it is closed", function () {
    expect(menu.moveCursor(1)).toBe(false);
  });

  it("buys the highlighted item and keeps what the shopkeeper says", function () {
    const buyer = bagWithGold(50);
    menu.open(keeper);
    menu.moveCursor(1);
    const result = menu.buyHighlighted(buyer);
    expect(result.success).toBe(true);
    expect(buyer.gold).toBe(30);
    expect(buyer.quantityOf("artifact-brush")).toBe(1);
    expect(menu.message).toBe("Bought Relic Brush for 20 gold.");
  });

  it("says when the player cannot afford it, and when the bag is full", function () {
    const poor = bagWithGold(5);
    menu.open(keeper);
    menu.buyHighlighted(poor);
    expect(menu.message).toBe("Not enough gold. That costs 10.");

    const rich = bagWithGold(500);
    for (let i = 0; i < visibleBagSlots(); i++) {
      rich.add(createWeapon("DefaultSword"));
    }
    menu.moveCursor(1);
    menu.buyHighlighted(rich);
    expect(menu.message).toBe("Your bag is full.");
  });

  it("clears the message when the highlight moves", function () {
    menu.open(keeper);
    menu.buyHighlighted(bagWithGold(0));
    expect(menu.message).not.toBe("");
    menu.moveCursor(1);
    expect(menu.message).toBe("");
  });

  it("keeps the highlight on a real row when the last item sells out", function () {
    const buyer = bagWithGold(500);
    menu.open(keeper);
    menu.moveCursor(-1); // the last row, the Freezer
    menu.buyHighlighted(buyer);
    expect(menu.getRows().length).toBe(2);
    expect(menu.index).toBe(1);
    expect(menu.getHighlightedRow().item.id).toBe("artifact-brush");
  });

  it("has nothing to buy once everything has sold", function () {
    const solo = makeShopkeeper([{ item: "Freezer", price: 30 }]);
    const buyer = bagWithGold(100);
    menu.open(solo);
    menu.buyHighlighted(buyer);
    expect(menu.getRows()).toEqual([]);
    expect(menu.getHighlightedRow()).toBe(null);
    const result = menu.buyHighlighted(buyer);
    expect(result.success).toBe(false);
    expect(menu.message).toBe("Sold out.");
    expect(buyer.gold).toBe(70);
  });
});

describe("shop keys", function () {
  it("W, S and the arrows pick an item", function () {
    expect(getShopAction("w", 87)).toEqual({ type: "row", step: -1 });
    expect(getShopAction("s", 83)).toEqual({ type: "row", step: 1 });
    expect(getShopAction("ArrowUp", 38)).toEqual({ type: "row", step: -1 });
    expect(getShopAction("ArrowDown", 40)).toEqual({ type: "row", step: 1 });
  });

  it("Space, Enter and F buy", function () {
    expect(getShopAction(" ", 32)).toEqual({ type: "buy" });
    expect(getShopAction("Enter", 13)).toEqual({ type: "buy" });
    expect(getShopAction("f", 70)).toEqual({ type: "buy" });
  });

  it("Escape and X leave", function () {
    expect(getShopAction("Escape", 27)).toEqual({ type: "close" });
    expect(getShopAction("x", 88)).toEqual({ type: "close" });
  });

  it("leaves other keys alone, so Q and I do nothing on the shop screen", function () {
    expect(getShopAction("q", 81)).toBe(null);
    expect(getShopAction("i", 73)).toBe(null);
    expect(performShopAction(new ShopMenu(), bagWithGold(0), getShopAction("q", 81))).toBe(false);
  });

  it("performShopAction moves, buys and closes", function () {
    const menu = new ShopMenu();
    const buyer = bagWithGold(100);
    menu.open(makeShopkeeper([{ item: "HealthPotion", price: 10 }, { item: "Freezer", price: 30 }]));
    expect(performShopAction(menu, buyer, getShopAction("s", 83))).toBe(true);
    expect(menu.getHighlightedRow().item.id).toBe("freezer");
    expect(performShopAction(menu, buyer, getShopAction(" ", 32))).toBe(true);
    expect(buyer.quantityOf("freezer")).toBe(1);
    expect(performShopAction(menu, buyer, getShopAction("Escape", 27))).toBe(true);
    expect(menu.isActive()).toBe(false);
  });
});

describe("selling to a Shopkeeper", function () {
  let keeper;
  beforeEach(function () {
    keeper = makeShopkeeper([{ item: "HealthPotion", quantity: 2, price: 20 }]);
  });

  it("pays half the shop's own price, rounded down", function () {
    const potion = createCatalogItem("HealthPotion");
    expect(keeper.sellPriceOf(potion)).toBe(10);
    const odd = makeShopkeeper([{ item: "HealthPotion", price: 21 }]);
    expect(odd.sellPriceOf(potion)).toBe(10);
  });

  it("pays half the catalog price for something it does not stock", function () {
    expect(keeper.sellPriceOf(createCatalogItem("Freezer"))).toBe(Math.floor(ITEM_CATALOG.Freezer.price / 2));
  });

  it("will not buy gold or things no shop prices", function () {
    expect(keeper.sellPriceOf(new Gold())).toBe(0);
    expect(keeper.sellPriceOf(new Item({ id: "rock", name: "Rock", value: 5 }))).toBe(0);
  });

  it("lists what is in the bag that it would buy, with the payout, and skips the rest", function () {
    const seller = bagWithGold(40);
    seller.add(createCatalogItem("HealthPotion"), 3);
    seller.add(createWeapon("Freezer"));
    seller.add(new Item({ id: "rock", name: "Rock", value: 5 }));
    const rows = keeper.getBuyable(seller);
    expect(rows.map((r) => r.item.id)).toEqual(["health-potion", "freezer"]);
    expect(rows.map((r) => r.quantity)).toEqual([3, 1]);
    expect(rows.map((r) => r.price)).toEqual([10, Math.floor(ITEM_CATALOG.Freezer.price / 2)]);
  });

  it("does not list what the player has equipped", function () {
    const seller = bagWithGold(0);
    const sword = createWeapon("DefaultSword");
    seller.add(sword);
    seller.equip(sword, new PartyManager().member("frost"));
    expect(keeper.getBuyable(seller).map((row) => row.item)).not.toContain(sword);
  });

  it("takes one item, pays for it and puts it on the shelf", function () {
    const seller = bagWithGold(5);
    seller.add(createCatalogItem("HealthPotion"), 2);
    const result = keeper.sell(seller, "health-potion");
    expect(result.success).toBe(true);
    expect(result.price).toBe(10);
    expect(seller.quantityOf("health-potion")).toBe(1);
    expect(seller.gold).toBe(15);
    expect(keeper.getForSale()[0].quantity).toBe(3);
  });

  it("puts something new on the shelf at the usual price, so it can be bought back", function () {
    const seller = bagWithGold(0);
    seller.add(createWeapon("Freezer"));
    keeper.sell(seller, "freezer");
    const row = keeper.getForSale().find((r) => r.item.id === "freezer");
    expect(row.price).toBe(ITEM_CATALOG.Freezer.price);
    expect(keeper.buy(seller, "freezer").success).toBe(false); // sold for less than it costs back
    expect(seller.gold).toBe(Math.floor(ITEM_CATALOG.Freezer.price / 2));
  });

  it("says \"notWanted\" and changes nothing for what the player lacks or the shop will not buy", function () {
    const seller = bagWithGold(30);
    seller.add(new Item({ id: "rock", name: "Rock", value: 5 }));
    expect(keeper.sell(seller, "health-potion").reason).toBe("notWanted");
    expect(keeper.sell(seller, "rock").reason).toBe("notWanted");
    expect(keeper.sell(seller, "gold").success).toBe(false);
    expect(seller.gold).toBe(30);
    expect(seller.quantityOf("rock")).toBe(1);
  });
});

describe("ShopMenu selling", function () {
  let menu;
  let seller;
  beforeEach(function () {
    menu = new ShopMenu();
    menu.open(makeShopkeeper([{ item: "HealthPotion", price: 20 }]));
    seller = bagWithGold(0);
    seller.add(createCatalogItem("HealthPotion"), 2);
    seller.add(createWeapon("Freezer"));
  });

  it("opens on the Buy side and switches to Sell and back", function () {
    expect(menu.isSelling()).toBe(false);
    expect(menu.toggleMode()).toBe(true);
    expect(menu.isSelling()).toBe(true);
    menu.toggleMode();
    expect(menu.isSelling()).toBe(false);
  });

  it("cannot switch when closed, and opens on Buy again after closing", function () {
    expect(new ShopMenu().toggleMode()).toBe(false);
    menu.toggleMode();
    menu.close();
    menu.open(makeShopkeeper([{ item: "HealthPotion" }]));
    expect(menu.isSelling()).toBe(false);
  });

  it("shows the bag on the Sell side, and the shelves on the Buy side", function () {
    expect(menu.getRows(seller).map((r) => r.item.id)).toEqual(["health-potion"]);
    menu.toggleMode();
    expect(menu.getRows(seller).map((r) => r.item.id)).toEqual(["health-potion", "freezer"]);
  });

  it("sells the highlighted item and says so", function () {
    menu.toggleMode();
    const result = menu.confirmHighlighted(seller);
    expect(result.success).toBe(true);
    expect(seller.gold).toBe(10);
    expect(menu.message).toBe("Sold Small Health Potion for 10 gold.");
  });

  it("keeps the highlight on a real row when the last of something is sold", function () {
    menu.toggleMode();
    menu.moveCursor(1, seller); // the Freezer
    menu.confirmHighlighted(seller);
    expect(menu.getRows(seller).length).toBe(1);
    expect(menu.index).toBe(0);
  });

  it("has nothing to sell from an empty bag", function () {
    const empty = bagWithGold(0);
    menu.toggleMode();
    expect(menu.getHighlightedRow(empty)).toBe(null);
    expect(menu.confirmHighlighted(empty).success).toBe(false);
    expect(menu.message).toBe("I have no use for that.");
  });

  it("Space buys on the Buy side", function () {
    seller.add(new Gold(), 100);
    menu.confirmHighlighted(seller);
    expect(seller.gold).toBe(80);
  });

  it("A, D, the side arrows and Tab switch sides, and Space then sells", function () {
    for (const [key, code] of [["a", 65], ["d", 68], ["ArrowLeft", 37], ["ArrowRight", 39], ["Tab", 9]]) {
      expect(getShopAction(key, code)).toEqual({ type: "mode" });
    }
    performShopAction(menu, seller, getShopAction("d", 68));
    expect(menu.isSelling()).toBe(true);
    performShopAction(menu, seller, getShopAction(" ", 32));
    expect(seller.gold).toBe(10);
  });
});
  });
});
