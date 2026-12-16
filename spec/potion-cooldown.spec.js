describe("potion cooldown", () => {
  function hurtPlayer() {
    const player = new Player(0, 0);
    player.health = 1;
    player.inventory.add(createCatalogItem("HealthPotion"), 3);
    return player;
  }
  const wait = (player, frames) => {
    for (let i = 0; i < frames; i++) {
      player.update();
    }
  };

  it("refuses a second potion for 8 seconds, and keeps it in the bag", () => {
    const player = hurtPlayer();
    expect(useQuickSlot(player.inventory, player, 0)).toBe(true);
    expect(player.health).toBe(3);
    expect(player.potionCooldown).toBe(480);
    wait(player, 479);
    expect(useQuickSlot(player.inventory, player, 0)).toBe(false);
    expect(getQuickSlots(player.inventory)[0].quantity).toBe(2);
    wait(player, 1);
    expect(useQuickSlot(player.inventory, player, 0)).toBe(true);
    expect(player.health).toBe(5);
  });

  it("is shared by the party", () => {
    const player = hurtPlayer();
    useQuickSlot(player.inventory, player, 0);
    player.swapCharacter(1);
    player.health = 1;
    expect(useQuickSlot(player.inventory, player, 0)).toBe(false);
  });

  it("holds in the inventory's menu too, and says how long", () => {
    const player = hurtPlayer();
    useQuickSlot(player.inventory, player, 0);
    wait(player, 90);
    const selection = { item: getQuickSlots(player.inventory)[0].item };
    const consume = inventoryContextActions(player.inventory, player, selection, player.active)
      .find((action) => action.id === "consume");
    expect(consume).toEqual({ id: "consume", label: "Consume (7s)", enabled: false });
    expect(performInventoryContextAction(player.inventory, player, selection, "consume").success)
      .toBe(false);
  });

  it("does not start for a potion that would do nothing", () => {
    const player = hurtPlayer();
    player.health = player.maxHealth;
    useQuickSlot(player.inventory, player, 0);
    expect(player.potionCooldown).toBe(0);
  });
});
