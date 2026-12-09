// Weapons picked up by choice: the compare card's numbers and the swap.

describe("Compare and swap", function () {
  let player;
  let room;
  let spear;

  beforeEach(function () {
    player = new Player(100, 100, "Fire");
    room = new NormalRoom(0, 0, 640, 400);
    spear = makeGeneratedWeapon(createRng(1), WEAPON_BASES[2], RARITIES[0]);
    room.items = [makeChoiceDrop(100, 100, spear)];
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
    // damage, recovery, reach, and damage a second (4 damage over 5 more frames still beats 3)
    expect(compareWeapons(candidate, sword).map((row) => row.change)).toEqual([1, -1, 0, 1]);
    expect(compareWeapons(candidate, null).every((row) => row.change === 1)).toBe(true);
  });

  it("treats range 0 as the longest", function () {
    const wand = createWeapon("Fireballer");
    const short = createWeapon("Fireballer");
    short.range = 100;
    expect(compareWeapons(short, wand)[3].change).toBe(-1);
  });

  describe("damage as the player would deal it", function () {
    it("compares what each weapon does in the player's hands, not its raw number", function () {
      // A Fire mage's Fireballer is boosted by class and stats; a weapon with no element is not.
      const fireballer = player.getRangedWeapon();
      const plain = createWeapon("Fireballer");
      plain.element = null;
      plain.damage = fireballer.damage + 1; // looks better on paper
      expect(compareWeapons(plain, fireballer)[0].change).toBe(1);
      expect(compareWeapons(plain, fireballer, player)[0].change).toBe(-1);
      expect(compareWeapons(plain, fireballer, player)[0].value).toBe(plain.damage);
      expect(compareWeapons(fireballer, fireballer, player)[0].value)
        .toBe(player.getDamage(fireballer.damage, fireballer.element));
    });

    it("adds damage a second, which counts shots and the time between them", function () {
      const base = createWeapon("Fireballer");
      const volley = createWeapon("Fireballer");
      volley.count = 3;
      const rows = compareWeapons(volley, base, player);
      const last = rows[rows.length - 1];
      expect(last.label).toBe("Damage/sec");
      expect(last.change).toBe(1);
      expect(last.value).toBeCloseTo(3 * rows[0].value / volley.cooldown * 60, 6);
    });

    it("falls back to the weapon's own damage for a player that cannot work it out", function () {
      const weapon = createWeapon("Fireballer");
      expect(weaponDamageFor(null, weapon)).toBe(weapon.damage);
      expect(weaponDamageFor({ health: 3 }, weapon)).toBe(weapon.damage);
    });
  });

  describe("formatStat", function () {
    it("never shows floating point noise", function () {
      expect(formatStat(4.4799999999999995)).toBe("4.5");
      expect(formatStat(3.2199999999999998)).toBe("3.2");
      expect(formatStat(4)).toBe("4");
      expect(formatStat(Infinity)).toBe("No limit");
    });

    it("is what the item info shows for a weapon", function () {
      const noisy = createWeapon("Fireballer");
      noisy.damage = 4.4799999999999995;
      expect(inventoryItemInformation(noisy)).toContain("Damage: 4.5");
    });
  });

  describe("the item info for a weapon", function () {
    it("shows the damage the player would deal, with the base beside it", function () {
      const fireballer = player.getRangedWeapon();
      const dealt = formatStat(player.getDamage(fireballer.damage, fireballer.element));
      expect(dealt).not.toBe(formatStat(fireballer.damage)); // training makes the number differ
      const lines = inventoryItemInformation(fireballer, player);
      expect(lines).toContain("Damage: " + dealt + " (base " + formatStat(fireballer.damage) + ")");
      expect(lines.some((line) => line.startsWith("Damage/sec: "))).toBe(true);
    });

    it("leaves out the brackets when the player changes nothing", function () {
      const plain = createWeapon("Fireballer");
      plain.element = null;
      expect(inventoryItemInformation(plain, player)).toContain("Damage: " + formatStat(plain.damage));
    });

    it("shows only the base damage without a player", function () {
      const lines = inventoryItemInformation(createWeapon("Fireballer"));
      expect(lines.some((line) => line.startsWith("Damage/sec"))).toBe(false);
    });
  });

  it("equips the new weapon and leaves the old one on the floor", function () {
    const old = player.getMeleeWeapon();
    swapEquipment(player, room, room.items[0]);
    expect(player.getMeleeWeapon()).toBe(spear);
    expect(player.inventory.quantityOf(old)).toBe(0);
    expect(room.items.length).toBe(1);
    expect(room.items[0].item).toBe(old);
    expect(room.items[0].collectible).toBe(false);
  });

  it("leaves nothing when the slot was empty", function () {
    player.inventory.removeEquipped("melee");
    swapEquipment(player, room, room.items[0]);
    expect(room.items).toEqual([]);
  });

  it("drops a generated weapon from the inventory as a choice drop", function () {
    swapEquipment(player, room, room.items[0]);
    const slot = { kind: "equipment", equipmentName: "melee", item: spear, quantity: 1 };
    expect(dropInventorySlot(player.inventory, player, room, slot).collectible).toBe(false);
  });
});
