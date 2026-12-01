describe("Run stats", function () {
  const none = () => new p5.Vector(0, 0);
  let dungeon;
  let run;
  const frame = () => run.update({ move: none(), fire: none() });

  beforeEach(function () {
    dungeon = generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 });
    run = new Run(dungeon, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance());
  });

  it("starts a new run at nothing", function () {
    expect(run.stats).toEqual({ roomsCleared: 0, kills: 0, bestItem: null });
    frame(); // the start room has no enemies, so it does not count as cleared
    expect(run.stats.roomsCleared).toBe(0);
  });

  it("counts kills, and a room once its last enemy dies", function () {
    const room = dungeon.rooms.find((r) => r.role === "normal" && r.template.spawns.length > 1);
    run.enterRoom(room);
    const enemies = room.enemies.slice();
    enemies[0].health = 0;
    frame();
    expect(run.stats.kills).toBe(1);
    expect(run.stats.roomsCleared).toBe(0);
    for (const e of enemies) {
      e.health = 0;
    }
    frame();
    frame();
    expect(run.stats.kills).toBe(enemies.length);
    expect(run.stats.roomsCleared).toBe(1);
  });

  it("keeps the best item picked up, and ignores money", function () {
    const robe = new ChestArmor({ id: "robe", name: "Robe", defense: 1 });
    const center = run.player.getCenter();
    run.room.items = [new ItemDrop(center.x - 4, center.y - 4, robe)];
    frame();
    expect(run.stats.bestItem).toBe(robe);
    recordFoundItem(run.stats, new Gold());
    recordFoundItem(run.stats, new Consumable({ id: "p", name: "Potion" }));
    expect(run.stats.bestItem).toBe(robe);
    const rare = new MeleeWeapon({ id: "w", name: "Rare", damage: 1 });
    rare.rarity = "rare";
    recordFoundItem(run.stats, rare);
    recordFoundItem(run.stats, new MeleeWeapon({ id: "x", name: "Plain", damage: 99 }));
    expect(run.stats.bestItem).toBe(rare);
  });
});
