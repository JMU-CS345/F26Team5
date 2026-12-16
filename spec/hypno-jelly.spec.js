describe("Hypno Jelly", () => {
  const open = () => new NormalRoom(0, 0, 320, 160);
  const noInput = () => ({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) });

  it("hops like a Jelly, resists Electric, and keeps sending rings through its attack", () => {
    const type = ENEMY_TYPES.HypnoJelly;
    expect(type.move).toBe("hop");
    expect(type.attack.kind).toBe("hypnosis");
    expect(type.resists).toContain("Electric");
    expect(type.weakTo.length).toBeGreaterThan(0);
    expect(type.attack.recover - HYPNO_REVERSE_FRAMES).toBeGreaterThan(type.attack.interval * 2);
  });

  it("starts only when the player is close, beside it and in sight", () => {
    const room = open();
    const start = (dx, dy) => {
      const jelly = new Enemy(160, 80, "HypnoJelly");
      const center = jelly.getCenter();
      const player = new Player(center.x + dx - 8, center.y + dy - 8, "Fire");
      jelly.attackTimer = 0;
      jelly.tryAttack(player, room);
      return jelly.state;
    };
    expect(start(50, 0)).toBe("windup");
    expect(start(-50, 6)).toBe("windup");
    expect(start(120, 0)).not.toBe("windup");
    expect(start(40, 40)).not.toBe("windup");
  });

  it("winds up, sends a ring toward the player and stands still while it lasts", () => {
    const room = open();
    const jelly = new Enemy(160, 80, "HypnoJelly");
    const center = jelly.getCenter();
    const player = new Player(center.x - 50 - 8, center.y - 8, "Fire");
    jelly.attackTimer = 0;
    jelly.tryAttack(player, room);
    let rings = [];
    for (let i = 0; i < jelly.type.attack.windup + 2; i++) {
      jelly.update(player, room);
      rings = rings.concat(jelly.tryAttack(player, room));
    }
    expect(rings.length).toBe(1);
    expect(rings[0] instanceof HypnoRingProjectile).toBeTrue();
    expect(rings[0].vel.x).toBeLessThan(0);
    const at = jelly.pos.copy();
    const attack = jelly.type.attack;
    let frames = 0;
    while (jelly.state === "recover" && frames < 400) {
      jelly.update(player, room);
      const sent = jelly.tryAttack(player, room);
      rings = rings.concat(sent);
      frames++;
      expect(jelly.pos.x).toBe(at.x);
    }
    const expected = 1 + Math.floor((attack.recover - HYPNO_REVERSE_FRAMES - 1) / attack.interval);
    expect(rings.length).toBe(expected);
    expect(rings.length).toBeGreaterThanOrEqual(3);
    expect(rings.every((ring) => ring.vel.x < 0)).toBeTrue();
    expect(jelly.state).toBe("idle");
  });

  it("grows through three sizes, flashes, holds at full size and vanishes", () => {
    const ring = new HypnoRingProjectile(100, 80, 1, 0.7, 240);
    const room = { collidesWithWall: () => false };
    const stages = [];
    const colors = new Set();
    const heights = [];
    for (let i = 0; i < HYPNO_RING_LIFE + 2 && ring.alive; i++) {
      stages.push(ring.stage());
      colors.add(Math.floor(ring.frameIndex() / 3));
      heights.push(ring.width);
      ring.update(room);
    }
    expect(ring.alive).toBeFalse();
    expect(stages[0]).toBe(0);
    expect(stages[HYPNO_STAGE_FRAMES]).toBe(1);
    expect(stages[HYPNO_STAGE_FRAMES * 2]).toBe(2);
    expect(stages[stages.length - 1]).toBe(2);
    expect([...colors].sort()).toEqual([0, 1]);
    expect(Math.max(...heights)).toBe(HYPNO_STAGE_HEIGHTS[2]);
    expect(heights[0]).toBe(HYPNO_STAGE_HEIGHTS[0]);
  });

  it("breaks on a wall", () => {
    const ring = new HypnoRingProjectile(100, 80, 1, 0.7, 240);
    ring.update({ collidesWithWall: () => true });
    expect(ring.alive).toBeFalse();
  });

  it("reverses controls instead of hurting, and wears off", () => {
    const player = new Player(100, 80, "Fire");
    const ring = new HypnoRingProjectile(player.getCenter().x, player.getCenter().y, 1, 0.7, 5);
    const health = player.health;
    expect(projectileHitsPlayer(ring, player)).toBeTrue();
    expect(player.health).toBe(health);
    expect(player.isHypnotized()).toBeTrue();
    expect(ring.alive).toBeFalse();
  });

  it("reverses walking in a run for the right time", () => {
    const overworlds = createOverworlds(320, 160);
    const factory = () => generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 });
    const run = new Run(null, "Fire", PLAYER_MODEL_NAMES[1], makeAppearance(), overworlds, factory, null, null, 0);
    run.room.enemies = [];
    const player = run.player;
    const startX = player.pos.x;
    run.update({ move: new p5.Vector(1, 0), fire: new p5.Vector(0, 0) });
    expect(player.pos.x).toBeGreaterThan(startX);
    player.hypnotize(3);
    const before = player.pos.x;
    run.update({ move: new p5.Vector(1, 0), fire: new p5.Vector(0, 0) });
    expect(player.pos.x).toBeLessThan(before);
    run.update(noInput());
    run.update(noInput());
    expect(player.isHypnotized()).toBeFalse();
    const after = player.pos.x;
    run.update({ move: new p5.Vector(1, 0), fire: new p5.Vector(0, 0) });
    expect(player.pos.x).toBeGreaterThan(after);
  });

  it("plays the windup, looping and recovery poses", () => {
    const jelly = new Enemy(100, 80, "HypnoJelly");
    const sprite = ENEMY_ART.HypnoJelly.sprite;
    const frames = sprite.hypnosisFrames;
    jelly.setState("windup", jelly.type.attack.windup);
    expect(enemySpriteFrame(jelly, sprite, 0)).toBe(frames[0]);
    jelly.stateTimer = Math.round(jelly.type.attack.windup * 0.5) - 1;
    expect(enemySpriteFrame(jelly, sprite, 0)).toBe(frames[2]);
    jelly.stateTimer = 1;
    expect(enemySpriteFrame(jelly, sprite, 0)).toBe(frames[3]);
    jelly.setState("recover", jelly.type.attack.recover);
    const looped = new Set();
    for (let age = 0; age < 40; age++) {
      jelly.age = age;
      looped.add(enemySpriteFrame(jelly, sprite, 0));
    }
    expect([...looped]).toEqual(jasmine.arrayContaining([frames[2], frames[3]]));
    expect(looped.size).toBe(2);
    jelly.stateTimer = HYPNO_REVERSE_FRAMES - 1;
    expect(enemySpriteFrame(jelly, sprite, 0)).toBe(frames[1]);
    jelly.stateTimer = 3;
    expect(enemySpriteFrame(jelly, sprite, 0)).toBe(frames[0]);
  });

  it("has a room available in the second and third dungeons", () => {
    const template = ROOM_TEMPLATES.find((room) => room.name === "hypno-hall");
    const room = new TemplateRoom(0, 0, parseRoomTemplate(template));
    room.spawnEnemies();
    expect(room.enemies.filter((enemy) => enemy.typeName === "HypnoJelly").length).toBe(2);
    expect(DUNGEON_DEFINITIONS.map((dungeon) => dungeon.rooms.includes("hypno-hall")))
      .toEqual([false, true, true]);
  });
});

describe("Hypno Jelly rewards", () => {
  it("pays gold without needing an attack damage value", () => {
    expect(Number.isFinite(enemyPower(ENEMY_TYPES.HypnoJelly))).toBeTrue();
    const pieces = dropMoneyFor(new Enemy(0, 0, "HypnoJelly"), () => 0.5);
    expect(pieces.length).toBeGreaterThan(0);
  });
});
