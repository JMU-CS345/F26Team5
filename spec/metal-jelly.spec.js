describe("Metal Jelly", () => {
  const open = () => new NormalRoom(0, 0, 320, 160);
  const metal = (x = 160, y = 80) => {
    const enemy = new Enemy(x, y, "MetalJelly");
    enemy.attackTimer = 0;
    return enemy;
  };

  it("is slow and sturdy, with no weakness or strength to anything", () => {
    const type = ENEMY_TYPES.MetalJelly;
    expect(type.weakTo).toEqual([]);
    expect(type.resists).toEqual([]);
    expect(type.speed).toBeLessThan(ENEMY_TYPES.Jelly.speed);
    expect(type.maxHealth).toBeGreaterThan(ENEMY_TYPES.Jelly.maxHealth);
    expect(type.damageResist).toBeGreaterThan(0);
  });

  it("shrugs off the same share of every element's hit", () => {
    for (const element of ["Fire", "Ice", "Mind", null]) {
      const enemy = metal();
      enemy.takeDamage(1, null, element);
      expect(enemy.health).toBeCloseTo(enemy.type.maxHealth - (1 - enemy.type.damageResist));
    }
  });

  it("is not knocked back, and burning ignores the armor", () => {
    const enemy = metal();
    enemy.takeDamage(1, new p5.Vector(1, 0), null);
    expect(enemy.knockbackTimer).toBe(0);
    const burning = metal();
    burning.statuses.apply("Fire");
    let burned = 0;
    for (let i = 0; i < BURN_INTERVAL; i++) {
      burning.update(new Player(10, 10, "Fire"), open());
      burned += burning.burnTick;
    }
    expect(burned).toBe(BURN_DAMAGE);
  });

  it("rejects a bad damageResist value", () => {
    const bad = (value) => validateEnemyTypes({
      MetalJelly: { ...ENEMY_TYPES.MetalJelly, damageResist: value }
    });
    expect(bad(0.4).length).toBe(0);
    expect(bad(1).length).toBeGreaterThan(0);
    expect(bad(-0.1).length).toBeGreaterThan(0);
    expect(bad("a lot").length).toBeGreaterThan(0);
  });

  const play = (enemy, player, room, until, limit = 400) => {
    const shots = [];
    let frames = 0;
    while (frames < limit && !until(enemy, shots)) {
      enemy.update(player, room);
      shots.push(...enemy.tryAttack(player, room));
      frames++;
    }
    return { shots, frames };
  };

  it("hunches when it sees the player, then jumps high and comes down on them", () => {
    const room = open();
    const enemy = metal();
    const player = new Player(enemy.getCenter().x + 60 - 8, enemy.getCenter().y - 8, "Fire");
    enemy.tryAttack(player, room);
    expect(enemy.state).toBe("windup");
    const attack = enemy.type.attack;
    let highest = 0;
    const sprite = ENEMY_ART.MetalJelly.sprite;
    expect(enemySpriteFrame(enemy, sprite, 0)).toBe(sprite.poundFrames.hunch);
    play(enemy, player, room, (current) => {
      highest = Math.max(highest, current.z);
      return current.state === "recover";
    });
    expect(highest).toBeGreaterThan(attack.peak * 0.9);
    expect(enemySpriteFrame(enemy, sprite, 0)).toBe(sprite.poundFrames.slam);
    expect(enemy.getCenter().dist(player.getCenter())).toBeLessThan(6);
  });

  it("hurts a player it lands on, but not one that jumps over it", () => {
    const room = open();
    const enemy = metal();
    const player = new Player(enemy.getCenter().x + 60 - 8, enemy.getCenter().y - 8, "Fire");
    enemy.tryAttack(player, room);
    const { shots } = play(enemy, player, room, (current, projectiles) => projectiles.length > 0);
    const zone = shots.find((shot) => shot instanceof StompZone);
    expect(zone).toBeDefined();
    const health = player.health;
    expect(projectileHitsPlayer(zone, player)).toBeTrue();
    expect(player.health).toBeLessThan(health);

    const high = new Player(player.pos.x, player.pos.y, "Fire");
    high.z = 20;
    const highZone = new StompZone(player.getCenter().x, player.getCenter().y, 2, 36);
    expect(projectileHitsPlayer(highZone, high)).toBeFalse();
  });

  it("stops following the player for the last frames, so they can step away", () => {
    const room = open();
    const enemy = metal();
    const player = new Player(enemy.getCenter().x + 60 - 8, enemy.getCenter().y - 8, "Fire");
    enemy.tryAttack(player, room);
    const attack = enemy.type.attack;
    play(enemy, player, room,
      (current) => current.state === "attack" && current.stateTimer === attack.lock + 1);
    const spot = player.getCenter();
    player.pos.x += 50;
    play(enemy, player, room, (current) => current.state === "recover");
    expect(enemy.getCenter().dist(spot)).toBeLessThan(6);
    expect(enemy.getCenter().dist(player.getCenter())).toBeGreaterThan(40);
  });

  it("is not interrupted by a hit while it hunches", () => {
    const room = open();
    const enemy = metal();
    const player = new Player(enemy.getCenter().x + 60 - 8, enemy.getCenter().y - 8, "Fire");
    enemy.tryAttack(player, room);
    enemy.takeDamage(1, new p5.Vector(1, 0), null);
    expect(enemy.state).toBe("windup");
  });

  it("has a room and a letter, in the third dungeon", () => {
    const template = ROOM_TEMPLATES.find((room) => room.name === "metal-yard");
    const room = new TemplateRoom(0, 0, parseRoomTemplate(template));
    room.spawnEnemies();
    expect(room.enemies.filter((enemy) => enemy.typeName === "MetalJelly").length).toBe(3);
    expect(DUNGEON_DEFINITIONS.map((dungeon) => dungeon.rooms.includes("metal-yard")))
      .toEqual([false, false, true]);
  });

  it("shows dust and shakes the screen when it lands in a run", () => {
    const overworlds = createOverworlds(320, 160);
    const factory = () => generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 });
    const run = new Run(null, "Fire", PLAYER_MODEL_NAMES[1], makeAppearance(), overworlds, factory, null, null, 0);
    const enemy = metal(run.player.pos.x + 60, run.player.pos.y);
    run.room.enemies = [enemy];
    let shook = false;
    for (let i = 0; i < 300 && !shook; i++) {
      run.update({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) });
      shook = run.feel.shake >= STOMP_SHAKE && run.effects.list.some((effect) => effect.kind === "poof");
    }
    expect(shook).toBeTrue();
  });
});
