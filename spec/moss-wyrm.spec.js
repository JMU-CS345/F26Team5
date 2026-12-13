// The Moss Wyrm, the second mini-boss of the first dungeon (issue #17), and the movers that dash
// and shoot, which it was first built from. Shared helpers live in helpers.js.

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

  it("hunts like a serpent in both phases and never shoots", function () {
    expect(wyrm.getMoveName()).toBe("serpent");
    expect(wyrm.getAttack()).toBeNull();
    wyrm.health = wyrm.maxHealth * 0.4;
    expect(wyrm.getMoveName()).toBe("serpent");
    expect(wyrm.getAttack()).toBeNull();
    let shots = 0;
    for (let frame = 0; frame < 600; frame++) {
      wyrm.update(player, room);
      shots += wyrm.tryAttack(player, room).length;
    }
    expect(shots).toBe(0);
  });

  it("is quicker than the first Moss Wyrm was, quicker still once enraged, and quicker on a pass", function () {
    expect(wyrm.type.speed).toBeGreaterThan(1.1); // the first one's weave
    expect(wyrm.type.phases[0].speed).toBeGreaterThan(wyrm.type.speed);
    expect(wyrm.type.serpentBoost).toBeGreaterThan(1);
  });

  it("passes through walls and may leave the room", function () {
    expect(wyrm.type.passesWalls).toBe(true);
    wyrm.pos.x = 5; // inside the left wall tile
    moveWithCollision(wyrm, -50, 0, room);
    expect(wyrm.pos.x).toBe(-45);
  });

  it("curves toward the player a little each frame instead of turning on the spot", function () {
    placePlayerRightOf(wyrm, player, 200);
    wyrm.update(player, room); // sets its heading straight at the player
    wyrm.memory.serpent.heading = Math.PI / 2; // now flying straight down
    const before = wyrm.memory.serpent.heading;
    wyrm.update(player, room);
    const turned = Math.abs(wyrm.memory.serpent.heading - before);
    expect(turned).toBeGreaterThan(0);
    expect(turned).toBeLessThanOrEqual(wyrm.type.serpentTurn + 0.03);
  });

  it("sweeps off the edge of the map on its passes", function () {
    player.pos.x = 560;
    player.pos.y = 190;
    let leftTheRoom = false;
    for (let frame = 0; frame < 1500 && !leftTheRoom; frame++) {
      wyrm.update(player, room);
      const c = wyrm.getCenter();
      leftTheRoom = c.x < 0 || c.x > 640 || c.y < 0 || c.y > 400;
    }
    expect(leftTheRoom).toBe(true);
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

  it("shows green on the dungeon map, where other boss rooms are red", function () {
    const dungeon = dungeonWithWyrm();
    const wyrmRoom = wyrmRooms(dungeon)[0];
    const elsewhere = dungeon.rooms.find((r) => r !== wyrmRoom);
    expect(minimapRoomColor(wyrmRoom, elsewhere)).toEqual(ROOM_TEMPLATES.find((t) => t.name === "boss-wyrm").mapColor);
    const [r, g, b] = minimapRoomColor(wyrmRoom, elsewhere);
    expect(g).toBeGreaterThan(r);
    expect(g).toBeGreaterThan(b);
    expect(minimapRoomColor(wyrmRoom, wyrmRoom)).toEqual([255, 255, 255]); // the room you are in
  });

  it("leaves the Demon Knight's boss room red on the map", function () {
    const knight = ROOM_TEMPLATES.find((t) => t.role === "boss" && t.name !== "boss-wyrm");
    expect(minimapRoomColor({ role: "boss", template: knight }, null)).toEqual([200, 60, 60]);
  });

  it("is not called a boss room with no boss by the editor", function () {
    const rows = Array.from({ length: 12 }, (_, r) =>
      r === 0 || r === 11 ? "#".repeat(12) : "#" + ".".repeat(10) + "#");
    rows[6] = "#" + ".".repeat(5) + "g" + ".".repeat(4) + "#";
    expect(roomTips({ name: "t", role: "boss", rows })).toEqual([]);
  });
});

