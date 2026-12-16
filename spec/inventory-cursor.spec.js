describe("Keyboard inventory", function () {
  let player;
  let inventory;
  let room;
  let member;
  // Cursor numbers: the equipment slots come first (weapon, trowel, brush, lantern, skull), then
  // the 16 bag slots.
  const WEAPON = 0;
  const TROWEL = 1;
  const BAG = 5;
  const slot = (cursor) => inventoryCursorSlot(inventory, member, cursor);
  const move = (cursor, dx, dy) => moveInventoryCursor(inventory, member, cursor, dx, dy);

  beforeEach(function () {
    player = new Player(100, 100);
    inventory = player.inventory;
    member = player.active;
    room = new NormalRoom(0, 0, 320, 320);
  });

  it("moves between neighbouring slots and stops at the edges", function () {
    expect(move(WEAPON, 0, 1)).toBe(TROWEL);
    expect(move(TROWEL, 1, 0)).toBe(TROWEL + 1);
    expect(move(WEAPON, -1, 0)).toBe(WEAPON);
    expect(move(WEAPON, 0, -1)).toBe(WEAPON);
    expect(move(BAG, 1, 0)).toBe(BAG + 1);
    expect(move(BAG, 0, 1)).toBe(BAG + 4);
    expect(move(BAG + 15, 1, 0)).toBe(BAG + 15);
    expect(move(BAG + 15, 0, 1)).toBe(BAG + 15);
  });

  it("can reach every slot", function () {
    const seen = new Set([WEAPON]);
    for (const cursor of seen) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        seen.add(move(cursor, dx, dy));
      }
    }
    expect(seen.size).toBe(21);
  });

  it("equips, unequips and uses the item under the cursor", function () {
    const relic = createCatalogItem("RelicTrowel");
    inventory.add(relic);
    expect(useInventorySlot(inventory, player, slot(BAG))).toBe(true);
    expect(member.gear.trowel).toBe(relic);
    expect(useInventorySlot(inventory, player, slot(TROWEL))).toBe(true);
    expect(member.gear.trowel).toBeNull();
    expect(useInventorySlot(inventory, player, slot(WEAPON))).toBe(false);

    inventory.remove(relic);
    inventory.add(new Consumable({ id: "p", name: "Potion", healthRestore: 2 }), 2);
    player.health = 1;
    expect(useInventorySlot(inventory, player, slot(BAG))).toBe(true);
    expect(player.health).toBe(3);
    expect(useInventorySlot(inventory, player, slot(BAG + 3))).toBe(false);
  });

  it("drops a bag stack or a worn artifact at the player's feet, never the weapon", function () {
    const potion = new Consumable({ id: "p", name: "Potion", maxStackSize: 5 });
    inventory.add(potion, 3);
    const drop = dropInventorySlot(inventory, player, room, slot(BAG));
    expect(drop.quantity).toBe(3);
    expect(inventory.quantityOf("p")).toBe(0);
    const relic = createCatalogItem("RelicTrowel");
    member.equip(relic);
    expect(dropInventorySlot(inventory, player, room, slot(TROWEL)).item).toBe(relic);
    expect(member.gear.trowel).toBeNull();
    expect(dropInventorySlot(inventory, player, room, slot(WEAPON))).toBeNull();
    expect(room.items.length).toBe(2);
    expect(dropInventorySlot(inventory, player, room, slot(BAG))).toBeNull();
  });

  it("does not pick a dropped item up again until the player has stepped off it", function () {
    inventory.add(new Consumable({ id: "p", name: "Potion" }));
    dropInventorySlot(inventory, player, room, slot(BAG));
    expect(pickupItemDrops(player, room)).toEqual([]);
    player.pos.x += 50;
    expect(pickupItemDrops(player, room)).toEqual([]);
    player.pos.x -= 50;
    expect(pickupItemDrops(player, room).length).toBe(1);
  });

  it("reads the movement keys, arrows, Enter, X, 1 to 3 and Esc", function () {
    const keys = new KeyBindings("classic");
    expect(getInventoryKeyAction(87, keys)).toEqual({ type: "move", dx: 0, dy: -1 });
    expect(getInventoryKeyAction(39, keys)).toEqual({ type: "move", dx: 1, dy: 0 });
    expect(getInventoryKeyAction(13, keys)).toEqual({ type: "use" });
    expect(getInventoryKeyAction(88, keys)).toEqual({ type: "drop" });
    expect(getInventoryKeyAction(50, keys)).toEqual({ type: "member", index: 1 });
    expect(getInventoryKeyAction(16, keys)).toBeNull();
    expect(getInventoryKeyAction(27, keys)).toEqual({ type: "close" });
    expect(getInventoryKeyAction(9, keys)).toEqual({ type: "close" });
    expect(getInventoryKeyAction(75, keys)).toBeNull();
  });
});
