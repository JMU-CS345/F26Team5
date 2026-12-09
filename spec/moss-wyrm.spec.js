// The Moss Wyrm, the second mini-boss of the first dungeon (issue #17), and the movers that dash
// and shoot, which it is built from. Shared helpers live in helpers.js.

describe("a dash mover that also shoots", function () {
  let room;
  let player;

  // Weaves above half health and lunges (hop) below it, firing a three-way spread either way.
  function dasher() {
    const attack = { kind: "shoot", cooldown: 40, damage: 1, speed: 2, count: 3, spread: 20, windup: 10,
      recover: 4, color: [1, 2, 3] };
    const enemy = createEnemy("Skeleton", 100, 180);
    enemy.type = {
      ...ENEMY_TYPES.Skeleton,
      length: 32,
      width: 32,
      speed: 1,
      detectionRange: 400,
      move: "erratic",
      hopRest: 20,
      hopFrames: 10,
      hopSpeed: 3,
      noKnockback: true,
      attack,
      phases: [{ below: 0.5, move: "hop", attack }]
    };
    enemy.length = 32; // the instance copies these from the type when it is made
    enemy.width = 32;
    enemy.speed = 1;
    enemy.detectionRange = 400;
    enemy.health = enemy.maxHealth * 0.4; // into the lunging phase
    return enemy;
  }

  beforeEach(function () {
    room = new NormalRoom(0, 0, 640, 400);
    player = new Player(400, 190);
  });

  it("still fires the shot it wound up, instead of dashing over the windup", function () {
    const enemy = dasher();
    let shots = 0;
    for (let frame = 0; frame < 300; frame++) {
      enemy.update(player, room);
      shots += enemy.tryAttack(player, room).length;
    }
    expect(shots).toBeGreaterThanOrEqual(3);
    expect(shots % 3).toBe(0); // every volley is whole
  });

  it("does not start a shot in the middle of a dash", function () {
    const enemy = dasher();
    enemy.attackTimer = 0;
    enemy.setState("hop", 5);
    expect(enemy.tryAttack(player, room)).toEqual([]);
    expect(enemy.state).toBe("hop");
  });

  it("stands still while it winds up a shot", function () {
    const enemy = dasher();
    enemy.setState("windup", 6);
    enemy.memory.aimDir = new p5.Vector(1, 0);
    const before = enemy.pos.copy();
    enemy.update(player, room);
    expect(enemy.pos.x).toBe(before.x);
    expect(enemy.state).toBe("windup");
  });

  it("is checked by the validator when only a phase uses the hop", function () {
    const types = { Test: dasher().type };
    types.Test = { ...types.Test, color: [1, 2, 3], boss: false };
    delete types.Test.hopSpeed;
    expect(validateEnemyTypes(types).some((p) => p.includes("hopSpeed"))).toBe(true);
    types.Test.hopSpeed = 3;
    expect(validateEnemyTypes(types)).toEqual([]);
  });
});

describe("Moss Wyrm", function () {
  let room;
  let player;
  let wyrm;

  beforeEach(function () {
    room = new NormalRoom(0, 0, 640, 400);
    player = new Player(400, 190);
    wyrm = createEnemy("MossWyrm", 100, 180);
  });

  it("has valid type and art tables and is a flying, unshovable boss with boss loot", function () {
    expect(validateEnemyTypes()).toEqual([]);
    expect(validateEnemyArt()).toEqual([]);
    expect(wyrm.type.boss).toBe(true);
    expect(wyrm.type.flies).toBe(true);
    expect(wyrm.type.noKnockback).toBe(true);
    expect(wyrm.type.lootTable).toBe("boss");
  });

  it("weaves above half health and spits a three-way spread", function () {
    expect(wyrm.getMoveName()).toBe("erratic");
    wyrm.attackTimer = 0;
    placePlayerRightOf(wyrm, player, 150);
    const shots = tryAttackThroughWindup(wyrm, player, room);
    expect(shots.length).toBe(3);
  });

  it("lunges below half health and alternates three and five shots", function () {
    wyrm.health = wyrm.maxHealth * 0.4;
    expect(wyrm.getMoveName()).toBe("hop");
    placePlayerRightOf(wyrm, player, 150);
    const counts = [];
    for (let i = 0; i < 2; i++) {
      wyrm.attackTimer = 0;
      wyrm.setState("idle", 0);
      counts.push(tryAttackThroughWindup(wyrm, player, room).length);
    }
    expect(counts).toEqual([3, 5]);
  });

  it("enrages into a lunge that really moves it toward the player", function () {
    wyrm.health = wyrm.maxHealth * 0.4;
    placePlayerRightOf(wyrm, player, 200);
    const startX = wyrm.pos.x;
    wyrm.update(player, room);
    expect(wyrm.state).toBe("hop");
    expect(wyrm.pos.x - startX).toBeCloseTo(wyrm.type.hopSpeed, 5);
  });

  it("fires shots in the enraged phase without losing a windup", function () {
    wyrm.health = wyrm.maxHealth * 0.4;
    let shots = 0;
    for (let frame = 0; frame < 400; frame++) {
      wyrm.update(player, room);
      shots += wyrm.tryAttack(player, room).length;
    }
    expect(shots).toBeGreaterThanOrEqual(8);
  });

  it("flies over a pit and does not fall", function () {
    room.setTile(10, 5, TILE.PIT);
    const over = createEnemy("MossWyrm", 150, 70);
    over.update(player, room);
    expect(over.isDead()).toBe(false);
    expect(over.fell).toBe(false);
  });
});

