describe("Keyboard inventory", function () {
  let player;
  let inventory;
  let room;
  // Cursor numbers: the equipment slots come first (melee, projectile, head, body, legs), then
  // the 16 bag slots.
  const MELEE = 0;
  const HEAD = 2;
  const BAG = 5;
  const slot = (cursor) => inventoryCursorSlot(inventory, cursor);

  beforeEach(function () {
    player = new Player(100, 100, "Fire");
    inventory = player.inventory;
    room = new NormalRoom(0, 0, 320, 320);
  });

  it("moves between neighbouring slots and stops at the edges", function () {
    expect(moveInventoryCursor(inventory, MELEE, 1, 0)).toBe(1);
    expect(moveInventoryCursor(inventory, MELEE, 0, 1)).toBe(HEAD);
    expect(moveInventoryCursor(inventory, MELEE, -1, 0)).toBe(MELEE);
    expect(moveInventoryCursor(inventory, MELEE, 0, -1)).toBe(MELEE);
    expect(moveInventoryCursor(inventory, BAG, 1, 0)).toBe(BAG + 1);
    expect(moveInventoryCursor(inventory, BAG, 0, 1)).toBe(BAG + 4);
    expect(moveInventoryCursor(inventory, BAG + 15, 1, 0)).toBe(BAG + 15);
    expect(moveInventoryCursor(inventory, BAG + 15, 0, 1)).toBe(BAG + 15);
  });

  it("can reach every slot", function () {
    const seen = new Set([MELEE]);
    for (const cursor of seen) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        seen.add(moveInventoryCursor(inventory, cursor, dx, dy));
      }
    }
    expect(seen.size).toBe(21);
  });

  it("equips, unequips and uses the item under the cursor", function () {
    const sword = slot(MELEE).item;
    expect(useInventorySlot(inventory, player, slot(MELEE))).toBe(true);
    expect(inventory.getEquipped("melee")).toBeNull();
    expect(useInventorySlot(inventory, player, slot(BAG))).toBe(true);
    expect(inventory.getEquipped("melee")).toBe(sword);

    inventory.add(new Consumable({ id: "p", name: "Potion", healthRestore: 2 }), 2);
    player.health = 1;
    expect(useInventorySlot(inventory, player, slot(BAG))).toBe(true);
    expect(player.health).toBe(3);
    expect(useInventorySlot(inventory, player, slot(BAG + 3))).toBe(false);
  });

  it("drops a bag stack or an equipped item at the player's feet", function () {
    const potion = new Consumable({ id: "p", name: "Potion", maxStackSize: 5 });
    inventory.add(potion, 3);
    const drop = dropInventorySlot(inventory, player, room, slot(BAG));
    expect(drop.quantity).toBe(3);
    expect(inventory.quantityOf("p")).toBe(0);
    const sword = slot(MELEE).item;
    expect(dropInventorySlot(inventory, player, room, slot(MELEE)).item).toBe(sword);
    expect(inventory.getEquipped("melee")).toBeNull();
    expect(room.items.length).toBe(2);
    expect(dropInventorySlot(inventory, player, room, slot(BAG))).toBeNull();
  });

  it("does not pick a dropped item up again until the player has stepped off it", function () {
    dropInventorySlot(inventory, player, room, slot(MELEE));
    expect(pickupItemDrops(player, room)).toEqual([]);
    player.pos.x += 50;
    expect(pickupItemDrops(player, room)).toEqual([]);
    player.pos.x -= 50;
    expect(pickupItemDrops(player, room).length).toBe(1);
  });

  it("does not break a charging spin when the sword is dropped", function () {
    player.swordCharge = 5;
    dropInventorySlot(inventory, player, room, slot(MELEE));
    expect(() => player.getChargeRatio()).not.toThrow();
  });

  it("reads the movement keys, arrows, Enter, X and Esc", function () {
    const keys = new KeyBindings("classic");
    expect(getInventoryKeyAction(87, keys)).toEqual({ type: "move", dx: 0, dy: -1 });
    expect(getInventoryKeyAction(39, keys)).toEqual({ type: "move", dx: 1, dy: 0 });
    expect(getInventoryKeyAction(13, keys)).toEqual({ type: "use" });
    expect(getInventoryKeyAction(88, keys)).toEqual({ type: "drop" });
    expect(getInventoryKeyAction(27, keys)).toEqual({ type: "close" });
    expect(getInventoryKeyAction(75, keys)).toBeNull();
  });
});
