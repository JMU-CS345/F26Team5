// Items and inventory: item data, inventory rules, the player inventory, drops and the inventory screen.
// Shared helpers live in helpers.js.

// A stand-in for gear: an Item that does not stack.
class TestGear extends Item {
  constructor(options) {
    super({ ...options, maxStackSize: 1 });
  }
}

// ===== from items.spec.js =====
describe("Item hierarchy", () => {
  it("uses the requested inheritance relationships", () => {
    const weapon = new Weapon({ id: "sword", name: "Sword" });
    const armor = new TestGear({ id: "robe", name: "Robe" });

    expect(weapon instanceof Item).toBe(true);
    expect(armor instanceof Item).toBe(true);
    expect(new MeleeWeapon({ id: "axe", name: "Axe" }) instanceof Weapon).toBe(true);
    expect(new ProjectileWeapon({ id: "bow", name: "Bow" }) instanceof Weapon).toBe(true);
    expect(new Consumable({ id: "potion", name: "Potion" }) instanceof Item).toBe(true);
    expect(new Gold() instanceof Item).toBe(true);
  });

  it("stores shared and specialized properties", () => {
    const wand = new Weapon({
      id: "fire-wand",
      name: "Fire Wand",
      value: 25,
      damage: 8,
      element: "Fire"
    });

    expect(wand.id).toBe("fire-wand");
    expect(wand.name).toBe("Fire Wand");
    expect(wand.value).toBe(25);
    expect(wand.damage).toBe(8);
    expect(wand.element).toBe("Fire");
    expect(wand.elementalType).toBe("Fire");
  });

  it("gives ordinary items a configurable stack limit", () => {
    const ordinary = new Item({ id: "herb", name: "Herb" });
    const limited = new Consumable({
      id: "potion",
      name: "Potion",
      maxStackSize: 5
    });

    expect(ordinary.maxStackSize).toBe(DEFAULT_MAX_STACK_SIZE);
    expect(ordinary.stackable).toBe(true);
    expect(ordinary.isStackable).toBe(true);
    expect(limited.maxStackSize).toBe(5);
  });

  it("never allows weapons or gear to stack", () => {
    const weapon = new Weapon({
      id: "sword",
      name: "Sword",
      maxStackSize: 20
    });
    const armor = new TestGear({
      id: "robe",
      name: "Robe",
      maxStackSize: 20
    });

    expect(weapon.maxStackSize).toBe(1);
    expect(weapon.stackable).toBe(false);
    expect(armor.maxStackSize).toBe(1);
    expect(armor.stackable).toBe(false);
  });

  it("gives separate non-stackable instances unique identities", () => {
    const first = new Weapon({ id: "sword", name: "Sword" });
    const second = new Weapon({ id: "sword", name: "Sword" });

    expect(first.id).toBe(second.id);
    expect(first.instanceId).not.toBe(second.instanceId);
    expect(first.isStackCompatible(second)).toBe(false);
  });

  it("stacks definitions only when their type and ID match", () => {
    const first = new Consumable({ id: "potion", name: "Potion" });
    const second = new Consumable({ id: "potion", name: "Red Potion" });
    const differentId = new Consumable({ id: "ether", name: "Ether" });
    const differentType = new Item({ id: "potion", name: "Potion" });

    expect(first.isStackCompatible(second)).toBe(true);
    expect(first.isStackCompatible(differentId)).toBe(false);
    expect(first.isStackCompatible(differentType)).toBe(false);
  });

  it("makes gold an unlimited stack with a stable definition ID", () => {
    const gold = new Gold({ id: "not-gold", name: "Coins" });

    expect(gold.id).toBe("gold");
    expect(gold.name).toBe("Coins");
    expect(gold.maxStackSize).toBe(Infinity);
    expect(gold.stackable).toBe(true);
  });

  it("stores consumable descriptions and healing effects", () => {
    const potion = new Consumable({
      id: "potion",
      name: "Potion",
      description: "Restores a little health.",
      healthRestore: 2
    });
    const target = { health: 2, maxHealth: 5 };

    expect(potion.description).toBe("Restores a little health.");
    expect(potion.canUse(target)).toBe(true);
    expect(potion.applyTo(target)).toBe(true);
    expect(target.health).toBe(4);
  });

  it("rejects invalid shared item properties", () => {
    expect(() => new Item({ id: "", name: "Bad" })).toThrow();
    expect(() => new Item({ id: "bad", name: "", value: 1 })).toThrow();
    expect(() => new Item({ id: "bad", name: "Bad", value: -1 })).toThrow();
    expect(() => new Item({
      id: "bad",
      name: "Bad",
      maxStackSize: 1.5
    })).toThrow();
  });
});


