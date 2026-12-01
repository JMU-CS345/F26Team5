// Town shops.

describe("Shop", function () {
  const potion = { item: "health-potion", price: 40 };
  let inventory;

  beforeEach(function () {
    inventory = new PlayerInventory();
  });

  it("is in the Trader's Shop, the Smithy and the Quartermaster's Store", function () {
    const houses = OVERWORLD_TEMPLATES.flatMap((o) => o.houses);
    const shops = houses.filter((h) => h.shop);
    expect(shops.map((h) => h.name))
      .toEqual(["Trader's Shop", "Smithy", "Quartermaster's Store"]);
    for (const house of shops) {
      expect(validateHouseTemplate(house)).toEqual([]);
      expect(new House(0, 0, parseHouseTemplate(house)).shop).toBe(house.shop);
      for (const entry of house.shop.stock) {
        expect(createStockItem(entry) instanceof Item).toBe(true);
      }
    }
  });

  it("takes the gold and adds the item", function () {
    inventory.add(new Gold(), 100);
    expect(buyStock(inventory, potion)).toBe("Bought Health Potion.");
    expect(inventory.gold).toBe(60);
    expect(inventory.quantityOf("health-potion")).toBe(1);
  });

  it("can spend every last coin", function () {
    inventory.add(new Gold(), 40);
    buyStock(inventory, potion);
    expect(inventory.gold).toBe(0);
  });

  it("refuses with a message when the gold is short", function () {
    inventory.add(new Gold(), 30);
    expect(buyStock(inventory, potion)).toBe("Not enough gold for Health Potion.");
    expect(inventory.gold).toBe(30);
    expect(inventory.quantityOf("health-potion")).toBe(0);
  });

  it("lists prices and leaves on back", function () {
    let left = false;
    const menu = buildShopMenu([potion], () => {}, () => {}, () => {
      left = true;
    });
    expect(menu.items[0].label).toBe("Health Potion - 40 gold");
    menu.back();
    expect(left).toBe(true);
  });

  it("stops the run from being played while open", function () {
    const game = new Game();
    game.state = GAME_STATES.PLAYING;
    expect(game.openShop()).toBe(true);
    expect(game.isPlaying()).toBe(false);
    expect(game.closeShop()).toBe(true);
    expect(game.isPlaying()).toBe(true);
  });
});
