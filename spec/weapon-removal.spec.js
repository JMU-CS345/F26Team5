describe("Taking weapons away and a full bag", function () {
  let player;
  beforeEach(function () {
    player = swordPlayer(100, 100);
  });

  it("drops a sword charge when the sword is changed", function () {
    player.swordCharge = 10;
    player.slashFrames = 3;
    player.active.equip(createWeapon("IceSpike"));
    player.move(new p5.Vector(0, 0), null);
    expect(player.isCharging()).toBe(false);
    expect(player.isSlashing()).toBe(false);
  });

  it("holds 16 stacks and still swaps weapons when full", function () {
    for (let i = 0; i < PLAYER_BAG_SIZE; i++) {
      player.inventory.add(createWeapon("IceSpike"));
    }
    expect(player.inventory.canAdd(createWeapon("IceSpike"))).toBe(false);
    const old = player.getMeleeWeapon();
    const found = player.inventory.findById("ice-spike")[0].item;
    player.inventory.equip(found, player.active);
    expect(player.getMeleeWeapon()).toBe(found);
    expect(player.inventory.quantityOf(old)).toBe(1);
  });
});