// ===== from inventory.spec.js =====
describe("ItemStack", () => {
  let potion;

  beforeEach(() => {
    potion = new Consumable({
      id: "potion",
      name: "Potion",
      maxStackSize: 10
    });
  });

  it("stores an item and positive integer quantity", () => {
    const stack = new ItemStack(potion, 3);
    expect(stack.item).toBe(potion);
    expect(stack.quantity).toBe(3);
    expect(stack.spaceRemaining).toBe(7);
  });

  it("adds and removes valid quantities", () => {
    const stack = new ItemStack(potion, 3);
    stack.add(2);
    const removed = stack.remove(4);

    expect(stack.quantity).toBe(1);
    expect(removed.quantity).toBe(4);
    expect(removed.item).toBe(potion);
  });

  it("rejects invalid quantities and stack overflow", () => {
    expect(() => new ItemStack(potion, 0)).toThrow();
    expect(() => new ItemStack(potion, 1.5)).toThrow();
    expect(() => new ItemStack(potion, 11)).toThrow();
    expect(() => new ItemStack(
      new Weapon({ id: "sword", name: "Sword" }),
      2
    )).toThrow();
  });

  it("recognizes only compatible stackable items", () => {
    const stack = new ItemStack(potion, 1);
    expect(stack.canStackWith(new Consumable({
      id: "potion",
      name: "Another Potion"
    }))).toBe(true);
    expect(stack.canStackWith(new Consumable({
      id: "ether",
      name: "Ether"
    }))).toBe(false);
  });
});

describe("InventorySlot", () => {
  it("accepts Item and every subclass by default", () => {
    const slot = new InventorySlot();
    expect(slot.accepts(new Gold())).toBe(true);
    expect(slot.accepts(new TestGear({ id: "robe", name: "Robe" }))).toBe(true);
  });

  it("uses inheritance for restricted slot types", () => {
    const weaponSlot = new InventorySlot(Weapon);
    const weapon = new Weapon({ id: "sword", name: "Sword" });
    const armor = new TestGear({ id: "robe", name: "Robe" });

    expect(weaponSlot.accepts(weapon)).toBe(true);
    expect(weaponSlot.accepts(armor)).toBe(false);
  });

  it("inserts, inspects, merges, and removes stacks", () => {
    const potion = new Consumable({
      id: "potion",
      name: "Potion",
      maxStackSize: 10
    });
    const slot = new InventorySlot();
    slot.insert(new ItemStack(potion, 3));
    slot.insert(new ItemStack(potion, 2));

    expect(slot.inspect().quantity).toBe(5);
    expect(slot.remove(2).quantity).toBe(2);
    expect(slot.inspect().quantity).toBe(3);
  });

  it("reports hidden slots without changing their storage behavior", () => {
    const slot = new InventorySlot(Gold, { hidden: true });
    slot.insert(new ItemStack(new Gold(), 20));
    expect(slot.hidden).toBe(true);
    expect(slot.inspect().quantity).toBe(20);
  });

  it("rejects incompatible types and overflow without changing contents", () => {
    const slot = new InventorySlot(Weapon);
    const sword = new Weapon({ id: "sword", name: "Sword" });
    slot.insert(new ItemStack(sword));

    expect(() => slot.insert(new ItemStack(
      new TestGear({ id: "robe", name: "Robe" })
    ))).toThrow();
    expect(slot.inspect().item).toBe(sword);
    expect(slot.inspect().quantity).toBe(1);
  });

  it("does not expose its mutable internal stack", () => {
    const potion = new Consumable({ id: "potion", name: "Potion" });
    const slot = new InventorySlot();
    slot.insert(new ItemStack(potion, 2));

    const inspectedStack = slot.stack;
    inspectedStack.add(1);
    expect(slot.inspect().quantity).toBe(2);
  });
});

