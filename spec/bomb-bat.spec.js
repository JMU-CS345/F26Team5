describe("Bomb Bat", () => {
  const setUp = () => {
    const bat = createEnemy("BombBat", 100, 100);
    bat.wakeTimer = 0;
    bat.spawnTimer = 0;
    const template = ROOM_TEMPLATES.find((room) => room.name === "ballrog-den");
    const room = new TemplateRoom(0, 0, parseRoomTemplate(template));
    return { bat, room, player: new Player(260, 100) };
  };

  it("is slower than the Bat", () => {
    expect(ENEMY_TYPES.BombBat.speed).toBeLessThan(ENEMY_TYPES.Bat.speed);
  });

  it("slows to a stop and then blows itself up", () => {
    const { bat, room, player } = setUp();
    const { chaseFrames, slowFrames, stopFrames } = bat.type;
    const steps = [];
    for (let i = 1; i < chaseFrames + slowFrames + stopFrames; i++) {
      const before = bat.pos.copy();
      player.pos.set(bat.pos.x + 150, bat.pos.y);
      bat.update(player, room);
      steps.push(bat.pos.dist(before));
    }
    const midSlow = steps[chaseFrames + slowFrames / 2];
    expect(midSlow).toBeLessThan(steps[0]);
    expect(midSlow).toBeGreaterThan(0);
    expect(steps[steps.length - 1]).toBe(0);
    expect(bat.isDead()).toBeFalse();
    bat.update(player, room);
    expect(bat.isDead()).toBeTrue();
    expect(bat.selfDestructed).toBeTrue();
  });

  it("keeps its fuse where it is while stunned", () => {
    const { bat, room, player } = setUp();
    bat.update(player, room);
    bat.stun(20);
    for (let i = 0; i < 20; i++) {
      bat.update(player, room);
    }
    expect(bat.fuse).toBe(1);
  });
});

describe("Bomb Bat in a run", () => {
  const none = () => new p5.Vector(0, 0);

  const setUp = () => {
    const dungeon = generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 });
    const run = new Run(dungeon, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance());
    const center = run.player.getCenter();
    const bat = new Enemy(center.x + 10, center.y - 8, "BombBat");
    run.room.enemies = [bat];
    run.room.items = [];
    return { run, bat };
  };

  it("blows up when killed, hurting the player beside it", () => {
    const { run, bat } = setUp();
    const health = run.player.health;
    bat.takeDamage(bat.maxHealth);
    run.update({ move: none(), fire: none() });
    expect(run.player.health).toBeLessThan(health);
    expect(run.player.xp).toBeGreaterThan(0);
  });

  it("gives nothing when its own fuse sets it off", () => {
    const { run, bat } = setUp();
    bat.selfDestructed = true;
    bat.takeDamage(bat.maxHealth);
    run.update({ move: none(), fire: none() });
    expect(run.player.xp).toBe(0);
    expect(run.stats.kills).toBe(0);
  });
});
