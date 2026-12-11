describe("Rackette", () => {
  const setUp = () => {
    const enemy = createEnemy("Rackette", 100, 100);
    enemy.wakeTimer = 0;
    enemy.spawnTimer = 0;
    const shot = new Projectile(108, 108, new p5.Vector(1, 0), 3);
    return { enemy, shot };
  };

  it("knocks a shot back without being hurt", () => {
    const { enemy, shot } = setUp();
    expect(enemy.damageFromProjectile(shot)).toBeFalse();
    expect(enemy.health).toBe(enemy.maxHealth);
    expect(shot.alive).toBeTrue();
    expect(shot.reflected).toBeTrue();
    expect(shot.vel.x).toBeLessThan(0);
    expect(shot.damage).toBe(1);
  });

  it("turns to the shot and swings, then faces the way it did before", () => {
    const { enemy, shot } = setUp();
    const facing = enemy.facingDir;
    enemy.damageFromProjectile(shot);
    expect(enemy.state).toBe("swing");
    expect(enemy.facingDir).toBe("left");
    expect(enemy.isPlanted()).toBeTrue();
    const player = new Player(1000, 1000);
    for (let i = 0; i < enemy.type.swingFrames; i++) {
      enemy.update(player, null);
    }
    expect(enemy.state).toBe("idle");
    expect(enemy.facingDir).toBe(facing);
  });

  it("is hit by a shot while stunned", () => {
    const { enemy, shot } = setUp();
    enemy.stun(30);
    expect(enemy.damageFromProjectile(shot)).toBeTrue();
    expect(enemy.health).toBeLessThan(enemy.maxHealth);
  });

  it("draws each swing pose at its own size", () => {
    const walk = ENEMY_ART.Rackette.sprite.walk;
    expect([walk.down.swing.w, walk.up.swing.w, walk.right.swing.w, walk.left.swing.w])
      .toEqual([16, 16, 32, 32]);
  });
});