describe("Inventory", () => {
  let potion;

  beforeEach(() => {
    potion = new Consumable({
      id: "potion",
      name: "Potion",
      maxStackSize: 5
    });
  });

  it("splits additions and combines compatible stacks", () => {
    const inventory = new Inventory(3);
    inventory.add(potion, 7);
    inventory.add(new Consumable({
      id: "potion",
      name: "Potion",
      maxStackSize: 5
    }), 3);

    expect(inventory.findById("potion").map((entry) => entry.quantity)).toEqual([5, 5]);
    expect(inventory.size).toBe(2);
  });

  it("uses another slot when a stack reaches its maximum", () => {
    const inventory = new Inventory(2);
    inventory.add(potion, 6);
    expect(inventory.contents().length).toBe(2);
    expect(inventory.contents()[0].quantity).toBe(5);
    expect(inventory.contents()[1].quantity).toBe(1);
  });

  it("enforces capacity without losing an overflowing addition", () => {
    const inventory = new Inventory(1);
    inventory.add(potion, 5);

    expect(() => inventory.add(potion, 1)).toThrow();
    expect(inventory.quantityOf("potion")).toBe(5);
  });

  it("supports inventories without a fixed capacity", () => {
    const inventory = new Inventory();
    inventory.add(potion, 12);
    expect(inventory.contents().map((entry) => entry.quantity)).toEqual([5, 5, 2]);
  });

  it("removes quantities across multiple stacks", () => {
    const inventory = new Inventory(3);
    inventory.add(potion, 12);
    inventory.remove("potion", 8);
    expect(inventory.quantityOf("potion")).toBe(4);
  });

  it("keeps contents unchanged when a removal cannot complete", () => {
    const inventory = new Inventory(2);
    inventory.add(potion, 6);
    expect(() => inventory.remove("potion", 7)).toThrow();
    expect(inventory.quantityOf("potion")).toBe(6);
  });

  it("finds items by type and definition ID", () => {
    const inventory = new Inventory(3);
    inventory.add(potion, 2);
    inventory.add(new TestGear({ id: "robe", name: "Robe" }));

    expect(inventory.findByType(Consumable).length).toBe(1);
    expect(inventory.findByType(TestGear).length).toBe(1);
    expect(inventory.findById("robe")[0].item instanceof TestGear).toBe(true);
  });

  it("reports available storage space", () => {
    const inventory = new Inventory(2);
    inventory.add(potion, 3);
    expect(inventory.findAvailableSpace(potion)).toBe(7);
  });

  it("does not expose mutable slots or content arrays", () => {
    const inventory = new Inventory(1);
    inventory.add(potion, 2);
    const exposedSlot = inventory.slots[0];
    exposedSlot.remove(1);

    expect(inventory.quantityOf("potion")).toBe(2);
    expect(Object.isFrozen(inventory.contents())).toBe(true);
  });

  it("does not allow the same non-stackable instance twice", () => {
    const inventory = new Inventory(2);
    const sword = new Weapon({ id: "sword", name: "Sword" });
    inventory.add(sword);

    expect(() => inventory.add(sword)).toThrow();
    expect(inventory.quantityOf(sword)).toBe(1);
  });

  it("transfers items between inventories", () => {
    const source = new Inventory(2);
    const destination = new Inventory(2);
    source.add(potion, 5);

    expect(source.transferTo(destination, "potion", 3)).toBe(true);
    expect(source.quantityOf("potion")).toBe(2);
    expect(destination.quantityOf("potion")).toBe(3);
  });

  it("keeps both inventories unchanged after a failed transfer", () => {
    const source = new Inventory(1);
    const destination = new Inventory(1);
    source.add(potion, 5);
    destination.add(potion, 5);

    expect(source.transferTo(destination, "potion", 1)).toBe(false);
    expect(source.quantityOf("potion")).toBe(5);
    expect(destination.quantityOf("potion")).toBe(5);
  });

  it("prevents duplication when transferring non-stackable items", () => {
    const source = new Inventory(1);
    const destination = new Inventory(1);
    const sword = new Weapon({ id: "sword", name: "Sword" });
    source.add(sword);

    expect(source.transferTo(destination, sword)).toBe(true);
    expect(source.quantityOf(sword)).toBe(0);
    expect(destination.quantityOf(sword)).toBe(1);
    expect(destination.contents()[0].item).toBe(sword);
  });
});


