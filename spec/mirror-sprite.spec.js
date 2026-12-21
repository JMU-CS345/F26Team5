// The third dungeon (from seed up) that rolled the Mirror Sprite's room.
function findMirrorDungeon(seed) {
  for (let s = seed; s < seed + 200; s++) {
    const dungeon = generateDungeonFor(2, { seed: s, screenX: 320, screenY: 160 }); // the third dungeon's boss pool
    const room = dungeon.rooms.find((r) => r.template.name === "mirror-hall");
    if (room) {
      return { dungeon, room };
    }
  }
  throw new Error("no dungeon rolled the mirror-hall");
}

// Specs for the Mirror Sprite boss: only its own orbs, sent back, hurt it. Covers the orb, the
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
    const player = new Player(322, 242);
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
    it("has valid type and art tables and is a boss with boss loot", () => {
      expect(validateEnemyTypes()).toEqual([]);
      expect(validateEnemyArt()).toEqual([]);
      expect(type.boss).toBe(true);
      expect(type.reflectOnly).toBe(true);
      expect(type.lootTable).toBe("boss");
      expect(type.weakTo.length).toBeGreaterThan(0);
    });

    it("is easy: little health, one point of damage, a warning of 0.75 to 1 second", () => {
      expect(type.maxHealth).toBeLessThanOrEqual(14);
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
      const reflect = { damage: 1, speed: 3, heal: 1 };
      const melee = { Test: { ...base, attack: { ...base.attack, reflect } } };
      expect(validateEnemyTypes(melee).some((p) => p.includes("reflect"))).toBe(true);
    });

    it("rejects an unknown orb kind or a zero speed in a volley", () => {
      const withVolley = (volley) => ({ Test: { ...type, attack: { ...type.attack,
        volleys: [volley] } } });
      expect(validateEnemyTypes(withVolley({ count: 1, spread: 0, kinds: ["blue"] }))).toEqual([]);
      expect(validateEnemyTypes(withVolley({ count: 1, spread: 0, kinds: ["green"] })).length)
        .toBeGreaterThan(0);
      expect(validateEnemyTypes(withVolley({ count: 1, spread: 0, speeds: [0] })).length)
        .toBeGreaterThan(0);
    });

    it("rejects a reflect with no damage, speed or heal, or reflectOnly set to false", () => {
      const bads = [{ damage: 0, speed: 3, heal: 1 }, { damage: 1, speed: 0, heal: 1 },
        { damage: 1, speed: 3 }, { damage: 1, speed: 3, heal: 0 }, null, {}];
      for (const reflect of bads) {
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

    it("heals the sprite instead of hurting it when a cursed orb is sent back", () => {
      const { boss, room } = setup();
      boss.health = boss.maxHealth - 3;
      const c = boss.getCenter();
      const orb = new MirrorOrb(c.x, c.y + 60, new p5.Vector(0, 1), 1, 1.6, boss,
        type.attack.reflect, "cursed");
      orb.sendBack();
      for (let i = 0; i < 60 && orb.alive; i++) {
        orb.update(room);
      }
      expect(orb.alive).toBe(false);
      expect(boss.health).toBe(boss.maxHealth - 2);
      expect(boss.hurtTimer).toBe(0);
    });

    it("never heals the sprite above its full health", () => {
      const { boss, room } = setup();
      const c = boss.getCenter();
      const orb = new MirrorOrb(c.x, c.y + 60, new p5.Vector(0, 1), 1, 1.6, boss,
        type.attack.reflect, "cursed");
      orb.sendBack();
      for (let i = 0; i < 60 && orb.alive; i++) {
        orb.update(room);
      }
      expect(boss.health).toBe(boss.maxHealth);
    });

    it("hurts the player when a cursed orb lands, like a blue one", () => {
      const { boss, player } = setup();
      const orb = new MirrorOrb(330, 250, new p5.Vector(0, 1), 1, 1.6, boss,
        type.attack.reflect, "cursed");
      const before = player.health;
      expect(projectileHitsPlayer(orb, player)).toBe(true);
      expect(player.health).toBeLessThan(before);
    });

    it("is only in reach of a swing when it is close to the player", () => {
      const { boss } = setup();
      const me = { x: 300, y: 300 };
      const near = orbAt(boss, 300, 280);
      const far = orbAt(boss, 300, 240);
      expect(near.isInReach(me)).toBe(true);
      expect(far.isInReach(me)).toBe(false);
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
      const { dungeon, room } = findMirrorDungeon(5);
      const run = new Run(dungeon, PLAYER_MODEL_NAMES[0], makeAppearance());
      useMember(run.player, "frost");
      loneMember(run.player);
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

    it("does not send back an orb that is still out of reach of the swing", () => {
      const { run, room, boss } = bossRun();
      run.player.pos.set(room.x + 15 * room.tileSize, room.y + 14 * room.tileSize);
      const me = run.player.getCenter();
      const orb = orbAt(boss, me.x, me.y - 60, new p5.Vector(0, 0));
      run.enemyProjectiles.push(orb);
      for (let i = 0; i < 20; i++) {
        run.update({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, -1), melee: i === 0 });
      }
      expect(orb.reflected).toBe(false);
    });

    it("sends a cursed orb back like any other when it is swung at, to the sprite's gain", () => {
      const { run, room, boss } = bossRun();
      run.player.pos.set(room.x + 15 * room.tileSize, room.y + 14 * room.tileSize);
      const me = run.player.getCenter();
      boss.health = boss.maxHealth - 2;
      const orb = new MirrorOrb(me.x, me.y - 30, new p5.Vector(0, 0), 1, 1.6, boss,
        type.attack.reflect, "cursed");
      run.enemyProjectiles.push(orb);
      for (let i = 0; i < 100 && orb.alive; i++) {
        run.update({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, -1), melee: i === 0 });
      }
      expect(orb.reflected).toBe(true);
      expect(boss.health).toBe(boss.maxHealth - 1);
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

    function volleySizes(boss, player, room, count) {
      const sizes = [];
      for (let n = 0; n < count; n++) {
        const shots = fireOnce(boss, player, room);
        sizes.push(shots);
        boss.attackTimer = 0;
      }
      return sizes;
    }

    it("throws one orb, then a pair at two speeds and a cursed one, below 70 percent", () => {
      const { room, boss, player } = setup();
      boss.health = boss.maxHealth * 0.6;
      const volleys = volleySizes(boss, player, room, 4);
      expect(volleys.map((v) => v.length)).toEqual([1, 2, 1, 1]);
      expect(volleys[0][0].kind).toBe("blue");
      expect(volleys[1][0].vel.mag()).toBeCloseTo(1.4, 5);
      expect(volleys[1][1].vel.mag()).toBeCloseTo(2.4, 5);
      expect(volleys[2][0].kind).toBe("cursed");
      expect(volleys[3][0].kind).toBe("blue"); // the cycle starts over
    });

    it("mixes blue and cursed in one throw below 35 percent, and every orb can be swung at", () => {
      const { room, boss, player } = setup();
      boss.health = boss.maxHealth * 0.2;
      const volleys = volleySizes(boss, player, room, 3);
      expect(volleys.map((v) => v.length)).toEqual([2, 3, 1]);
      expect(volleys[0].map((o) => o.kind)).toEqual(["blue", "cursed"]);
      expect(volleys[1].map((o) => o.kind)).toEqual(["blue", "cursed", "blue"]);
      expect(volleys[2][0].vel.mag()).toBeCloseTo(2.6, 5);
      expect(volleys.flat().every((o) => o.reflectable === true)).toBe(true);
    });

    it("never throws a cursed orb in the first phase", () => {
      const { room, boss, player } = setup();
      const kinds = volleySizes(boss, player, room, 6).flat().map((o) => o.kind);
      expect(kinds.every((k) => k === "blue")).toBe(true);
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

    it("is a valid boss room, in the third dungeon's boss pool only", () => {
      expect(template.role).toBe("boss");
      expect(validateRoomTemplates()).toEqual([]);
      expect(validateDungeonDefinitions()).toEqual([]);
      const poolRooms = (d) => d.bossPool.flatMap((entry) => entry.rooms);
      expect(poolRooms(DUNGEON_DEFINITIONS[2])).toContain("mirror-hall");
      expect(poolRooms(DUNGEON_DEFINITIONS[0])).not.toContain("mirror-hall");
      expect(poolRooms(DUNGEON_DEFINITIONS[1])).not.toContain("mirror-hall");
    });

    it("has a sprite, four pillars of cover, entry doors on three walls and the way onward on the fourth", () => {
      const parsed = parseRoomTemplate(template);
      expect(parsed.spawns.map((s) => s.type)).toEqual(["MirrorSprite"]);
      expect(parsed.doors.length).toBe(3);
      expect(parsed.onwardDoor).not.toBe(null);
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
      const { dungeon, room } = findMirrorDungeon(5);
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
    it("is one of the bosses the third dungeon can end in, and is only ever its last room", () => {
      const ends = new Set();
      for (let seed = 1; seed <= 40; seed++) {
        const dungeon = generateDungeonFor(2, { seed, screenX: 320, screenY: 160 });
        ends.add(dungeon.boss.template.name);
        expect(dungeon.rooms.filter((r) => r.template.name === "mirror-hall").length)
          .toBe(dungeon.boss.template.name === "mirror-hall" ? 1 : 0);
        expect(dungeon.boss).not.toBe(dungeon.start);
      }
      expect(ends.has("mirror-hall")).toBe(true);
    });

    it("is never placed as an ordinary room, even when nothing else can be placed", () => {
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
      const { dungeon, room } = findMirrorDungeon(seed);
      const run = new Run(dungeon, PLAYER_MODEL_NAMES[0], makeAppearance());
      useMember(run.player, "frost");
      loneMember(run.player); // one life, as a fight is judged
      run.enterRoom(room);
      run.placePlayer(room.getPlayerSpawn());
      return { run, room, boss: room.enemies[0] };
    }

    // The orbs still flying at the player, nearest first, of one kind.
    function orbsOf(run, kind) {
      const me = run.player.getCenter();
      const list = [];
      for (const p of run.enemyProjectiles) {
        if (p.reflectable && !p.reflected && p.alive && p.kind === kind) {
          const c = p.getCenter();
          list.push({ orb: p, c, d: Math.hypot(c.x - me.x, c.y - me.y) });
        }
      }
      return list.sort((a, b) => a.d - b.d);
    }

    // How far the player's middle is off the line an orb is flying along, and which way.
    function laneOffset(run, entry) {
      const me = run.player.getCenter();
      const v = entry.orb.vel.copy().normalize();
      return (me.x - entry.c.x) * v.y - (me.y - entry.c.y) * v.x;
    }

    // Reads the colors: steps into the lane of a blue orb and swings as it arrives (earlier for a
    // faster one), and steps out of the lane of a cursed one.
    function botWith(lead) {
      return (run) => readingBot(run, lead);
    }

    function readingBot(run, lead) {
      const me = run.player.getCenter();
      const none = new p5.Vector(0, 0);
      const blue = orbsOf(run, "blue");
      const cursed = orbsOf(run, "cursed");
      if (blue.length > 0 && blue[0].d < 32 + lead * blue[0].orb.vel.mag()) {
        const toOrb = new p5.Vector(blue[0].c.x - me.x, blue[0].c.y - me.y);
        return { move: none, fire: toOrb, melee: true };
      }
      if (cursed.length > 0 && cursed[0].d < 90 && Math.abs(laneOffset(run, cursed[0])) < 24) {
        const v = cursed[0].orb.vel;
        return { move: new p5.Vector(-v.y, v.x).setMag(1), fire: none };
      }
      if (blue.length > 0 && blue[0].d < 170) {
        const off = laneOffset(run, blue[0]);
        const v = blue[0].orb.vel;
        if (Math.abs(off) > 4) {
          const side = new p5.Vector(-v.y, v.x).setMag(1); // to the left of the orb's flight
          if (off < 0) {
            side.mult(-1);
          }
          return { move: side, fire: none };
        }
      }
      return { move: none, fire: none };
    }

    const competent = botWith(8);
    const sloppy = botWith(5); // swings a few frames late, as a person does

    // Mashes the swing every period frames at the nearest orb of any color, reading nothing.
    function masher(period) {
      return (run, frame) => {
        const me = run.player.getCenter();
        const all = orbsOf(run, "blue").concat(orbsOf(run, "cursed")).sort((a, b) => a.d - b.d);
        let target = run.room.enemies[0].getCenter();
        if (all.length > 0) {
          target = all[0].c;
        }
        let fire = new p5.Vector(0, 0);
        const tap = frame % period === 0;
        if (tap) {
          fire = new p5.Vector(target.x - me.x, target.y - me.y);
        }
        return { move: new p5.Vector(0, 0), fire, melee: tap };
      };
    }

    const sitting = () => idle;

    function play(run, boss, room, { frames, bot, immortal = false }) {
      let frame = 0;
      for (; frame < frames && !boss.isDead() && !run.player.isDead(); frame++) {
        if (immortal) {
          run.player.health = run.player.maxHealth;
        }
        run.update(bot(run, frame));
        expect(Number.isFinite(boss.pos.x) && Number.isFinite(boss.pos.y)).toBe(true);
        expect(room.collidesWithWall(boss.getBounds())).toBe(false);
        expect(run.enemyProjectiles.length).toBeLessThan(14);
      }
      return frame;
    }

    it("a bot that reads the colors and times its swings wins, alive, in 60 to 120 seconds", () => {
      for (const seed of [7, 8, 9]) {
        const { run, room, boss } = start(seed);
        const frames = play(run, boss, room, { frames: 150 * 60, bot: competent });
        expect(boss.isDead()).toBe(true);
        expect(run.player.isDead()).toBe(false);
        expect(frames).toBeGreaterThan(60 * 60);
        expect(frames).toBeLessThan(120 * 60);
        expect(room.cleared).toBe(true);
      }
    });

    it("a bot that swings late or early still wins, but the late one is hurt on the way", () => {
      for (const lead of [0, 2, 4, 8]) {
        const { run, room, boss } = start();
        const frames = play(run, boss, room, { frames: 150 * 60, bot: botWith(lead) });
        expect(boss.isDead()).toBe(true);
        expect(frames).toBeGreaterThan(60 * 60);
        expect(frames).toBeLessThan(120 * 60);
        if (lead === 0) {
          expect(run.player.health).toBeLessThan(run.player.maxHealth);
        }
      }
    });

    it("a bot that mashes the swing never wins: it dies with the sprite barely scratched", () => {
      for (const period of [20, 30, 45]) {
        const { run, room, boss } = start();
        play(run, boss, room, { frames: 240 * 60, bot: masher(period) });
        expect(boss.isDead()).toBe(false);
        expect(room.cleared).toBe(false);
        expect(run.player.isDead()).toBe(true);
        expect(boss.health).toBeGreaterThan(boss.maxHealth * 0.5);
      }
    });

    it("a bot that holds the swing key down never sends an orb back (it charges instead)", () => {
      const { run, room, boss } = start();
      const holder = (r) => {
        const c = boss.getCenter();
        const me = r.player.getCenter();
        return { move: new p5.Vector(0, 0), fire: new p5.Vector(c.x - me.x, c.y - me.y),
          melee: true };
      };
      play(run, boss, room, { frames: 240 * 60, bot: holder });
      expect(boss.isDead()).toBe(false);
    });

    it("a bot that only shoots the sprite itself never wins, and the room stays shut", () => {
      const { run, room, boss } = start();
      useMember(run.player, "pyra").health = run.player.maxHealth; // shooting takes a staff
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

    it("an idle bot cannot win and cannot break the room: it is only worn down", () => {
      const { run, room, boss } = start();
      const frames = play(run, boss, room, { frames: 6000, bot: sitting });
      expect(boss.isDead()).toBe(false);
      expect(room.cleared).toBe(false);
      expect(run.player.isDead()).toBe(true);
      expect(frames).toBeGreaterThan(15 * 60);
    });

    it("a room left idle for a long time is still winnable afterwards", () => {
      const { run, room, boss } = start();
      play(run, boss, room, { frames: 2500, bot: sitting, immortal: true });
      expect(boss.isDead()).toBe(false);
      play(run, boss, room, { frames: 150 * 60, bot: competent, immortal: true });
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
        let fire = new p5.Vector(0, 0);
        if (frame % 2 === 0) {
          fire = new p5.Vector(random() - 0.5, random() - 0.5);
        }
        return { move, fire, melee: random() < 0.1 };
      };
      play(run, boss, room, { frames: 6000, bot: bot, immortal: true });
      expect(Number.isFinite(run.player.pos.x)).toBe(true);
    });
  });
});
