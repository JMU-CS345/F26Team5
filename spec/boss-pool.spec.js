// Specs for the boss pools: every dungeon ends in one boss rolled from its own pool, and nothing
// else in a dungeon is a boss. Each dungeon's bossPool is in dungeon-definitions.js.
describe("Dungeon boss pools", () => {
  const bossTypesIn = (room) => room.template.spawns.filter((s) => ENEMY_TYPES[s.type].boss).map((s) => s.type);

  it("gives every dungeon a valid pool of two or more bosses", () => {
    expect(validateDungeonDefinitions()).toEqual([]);
    DUNGEON_DEFINITIONS.forEach((d) => expect(d.bossPool.length).toBeGreaterThan(1));
  });

  it("refuses a dungeon without a pool, and a boss room that no pool entry uses", () => {
    const { bossPool, ...noPool } = DUNGEON_DEFINITIONS[0];
    expect(validateDungeonDefinitions([noPool]).join()).toContain("needs a bossPool");
    const unused = { ...DUNGEON_DEFINITIONS[0], rooms: [...DUNGEON_DEFINITIONS[0].rooms, "boss-demon"] };
    expect(validateDungeonDefinitions([unused]).join()).toContain("boss-demon is in rooms but in no bossPool entry");
  });

  it("has no miniboss rooms or loot tables left", () => {
    expect(LOOT_TABLES.miniboss).toBeUndefined();
    ROOM_TEMPLATES.forEach((t) => expect(t.miniboss).toBeUndefined());
    expect(Object.values(ENEMY_TYPES).some((t) => t.lootTable === "miniboss")).toBe(false);
    generateDungeonFor(1, { seed: 3 }).rooms.forEach((r) => expect(r.role).not.toBe("miniboss"));
  });

  DUNGEON_DEFINITIONS.forEach((definition, stage) => {
    describe(definition.name, () => {
      it("ends in exactly one boss room, whose boss is from its pool, and has no other boss room", () => {
        const seen = new Set();
        for (let seed = 1; seed <= 60; seed++) {
          const dungeon = generateDungeonFor(stage, { seed });
          const bossRooms = dungeon.rooms.filter((r) => r.role === "boss");
          expect(bossRooms).toEqual([dungeon.boss]);
          expect(dungeon.rooms.filter((r) => r.template.role === "boss").length).toBe(1);
          const types = bossTypesIn(dungeon.boss);
          expect(types.length).toBe(1);
          expect(definition.bossPool.map((e) => e.type)).toContain(types[0]);
          expect(dungeon.boss.onwardDoor).not.toBe(null);
          seen.add(types[0]);
        }
        expect([...seen].sort()).toEqual(definition.bossPool.map((e) => e.type).sort());
      });

      it("makes the same boss for the same seed", () => {
        expect(generateDungeonFor(stage, { seed: 11 }).boss.template.name)
          .toBe(generateDungeonFor(stage, { seed: 11 }).boss.template.name);
      });

      it("can use every room listed for a boss in its pool", () => {
        const rooms = new Set();
        for (let seed = 1; seed <= 200; seed++) rooms.add(generateDungeonFor(stage, { seed }).boss.template.name);
        definition.bossPool.forEach((e) => e.rooms.forEach((name) => expect(rooms.has(name)).toBe(true)));
      });
    });
  });
});