// ===== from player-inventory.spec.js =====
describe("PlayerInventory", () => {
  it("is a reusable specialization of Inventory", () => {
    expect(new PlayerInventory() instanceof Inventory).toBe(true);
  });

  it("places an item in a chosen empty bag slot, leaving the ones before it empty", () => {
    const inventory = new PlayerInventory(4);
    const potion = new Consumable({ id: "potion", name: "Potion", maxStackSize: 5 });
    inventory.placeInSlot(2, potion, 3);

    expect(inventory.slots[0].empty).toBe(true);
    expect(inventory.slots[2].inspect().item).toBe(potion);
    expect(inventory.slots[2].inspect().quantity).toBe(3);
  });

  it("will not place into a missing or full slot, place twice, or put gold in the bag", () => {
    const inventory = new PlayerInventory(2);
    const sword = new MeleeWeapon({ id: "sword", name: "Sword" });
    inventory.placeInSlot(0, sword);

    expect(() => inventory.placeInSlot(2, new TestGear({ id: "hat", name: "Hat" }))).toThrowError(RangeError);
    expect(() => inventory.placeInSlot(-1, new TestGear({ id: "hat", name: "Hat" }))).toThrowError(RangeError);
    expect(() => inventory.placeInSlot(0, new TestGear({ id: "hat", name: "Hat" }))).toThrowError(RangeError);
    expect(() => inventory.placeInSlot(1, sword)).toThrowError(RangeError);
    expect(() => inventory.placeInSlot(1, new Gold(), 5)).toThrowError(TypeError);
    expect(inventory.slots[1].empty).toBe(true);
  });

  it("routes all incoming gold to one hidden slot", () => {
    const inventory = new PlayerInventory(1);
    inventory.add(new Gold(), 100);
    inventory.add(new Gold(), 50);

    expect(inventory.gold).toBe(150);
    expect(inventory.contents().length).toBe(0);
    expect(inventory.contents({ includeHidden: true })[0].hidden).toBe(true);
  });

  it("keeps gold out of the bag even when the bag is full", () => {
    const inventory = new PlayerInventory(1);
    inventory.add(new Consumable({ id: "potion", name: "Potion" }));
    inventory.add(new Gold(), 10);

    expect(inventory.goldQuantity).toBe(10);
    expect(inventory.slots[0].inspect().item instanceof Consumable).toBe(true);
  });

  it("equips a weapon from the bag, and takes back the one it replaces", () => {
    const inventory = new PlayerInventory(1);
    const frost = new PartyManager().member("frost");
    const old = frost.weapon;
    const spike = createWeapon("IceSpike");
    inventory.add(spike);

    inventory.equip(spike, frost);

    expect(frost.weapon).toBe(spike);
    expect(inventory.quantityOf(spike)).toBe(0);
    expect(inventory.contents()[0].item).toBe(old);
  });

  it("will not equip the wrong kind of weapon, a potion, or an item it does not hold", () => {
    const inventory = new PlayerInventory(2);
    const pyra = new PartyManager().member("pyra");
    const sword = createWeapon("IceSpike");
    const potion = new Consumable({ id: "potion", name: "Potion" });
    inventory.add(sword);
    inventory.add(potion);

    expect(() => inventory.equip(sword, pyra)).toThrowError(TypeError);
    expect(() => inventory.equip(potion, pyra)).toThrowError(TypeError);
    expect(() => inventory.equip(createWeapon("Freezer"), pyra)).toThrowError(RangeError);
    expect(inventory.quantityOf(sword)).toBe(1);
  });

  it("takes an artifact off into the bag, unless the bag is full, and never a weapon", () => {
    const inventory = new PlayerInventory(1);
    const pyra = new PartyManager().member("pyra");
    const relic = createCatalogItem("RelicBrush");
    inventory.add(relic);
    inventory.equip(relic, pyra);
    expect(inventory.unequip("weapon", pyra)).toBeNull();

    inventory.add(new Consumable({ id: "potion", name: "Potion" }));
    expect(inventory.unequip("brush", pyra)).toBeNull();
    expect(pyra.gear.brush).toBe(relic);
    inventory.remove("potion");
    expect(inventory.unequip("brush", pyra)).toBe(relic);
    expect(pyra.gear.brush).toBeNull();
    expect(inventory.quantityOf(relic)).toBe(1);
  });

  it("transfers gold to a generic inventory", () => {
    const player = new PlayerInventory();
    const chest = new Inventory(1);
    player.add(new Gold(), 30);

    expect(player.transferTo(chest, "gold", 12)).toBe(true);
    expect(player.gold).toBe(18);
    expect(chest.quantityOf("gold")).toBe(12);
  });

  it("automatically routes transferred gold into another player's hidden slot", () => {
    const first = new PlayerInventory();
    const second = new PlayerInventory();
    first.add(new Gold(), 30);

    expect(first.transferTo(second, Gold, 12)).toBe(true);
    expect(first.gold).toBe(18);
    expect(second.gold).toBe(12);
    expect(second.contents().length).toBe(0);
  });

  it("routes gold transferred from a generic inventory into the hidden slot", () => {
    const chest = new Inventory();
    const player = new PlayerInventory(0);
    chest.add(new Gold(), 25);

    expect(chest.transferTo(player, "gold", 10)).toBe(true);
    expect(chest.quantityOf("gold")).toBe(15);
    expect(player.gold).toBe(10);
    expect(player.contents().length).toBe(0);
  });

  it("preserves gold on a failed transfer", () => {
    const player = new PlayerInventory();
    const weaponOnly = new Inventory({ capacity: 1, acceptedType: Weapon });
    player.add(new Gold(), 30);

    expect(player.transferTo(weaponOnly, "gold", 12)).toBe(false);
    expect(player.gold).toBe(30);
    expect(weaponOnly.contents().length).toBe(0);
  });

  it("removes gold only from the hidden gold slot", () => {
    const player = new PlayerInventory(1);
    player.add(new Gold(), 20);
    const removed = player.remove("gold", 7);

    expect(removed.quantity).toBe(7);
    expect(player.gold).toBe(13);
    expect(player.contents().length).toBe(0);
  });

  it("consumes exactly one healing item and applies its real effect", () => {
    const inventory = new PlayerInventory(1);
    const potion = new Consumable({
      id: "potion",
      name: "Potion",
      maxStackSize: 5,
      healthRestore: 2
    });
    const target = { health: 1, maxHealth: 5 };
    inventory.add(potion, 3);

    expect(inventory.consume(potion, target)).toBe(true);
    expect(target.health).toBe(3);
    expect(inventory.quantityOf(potion)).toBe(2);
  });

  it("does not consume an item when its effect cannot be applied", () => {
    const inventory = new PlayerInventory(1);
    const potion = new Consumable({
      id: "potion",
      name: "Potion",
      healthRestore: 2
    });
    const target = { health: 5, maxHealth: 5 };
    inventory.add(potion, 2);

    expect(inventory.consume(potion, target)).toBe(false);
    expect(target.health).toBe(5);
    expect(inventory.quantityOf(potion)).toBe(2);
  });
});