describe("Moss Wyrm segments", function () {
  let room;
  let player;
  let wyrm;

  // A hitbox sitting on a segment, or on the head, for a sword swing or a shot to land in.
  function boxOn(box) {
    return { x: box.x + 1, y: box.y + 1, w: 2, h: 2 };
  }

  // Lets the wyrm swim about so its body unfurls along the trail.
  function swim(frames) {
    for (let i = 0; i < frames; i++) {
      wyrm.update(player, room);
    }
  }

  // Lays the body out in a straight line behind the head with a gap between segments, so a hit on
  // one segment cannot also overlap its neighbor and land on that instead.
  function stretch() {
    const center = wyrm.getCenter();
    wyrm.segments.forEach((segment, i) => {
      segment.x = center.x - (i + 1) * 40;
      segment.y = center.y;
    });
  }

  beforeEach(function () {
    room = new NormalRoom(0, 0, 640, 400);
    player = new Player(560, 330);
    wyrm = createEnemy("MossWyrm", 300, 180);
    wyrm.rng = makeRng(7);
    wyrm.startWakeDelay(0);
  });

  it("is a body of segments whose health, with the head's, makes up the whole", function () {
    const config = wyrm.type.segments;
    expect(wyrm.segments.length).toBe(config.count);
    const body = wyrm.segments.reduce((sum, s) => sum + s.health, 0);
    expect(body).toBe(config.count * config.health);
    expect(wyrm.maxHealth - body).toBeGreaterThan(0); // the head has some of its own
    expect(wyrm.health).toBe(wyrm.maxHealth);
  });

  it("trails the head, each segment about one spacing behind the one in front", function () {
    swim(240);
    const spacing = wyrm.type.segments.spacing;
    const head = wyrm.getCenter();
    const first = wyrm.segments[0];
    expect(Math.hypot(head.x - first.x, head.y - first.y)).toBeLessThan(spacing * 1.6);
    const tail = wyrm.segments[wyrm.segments.length - 1];
    expect(Math.hypot(head.x - tail.x, head.y - tail.y)).toBeGreaterThan(spacing); // the body unfurled
    for (let i = 1; i < wyrm.segments.length; i++) {
      const a = wyrm.segments[i - 1];
      const b = wyrm.segments[i];
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(spacing * 1.6);
    }
  });

  it("tapers from the first segment to the tail", function () {
    const config = wyrm.type.segments;
    expect(wyrm.segments[0].size).toBe(config.size);
    expect(wyrm.segments[wyrm.segments.length - 1].size).toBe(config.tailSize);
  });

  it("is hit through its segments as well as its head", function () {
    stretch();
    const boxes = wyrm.getHurtboxes();
    expect(boxes.length).toBe(wyrm.segments.length + 1);
    expect(wyrm.hitPart(boxOn(boxes[2]))).toBe(2);
    expect(wyrm.hitPart({ x: 5, y: 5, w: 2, h: 2 })).toBeNull();
  });

  it("loses a segment's health when a segment is hit, and the head's is untouched", function () {
    stretch();
    const hit = boxOn(wyrm.getHurtboxes()[3]);
    expect(wyrm.damageFromSlash(hit, 2, null)).toBe(true);
    expect(wyrm.segments[3].health).toBe(wyrm.type.segments.health - 2);
    expect(wyrm.health).toBe(wyrm.maxHealth - 2);
    expect(wyrm.segments.length).toBe(wyrm.type.segments.count);
  });

  it("pops a segment that runs out of health, and the body closes up behind it", function () {
    stretch();
    const config = wyrm.type.segments;
    const before = wyrm.segments.map((s) => s);
    wyrm.damageFromSlash(boxOn(wyrm.getHurtboxes()[2]), config.health + 3, null);
    expect(wyrm.segments.length).toBe(config.count - 1);
    expect(wyrm.segments).not.toContain(before[2]);
    expect(wyrm.segments[2]).toBe(before[3]); // the next one moved up a place
    expect(wyrm.health).toBe(wyrm.maxHealth - config.health); // overkill is not taken from the rest
    expect(wyrm.segmentPops.length).toBe(1);
    swim(40);
    expect(wyrm.segmentPops.length).toBe(0); // the puff fades
  });

  it("armors the head while any segment is left: it takes only a share of each hit", function () {
    const armor = wyrm.type.segments.headArmor;
    expect(armor).toBeGreaterThan(0);
    expect(armor).toBeLessThan(1);
    expect(wyrm.takeDamage(4, null, null, { part: "head" })).toBe(true);
    expect(wyrm.health).toBeCloseTo(wyrm.maxHealth - 4 * armor, 5);
    expect(wyrm.hurtTimer).toBeGreaterThan(0); // it shows the hit
    expect(wyrm.segments.length).toBe(wyrm.type.segments.count); // and no segment lost any
    expect(wyrm.segments.every((s) => s.health === wyrm.type.segments.health)).toBe(true);
  });

  it("applies the head armor after an element's bonus", function () {
    wyrm.takeDamage(2, null, "Fire", { part: "head" }); // weak to Fire: 4, then the armor
    expect(wyrm.health).toBeCloseTo(wyrm.maxHealth - 4 * wyrm.type.segments.headArmor, 5);
  });

  it("is wounded in the head by hits to it while the body stays up", function () {
    const config = wyrm.type.segments;
    for (let i = 0; i < 20; i++) {
      wyrm.takeDamage(4, null, null, { part: "head" });
    }
    expect(wyrm.getHeadHealth()).toBeCloseTo(wyrm.maxHealth - config.count * config.health - 20, 5);
    expect(wyrm.segments.length).toBe(config.count);
  });

  it("dies, body and all, if the armored head runs out of health", function () {
    for (let i = 0; i < 40; i++) {
      wyrm.takeDamage(4, null, null, { part: "head" });
    }
    expect(wyrm.isDead()).toBe(true);
    expect(wyrm.segments.length).toBe(0);
  });

  it("takes full damage in the head once the body is gone", function () {
    const config = wyrm.type.segments;
    wyrm.loseHealth(config.count * config.health);
    expect(wyrm.segments.length).toBe(0);
    wyrm.damageFromSlash(boxOn({ part: "head", ...wyrm.getBounds() }), 5, null);
    expect(wyrm.health).toBe(wyrm.maxHealth - config.count * config.health - 5);
  });

  it("hurts segments, not the head, from a projectile that lands on one", function () {
    stretch();
    const spot = wyrm.getHurtboxes()[1];
    const shot = new Projectile(spot.x + spot.w / 2, spot.y + spot.h / 2, new p5.Vector(1, 0), 2);
    const part = wyrm.hitPart(shot.getBounds()); // the first of the segments the shot overlaps
    expect(typeof part).toBe("number");
    expect(wyrm.damageFromProjectile(shot)).toBe(true);
    expect(wyrm.segments[part].health).toBe(wyrm.type.segments.health - 2);
    expect(wyrm.health).toBe(wyrm.maxHealth - 2);
  });

  it("is hit by the sword rammed into it, on the segment it touched", function () {
    stretch();
    const hit = boxOn(wyrm.getHurtboxes()[4]);
    expect(wyrm.damageFromRam(hit, 1, new p5.Vector(1, 0), null, 10)).toBe(true);
    expect(wyrm.segments[4].health).toBe(wyrm.type.segments.health - 1);
  });

  it("wears the body down from the tail when the damage is not aimed, like a burn", function () {
    const config = wyrm.type.segments;
    wyrm.loseHealth(config.health + 1);
    expect(wyrm.segments.length).toBe(config.count - 1);
    expect(wyrm.segments[wyrm.segments.length - 1].health).toBe(config.health - 1);
    expect(wyrm.health).toBe(wyrm.maxHealth - config.health - 1);
  });

  it("takes double damage on a segment from Fire, as it is weak to it", function () {
    stretch();
    wyrm.damageFromSlash(boxOn(wyrm.getHurtboxes()[0]), 1, null, "Fire");
    expect(wyrm.segments[0].health).toBe(wyrm.type.segments.health - 2);
  });

  it("hurts the player that touches any segment", function () {
    stretch();
    const tail = wyrm.getHurtboxes()[wyrm.segments.length - 1];
    player.pos.set(tail.x, tail.y);
    expect(wyrm.isTouching(player)).toBe(true);
    const health = player.health;
    expect(wyrm.damagePlayer(player)).toBe(true);
    expect(player.health).toBeLessThan(health);
  });

  it("swims faster the more of its body it has lost", function () {
    const base = wyrm.getSpeed();
    wyrm.loseHealth(wyrm.type.segments.health * 3);
    expect(wyrm.getSpeed()).toBeCloseTo(base * (1 + wyrm.type.segments.speedup * 3), 5);
  });

  it("enrages once it falls below half health, even with segments left", function () {
    wyrm.health = wyrm.maxHealth * 0.5;
    expect(wyrm.getPhase()).toBeNull();
    wyrm.loseHealth(1);
    expect(wyrm.getPhase()).toBe(wyrm.type.phases[0]);
    expect(wyrm.getMoveName()).toBe("serpent");
  });

  it("dies when the head is out of health, with no segments left", function () {
    wyrm.loseHealth(wyrm.maxHealth);
    expect(wyrm.isDead()).toBe(true);
    expect(wyrm.segments.length).toBe(0);
  });

  it("is rejected by the type check for a head armor outside 0 to 1", function () {
    for (const headArmor of [-0.1, 1.5, undefined]) {
      const seg = { ...ENEMY_TYPES.MossWyrm.segments, headArmor };
      const bad = { ...ENEMY_TYPES.MossWyrm, segments: seg };
      expect(validateEnemyTypes({ MossWyrm: bad }).some((m) => /segments/.test(m))).toBe(true);
    }
  });

  it("is rejected by the type check when its segments leave the head no health", function () {
    const bad = { ...ENEMY_TYPES.MossWyrm, maxHealth: 35 };
    expect(validateEnemyTypes({ MossWyrm: bad }).some((m) => /segments/.test(m))).toBe(true);
    const odd = { ...ENEMY_TYPES.MossWyrm, segments: { count: 0 } };
    expect(validateEnemyTypes({ MossWyrm: odd }).some((m) => /segments/.test(m))).toBe(true);
  });

  it("leaves a plain enemy with no body and a head that takes every hit", function () {
    const jelly = createEnemy("Jelly", 100, 100);
    expect(jelly.segments).toEqual([]);
    jelly.damageFromSlash(boxOn({ part: "head", ...jelly.getBounds() }), 1, null);
    expect(jelly.health).toBe(jelly.maxHealth - 1);
  });
});
