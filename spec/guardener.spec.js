describe("Guardener", function () {
  function openRoom() {
    return {
      x: 0,
      y: 0,
      width: 400,
      height: 400,
      tileSize: 16,
      getTile: function () { return TILE.FLOOR; },
      collidesWithWall: function () { return false; },
      isPitAt: function () { return false },
      enemies: [],
      findTilePath: function () { return null; }
    };
  }

  it("has a heavy walking boss and a faster Bat-like radish", function () {
    const guardener = ENEMY_TYPES.Guardener;
    const radish = ENEMY_TYPES.Radish;
    expect(guardener.length).toBe(64);
    expect(guardener.width).toBe(64);
    expect(guardener.move).toBe("guardener");
    expect(guardener.boss).toBeTrue();
    expect(guardener.noKnockback).toBeTrue();
    expect(guardener.attack.kind).toBe("guardenerSlam");
    expect(radish.move).toBe("radish");
    expect(radish.flies).toBeTrue();
    expect(radish.speed).toBeGreaterThan(ENEMY_TYPES.Bat.speed);
  });

  it("walks only during the step portion of each cycle", function () {
    const enemy = createEnemy("Guardener", 100, 100);
    const player = new Player(150, 150, "Fire");
    const room = openRoom();
    enemy.moveAlongTiles = jasmine.createSpy("moveAlongTiles");
    enemy.age = 1;
    ENEMY_MOVES.guardener.run(enemy, player, room);
    expect(enemy.moveAlongTiles).toHaveBeenCalled();
    enemy.age = enemy.type.guardenerStepFrames + 1;
    enemy.moveAlongTiles.calls.reset();
    ENEMY_MOVES.guardener.run(enemy, player, room);
    expect(enemy.moveAlongTiles).not.toHaveBeenCalled();
  });

  it("winds up, releases one expanding ground ring, and summons radishes", function () {
    const enemy = createEnemy("Guardener", 200, 200);
    const player = new Player(300, 200, "Fire");
    const room = openRoom();
    room.enemies = [enemy];
    enemy.rng = function () { return 0; };
    enemy.attackTimer = 0;
    enemy.setState("idle", 0);
    expect(enemy.tryAttack(player, room)).toEqual([]);
    expect(enemy.state).toBe("windup");
    enemy.stateTimer = 0;
    const waves = enemy.tryAttack(player, room);
    expect(waves.length).toBe(1);
    expect(waves[0] instanceof GuardenerShockwave).toBeTrue();
    expect(waves[0].radius).toBe(0);
    expect(waves[0].origin.y).toBe(enemy.getCenter().y + enemy.width / 2);
    waves[0].update(room);
    expect(waves[0].radius).toBe(2.5);
    expect(waves[0].getBounds().w).toBe(5);
    const radishes = room.enemies.filter((minion) => minion.typeName === "Radish");
    expect(radishes.length).toBe(3);
    expect(radishes.every((radish) => !radish.isSpawning())).toBeTrue();
    expect(radishes.every((radish) => radish.z === 480)).toBeTrue();
    expect(new Set(radishes.map((radish) => radish.pos.x + "," + radish.pos.y)).size).toBe(3);
    expect(radishes.every((radish) =>
      radish.pos.x >= room.x + room.tileSize && radish.pos.x < room.x + room.width - room.tileSize
      && radish.pos.y >= room.y + room.tileSize && radish.pos.y < room.y + room.height - room.tileSize
    )).toBeTrue();
    expect(radishes.some((radish) => radish.getCenter().dist(enemy.getCenter()) > 72)).toBeTrue();
  });

  it("creates a jumpable low shockwave", function () {
    const wave = new GuardenerShockwave(100, 100, 1);
    const player = new Player(100, 100, "Fire");
    player.z = GUARDENER_SHOCKWAVE_HEIGHT + 1;
    wave.update();
    expect(wave.radius).toBe(2.5);
    expect(wave.height).toBe(GUARDENER_SHOCKWAVE_HEIGHT);
    expect(overlapsInHeight(wave, player)).toBeFalse();
  });

  it("hits players only as the expanding ring crosses them", function () {
    const wave = new GuardenerShockwave(100, 100, 1);
    wave.radius = 40;
    const playerAtRing = new Player(140, 100, "Fire");
    const playerInsideRing = new Player(100, 100, "Fire");
    expect(wave.hitsPlayer(playerAtRing)).toBeTrue();
    expect(wave.hitsPlayer(playerInsideRing)).toBeFalse();
  });

  it("holds the slam pose until the wave and radishes finish", function () {
    const enemy = createEnemy("Guardener", 200, 200);
    const player = new Player(300, 200, "Fire");
    const room = openRoom();
    room.enemies = [enemy];
    enemy.attackTimer = 0;
    enemy.setState("windup", enemy.type.attack.windup);
    enemy.stateTimer = 0;
    const waves = enemy.tryAttack(player, room);
    expect(enemy.state).toBe("recover");
    expect(enemy.memory.guardenerWaves.length).toBe(1);
    waves.forEach((wave) => wave.alive = false);
    enemy.memory.guardenerRadishes.forEach((radish) => radish.radishLanded = true);
    enemy.tryAttack(player, room);
    expect(enemy.state).toBe("idle");
  });

  it("drops summoned radishes through pseudo-Z before they scurry", function () {
    const enemy = createEnemy("Guardener", 200, 200);
    const player = new Player(300, 200, "Fire");
    const room = openRoom();
    room.enemies = [enemy];
    enemy.attackTimer = 0;
    enemy.setState("idle", 0);
    enemy.tryAttack(player, room);
    enemy.stateTimer = 0;
    enemy.tryAttack(player, room);
    const radish = room.enemies.find((minion) => minion.typeName === "Radish");
    expect(radish.z).toBe(enemy.type.attack.summon.dropHeight);
    expect(radish.radishLanded).toBeFalse();
    for (let i = 0; i < 100 && !radish.radishLanded; i++) {
      radish.update(player, room);
    }
    expect(radish.radishLanded).toBeTrue();
    expect(radish.z).toBe(0);
  });

  it("makes landed radishes scurry in aimless random directions", function () {
    const radish = createEnemy("Radish", 100, 100);
    const room = openRoom();
    radish.radishLanded = true;
    radish.rng = function () { return 0.25; };
    radish.getTarget = jasmine.createSpy("getTarget");
    const start = radish.pos.copy();
    ENEMY_MOVES.radish.run(radish, null, room);
    const moved = radish.pos.copy().sub(start);
    expect(moved.x).toBeCloseTo(0);
    expect(moved.y).toBeGreaterThan(0);
    expect(moved.mag()).toBeCloseTo(1.7);
    expect(radish.getTarget).not.toHaveBeenCalled();
    expect(radish.type.speed).toBeLessThan(2.2);
    expect(radish.type.speed).toBeGreaterThan(ENEMY_TYPES.Bat.speed);
  });

  it("keeps ground-level player attacks from hitting radishes above them", function () {
    const radish = createEnemy("Radish", 100, 100);
    const player = new Player(100, 100, "Fire");
    const dir = new p5.Vector(1, 0);
    const bounds = radish.getBounds();
    const shot = new Projectile(radish.getCenter().x, radish.getCenter().y, dir);
    radish.z = 480;
    radish.radishLanded = false;

    expect(radish.damageFromSlash(bounds, 1, dir, null, { attacker: player })).toBeFalse();
    expect(radish.damageFromRam(bounds, 1, dir, null, 10, 1, null, player)).toBeFalse();
    expect(radish.damageFromProjectile(shot)).toBeFalse();
    expect(shot.alive).toBeTrue();
    expect(radish.health).toBe(radish.maxHealth);

    radish.z = 0;
    radish.radishLanded = true;
    expect(radish.damageFromProjectile(shot)).toBeTrue();
    expect(radish.health).toBeLessThan(radish.maxHealth);
  });

  it("has sprite frames and a dedicated guardener-garden boss room", function () {
    const art = ENEMY_ART.Guardener;
    expect(art.sprite.walkCycle.length).toBe(2);
    expect(art.sprite.frameTime).toBe(9);
    expect(art.sprite.walkCycle[0].w).toBe(80);
    expect(art.sprite.states.windup[0].h).toBeGreaterThan(art.sprite.walkCycle[0].h);
    expect(art.sprite.states.windup.length).toBeGreaterThan(0);
    expect(ENEMY_ART.Radish.sprite.frames.length).toBe(2);
    const template = ROOM_TEMPLATES.find((room) => room.name === "guardener-garden");
    expect(template).toBeDefined();
    expect(template.role).toBe("boss");
    expect(DUNGEON_DEFINITIONS[0].bossPool.map((entry) => entry.type)).toContain("Guardener");
    expect(parseRoomTemplate(template).spawns.filter((spawn) => spawn.type === "Guardener").length).toBe(1);
  });

  it("passes the enemy contract and dungeon templates", function () {
    expect(validateEnemyTypes()).toEqual([]);
    expect(validateEnemyArt()).toEqual([]);
    expect(validateRoomTemplates([ROOM_TEMPLATES.find((room) => room.name === "start-hall"), ROOM_TEMPLATES.find((room) => room.name === "open-field"), ROOM_TEMPLATES.find((room) => room.name === "guardener-garden")])).toEqual([]);
  });
});