// ===== from item-drop.spec.js =====
describe("ItemDrop", () => {
  it("stores a validated item stack at a world position", () => {
    const potion = new Consumable({ id: "potion", name: "Potion" });
    const drop = new ItemDrop(20, 30, potion, 3);

    expect(drop.item).toBe(potion);
    expect(drop.quantity).toBe(3);
    expect(drop.getBounds()).toEqual({
      x: 20,
      y: 30,
      w: ITEM_DROP_SIZE,
      h: ITEM_DROP_SIZE
    });
  });

  it("uses ItemStack validation for its item and quantity", () => {
    const weapon = new Weapon({ id: "wand", name: "Wand" });
    expect(() => new ItemDrop(0, 0, weapon, 2)).toThrow();
    expect(() => new ItemDrop(0, 0, {}, 1)).toThrow();
    expect(() => new ItemDrop(Infinity, 0, weapon)).toThrow();
  });

  it("advances a bounded floating animation offset", () => {
    const drop = new ItemDrop(0, 0, new Gold(), 5);
    expect(drop.age).toBe(0);
    expect(drop.bobOffset).toBe(0);

    for (let frame = 0; frame < 30; frame++) {
      drop.update();
      expect(Math.abs(drop.bobOffset)).toBeLessThanOrEqual(ITEM_DROP_BOB_HEIGHT);
    }
    expect(drop.age).toBe(30);
  });
});


