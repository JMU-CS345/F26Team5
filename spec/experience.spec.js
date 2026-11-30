// Experience points: what enemies pay when they die, and the player's running total.
// Shared helpers live in helpers.js.

describe("xpForEnemy", function () {
  const xp = (typeName) => xpForEnemy(new Enemy(0, 0, typeName));

  it("pays an enemy's power times XP_PER_POWER", function () {
    expect(xp("Jelly")).toBe(enemyPower(ENEMY_TYPES.Jelly) * XP_PER_POWER);
    expect(xp("Bat")).toBe(enemyPower(ENEMY_TYPES.Bat) * XP_PER_POWER);
    expect(xp("Jelly")).toBe(10);
  });

  it("pays a stronger enemy more than a weaker one", function () {
    expect(xp("Bat")).toBeLessThan(xp("Ghoul"));
    expect(xp("Skeleton")).toBeLessThan(xp("PeeperJr"));
    expect(xp("PeeperJr")).toBeLessThan(xp("DemonKnight"));
  });

  it("pays the boss three times its power, with its loot table's multiplier", function () {
    expect(LOOT_TABLES.boss.xpMultiplier).toBe(3);
    expect(xp("DemonKnight")).toBe(enemyPower(ENEMY_TYPES.DemonKnight) * XP_PER_POWER * 3);
  });

  it("pays more for an enemy a room spawned with extra health", function () {
    const tough = new Enemy(0, 0, "Jelly");
    tough.maxHealth *= 3;
    expect(xpForEnemy(tough)).toBeGreaterThan(xp("Jelly"));
  });

  it("is a whole number of at least 1 for every enemy type", function () {
    for (const name of ENEMY_TYPE_NAMES) {
      const amount = xp(name);
      expect(Number.isInteger(amount)).toBe(true);
      expect(amount).toBeGreaterThanOrEqual(1);
    }
  });

  it("never pays the same enemy two different amounts, unlike gold", function () {
    expect(xp("Ghoul")).toBe(xp("Ghoul"));
  });

  it("still pays for an enemy that fell into a pit", function () {
    const enemy = new Enemy(0, 0, "Jelly");
    enemy.fell = true;
    expect(xpForEnemy(enemy)).toBe(xp("Jelly"));
  });
});

describe("Player experience", function () {
  let player;
  beforeEach(function () {
    player = new Player(0, 0, "Fire");
  });

  it("starts at 0", function () {
    expect(player.xp).toBe(0);
  });

  it("adds up and returns the new total", function () {
    expect(player.gainXp(10)).toBe(10);
    expect(player.gainXp(5)).toBe(15);
    expect(player.xp).toBe(15);
  });

  it("can gain nothing", function () {
    expect(player.gainXp(0)).toBe(0);
  });

  it("rejects an amount that is not a whole number of 0 or more", function () {
    for (const bad of [-1, 1.5, NaN, Infinity, "10", null, undefined]) {
      expect(() => player.gainXp(bad)).toThrowError(TypeError);
    }
    expect(player.xp).toBe(0);
  });

  it("is not shared between players", function () {
    player.gainXp(7);
    expect(new Player(0, 0, "Fire").xp).toBe(0);
  });

  it("is not lost by taking damage or by jumping", function () {
    player.gainXp(20);
    player.takeDamage(1);
    player.jump();
    player.update(null);
    expect(player.xp).toBe(20);
  });
});

describe("Run and experience", function () {
  const none = () => new p5.Vector(0, 0);
  let run;

  beforeEach(function () {
    const dungeon = generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 });
    run = new Run(dungeon, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance());
  });

  function killInRoom(...typeNames) {
    const center = run.player.getCenter();
    const enemies = typeNames.map((name, i) => new Enemy(center.x + 40 + i * 20, center.y, name));
    run.room.enemies = enemies;
    run.room.items = [];
    enemies.forEach((enemy) => enemy.takeDamage(enemy.maxHealth));
    return enemies;
  }

  it("gives the player the experience of an enemy the moment it dies", function () {
    const [jelly] = killInRoom("Jelly");
    expect(run.player.xp).toBe(0);
    run.update({ move: none(), fire: none() });
    expect(run.player.xp).toBe(xpForEnemy(jelly));
  });

  it("adds up several enemies killed on the same frame", function () {
    const enemies = killInRoom("Jelly", "Ghoul", "Bat");
    run.update({ move: none(), fire: none() });
    expect(run.player.xp).toBe(enemies.reduce((sum, e) => sum + xpForEnemy(e), 0));
  });

  it("pays once for each enemy, not again on later frames", function () {
    const [jelly] = killInRoom("Jelly");
    for (let i = 0; i < 10; i++) {
      run.update({ move: none(), fire: none() });
    }
    expect(run.player.xp).toBe(xpForEnemy(jelly));
  });

  it("gives nothing for an enemy that is still alive", function () {
    const center = run.player.getCenter();
    run.room.enemies = [new Enemy(center.x + 40, center.y, "Jelly")];
    run.update({ move: none(), fire: none() });
    expect(run.player.xp).toBe(0);
  });

  it("still gives experience for an enemy that fell into a pit, though it leaves no gold", function () {
    const [jelly] = killInRoom("Jelly");
    jelly.fell = true;
    run.update({ move: none(), fire: none() });
    expect(run.player.xp).toBe(xpForEnemy(jelly));
    expect(run.room.items.length).toBe(0);
  });
});

describe("the XP counter", function () {
  it("reads XP and the amount", function () {
    const player = new Player(0, 0, "Fire");
    player.gainXp(42);
    expect(xpHudText(player)).toBe("XP: 42");
  });
});
