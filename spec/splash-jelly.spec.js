describe("Splash Jelly", () => {
  const open = () => new NormalRoom(0, 0, 320, 160);
  const jelly = (x = 100, y = 80) => createEnemy("SplashJelly", x, y);

  it("is a Jelly with a little more health", () => {
    expect(ENEMY_TYPES.SplashJelly.maxHealth).toBeGreaterThan(ENEMY_TYPES.Jelly.maxHealth);
    expect(ENEMY_TYPES.SplashJelly.move).toBe("hop");
  });

  it("freezes when an Ice hit leaves it alive, and not for Fire or Electric", () => {
    for (const element of ["Fire", "Electric", null]) {
      const j = jelly();
      j.takeDamage(1, new p5.Vector(1, 0), element);
      expect(j.isFrozen()).toBeFalse();
    }
    const j = jelly();
    expect(j.takeDamage(1, new p5.Vector(1, 0), "Ice")).toBeTrue();
    expect(j.isFrozen()).toBeTrue();
    expect(j.isDead()).toBeFalse();
  });

  it("does not freeze when the Ice hit kills it", () => {
    const j = jelly();
    j.takeDamage(1000, new p5.Vector(1, 0), "Ice");
    expect(j.isDead()).toBeTrue();
    expect(j.isFrozen()).toBeFalse();
    expect(j.shattered).toBeFalse();
  });

  it("does nothing and cannot hurt the player while frozen", () => {
    const room = open();
    const player = new Player(100, 80, "Fire");
    const j = jelly(100, 80);
    j.takeDamage(1, new p5.Vector(1, 0), "Ice");
    const at = j.pos.copy();
    const health = player.health;
    for (let i = 0; i < 60; i++) {
      j.update(player, room);
      expect(j.damagePlayer(player)).toBeFalse();
    }
    expect(j.pos.x).toBe(at.x);
    expect(j.pos.y).toBe(at.y);
    expect(player.health).toBe(health);
  });

  it("thaws after a while", () => {
    const room = open();
    const player = new Player(10, 10, "Fire");
    const j = jelly();
    j.takeDamage(1, new p5.Vector(1, 0), "Ice");
    for (let i = 0; i < FROZEN_FRAMES; i++) {
      j.update(player, room);
    }
    expect(j.isFrozen()).toBeFalse();
    expect(j.shattered).toBeFalse();
  });

  it("shatters on any hit while frozen, whatever health is left", () => {
    const j = jelly();
    j.takeDamage(1, new p5.Vector(1, 0), "Ice");
    expect(j.health).toBeGreaterThan(1);
    expect(j.takeDamage(0.5, new p5.Vector(1, 0), null)).toBeTrue();
    expect(j.isDead()).toBeTrue();
    expect(j.shattered).toBeTrue();
  });

  it("throws eight icicles, one in each cardinal and diagonal direction", () => {
    const j = jelly();
    j.takeDamage(1, new p5.Vector(1, 0), "Ice");
    j.takeDamage(1, new p5.Vector(1, 0), null);
    const shots = j.icicleShots();
    expect(shots.length).toBe(8);
    const directions = shots.map((s) => [Math.round(s.vel.x / s.vel.mag()), Math.round(s.vel.y / s.vel.mag())].join());
    expect(new Set(directions).size).toBe(8);
    expect(shots.every((s) => s.shooter === "SplashJelly"
      && s.damage === ENEMY_TYPES.SplashJelly.shatter.damage && s.targetsEnemies)).toBeTrue();
  });

  it("icicles damage enemies without hurting the player", () => {
    const dungeon = generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 });
    const run = new Run(dungeon, "Fire", PLAYER_MODEL_NAMES[1], makeAppearance());
    run.room = open();
    run.player.pos.set(60, 72);
    run.player.vel.set(0, 0);
    const target = jelly(110, 72);
    target.startWakeDelay(100);
    target.contactDamage = 0;
    run.room.enemies = [target];
    const health = target.health;
    const playerHealth = run.player.health;
    const shot = jelly().icicleShots()[0];
    shot.pos.set(64, 76);
    run.enemyProjectiles = [shot];

    for (let i = 0; i < 30 && target.health === health; i++) {
      run.update({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) });
    }

    expect(target.health).toBeLessThan(health);
    expect(run.player.health).toBe(playerHealth);
  });

  it("slides when pushed and shatters on a wall", () => {
    const room = open();
    const player = new Player(10, 10, "Fire");
    const j = jelly(100, 80);
    j.takeDamage(1, new p5.Vector(1, 0), "Ice");
    j.pushFrozen(new p5.Vector(1, 0));
    let frames = 0;
    while (!j.shattered && frames < 400) {
      j.update(player, room);
      frames++;
    }
    expect(j.shattered).toBeTrue();
    expect(j.pos.x).toBeGreaterThan(200);
    expect(j.pos.y).toBeCloseTo(80, 0);
  });

  it("is pushed by the player walking into it, and by nothing else", () => {
    const j = jelly();
    j.takeDamage(1, new p5.Vector(1, 0), "Ice");
    j.pushFrozen(new p5.Vector(0, 0));
    expect(j.slide).toBeNull();
    const plain = jelly();
    plain.pushFrozen(new p5.Vector(1, 0));
    expect(plain.slide).toBeNull(); // only a frozen one slides
  });

  it("is drawn frozen, and its icicles are drawn pointing the way they fly", () => {
    const j = jelly();
    const sprite = ENEMY_ART.SplashJelly.sprite;
    expect(enemySpriteFrame(j, sprite, 0)).not.toBe(sprite.frozen);
    j.takeDamage(1, new p5.Vector(1, 0), "Ice");
    expect(enemySpriteFrame(j, sprite, 0)).toBe(sprite.frozen);
    expect(ENEMY_ART.SplashJelly.projectile.rotate).toBeTrue();
  });

  it("has a room and a letter", () => {
    expect(STAGE_1_ROOMS).toContain("splash-pool");
    const template = ROOM_TEMPLATES.find((room) => room.name === "splash-pool");
    const room = new TemplateRoom(0, 0, parseRoomTemplate(template));
    room.spawnEnemies();
    expect(room.enemies.filter((e) => e.typeName === "SplashJelly").length).toBe(3);
  });
  it("is shoved along by the player in a run, shatters on a wall, and the run throws the icicles", () => {
    const overworlds = createOverworlds(320, 160);
    const factory = () => generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 });
    const run = new Run(null, "Fire", PLAYER_MODEL_NAMES[1], makeAppearance(), overworlds, factory, null, null, 0);
    const player = run.player;
    const j = createEnemy("SplashJelly", player.pos.x + player.length + 1, player.pos.y);
    j.takeDamage(1, new p5.Vector(1, 0), "Ice");
    run.room.enemies = [j];
    run.enemyProjectiles = [];
    for (let i = 0; i < 300 && !j.shattered; i++) {
      run.update({ move: new p5.Vector(1, 0), fire: new p5.Vector(0, 0) });
    }
    expect(j.shattered).toBeTrue();
    expect(run.enemyProjectiles.filter((s) => s.shooter === "SplashJelly").length).toBeGreaterThanOrEqual(8);
  });

});
