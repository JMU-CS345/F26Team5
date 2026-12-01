describe("Taking weapons away and a full bag", function () {
  let player;
  beforeEach(function () {
    player = new Player(100, 100, "Fire");
  });

  it("drops a sword charge when the sword is removed", function () {
    player.swordCharge = 10;
    player.slashFrames = 3;
    player.inventory.removeEquipped("melee");
    player.move(new p5.Vector(0, 0), null);
    expect(player.isCharging()).toBe(false);
    expect(player.isSlashing()).toBe(false);
  });

  it("holds 16 stacks and still swaps weapons when full", function () {
    for (let i = 0; i < PLAYER_BAG_SIZE; i++) {
      player.inventory.add(createWeapon("Freezer"));
    }
    expect(player.inventory.canAdd(createWeapon("Freezer"))).toBe(false);
    const old = player.getRangedWeapon();
    const found = createWeapon("Dreamcatcher");
    expect(player.inventory.replaceEquipped(found)).toBe(old);
    expect(player.getRangedWeapon()).toBe(found);
  });
});
