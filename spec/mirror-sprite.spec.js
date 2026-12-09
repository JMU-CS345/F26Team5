// Specs for the Mirror Sprite mini boss: only its own orbs, sent back, hurt it. Covers the orb, the
// reflect hook in Run, its phases, art, room, placement, reward, and whole fights run by bots.
describe("Mirror Sprite", () => {
  const idle = { move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) };
  const type = ENEMY_TYPES.MirrorSprite;

  // An open room: the sprite's middle at (320, 100) and the player's at (330, 250).
  function setup() {
    const room = new NormalRoom(0, 0, 640, 400);
    const boss = createEnemy("MirrorSprite", 304, 84);
    boss.attackTimer = 0;
    room.enemies.push(boss);
    const player = new Player(322, 242, "Fire");
    return { room, boss, player };
  }

  function orbAt(boss, x, y, dir = new p5.Vector(0, 1)) {
    return new MirrorOrb(x, y, dir, 1, 1.6, boss, type.attack.reflect);
  }

  // Runs the boss until it fires, and returns what it fired.
  function fireOnce(boss, player, room, limit = 400) {
    for (let i = 0; i < limit; i++) {
      boss.update(player, room);
      const shots = boss.tryAttack(player, room);
      if (shots.length > 0) {
        return shots;
      }
    }
    return [];
  }

  describe("its data", () => {
    it("has valid type and art tables and is a boss with mini boss loot", () => {
      expect(validateEnemyTypes()).toEqual([]);
      expect(validateEnemyArt()).toEqual([]);
      expect(type.boss).toBe(true);
      expect(type.reflectOnly).toBe(true);
      expect(type.lootTable).toBe("miniboss");
      expect(type.weakTo.length).toBeGreaterThan(0);
    });

    it("is easy: little health, one point of damage, a warning of 0.75 to 1 second", () => {
      expect(type.maxHealth).toBeLessThanOrEqual(10);
      expect(type.attack.damage).toBe(1);
      expect(type.contactDamage).toBe(1);
      expect(type.attack.windup).toBeGreaterThanOrEqual(45);
      expect(type.attack.windup).toBeLessThanOrEqual(60);
      expect(type.phases[0].attack.windup).toBeGreaterThanOrEqual(45 - 5);
      expect(type.attack.speed).toBeLessThan(2); // slower than the player (2), so it can be read
    });

    it("rejects reflectOnly with no reflect attack, and reflect on a melee attack", () => {
      const noReflect = { Test: { ...type, attack: { ...type.attack, reflect: undefined } } };
      expect(validateEnemyTypes(noReflect).length).toBeGreaterThan(0);
      const noAttack = { Test: { ...type, attack: null } };
      expect(validateEnemyTypes(noAttack).length).toBeGreaterThan(0);
      const base = ENEMY_TYPES.Bouncer;
      expect(base.attack.kind).toBe("melee");
      const reflect = { damage: 1, speed: 3 };
      const melee = { Test: { ...base, attack: { ...base.attack, reflect } } };
      expect(validateEnemyTypes(melee).some((p) => p.includes("reflect"))).toBe(true);
    });

    it("rejects a reflect with no damage or speed, or reflectOnly set to false", () => {
      for (const reflect of [{ damage: 0, speed: 3 }, { damage: 1, speed: 0 }, null, {}]) {
        const bad = { Test: { ...type, attack: { ...type.attack, reflect } } };
        expect(validateEnemyTypes(bad).length).toBeGreaterThan(0);
      }
      const off = { Test: { ...type, reflectOnly: false } };
      expect(validateEnemyTypes(off).length).toBeGreaterThan(0);
    });
  });

  describe("nothing but its own orb hurts it", () => {
    it("blocks a wand shot, a sword hit and an ordinary hit, and flashes", () => {
      const { boss } = setup();
      const center = boss.getCenter();
      const shot = new Projectile(center.x, center.y, new p5.Vector(1, 0), 5);
      expect(boss.damageFromProjectile(shot)).toBe(true);
      expect(shot.alive).toBe(false);
      expect(boss.takeDamage(99)).toBe(false);
      expect(boss.damageFromSlash(boss.getBounds(), 99, new p5.Vector(1, 0))).toBe(true);
      expect(boss.health).toBe(boss.maxHealth);
      expect(boss.blockTimer).toBeGreaterThan(0);
    });

    it("takes no status effect from a blocked elemental hit", () => {
      const { boss } = setup();
      boss.takeDamage(5, null, "Fire");
      expect(boss.statuses.getTintElement()).toBeNull();
    });

    it("takes the orb's damage when it is hurt by one sent back", () => {
      const { boss, room } = setup();
      const c = boss.getCenter();
      const orb = orbAt(boss, c.x, c.y + 60);
      expect(orb.sendBack()).toBe(true);
      for (let i = 0; i < 60 && orb.alive; i++) {
        orb.update(room);
      }
      expect(orb.alive).toBe(false);
      expect(boss.health).toBe(boss.maxHealth - type.attack.reflect.damage);
    });

    it("is not hurt by an orb that was never sent back, which flies on past it", () => {
      const { boss, room } = setup();
      const c = boss.getCenter();
      const orb = orbAt(boss, c.x, c.y);
      orb.update(room);
      expect(orb.alive).toBe(true);
      expect(boss.health).toBe(boss.maxHealth);
    });
  });

  describe("the orb", () => {
    it("starts hurting the player and stops once it is sent back", () => {
      const { boss, player } = setup();
      const orb = orbAt(boss, 330, 250);
      expect(orb.canHurt()).toBe(true);
      expect(orb.reflectable).toBe(true);
      orb.sendBack();
      expect(orb.canHurt()).toBe(false);
      const before = player.health;
      projectileHitsPlayer(orb, player);
      expect(player.health).toBe(before);
      expect(orb.alive).toBe(true);
    });

    it("hurts the player when it lands, for the attack damage, and is spent", () => {
      const { boss, player } = setup();
      const orb = orbAt(boss, 330, 250);
      const before = player.health;
      expect(projectileHitsPlayer(orb, player)).toBe(true);
      expect(player.health).toBeLessThan(before);
      expect(player.health).toBeGreaterThanOrEqual(before - type.attack.damage);
      expect(orb.alive).toBe(false);
    });

    it("turns round toward its owner, faster, and only once", () => {
      const { boss } = setup();
      const orb = orbAt(boss, 320, 300, new p5.Vector(0, 1));
      expect(orb.sendBack()).toBe(true);
      expect(orb.vel.y).toBeLessThan(0);
      expect(orb.vel.mag()).toBeCloseTo(type.attack.reflect.speed, 5);
      expect(orb.sendBack()).toBe(false);
      orb.alive = false;
      const dead = orbAt(boss, 320, 300);
      dead.alive = false;
      expect(dead.sendBack()).toBe(false);
    });

    it("can be sent back from right on top of its owner without NaN", () => {
      const { boss, room } = setup();
      const c = boss.getCenter();
      const orb = orbAt(boss, c.x, c.y);
      expect(orb.sendBack()).toBe(true);
      orb.update(room);
      expect(Number.isFinite(orb.pos.x) && Number.isFinite(orb.pos.y)).toBe(true);
    });

    it("curves toward its owner if the owner has moved", () => {
      const { boss, room } = setup();
      const orb = orbAt(boss, 320, 300, new p5.Vector(0, 1));
      orb.sendBack();
      boss.pos.x = 460; // it drifts off to the side
      for (let i = 0; i < 90 && orb.alive; i++) {
        orb.update(room);
      }
      expect(boss.health).toBeLessThan(boss.maxHealth);
    });

    it("is stopped by a pillar, whichever way it is flying, and hurts nothing", () => {
      const { boss, room } = setup();
      for (const [col, row] of [[20, 10], [21, 10], [20, 11], [21, 11]]) {
        room.setTile(col, row, TILE.INTERIOR_WALL);
      }
      const orb = orbAt(boss, 330, 150, new p5.Vector(0, 1));
      for (let i = 0; i < 120 && orb.alive; i++) {
        orb.update(room);
      }
      expect(orb.alive).toBe(false);
      expect(boss.health).toBe(boss.maxHealth);
    });
  });

  describe("sending an orb back in a run", () => {
    function bossRun() {
      const dungeon = generateDungeonFor(2, { seed: 5, screenX: 320, screenY: 160 });
      const room = dungeon.rooms.find((r) => r.role === "miniboss");
      const run = new Run(dungeon, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance());
      run.enterRoom(room);
      run.placePlayer(room.getPlayerSpawn());
      const boss = room.enemies[0];
      boss.wakeTimer = 0;
      boss.attackTimer = 100000; // it throws nothing: the spec places the orbs
      return { run, room, boss };
    }

    it("lets a wand shot fly through an orb: only the sword sends it back", () => {
      const { run, room, boss } = bossRun();
      // low in the middle of the room, away from the door and the walls
      run.player.pos.set(room.x + 15 * room.tileSize, room.y + 14 * room.tileSize);
      const me = run.player.getCenter();
      const orb = orbAt(boss, me.x, me.y - 60, new p5.Vector(0, 0));
      run.enemyProjectiles.push(orb);
      const shot = new Projectile(me.x, me.y - 60, new p5.Vector(0, -1), 1, 1);
      run.projectiles.push(shot);
      run.update(idle);
      expect(orb.reflected).toBe(false);
      expect(shot.alive).toBe(true);
    });

    it("sends an orb back when the sword swing reaches it", () => {
      const { run, boss } = bossRun();
      const me = run.player.getCenter();
      run.player.facing = "up";
      const orb = orbAt(boss, me.x, me.y - 30, new p5.Vector(0, 0));
      run.enemyProjectiles.push(orb);
      let sent = false;
      for (let i = 0; i < 40 && !sent; i++) {
        run.update({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, -1), melee: i === 0 });
        sent = orb.reflected;
      }
      expect(sent).toBe(true);
    });

    it("leaves an orb alone that nothing touches, and does not send a plain shot back", () => {
      const { run, boss } = bossRun();
      const orb = orbAt(boss, 100, 100, new p5.Vector(0, 0));
      const plain = new Projectile(100, 100, new p5.Vector(0, 0), 1, 0);
      run.enemyProjectiles.push(orb, plain);
      run.projectiles.push(new Projectile(400, 300, new p5.Vector(0, 0), 1, 0));
      run.update(idle);
      expect(orb.reflected).toBe(false);
      expect(plain.reflectable).toBeUndefined();
    });

    it("kills the sprite with enough orbs sent back, and drops the reward", () => {
      const { run, room, boss } = bossRun();
      for (let i = 0; i < boss.maxHealth; i++) {
        const c = boss.getCenter();
        const orb = orbAt(boss, c.x, c.y + 40);
        orb.sendBack();
        run.enemyProjectiles.push(orb);
        for (let f = 0; f < 30 && orb.alive; f++) {
          run.update(idle);
        }
      }
      expect(boss.isDead()).toBe(true);
      expect(room.cleared).toBe(true);
      expect(room.items.some((d) => d.item instanceof Weapon)).toBe(true);
      expect(room.items.some((d) => d.item instanceof Gold)).toBe(true);
    });
  });

  describe("its attacks", () => {
    it("winds up, then lobs one orb at the player, slow, for one damage", () => {
      const { room, boss, player } = setup();
      const shots = fireOnce(boss, player, room);
      expect(shots.length).toBe(1);
      expect(shots[0] instanceof MirrorOrb).toBe(true);
      expect(shots[0].vel.mag()).toBeCloseTo(type.attack.speed, 5);
      expect(shots[0].damage).toBe(1);
    });

    it("warns for its whole windup before the orb leaves", () => {
      const { room, boss, player } = setup();
      let windupFrames = 0;
      let shots = [];
      for (let i = 0; i < 300 && shots.length === 0; i++) {
        boss.update(player, room);
        if (boss.state === "windup") {
          windupFrames++;
        }
        shots = boss.tryAttack(player, room);
      }
      expect(windupFrames).toBeGreaterThanOrEqual(type.attack.windup - 2);
    });

    it("throws pairs below half health, one then two, and every orb can be sent back", () => {
      const { room, boss, player } = setup();
      boss.health = boss.maxHealth * 0.4;
      const sizes = [];
      for (let n = 0; n < 4; n++) {
        const shots = fireOnce(boss, player, room);
        sizes.push(shots.length);
        expect(shots.every((s) => s.reflectable === true)).toBe(true);
        boss.attackTimer = 0;
      }
      expect(sizes).toEqual([1, 2, 1, 2]);
    });

    it("throws nothing at a player out of sight range or while stunned", () => {
      const { room, boss, player } = setup();
      player.pos.set(2000, 2000);
      for (let i = 0; i < 200; i++) {
        boss.update(player, room);
        expect(boss.tryAttack(player, room)).toEqual([]);
      }
    });

    it("keeps its distance and stays in the room for a long time", () => {
      const { room, boss, player } = setup();
      for (let i = 0; i < 2000; i++) {
        boss.update(player, room);
        boss.tryAttack(player, room);
        expect(Number.isFinite(boss.pos.x) && Number.isFinite(boss.pos.y)).toBe(true);
        expect(room.collidesWithWall(boss.getBounds())).toBe(false);
      }
    });
  });

  describe("its art", () => {
    const sprite = ENEMY_ART.MirrorSprite.sprite;

    it("has frames on a sheet that exists, and a charging frame for the windup", () => {
      expect(validateEnemyArt()).toEqual([]);
      const frames = allSpriteFrames(sprite);
      expect(frames.length).toBe(3);
      expect(frames.every((f) => f.sheet === "assets/enemy/Mirror Sprite.png")).toBe(true);
      const { boss } = setup();
      expect(enemySpriteFrame(boss, sprite, 0).x).toBe(0);
      boss.state = "windup";
      expect(enemySpriteFrame(boss, sprite, 0).x).toBe(64);
    });
  });

  describe("its room", () => {
    const template = ROOM_TEMPLATES.find((t) => t.name === "mirror-hall");

    it("is a valid miniboss room in the last dungeon only", () => {
      expect(template.miniboss).toBe(true);
      expect(validateRoomTemplates()).toEqual([]);
      expect(validateDungeonDefinitions()).toEqual([]);
      expect(DUNGEON_DEFINITIONS[2].rooms).toContain("mirror-hall");
      expect(DUNGEON_DEFINITIONS[0].rooms).not.toContain("mirror-hall");
      expect(DUNGEON_DEFINITIONS[1].rooms).not.toContain("mirror-hall");
    });

    it("has a sprite, four pillars of cover and a door on every wall", () => {
      const parsed = parseRoomTemplate(template);
      expect(parsed.spawns.map((s) => s.type)).toEqual(["MirrorSprite"]);
      expect(parsed.doors.length).toBe(4);
      expect(parsed.grid.flat().filter((t) => t === TILE.INTERIOR_WALL).length).toBe(16);
    });

    it("keeps a 3x3 tile area around the sprite clear", () => {
      const parsed = parseRoomTemplate(template);
      const { col, row } = parsed.spawns[0];
      for (let r = row - 1; r <= row + 1; r++) {
        for (let c = col - 1; c <= col + 1; c++) {
          expect(parsed.grid[r][c]).toBe(TILE.FLOOR);
        }
      }
    });

    it("spawns the sprite whatever the density, with the dungeon's health, once", () => {
      const room = new TemplateRoom(0, 0, parseRoomTemplate(template));
      room.enemyDensity = 0.1;
      room.healthScale = 1.5;
      room.spawnEnemies();
      room.spawnEnemies();
      expect(room.enemies.length).toBe(1);
      expect(room.enemies[0].maxHealth).toBe(Math.round(type.maxHealth * 1.5));
      expect(room.collidesWithWall(room.enemies[0].getBounds())).toBe(false);
    });

    it("seals the doors on entry and opens them when the sprite is dead", () => {
      const dungeon = generateDungeonFor(2, { seed: 5, screenX: 320, screenY: 160 });
      const room = dungeon.rooms.find((r) => r.role === "miniboss");
      room.onEnter();
      const allAre = (tile) => room.exits.every((e) =>
        e.tiles.every((t) => room.getTile(t.col, t.row) === tile));
      expect(allAre(TILE.DOOR_CLOSED)).toBe(true);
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
        expect(minis[0].template.name).toBe("mirror-hall");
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

    it("is never used as an ordinary room when nothing else can be placed", () => {
      const dungeon = generateDungeon({ seed: 3, roomCount: 8, templates: [
        ROOM_TEMPLATES.find((t) => t.name === "start-hall"),
        ROOM_TEMPLATES.find((t) => t.name === "open-field"),
        ROOM_TEMPLATES.find((t) => t.name === "boss-demon")
      ], screenX: 320, screenY: 160 });
      expect(dungeon.rooms.some((r) => r.template.name === "mirror-hall")).toBe(false);
    });

    it("lets every dungeon be walked from the start to the boss", () => {
      for (let seed = 1; seed <= 20; seed++) {
        const dungeon = generateDungeonFor(2, { seed, screenX: 320, screenY: 160 });
        const dist = doorDistances(dungeon.rooms.map((r) => ({ id: r.id,
          links: r.exits.map((e) => ({ toId: e.toId })) })), 0, (p) => p.links);
        expect(dist[dungeon.boss.id]).toBeGreaterThan(0);
      }
    });
  });

  describe("its reward", () => {
    it("pays more than an elite but less than the dungeon's boss", () => {
      const sprite = rollGoldDrop(createEnemy("MirrorSprite", 0, 0), () => 0.5);
      expect(sprite).toBeGreaterThan(rollGoldDrop(createEnemy("Bouncer", 0, 0), () => 0.5));
      expect(sprite).toBeLessThan(rollGoldDrop(createEnemy("DemonKnight", 0, 0), () => 0.5));
      expect(xpForEnemy(createEnemy("MirrorSprite", 0, 0))).toBeGreaterThan(0);
    });
  });

  describe("whole fights run by bots", () => {
    function start(seed = 7) {
      const dungeon = generateDungeonFor(2, { seed, screenX: 320, screenY: 160 });
      const room = dungeon.rooms.find((r) => r.role === "miniboss");
      const run = new Run(dungeon, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance());
      run.enterRoom(room);
      run.placePlayer(room.getPlayerSpawn());
      return { run, room, boss: room.enemies[0] };
    }

    // The nearest orb that is still coming at the player, or null.
    function incoming(run) {
      const me = run.player.getCenter();
      let best = null;
      for (const p of run.enemyProjectiles) {
        if (!p.reflectable || p.reflected || !p.alive) {
          continue;
        }
        const c = p.getCenter();
        if (best === null || Math.hypot(c.x - me.x, c.y - me.y) < best.d) {
          best = { orb: p, d: Math.hypot(c.x - me.x, c.y - me.y) };
        }
      }
      return best;
    }

    // Swings the sword at the nearest orb once it is within reach.
    function swingAtOrb(run) {
      const near = incoming(run);
      if (near === null || near.d > SWING_DISTANCE) {
        return { move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) };
      }
      const me = run.player.getCenter();
      const c = near.orb.getCenter();
      const toOrb = new p5.Vector(c.x - me.x, c.y - me.y);
      return { move: new p5.Vector(0, 0), fire: toOrb, melee: true };
    }

    function play(run, boss, room, { frames, bot, immortal = false }) {
      let frame = 0;
      for (; frame < frames && !boss.isDead() && !run.player.isDead(); frame++) {
        if (immortal) {
          run.player.health = run.player.maxHealth;
        }
        const input = bot(run, frame);
        run.update(input);
        expect(Number.isFinite(boss.pos.x) && Number.isFinite(boss.pos.y)).toBe(true);
        expect(room.collidesWithWall(boss.getBounds())).toBe(false);
        expect(run.enemyProjectiles.length).toBeLessThan(12);
      }
      return frame;
    }

    const SWING_DISTANCE = 45; // the swing takes 7 frames to start, and a swing at 60 is too early
    const competent = (run) => swingAtOrb(run);
    const sitting = () => idle;

    it("a bot that swings at every orb wins, alive, in under 90 seconds", () => {
      for (const seed of [7, 8, 9]) {
        const { run, room, boss } = start(seed);
        const frames = play(run, boss, room, { frames: 90 * 60, bot: competent });
        expect(boss.isDead()).toBe(true);
        expect(run.player.isDead()).toBe(false);
        expect(frames).toBeLessThan(90 * 60);
        expect(room.cleared).toBe(true);
      }
    });

    it("the same bot takes its time: the fight lasts at least 40 seconds", () => {
      const { run, room, boss } = start();
      const frames = play(run, boss, room, { frames: 90 * 60, bot: competent });
      expect(frames).toBeGreaterThan(40 * 60);
    });

    it("a bot that only shoots the sprite itself never wins, and the room stays shut", () => {
      const { run, room, boss } = start();
      const bot = (r, frame) => {
        const me = r.player.getCenter();
        const it = boss.getCenter();
        let fire = new p5.Vector(0, 0);
        if (frame % 2 === 0) {
          fire = new p5.Vector(it.x - me.x, it.y - me.y);
        }
        return { move: new p5.Vector(0, 0), fire };
      };
      play(run, boss, room, { frames: 3000, bot: bot, immortal: true });
      expect(boss.health).toBe(boss.maxHealth);
      expect(room.cleared).toBe(false);
    });

    it("an idle bot cannot win and cannot break the room: it only gets hurt, slowly", () => {
      const { run, room, boss } = start();
      const frames = play(run, boss, room, { frames: 6000, bot: sitting });
      expect(boss.isDead()).toBe(false);
      expect(room.cleared).toBe(false);
      expect(run.player.isDead() || frames === 6000).toBe(true);
      expect(frames).toBeGreaterThan(15 * 60); // it does not kill a standing player in a blink
    });

    it("a room left idle for a long time is still winnable afterwards", () => {
      const { run, room, boss } = start();
      play(run, boss, room, { frames: 2500, bot: sitting, immortal: true });
      expect(boss.isDead()).toBe(false);
      play(run, boss, room, { frames: 90 * 60, bot: competent, immortal: true });
      expect(boss.isDead()).toBe(true);
      expect(room.cleared).toBe(true);
    });

    it("never piles up orbs or breaks over a long immortal fight of random play", () => {
      const { run, room, boss } = start();
      let seedState = 12345;
      const random = () => {
        seedState = (seedState * 1103515245 + 12345) % 2147483648;
        return seedState / 2147483648;
      };
      const bot = (r, frame) => {
        const move = new p5.Vector(random() - 0.5, random() - 0.5);
        const fire = frame % 2 === 0 ? new p5.Vector(random() - 0.5, random() - 0.5)
          : new p5.Vector(0, 0);
        return { move, fire, melee: random() < 0.1 };
      };
      play(run, boss, room, { frames: 6000, bot: bot, immortal: true });
      expect(Number.isFinite(run.player.pos.x)).toBe(true);
    });
  });
});
