describe("UIManager", () => {
  let ui;

  beforeEach(() => {
    ui = new UIManager();
  });

  it("opens on a tab and member, and forgets the hovered slot on closing", () => {
    expect(ui.isOpen).toBe(false);
    ui.open("system", 1);
    expect([ui.isOpen, ui.tab, ui.member]).toEqual([true, "system", 1]);
    ui.hover(3);
    ui.close();
    expect([ui.isOpen, ui.hovered]).toEqual([false, -1]);
  });

  it("wraps through the tabs and refuses an unknown one", () => {
    ui.moveTab(-1);
    expect(ui.tab).toBe("system");
    ui.moveTab(1);
    expect(ui.tab).toBe("inventory");
    expect(ui.setTab("skills")).toBe(false);
    expect(ui.tab).toBe("inventory");
  });

  it("keeps the cursor between openings", () => {
    ui.cursor = 7;
    ui.open();
    ui.close();
    ui.open();
    expect(ui.cursor).toBe(7);
  });

  it("changes tab with Q and E anywhere, and arrows or numbers away from the inventory", () => {
    expect(getMenuTabAction(81, "inventory")).toEqual({ type: "step", step: -1 });
    expect(getMenuTabAction(69, "inventory")).toEqual({ type: "step", step: 1 });
    expect(getMenuTabAction(37, "inventory")).toBeNull();
    expect(getMenuTabAction(50, "inventory")).toBeNull(); // 2 picks a member there
    expect(getMenuTabAction(39, "map")).toEqual({ type: "step", step: 1 });
    expect(getMenuTabAction(52, "party")).toEqual({ type: "tab", id: "system" });
    expect(getMenuTabAction(53, "party")).toBeNull();
  });

  it("finds the tab header under the mouse", () => {
    for (const header of menuTabRects()) {
      expect(menuTabAt(header.x + 5, header.y + 5)).toBe(header.id);
    }
    expect(menuTabAt(0, 0)).toBeNull();
  });
});

describe("Hotbar", () => {
  let player;
  const potion = (id = "health-potion") => new Consumable(
    { id, name: id, maxStackSize: 5, healthRestore: 2 });

  beforeEach(() => {
    player = new Player(0, 0);
  });

  it("does not bring a wiped party back with a potion from a quick slot", () => {
    const inventory = new PlayerInventory(PLAYER_BAG_SIZE);
    inventory.add(potion(), 2);
    player.party.members.forEach((member) => { member.health = 0; });

    expect(useQuickSlot(inventory, player, 0)).toBe(false);
    expect(player.isDead()).toBe(true);
    expect(getQuickSlots(inventory)[0].quantity).toBe(2);
  });

  it("counts each kind of consumable once, in bag order", () => {
    player.inventory.add(createCatalogItem("RelicBrush"));
    player.inventory.add(potion(), 5);
    player.inventory.add(potion("normal-potion"));
    player.inventory.add(potion(), 2);

    const slots = getQuickSlots(player.inventory);

    expect(slots.map((slot) => slot && [slot.item.id, slot.quantity]))
      .toEqual([["health-potion", 7], ["normal-potion", 1], null]);
  });

  it("uses a quick slot on the one out, and keeps the item when it would do nothing", () => {
    player.inventory.add(potion(), 2);
    expect(useQuickSlot(player.inventory, player, 0)).toBe(false); // full health
    player.health -= 3;
    const hurt = player.health;

    expect(useQuickSlot(player.inventory, player, 0)).toBe(true);
    expect(player.health).toBe(hurt + 2);
    expect(player.inventory.quantityOf("health-potion")).toBe(1);
    expect(useQuickSlot(player.inventory, player, 2)).toBe(false);
  });

  it("knows when something on screen is behind the bottom HUD", () => {
    expect(isUnderHud({ x: 624, y: 660, w: 32, h: 32 })).toBe(true); // over the strip and health bar
    expect(isUnderHud({ x: 1200, y: 640, w: 32, h: 32 })).toBe(true); // behind the burst button
    expect(isUnderHud({ x: 624, y: 340, w: 32, h: 32 })).toBe(false);
    expect(isUnderHud({ x: 40, y: 660, w: 32, h: 32 })).toBe(false);
  });

  it("answers clicks on the quick slots only", () => {
    const strip = hudStripBoxes();
    const middle = (box) => [box.x + box.w / 2, box.y + box.h / 2];

    expect(hotbarActionAt(...middle(strip.quick[1]))).toEqual({ type: "quick", index: 1 });
    expect(hotbarActionAt(...middle(strip.weapon))).toBeNull();
    expect(hotbarActionAt(0, 0)).toBeNull();
  });
});

describe("Clicks behind a trading screen", () => {
  it("are blocked while the debug menu or a shop or lessons screen takes input", () => {
    expect(areClicksBlocked(true, false, false)).toBe(true);
    expect(areClicksBlocked(false, true, false)).toBe(true);
    expect(areClicksBlocked(false, false, false)).toBe(false);
  });

  it("reach the game menu that switching away opens over a shop", () => {
    expect(areClicksBlocked(false, true, true)).toBe(false);
  });
});

describe("Menu summaries", () => {
  it("splits a member's stats into base, levels, relics and buffs that add up", () => {
    const player = new Player(0, 0);
    const member = player.active;
    member.profile.statLevels.atk = 2;
    member.equip(new ArtifactItem({ slot: "trowel", level: 0, main: "atk", subs: [] }));

    const rows = getStatBreakdown(member);
    const atk = rows.find((row) => row.stat === "atk");

    expect([atk.base, atk.levels, atk.relics, atk.buffs]).toEqual([member.base.atk, 2, 1, 0]);
    rows.forEach((row) => expect(row.base + row.levels + row.relics + row.buffs)
      .toBeCloseTo(row.total));
  });

  it("lists only the boosts that are running", () => {
    const player = new Player(0, 0);
    expect(getBuffLines(player)).toEqual([]);
    player.party.buffs.grantPhysical();
    expect(getBuffLines(player).length).toBe(1);
  });

  it("puts level and set progress in a relic's tooltip", () => {
    const player = new Player(0, 0);
    const relic = new ArtifactItem(
      { slot: "trowel", level: 2, main: "atk", subs: [{ stat: "hp", value: 0.5 }] });
    player.active.equip(relic);

    const lines = inventoryTooltipLines(relic, player, player.active);

    expect(lines).toContain("Level +2 of " + ARTIFACT_MAX_LEVEL);
    expect(lines).toContain("Main: ATK +" + formatStat(getMainStatValue(relic.artifact)));
    expect(lines).toContain("  HP +0.5");
    expect(lines).toContain(player.active.name + " wears 1/4 of the set");
  });
});