// ===== from inventory-ui.spec.js =====
describe("Inventory controls and context actions", () => {
  function playingGame() {
    const game = newGameAtModel();
    game.selectModel("Tall");
    game.finishCustomization();
    return game;
  }

  it("uses the same state transition for the keyboard and HUD button controls", () => {
    const game = playingGame();
    expect(toggleInventoryFromControl(game)).toBe(true);
    expect(game.isInventory()).toBe(true);
    expect(toggleInventoryFromControl(game)).toBe(true);
    expect(game.isPlaying()).toBe(true);
    expect(inventoryHudButtonAt(
      INVENTORY_HUD_BUTTON.x + 1,
      INVENTORY_HUD_BUTTON.y + 1
    )).toBe(true);
  });

  it("reads the gameplay gold label directly from PlayerInventory", () => {
    const inventory = new PlayerInventory();
    expect(goldHudText(inventory)).toBe("Gold: 0");
    inventory.add(new Gold(), 12);
    expect(goldHudText(inventory)).toBe("Gold: 12");
    inventory.remove("gold", 5);
    expect(goldHudText(inventory)).toBe("Gold: 7");
  });

  it("equips by dragging onto the matching slot of the member shown", () => {
    const player = new Player(0, 0);
    const inventory = player.inventory;
    const member = player.party.member("frost");
    const spike = createWeapon("IceSpike");
    inventory.add(spike);
    const layout = inventoryUiLayout(inventory, member);
    const bag = layout.bagSlots[0];
    const weapon = layout.equipmentSlots.find((slot) => slot.equipmentName === "weapon");
    const drag = beginInventoryDrag(inventory, member, bag.x + 2, bag.y + 2);

    expect(finishInventoryDrag(inventory, member, drag, weapon.x + 2, weapon.y + 2)).toBe(true);
    expect(member.weapon).toBe(spike);
  });

  it("rejects dragging onto a slot the item does not fit, or a member who cannot use it", () => {
    const player = new Player(0, 0);
    const inventory = player.inventory;
    const pyra = player.party.member("pyra");
    inventory.add(createCatalogItem("RelicBrush"));
    inventory.add(createWeapon("IceSpike"));
    const layout = inventoryUiLayout(inventory, pyra);
    const trowel = layout.equipmentSlots.find((slot) => slot.equipmentName === "trowel");
    const weapon = layout.equipmentSlots.find((slot) => slot.equipmentName === "weapon");
    const relic = beginInventoryDrag(inventory, pyra, layout.bagSlots[0].x + 2, layout.bagSlots[0].y + 2);
    const sword = beginInventoryDrag(inventory, pyra, layout.bagSlots[1].x + 2, layout.bagSlots[1].y + 2);

    expect(finishInventoryDrag(inventory, pyra, relic, trowel.x + 2, trowel.y + 2)).toBe(false);
    expect(finishInventoryDrag(inventory, pyra, sword, weapon.x + 2, weapon.y + 2)).toBe(false);
    expect(inventory.contents().length).toBe(2);
  });

  it("offers and performs context actions for weapons", () => {
    const player = new Player(0, 0);
    const inventory = player.inventory;
    const member = player.party.member("pyra");
    const staff = createWeapon("Freezer");
    inventory.add(staff);
    const bag = inventoryUiLayout(inventory, member).bagSlots[0];
    const selection = inventorySelectionAt(inventory, member, bag.x + 2, bag.y + 2);

    expect(inventoryContextActions(inventory, player, selection, member).map((a) => a.id))
      .toEqual(["equip", "view"]);
    const info = performInventoryContextAction(inventory, player, selection, "view", member);
    expect(info.infoLines).toContain("Shots carry the user's element");
    expect(info.infoLines).toContain("Attack: Projectile");
    expect(performInventoryContextAction(inventory, player, selection, "equip", member).success)
      .toBe(true);
    expect(member.weapon).toBe(staff);
  });

  it("names who can use a weapon the member shown cannot", () => {
    const player = new Player(0, 0);
    const sword = createWeapon("IceSpike");
    player.inventory.add(sword);
    const selection = { sourceKind: "bag", item: sword };
    const equip = inventoryContextActions(player.inventory, player, selection)[0];
    expect(equip.enabled).toBe(false);
    expect(equip.label).toBe("Equip (Frost only)");
  });

  it("consumes one item through its context action and disables invalid use", () => {
    const inventory = new PlayerInventory(1);
    const target = new PartyManager().member("pyra");
    const player = { health: 1, maxHealth: 5 };
    const potion = new Consumable({
      id: "potion",
      name: "Potion",
      maxStackSize: 5,
      healthRestore: 4,
      description: "Bright red medicine."
    });
    inventory.add(potion, 2);
    const bag = inventoryUiLayout(inventory, target).bagSlots[0];
    const selection = inventorySelectionAt(inventory, target, bag.x + 2, bag.y + 2);

    expect(performInventoryContextAction(inventory, player, selection, "consume", target).success)
      .toBe(true);
    expect(player.health).toBe(5);
    expect(inventory.quantityOf(potion)).toBe(1);
    expect(inventoryContextActions(inventory, player, selection, target)[0].enabled).toBe(false);
    expect(performInventoryContextAction(inventory, player, selection, "consume", target).success)
      .toBe(false);
    expect(inventory.quantityOf(potion)).toBe(1);
  });
});