describe("Moss Wyrm room in the first dungeon", function () {
  const idle = { move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) };
  const wyrmRooms = (dungeon) => dungeon.rooms.filter((r) => r.role === "boss"
    && r.template.name === "boss-wyrm");

  // A first dungeon built from a seed. Boss rooms come with their enemies once entered.
  function dungeonWithWyrm() {
    for (let seed = 1; seed < 200; seed++) {
      const dungeon = generateDungeonFor(0, { seed, screenX: 320, screenY: 160 });
      if (wyrmRooms(dungeon).length > 0) {
        return dungeon;
      }
    }
    return null;
  }

  it("is a valid boss room with one Moss Wyrm and a door to the next area", function () {
    const template = ROOM_TEMPLATES.find((t) => t.name === "boss-wyrm");
    expect(template.role).toBe("boss");
    expect(validateRoomTemplates(ROOM_TEMPLATES)).toEqual([]);
    const parsed = parseRoomTemplate(template);
    expect(parsed.spawns.filter((e) => e.type === "MossWyrm").length).toBe(1);
    expect(parsed.onwardDoor).not.toBeNull();
  });

  it("is in the first dungeon's rooms and in no other dungeon's", function () {
    expect(DUNGEON_DEFINITIONS[0].rooms).toContain("boss-wyrm");
    expect(DUNGEON_DEFINITIONS[1].rooms).not.toContain("boss-wyrm");
    expect(DUNGEON_DEFINITIONS[2].rooms).not.toContain("boss-wyrm");
    expect(validateDungeonDefinitions()).toEqual([]);
  });

  it("gives the first dungeon a Moss Wyrm room in some runs and a Demon Knight room in others", function () {
    let wyrm = 0;
    let knight = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const dungeon = generateDungeonFor(0, { seed, screenX: 320, screenY: 160 });
      if (wyrmRooms(dungeon).length > 0) {
        wyrm++;
      } else {
        knight++;
      }
    }
    expect(wyrm).toBeGreaterThan(0);
    expect(knight).toBeGreaterThan(0);
  });

  it("never puts the Moss Wyrm in the second or third dungeon", function () {
    for (let seed = 1; seed <= 15; seed++) {
      for (const stage of [1, 2]) {
        const dungeon = generateDungeonFor(stage, { seed, screenX: 320, screenY: 160 });
        expect(wyrmRooms(dungeon).length).toBe(0);
      }
    }
  });

  it("spawns the Wyrm on entering, shuts the doors, and opens them with boss loot when it dies", function () {
    const dungeon = dungeonWithWyrm();
    expect(dungeon).not.toBeNull();
    const bossRoom = wyrmRooms(dungeon)[0];
    const run = new Run(dungeon, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance());
    run.enterRoom(bossRoom);
    run.placePlayer(bossRoom.getPlayerSpawn());
    const wyrm = bossRoom.enemies.find((e) => e.typeName === "MossWyrm");
    expect(wyrm).toBeDefined(); // enemyDensity never thins a boss
    const doorTile = bossRoom.onwardDoor.tiles[0];
    expect(bossRoom.getTile(doorTile.col, doorTile.row)).toBe(TILE.DOOR_CLOSED);
    expect(bossRoom.cleared).toBe(false);

    wyrm.health = 0;
    run.update(idle);
    expect(bossRoom.bossDefeated).toBe(true);
    expect(bossRoom.cleared).toBe(true);
    expect(bossRoom.onwardDoor.tiles.every((t) => bossRoom.getTile(t.col, t.row) === TILE.DOOR_OPEN)).toBe(true);
    expect(bossRoom.items.length).toBeGreaterThan(0); // the boss loot roll
  });

  it("is not called a boss room with no boss by the editor", function () {
    const rows = Array.from({ length: 12 }, (_, r) =>
      r === 0 || r === 11 ? "#".repeat(12) : "#" + ".".repeat(10) + "#");
    rows[6] = "#" + ".".repeat(5) + "V" + ".".repeat(4) + "#";
    expect(roomTips({ name: "t", role: "boss", rows })).toEqual([]);
  });
});
