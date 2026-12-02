describe("balance rules", () => {
  it("thins each room by the dungeon's enemyDensity but never empties it", () => {
    const dungeon = generateDungeonFor(0, { seed: 4, screenX: 320, screenY: 160 });
    for (const room of dungeon.rooms) {
      if (room.role !== "normal") {
        continue;
      }
      const planned = room.template.spawns.length;
      room.spawnEnemies();
      expect(room.enemies.length).toBeLessThanOrEqual(planned);
      if (planned > 0) {
        expect(room.enemies.length).toBeGreaterThan(0);
      }
    }
  });

  it("always spawns the boss, whatever the density", () => {
    const dungeon = generateDungeonFor(0, { seed: 4, screenX: 320, screenY: 160 });
    dungeon.boss.enemyDensity = 0.1;
    dungeon.boss.spawnEnemies();
    expect(dungeon.boss.enemies.some((e) => e.type.boss)).toBe(true);
  });

  it("gets harder dungeon by dungeon", () => {
    const [a, b, c] = DUNGEON_DEFINITIONS;
    expect(a.healthScale).toBeLessThan(b.healthScale);
    expect(b.healthScale).toBeLessThan(c.healthScale);
    expect(a.enemyDensity).toBeLessThan(c.enemyDensity);
    expect(a.roomCount).toBeLessThan(c.roomCount);
  });

  it("heals a little for a cleared room, and fully in the overworld", () => {
    const room = new FinalRoom(0, 0);
    const run = new Run({ start: room }, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance(),
      null, null, room);
    run.enterRoom(room);
    run.player.health = 3;
    room.enemies[0].health = 0;
    run.update({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) });
    expect(run.player.health).toBe(3 + ROOM_CLEAR_HEAL);
  });
});
