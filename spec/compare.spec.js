// Weapons picked up by choice: the compare card's numbers and the swap.

describe("Compare and swap", function () {
  let player;
  let room;
  let spear;

  beforeEach(function () {
    player = new Player(100, 100, "Fire");
    room = new NormalRoom(0, 0, 640, 400);
    spear = makeGeneratedWeapon(createRng(1), WEAPON_BASES[2], RARITIES[0]);
    room.items = [makeWeaponDrop(100, 100, spear)];
  });

  it("is not picked up by walking over it", function () {
    expect(pickupItemDrops(player, room)).toEqual([]);
    expect(findChoiceDrop(player, room)).toBe(room.items[0]);
    player.pos.set(300, 300);
    expect(findChoiceDrop(player, room)).toBeNull();
  });

  it("marks each stat better, worse or the same", function () {
    const sword = player.getMeleeWeapon();
    const candidate = createWeapon("DefaultSword");
    candidate.damage = sword.damage + 1;
    candidate.swing = { ...sword.swing, recover: sword.swing.recover + 5 };
    expect(compareWeapons(candidate, sword).map((row) => row.change)).toEqual([1, -1, 0]);
    expect(compareWeapons(candidate, null).every((row) => row.change === 1)).toBe(true);
  });

  it("treats range 0 as the longest", function () {
    const wand = createWeapon("Fireballer");
    const short = createWeapon("Fireballer");
    short.range = 100;
    expect(compareWeapons(short, wand)[3].change).toBe(-1);
  });

  it("equips the new weapon and leaves the old one on the floor", function () {
    const old = player.getMeleeWeapon();
    swapWeapon(player, room, room.items[0]);
    expect(player.getMeleeWeapon()).toBe(spear);
    expect(player.inventory.quantityOf(old)).toBe(0);
    expect(room.items.length).toBe(1);
    expect(room.items[0].item).toBe(old);
    expect(room.items[0].collectible).toBe(false);
  });

  it("leaves nothing when the slot was empty", function () {
    player.inventory.removeEquipped("melee");
    swapWeapon(player, room, room.items[0]);
    expect(room.items).toEqual([]);
  });

  it("drops a generated weapon from the inventory as a choice drop", function () {
    swapWeapon(player, room, room.items[0]);
    const slot = { kind: "equipment", equipmentName: "melee", item: spear, quantity: 1 };
    expect(dropInventorySlot(player.inventory, player, room, slot).collectible).toBe(false);
  });
});
