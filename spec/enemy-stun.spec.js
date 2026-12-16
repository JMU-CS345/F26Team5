// Enemy stun: a stunned enemy cannot move, attack or hurt anyone. The Brass Widow's Electric hits use it.

// An enemy that is awake and ready, so nothing about spawning gets in the way.
function readyEnemy(x, y, typeName = "Jelly") {
  const enemy = new Enemy(x, y, typeName);
  enemy.spawnTimer = 0;
  enemy.wakeTimer = 0;
  return enemy;
}

describe("Enemy stun", function () {
  it("is a timer that counts down and ends", function () {
    const enemy = readyEnemy(40, 40);
    const player = new Player(200, 200, "Fire");
    const floor = new NormalRoom(0, 0, 320, 320);
    expect(enemy.isStunned()).toBe(false);
    enemy.stun(30);
    expect(enemy.isStunned()).toBe(true);
    for (let i = 0; i < 29; i++) {
      enemy.update(player, floor);
    }
    expect(enemy.isStunned()).toBe(true);
    enemy.update(player, floor);
    expect(enemy.isStunned()).toBe(false);
  });

  it("keeps an enemy where it is, which would otherwise come for the player", function () {
    const floor = new NormalRoom(0, 0, 320, 320);
    const player = new Player(200, 200, "Fire");
    const free = readyEnemy(100, 200);
    const stunned = readyEnemy(100, 200);
    stunned.stun(200);
    for (let i = 0; i < 60; i++) {
      free.update(player, floor);
      stunned.update(player, floor);
    }
    expect(free.pos.x).not.toBe(100);
    expect(stunned.pos.x).toBe(100);
    expect(stunned.pos.y).toBe(200);
  });

  it("goes on again when the stun is over", function () {
    const floor = new NormalRoom(0, 0, 320, 320);
    const player = new Player(200, 200, "Fire");
    const enemy = readyEnemy(100, 200);
    enemy.stun(20);
    for (let i = 0; i < 20; i++) {
      enemy.update(player, floor);
    }
    expect(enemy.pos.x).toBe(100);
    for (let i = 0; i < 60; i++) {
      enemy.update(player, floor);
    }
    expect(enemy.pos.x).not.toBe(100);
  });

  it("stops an enemy hurting the player by touch", function () {
    const player = new Player(40, 40, "Fire");
    const enemy = readyEnemy(40, 40);
    enemy.stun(60);
    expect(enemy.damagePlayer(player)).toBe(false);
    expect(player.health).toBe(player.maxHealth);
    enemy.stunTimer = 0;
    expect(enemy.damagePlayer(player)).toBe(true);
  });

  it("stops an enemy attacking", function () {
    const shooterName = ENEMY_TYPE_NAMES.find((name) => ENEMY_TYPES[name].attack && ENEMY_TYPES[name].attack.kind === "shoot");
    const floor = new NormalRoom(0, 0, 320, 320);
    const player = new Player(200, 100, "Fire");
    const enemy = readyEnemy(100, 100, shooterName);
    enemy.stun(100);
    expect(enemy.tryAttack(player, floor)).toEqual([]);
  });

  it("drops an attack in the middle of being made", function () {
    const enemy = readyEnemy(100, 100, "Skeleton");
    enemy.memory.swinging = true;
    enemy.stun(100);
    expect(enemy.memory).toEqual({});
  });

  it("does not stop an enemy being hurt or shoved", function () {
    const floor = new NormalRoom(0, 0, 320, 320);
    const player = new Player(250, 250, "Fire");
    const enemy = readyEnemy(100, 100);
    enemy.stun(100);
    const health = enemy.health;
    enemy.takeDamage(1, new p5.Vector(1, 0));
    expect(enemy.health).toBe(health - 1);
    const before = enemy.pos.x;
    enemy.update(player, floor);
    expect(enemy.pos.x).toBeGreaterThan(before);
    expect(enemy.isStunned()).toBe(true);
  });

  it("is not cut short by a shorter stun, but is made longer by a longer one", function () {
    const enemy = readyEnemy(40, 40);
    enemy.stun(100);
    enemy.stun(30);
    expect(enemy.stunTimer).toBe(100);
    enemy.stun(150);
    expect(enemy.stunTimer).toBe(150);
  });

  it("lasts a boss only part as long", function () {
    const boss = readyEnemy(40, 40, "DemonKnight");
    expect(boss.type.boss).toBe(true);
    boss.stun(100);
    expect(boss.stunTimer).toBe(Math.round(100 * STUN_BOSS_FRACTION));
    expect(boss.stunTimer).toBeLessThan(100);
    expect(boss.stunTimer).toBeGreaterThan(0);
  });

  it("does nothing to a dead enemy, or for no time", function () {
    const dead = readyEnemy(40, 40);
    dead.health = 0;
    dead.stun(100);
    expect(dead.isStunned()).toBe(false);
    const alive = readyEnemy(40, 40);
    alive.stun(0);
    expect(alive.isStunned()).toBe(false);
  });

  it("makes a hopping Jelly land and stay down", function () {
    const floor = new NormalRoom(0, 0, 320, 320);
    const player = new Player(250, 250, "Fire");
    const jelly = readyEnemy(100, 100, "Jelly");
    for (let i = 0; i < 400 && jelly.z === 0; i++) {
      jelly.update(player, floor); // until it is in the air
    }
    jelly.stun(100);
    for (let i = 0; i < 30; i++) {
      jelly.update(player, floor);
    }
    expect(jelly.z).toBe(0);
  });
});
