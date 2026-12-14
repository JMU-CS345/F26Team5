describe("final boss", () => {
  function finalRun() {
    const room = new FinalRoom(0, 0);
    const run = new Run({ start: room }, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance(),
      null, null, room);
    run.enterRoom(room);
    run.placePlayer(room.getEntryPoint());
    return { run, room };
  }
  const idle = { move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) };

  it("has valid type and art tables", () => {
    expect(validateEnemyTypes()).toEqual([]);
    expect(validateEnemyArt()).toEqual([]);
  });

  it("keeps the Archmage's own art entry (big wizard, bolt and strike)", () => {
    const art = ENEMY_ART.Archmage;
    expect(art).toBeDefined();
    expect(art.sprite.scale).toBe(2);
    expect(art.projectile).toBeDefined();
    expect(art.strike).toBeDefined();
  });

  it("puts the Archmage in the room once", () => {
    const { run, room } = finalRun();
    run.enterRoom(room); // a second visit adds nothing
    expect(room.enemies.length).toBe(1);
    expect(room.enemies[0].typeName).toBe("Archmage");
  });

  it("centers the vertical portal on tile column 18, row 3", () => {
    const room = new FinalRoom(320, 160);
    const { x, y, w, h } = room.getVictoryPortalBounds();
    expect(x + w / 2).toBe(room.x + 18.5 * room.tileSize);
    expect(y + h / 2).toBe(room.y + 3.5 * room.tileSize);
    expect(h).toBeGreaterThan(w);
  });

  it("summons capped minions that drop nothing", () => {
    const { room } = finalRun();
    const boss = room.enemies[0];
    const summon = { minion: "Bat", count: 2, max: 3, every: 1 };
    for (let i = 0; i < 4; i++) {
      summonMinions(boss, summon, room);
    }
    const bats = room.enemies.filter((e) => e.summoned);
    expect(bats.length).toBe(3);
    expect(bats.every((e) => e.typeName === "Bat")).toBe(true);
  });

  it("kills the minions and opens the portal after the victory delay", () => {
    const { run, room } = finalRun();
    const boss = room.enemies[0];
    summonMinions(boss, { minion: "Bat", count: 2, max: 4, every: 1 }, room);
    boss.health = 0;
    for (let i = 0; i < RUN_WIN_DELAY - 1; i++) {
      run.update(idle);
    }
    expect(room.enemies.every((e) => e.isDead())).toBe(true);
    expect(run.isVictoryPortalActive()).toBe(false);
    run.update(idle);
    expect(run.isVictoryPortalActive()).toBe(true);
    expect(run.hasWon()).toBe(false);
    expect(run.stats.kills).toBe(1);
  });

  it("does not open the portal when an earlier dungeon boss dies", () => {
    const dungeon = generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 });
    const finalRoom = new FinalRoom();
    const run = new Run(dungeon, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance(),
      null, null, finalRoom);
    const bossRoom = dungeon.rooms.find((room) => room.role === "boss");
    run.enterRoom(bossRoom);
    run.placePlayer(bossRoom.getPlayerSpawn());
    for (const enemy of bossRoom.enemies) {
      enemy.health = 0;
    }
    for (let i = 0; i < RUN_WIN_DELAY; i++) {
      run.update(idle);
    }
    expect(bossRoom.bossDefeated).toBe(true);
    expect(run.isVictoryPortalActive()).toBe(false);
    expect(run.hasWon()).toBe(false);
    run.enterRoom(finalRoom);
    run.placePlayer(finalRoom.getEntryPoint());
    run.update(idle);
    expect(run.isVictoryPortalActive()).toBe(false);
  });

  it("summons in phase 2 and fires a full ring in phase 3", () => {
    const { run, room } = finalRun();
    const boss = room.enemies[0];
    let bats = 0;
    boss.health = boss.maxHealth * 0.5;
    for (let i = 0; i < 900; i++) {
      run.player.health = run.player.maxHealth;
      run.update(idle);
      bats = Math.max(bats, room.enemies.filter((e) => e.summoned && !e.isDead()).length);
    }
    expect(bats).toBeGreaterThan(0);
    expect(bats).toBeLessThanOrEqual(4);
    boss.health = boss.maxHealth * 0.2;
    let shots = 0;
    for (let i = 0; i < 900; i++) {
      run.player.health = run.player.maxHealth;
      run.update(idle);
      shots = Math.max(shots, run.enemyProjectiles.length);
    }
    expect(shots).toBeGreaterThanOrEqual(12);
  });

  it("leaves a gap in a ring on the aim line and calls lightning on the player", () => {
    const { room } = finalRun();
    const boss = room.enemies[0];
    for (const count of [16, 18]) {
      const ring = { kind: "shoot", damage: 1, speed: 2, color: [1, 2, 3],
        volleys: [{ count, spread: 360 / count, gap: 3 }] };
      boss.memory.volleyTurn = 0;
      const shots = fireShots(boss, new p5.Vector(1, 0), ring);
      expect(shots.length).toBeLessThan(count);
      const nearAim = shots.filter((s) => Math.abs(Math.atan2(s.vel.y, s.vel.x)) < 0.3);
      expect(nearAim.length).toBe(0);
    }
    const player = new Player(100, 100, "Fire");
    const bolts = callStrikes(boss, player, { count: 3, delay: 40, active: 12, size: 32 }, {});
    expect(bolts.length).toBe(3);
    expect(bolts.every((b) => b.isStrike)).toBe(true);
  });

  it("calls lightning with its first volley", () => {
    const { run } = finalRun();
    let seen = false;
    for (let i = 0; i < 400 && !seen; i++) {
      run.player.health = run.player.maxHealth;
      run.update(idle);
      seen = run.enemyProjectiles.some((p) => p.isStrike);
    }
    expect(seen).toBe(true);
  });

  it("gives no kill and no loot for a summoned minion", () => {
    const { run, room } = finalRun();
    summonMinions(room.enemies[0], { minion: "Bat", count: 1, max: 1, every: 1 }, room);
    const bat = room.enemies.find((e) => e.summoned);
    bat.health = 0;
    run.update(idle);
    expect(run.stats.kills).toBe(0);
    expect(room.items.length).toBe(0);
  });

  it("counts the cap per minion type", () => {
    const { room } = finalRun();
    const boss = room.enemies[0];
    summonMinions(boss, { minion: "Bat", count: 3, max: 3, every: 1 }, room);
    summonMinions(boss, { minion: "Skeleton", count: 1, max: 1, every: 1 }, room);
    expect(room.enemies.filter((e) => e.typeName === "Skeleton").length).toBe(1);
  });

  it("rejects a ring gap as wide as the ring", () => {
    const types = { Test: { ...ENEMY_TYPES.Archmage } };
    types.Test.attack = { ...types.Test.attack, volleys: [{ count: 4, spread: 90, gap: 4 }] };
    expect(validateEnemyTypes(types).some((p) => p.includes("gap"))).toBe(true);
  });

});
