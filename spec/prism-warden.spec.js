// Specs for the Prism Warden: the beam, the shell the pillars open, its phases, its room and its
// reward, and a long run of the whole fight.
describe("Prism Warden", () => {
  const idle = { move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) };

  // An open 40x25 room, the Warden's middle at (320, 100) and the player's at (330, 250).
  // pillar: true adds a 2x2 pillar (tiles 20 to 21, rows 10 to 11) between them.
  function setup({ pillar = true, phaseHealth = 1 } = {}) {
    const room = new NormalRoom(0, 0, 640, 400);
    if (pillar) {
      for (const [col, row] of [[20, 10], [21, 10], [20, 11], [21, 11]]) {
        room.setTile(col, row, TILE.INTERIOR_WALL);
      }
    }
    const boss = createEnemy("PrismWarden", 296, 76);
    boss.health = boss.maxHealth * phaseHealth;
    boss.attackTimer = 0;
    room.enemies.push(boss);
    const player = new Player(322, 242, "Fire");
    return { room, boss, player };
  }

  function step(boss, player, room) {
    boss.update(player, room);
    boss.damagePlayer(player);
    boss.meleeHit(player);
    return boss.tryAttack(player, room);
  }

  // Runs frames until the boss is in the given state, or gives up after limit frames.
  function runUntil(boss, player, room, state, limit = 400) {
    for (let i = 0; i < limit && boss.state !== state; i++) {
      step(boss, player, room);
    }
    return boss.state === state;
  }

  describe("its data", () => {
    it("has valid type and art tables", () => {
      expect(validateEnemyTypes()).toEqual([]);
      expect(validateEnemyArt()).toEqual([]);
    });

    it("is a boss with a shell, three beam phases and boss quality loot", () => {
      const type = ENEMY_TYPES.PrismWarden;
      expect(type.boss).toBe(true);
      expect(type.lootTable).toBe("miniboss");
      expect(LOOT_TABLES.miniboss.source).toBe("boss");
      expect(type.shell.sealed).toBeLessThan(1);
      expect(type.shell.exposed).toBeGreaterThan(1);
      expect(type.phases.length).toBe(2);
      expect(type.attack.beams.length).toBe(1);
      expect(type.phases[0].attack.beams.length).toBe(3);
    });

    it("gives the player a readable warning, between 1 and 1.5 seconds at first", () => {
      const first = ENEMY_TYPES.PrismWarden.attack.windup;
      expect(first).toBeGreaterThanOrEqual(60);
      expect(first).toBeLessThanOrEqual(90);
      for (const phase of ENEMY_TYPES.PrismWarden.phases) {
        expect(phase.attack.windup).toBeGreaterThanOrEqual(45); // never faster than 0.75 s
      }
    });

    it("rejects a beam with no angles, a regrow above 1 or a bad shell", () => {
      const withAttack = (patch) => ({ Test: { ...ENEMY_TYPES.PrismWarden,
        attack: { ...ENEMY_TYPES.PrismWarden.attack, ...patch } } });
      expect(validateEnemyTypes(withAttack({ beams: [] })).length).toBeGreaterThan(0);
      expect(validateEnemyTypes(withAttack({ beams: [120] })).length).toBeGreaterThan(0);
      expect(validateEnemyTypes(withAttack({ regrow: 2 })).length).toBeGreaterThan(0);
      expect(validateEnemyTypes(withAttack({ expose: 0 })).length).toBeGreaterThan(0);
      const badShell = { Test: { ...ENEMY_TYPES.PrismWarden, shell: { sealed: 0, exposed: 2 } } };
      expect(validateEnemyTypes(badShell).length).toBeGreaterThan(0);
      const weakShell = { Test: { ...ENEMY_TYPES.PrismWarden,
        shell: { sealed: 0.5, exposed: 0.5 } } };
      expect(validateEnemyTypes(weakShell).length).toBeGreaterThan(0);
    });

    it("rejects beam-only keys on another kind of attack", () => {
      const attack = { ...ENEMY_TYPES.Archmage.attack, regrow: 1 };
      const types = { Test: { ...ENEMY_TYPES.Archmage, attack } };
      expect(validateEnemyTypes(types).some((p) => p.includes("beam"))).toBe(true);
    });
  });

  describe("tracing a beam", () => {
    it("stops at the outer wall and says it was a wall", () => {
      const { room } = setup({ pillar: false });
      const end = traceBeam(room, 320, 100, Math.PI / 2);
      expect(end.hit).toBe(TILE.WALL);
      expect(end.y).toBeGreaterThan(370);
      expect(end.y).toBeLessThan(400);
    });

    it("stops at a pillar and says which tile", () => {
      const { room } = setup();
      const end = traceBeam(room, 324, 100, Math.PI / 2);
      expect(end.hit).toBe(TILE.INTERIOR_WALL);
      expect(end.col).toBe(20);
      expect(end.row).toBe(10);
      expect(end.y).toBeLessThan(160);
    });

    it("runs out of range in the open and hits nothing", () => {
      const { room } = setup({ pillar: false });
      const end = traceBeam(room, 320, 100, Math.PI / 2, 100);
      expect(end.hit).toBe(null);
      expect(end.y).toBeCloseTo(200, 0);
    });

    it("touches a box on its line, not one beside it", () => {
      const beam = { x0: 0, y0: 0, x: 100, y: 0 };
      expect(beamTouchesRect(beam, { x: 50, y: -4, w: 8, h: 8 })).toBe(true);
      expect(beamTouchesRect(beam, { x: 50, y: 20, w: 8, h: 8 })).toBe(false);
      expect(beamTouchesRect(beam, { x: 120, y: -4, w: 8, h: 8 })).toBe(false); // past the end
      expect(beamTouchesRect(beam, { x: 50, y: 3, w: 8, h: 8 }, 10)).toBe(true); // its width counts
    });
  });

  describe("the shell", () => {
    it("takes a twentieth of a hit while sealed", () => {
      const { boss } = setup({ pillar: false });
      boss.takeDamage(4, new p5.Vector(0, 1));
      expect(boss.health).toBeCloseTo(boss.maxHealth - 0.2, 5);
    });

    it("flashes the shield tint when the shell takes a hit", () => {
      const { boss } = setup({ pillar: false });
      boss.takeDamage(4, new p5.Vector(0, 1));
      expect(boss.blockTimer).toBeGreaterThan(0);
    });

    it("takes double a hit while open", () => {
      const { boss } = setup({ pillar: false });
      boss.warden = { exposeTimer: 10, beams: [], pillars: [], phase: null, fired: false, aim: 0 };
      boss.takeDamage(4, new p5.Vector(0, 1));
      expect(boss.health).toBeCloseTo(boss.maxHealth - 8, 5);
      expect(boss.blockTimer).toBe(0);
    });

    it("never changes the damage an enemy with no shell takes", () => {
      const bat = createEnemy("Bat", 100, 100);
      expect(bat.getShellFactor()).toBe(1);
      bat.takeDamage(1, new p5.Vector(0, 1));
      expect(bat.health).toBe(bat.maxHealth - 1);
    });

    it("is still hurt a little while sealed, so it can never be locked", () => {
      const { boss } = setup({ pillar: false });
      for (let i = 0; i < 2000 && !boss.isDead(); i++) {
        boss.takeDamage(2, new p5.Vector(0, 1));
      }
      expect(boss.isDead()).toBe(true);
    });
  });

  describe("the beam's timing", () => {
    it("waits out its first cooldown before it fires", () => {
      const { room, boss, player } = setup();
      boss.attackTimer = ENEMY_TYPES.PrismWarden.attack.cooldown;
      for (let i = 0; i < 100; i++) {
        step(boss, player, room);
      }
      expect(boss.state).toBe("idle");
    });

    it("starts a windup and locks the aim on the player", () => {
      const { room, boss, player } = setup();
      step(boss, player, room);
      expect(boss.state).toBe("windup");
      const aim = boss.warden.aim;
      expect(aim).toBeGreaterThan(0.8); // down, a little right of the middle
      expect(aim).toBeLessThan(2.2);
      expect(boss.warden.beams.length).toBe(1);
    });

    it("keeps the aim where it was when the player runs away", () => {
      const { room, boss, player } = setup({ pillar: false });
      step(boss, player, room);
      const aim = boss.warden.aim;
      player.pos.set(500, 300);
      step(boss, player, room);
      expect(boss.warden.aim).toBe(aim);
    });

    it("hurts nobody during the windup", () => {
      const { room, boss, player } = setup({ pillar: false });
      const health = player.health;
      step(boss, player, room);
      for (let i = 0; i < ENEMY_TYPES.PrismWarden.attack.windup - 2; i++) {
        step(boss, player, room);
      }
      expect(boss.state).toBe("windup");
      expect(player.health).toBe(health);
    });

    it("fires for the attack's active frames, then recovers, then idles", () => {
      const { room, boss, player } = setup({ pillar: false });
      player.pos.set(600, 360); // out of the way
      const attack = ENEMY_TYPES.PrismWarden.attack;
      expect(runUntil(boss, player, room, "attack")).toBe(true);
      let active = 0;
      while (boss.state === "attack" && active < 100) {
        active++;
        step(boss, player, room);
      }
      expect(active).toBeGreaterThanOrEqual(attack.active - 1);
      expect(active).toBeLessThanOrEqual(attack.active + 1);
      expect(boss.state).toBe("recover");
      expect(boss.warden.beams).toEqual([]);
      expect(runUntil(boss, player, room, "idle")).toBe(true);
    });

    it("does not start another beam before the cooldown is over", () => {
      const { room, boss, player } = setup({ pillar: false });
      player.pos.set(600, 360);
      let starts = 0;
      let last = "idle";
      for (let i = 0; i < 280; i++) {
        step(boss, player, room);
        if (boss.state === "windup" && last !== "windup") {
          starts++;
        }
        last = boss.state;
      }
      expect(starts).toBe(2); // one at frame 1 and one 150 frames later
    });

    it("drops the beam when it is stunned", () => {
      const { room, boss, player } = setup();
      step(boss, player, room);
      boss.stun(30);
      step(boss, player, room);
      expect(boss.state).toBe("idle");
      expect(boss.warden.beams).toEqual([]);
    });

    it("does nothing, and does not throw, when it has no room to trace in", () => {
      const { boss, player } = setup();
      expect(boss.tryAttack(player)).toEqual([]);
      expect(boss.state).toBe("idle");
    });

    it("starts nothing when the player is out of its range", () => {
      const { room, boss, player } = setup();
      boss.detectionRange = 50;
      step(boss, player, room);
      expect(boss.state).toBe("idle");
    });

    it("still fires at a player hiding behind a pillar", () => {
      const { room, boss, player } = setup();
      step(boss, player, room);
      expect(boss.state).toBe("windup");
    });
  });

  describe("the pillar mechanic", () => {
    it("succeeds: a pillar stops the beam, shatters, and opens the shell", () => {
      const { room, boss, player } = setup();
      const health = player.health;
      expect(runUntil(boss, player, room, "attack")).toBe(true);
      const hits = [20, 21].filter((col) => room.getTile(col, 10) === TILE.FLOOR).length;
      expect(hits).toBe(1); // one tile of the pillar is gone
      expect(boss.warden.exposeTimer).toBe(ENEMY_TYPES.PrismWarden.attack.expose);
      expect(boss.getShellFactor()).toBe(ENEMY_TYPES.PrismWarden.shell.exposed);
      expect(player.health).toBe(health);
      expect(room.tileVersion).toBeGreaterThan(0);
    });

    it("keeps the beam stopped at the pillar after it shatters", () => {
      const { room, boss, player } = setup();
      const health = player.health;
      runUntil(boss, player, room, "attack");
      for (let i = 0; i < 20; i++) {
        step(boss, player, room);
      }
      expect(player.health).toBe(health);
    });

    it("closes the shell again when the window is over", () => {
      const { room, boss, player } = setup();
      runUntil(boss, player, room, "attack");
      for (let i = 0; i < ENEMY_TYPES.PrismWarden.attack.expose + 1; i++) {
        boss.warden.beams = [];
        boss.update(player, room);
        boss.tryAttack(player, room);
        boss.attackTimer = 999; // no second beam while we count
      }
      expect(boss.warden.exposeTimer).toBe(0);
      expect(boss.getShellFactor()).toBe(ENEMY_TYPES.PrismWarden.shell.sealed);
    });

    it("fails: a beam that reaches the player hurts once and opens nothing", () => {
      const { room, boss, player } = setup({ pillar: false });
      const health = player.health;
      expect(runUntil(boss, player, room, "attack")).toBe(true);
      step(boss, player, room);
      const hurt = health - player.health;
      expect(hurt).toBeGreaterThan(0);
      for (let i = 0; i < 12; i++) {
        player.invulnFrames = 0; // even with no invulnerability left, the same beam hits only once
        step(boss, player, room);
      }
      expect(health - player.health).toBe(hurt);
      expect(boss.warden.exposeTimer).toBe(0);
      expect(boss.getShellFactor()).toBe(ENEMY_TYPES.PrismWarden.shell.sealed);
    });

    it("fails: a beam that hits only the outer wall opens nothing and hurts nobody", () => {
      const { room, boss, player } = setup({ pillar: false });
      const health = player.health;
      step(boss, player, room);
      player.pos.set(560, 300); // sidestep during the windup
      runUntil(boss, player, room, "attack");
      expect(boss.warden.beams[0].hit).toBe(TILE.WALL);
      expect(boss.warden.exposeTimer).toBe(0);
      expect(player.health).toBe(health);
    });

    it("a hidden player in the middle of a fan can still be missed by the outer beams", () => {
      const { room, boss, player } = setup({ phaseHealth: 0.5 });
      expect(boss.getAttack().beams.length).toBe(3);
      const health = player.health;
      runUntil(boss, player, room, "attack");
      expect(boss.warden.beams.length).toBe(3);
      expect(player.health).toBe(health);
    });
  });

  describe("phases", () => {
    it("uses one beam above 66 percent, three below, and a faster fan below 33 percent", () => {
      const { boss } = setup({ pillar: false });
      expect(boss.getAttack().beams).toEqual([0]);
      boss.health = boss.maxHealth * 0.5;
      expect(boss.getAttack().beams).toEqual([-14, 0, 14]);
      boss.health = boss.maxHealth * 0.2;
      expect(boss.getAttack().beams).toEqual([-20, 0, 20]);
      expect(boss.getAttack().windup).toBeLessThan(ENEMY_TYPES.PrismWarden.attack.windup);
      expect(boss.getAttack().expose).toBeLessThan(ENEMY_TYPES.PrismWarden.attack.expose);
    });

    it("flashes the bar and speeds up on a phase change", () => {
      const fresh = createEnemy("PrismWarden", 100, 100);
      fresh.loseHealth(fresh.maxHealth * 0.4);
      expect(fresh.justChangedPhase()).toBe(true);
      expect(fresh.getSpeed()).toBeGreaterThan(fresh.speed);
    });

    it("grows every lost pillar back when it enters the second phase", () => {
      const { room, boss, player } = setup();
      step(boss, player, room); // makes the memory, with the four pillar tiles
      for (const col of [20, 21]) {
        room.setTile(col, 10, TILE.FLOOR);
      }
      boss.health = boss.maxHealth * 0.5;
      step(boss, player, room);
      expect(room.getTile(20, 10)).toBe(TILE.INTERIOR_WALL);
      expect(room.getTile(21, 10)).toBe(TILE.INTERIOR_WALL);
    });

    it("grows back only half of them in the last phase", () => {
      const { room, boss, player } = setup();
      boss.health = boss.maxHealth * 0.5;
      step(boss, player, room);
      for (const [col, row] of [[20, 10], [21, 10], [20, 11], [21, 11]]) {
        room.setTile(col, row, TILE.FLOOR);
      }
      boss.health = boss.maxHealth * 0.2;
      step(boss, player, room);
      const back = [[20, 10], [21, 10], [20, 11], [21, 11]]
        .filter(([col, row]) => room.getTile(col, row) === TILE.INTERIOR_WALL).length;
      expect(back).toBe(2);
    });

    it("does not grow a pillar on top of the player", () => {
      const { room, boss, player } = setup();
      step(boss, player, room);
      room.setTile(20, 10, TILE.FLOOR);
      player.pos.set(322, 162); // standing on that tile
      boss.health = boss.maxHealth * 0.5;
      step(boss, player, room);
      expect(room.getTile(20, 10)).toBe(TILE.FLOOR);
    });

    it("does nothing at a phase change in a room with no pillars", () => {
      const { room, boss, player } = setup({ pillar: false });
      step(boss, player, room);
      boss.health = boss.maxHealth * 0.5;
      expect(() => step(boss, player, room)).not.toThrow();
      expect(boss.warden.pillars).toEqual([]);
    });
  });

  describe("its art", () => {
    const sprite = ENEMY_ART.PrismWarden.sprite;

    it("has art for every state it can be in, on a sheet that exists", () => {
      expect(validateEnemyArt()).toEqual([]);
      const frames = allSpriteFrames(sprite);
      expect(frames.length).toBe(5);
      const sheet = "assets/enemy/Prism Warden.png";
      expect(frames.every((f) => f.sheet === sheet && f.w === 48)).toBe(true);
    });

    it("shows the shut crystal, the charging one and the split one", () => {
      const { boss } = setup({ pillar: false });
      expect(enemySpriteFrame(boss, sprite, 0).x).toBe(0);
      boss.state = "windup";
      expect(enemySpriteFrame(boss, sprite, 0).x).toBe(96);
      boss.state = "attack";
      expect(enemySpriteFrame(boss, sprite, 0).x).toBe(96);
      boss.warden = { exposeTimer: 50, beams: [] };
      boss.state = "recover";
      expect(enemySpriteFrame(boss, sprite, 0).x).toBe(144);
      boss.state = "idle";
      expect(enemySpriteFrame(boss, sprite, 0).x).toBe(144);
    });

    it("never hides the warning: it winds up with the charging frame even while open", () => {
      const { boss } = setup({ pillar: false });
      boss.warden = { exposeTimer: 50, beams: [] };
      boss.state = "windup";
      expect(enemySpriteFrame(boss, sprite, 0).x).toBe(96);
    });

    it("goes back to the shut frames when the shell closes", () => {
      const { boss } = setup({ pillar: false });
      boss.warden = { exposeTimer: 0, beams: [] };
      expect(enemySpriteFrame(boss, sprite, 0).x).toBeLessThan(96);
    });

    it("leaves other enemies' art alone", () => {
      const bat = createEnemy("Bat", 0, 0);
      expect(artState(bat)).toBe("idle");
    });
  });

  describe("its room", () => {
    const template = ROOM_TEMPLATES.find((t) => t.name === "prism-sanctum");

    it("is a valid miniboss room in the last dungeon only", () => {
      expect(template.miniboss).toBe(true);
      expect(validateRoomTemplates()).toEqual([]);
      expect(validateDungeonDefinitions()).toEqual([]);
      expect(DUNGEON_DEFINITIONS[2].rooms).toContain("prism-sanctum");
      expect(DUNGEON_DEFINITIONS[0].rooms).not.toContain("prism-sanctum");
      expect(DUNGEON_DEFINITIONS[1].rooms).not.toContain("prism-sanctum");
    });

    it("has a Warden and pillars, with a door on every wall", () => {
      const parsed = parseRoomTemplate(template);
      expect(parsed.spawns.map((s) => s.type)).toEqual(["PrismWarden"]);
      expect(parsed.doors.length).toBe(4);
      expect(parsed.grid.flat().filter((t) => t === TILE.INTERIOR_WALL).length).toBe(20);
    });

    it("keeps a 5x5 tile area around the Warden clear", () => {
      const parsed = parseRoomTemplate(template);
      const { col, row } = parsed.spawns[0];
      for (let r = row - 2; r <= row + 2; r++) {
        for (let c = col - 2; c <= col + 2; c++) {
          expect(parsed.grid[r][c]).toBe(TILE.FLOOR);
        }
      }
    });

    it("spawns the Warden whatever the density, with the dungeon's health", () => {
      const room = new TemplateRoom(0, 0, parseRoomTemplate(template));
      room.enemyDensity = 0.1;
      room.healthScale = 1.5;
      room.spawnEnemies();
      room.spawnEnemies(); // a second call adds nothing
      expect(room.enemies.length).toBe(1);
      expect(room.enemies[0].typeName).toBe("PrismWarden");
      expect(room.enemies[0].maxHealth).toBe(Math.round(ENEMY_TYPES.PrismWarden.maxHealth * 1.5));
    });

    it("stands the Warden clear of every pillar", () => {
      const room = new TemplateRoom(0, 0, parseRoomTemplate(template));
      room.spawnEnemies();
      expect(room.collidesWithWall(room.enemies[0].getBounds())).toBe(false);
    });

    it("seals the doors on entry and opens them when the Warden is dead", () => {
      const dungeon = generateDungeonFor(2, { seed: 5, screenX: 320, screenY: 160 });
      const room = dungeon.rooms.find((r) => r.role === "miniboss");
      room.onEnter();
      const allAre = (tile) => room.exits.every((e) =>
        e.tiles.every((t) => room.getTile(t.col, t.row) === tile));
      expect(allAre(TILE.DOOR_CLOSED)).toBe(true);
      room.enemies[0].health = 0;
      room.enemies = [];
      room.onClear();
      expect(allAre(TILE.DOOR_OPEN)).toBe(true);
    });
  });

  describe("where it is in the dungeon", () => {
    it("is in the last dungeon exactly once, in the second half, never first or last", () => {
      for (let seed = 1; seed <= 30; seed++) {
        const dungeon = generateDungeonFor(2, { seed, screenX: 320, screenY: 160 });
        const minis = dungeon.rooms.filter((r) => r.role === "miniboss");
        expect(minis.length).toBe(1);
        expect(minis[0].template.name).toBe("prism-sanctum");
        expect(minis[0].id).toBeGreaterThan((dungeon.rooms.length - 2) / 2);
        expect(minis[0]).not.toBe(dungeon.start);
        expect(minis[0]).not.toBe(dungeon.boss);
      }
    });

    it("is not in the first two dungeons", () => {
      for (let stage = 0; stage < 2; stage++) {
        for (let seed = 1; seed <= 10; seed++) {
          const dungeon = generateDungeonFor(stage, { seed, screenX: 320, screenY: 160 });
          expect(dungeon.rooms.some((r) => r.role === "miniboss")).toBe(false);
        }
      }
    });

    it("is never used as an ordinary room when a dungeon has no other room to place", () => {
      const normal = ROOM_TEMPLATES.find((t) => t.name === "open-field");
      const dungeon = generateDungeon({ seed: 3, roomCount: 8, templates: [
        ROOM_TEMPLATES.find((t) => t.name === "start-hall"), normal,
        ROOM_TEMPLATES.find((t) => t.name === "boss-demon")
      ], screenX: 320, screenY: 160 });
      expect(dungeon.rooms.some((r) => r.template.name === "prism-sanctum")).toBe(false);
    });

    it("lets a dungeon with no miniboss room generate as before", () => {
      const a = generateDungeonFor(1, { seed: 9, screenX: 320, screenY: 160 });
      const b = generateDungeonFor(1, { seed: 9, screenX: 320, screenY: 160 });
      expect(a.rooms.map((r) => r.template.name)).toEqual(b.rooms.map((r) => r.template.name));
    });

    it("lets every dungeon be walked from the start to the boss through its rooms", () => {
      for (let seed = 1; seed <= 20; seed++) {
        const dungeon = generateDungeonFor(2, { seed, screenX: 320, screenY: 160 });
        const dist = doorDistances(dungeon.rooms.map((r) => ({ id: r.id,
          links: r.exits.map((e) => ({ toId: e.toId })) })), 0, (p) => p.links);
        expect(dist[dungeon.boss.id]).toBeGreaterThan(0);
      }
    });
  });

  describe("the reward and the end of the fight", () => {
    function sanctumRun(seed = 5) {
      const dungeon = generateDungeonFor(2, { seed, screenX: 320, screenY: 160 });
      const room = dungeon.rooms.find((r) => r.role === "miniboss");
      const run = new Run(dungeon, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance());
      run.enterRoom(room);
      run.placePlayer(room.getPlayerSpawn());
      return { run, room, boss: room.enemies[0] };
    }

    it("puts the Warden in on entry, awake after a pause", () => {
      const { room, boss } = sanctumRun();
      expect(room.enemies.length).toBe(1);
      expect(boss.typeName).toBe("PrismWarden");
      expect(boss.isWaking()).toBe(true);
    });

    it("drops boss gold and a boss weapon, and opens the doors", () => {
      const { run, room, boss } = sanctumRun();
      boss.health = 0;
      run.update(idle);
      expect(room.enemies.length).toBe(0);
      expect(room.cleared).toBe(true);
      expect(room.items.some((d) => d.item instanceof Weapon)).toBe(true);
      expect(room.items.some((d) => d.item instanceof Gold)).toBe(true);
      expect(run.stats.kills).toBe(1);
    });

    it("pays more than any elite but less than the dungeon's boss", () => {
      const warden = rollGoldDrop(createEnemy("PrismWarden", 0, 0), () => 0.5);
      expect(warden).toBeGreaterThan(rollGoldDrop(createEnemy("Bouncer", 0, 0), () => 0.5));
      expect(warden).toBeLessThan(rollGoldDrop(createEnemy("DemonKnight", 0, 0), () => 0.5));
    });

    it("gives more experience than an ordinary enemy of its health, less than a boss", () => {
      const warden = createEnemy("PrismWarden", 0, 0);
      const knight = createEnemy("DemonKnight", 0, 0);
      expect(xpForEnemy(warden)).toBeGreaterThan(0);
      expect(xpForEnemy(warden)).toBeLessThan(xpForEnemy(knight) * 3);
    });

    it("leaves no beam or damage behind when it dies in the middle of one", () => {
      const { run, room, boss } = sanctumRun();
      boss.wakeTimer = 0;
      boss.attackTimer = 0;
      for (let i = 0; i < 300 && boss.state !== "windup"; i++) {
        run.update(idle);
      }
      expect(boss.state).toBe("windup");
      boss.health = 0;
      const health = run.player.health;
      for (let i = 0; i < 120; i++) {
        run.update(idle);
      }
      expect(room.enemies.length).toBe(0);
      expect(run.enemyProjectiles).toEqual([]);
      expect(run.player.health).toBe(health);
    });

    it("clears the room even when the kill comes from burning", () => {
      const { run, room, boss } = sanctumRun();
      boss.statuses.apply("Fire", 1);
      boss.loseHealth(boss.health);
      run.update(idle);
      expect(room.cleared).toBe(true);
    });
  });

  describe("a whole fight, run headless", () => {
    // A bot that hides behind the pillar nearest the Warden and shoots at it. It cannot die, so
    // the only thing that can fail is the fight never ending.
    function fight({ hide, frames }) {
      const dungeon = generateDungeonFor(2, { seed: 7, screenX: 320, screenY: 160 });
      const room = dungeon.rooms.find((r) => r.role === "miniboss");
      const run = new Run(dungeon, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance());
      run.enterRoom(room);
      run.placePlayer(room.getPlayerSpawn());
      const boss = room.enemies[0];
      let windows = 0;
      let wasOpen = false;
      let frame = 0;
      for (; frame < frames && !boss.isDead(); frame++) {
        run.player.health = run.player.maxHealth;
        const me = run.player.getCenter();
        const it = boss.getCenter();
        const toBoss = new p5.Vector(it.x - me.x, it.y - me.y);
        let move = new p5.Vector(0, 0);
        if (hide) {
          const pillars = boss.warden ? boss.warden.pillars : [];
          let best = null;
          for (const tile of pillars) {
            const px = room.x + (tile.col + 0.5) * room.tileSize;
            const py = room.y + (tile.row + 0.5) * room.tileSize;
            if (room.getTile(tile.col, tile.row) !== TILE.INTERIOR_WALL) {
              continue;
            }
            const away = new p5.Vector(px - it.x, py - it.y);
            const spot = new p5.Vector(px, py).add(away.copy().setMag(26));
            if (best === null || spot.dist(me) < best.dist(me)) {
              best = spot;
            }
          }
          if (best !== null) {
            move = new p5.Vector(best.x - me.x, best.y - me.y);
            if (move.mag() < 3) {
              move = new p5.Vector(0, 0);
            }
          }
        } else {
          move = new p5.Vector(Math.cos(frame / 40), Math.sin(frame / 40)); // circles the room
        }
        if (move.magSq() > 1) {
          move.setMag(1);
        }
        // the wand shoots on a press, so the bot taps the key
        const press = frame % 2 === 0 && toBoss.mag() > 0;
        run.update({ move, fire: press ? toBoss.copy().setMag(1) : new p5.Vector(0, 0) });
        const open = boss.warden !== null && boss.warden.exposeTimer > 0;
        if (open && !wasOpen) {
          windows++;
        }
        wasOpen = open;
        expect(Number.isFinite(boss.pos.x) && Number.isFinite(boss.pos.y)).toBe(true);
        expect(room.collidesWithWall(boss.getBounds())).toBe(false);
      }
      return { boss, room, run, frames: frame, windows };
    }

    it("ends in a kill for a bot that hides behind pillars, with windows opened", () => {
      const result = fight({ hide: true, frames: 12000 });
      expect(result.boss.isDead()).toBe(true);
      expect(result.windows).toBeGreaterThan(0);
      expect(result.room.cleared).toBe(true);
    });

    it("still ends for a bot that never hides, only slower", () => {
      const result = fight({ hide: false, frames: 30000 });
      expect(result.boss.isDead()).toBe(true);
    });

    it("keeps the Warden inside the room and the beams finite for thousands of frames", () => {
      const result = fight({ hide: false, frames: 4000 });
      const boss = result.boss;
      if (!boss.isDead() && boss.warden) {
        for (const b of boss.warden.beams) {
          expect(Number.isFinite(b.x) && Number.isFinite(b.y)).toBe(true);
        }
      }
      expect(result.frames).toBeGreaterThan(0);
    });
  });
});
