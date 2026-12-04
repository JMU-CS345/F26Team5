describe("Melee combo", function () {
  const none = () => new p5.Vector(0, 0);
  const right = () => new p5.Vector(1, 0);
  let player;

  // Presses the melee key for one frame, then lets go.
  const press = () => {
    player.fire(none(), true);
    player.update();
    player.fire(none(), false);
  };
  const finishSwing = () => {
    while (player.isSlashing()) {
      player.fire(none(), false);
      player.update();
    }
  };
  const framesLeft = () => {
    const swing = player.getMeleeWeapon().swing;
    return swing.windup + swing.reaches.length + swing.recover - player.slashFrames;
  };

  beforeEach(function () {
    player = new Player(100, 100, "Fire");
  });

  it("swings with the ranged weapon out, toward the facing or the aim", function () {
    player.facing = "left";
    player.fire(none(), true);
    expect(player.isSlashing()).toBe(true);
    expect(player.facing).toBe("left");
    expect(player.isMeleeActive()).toBe(false);
    player = new Player(100, 100, "Fire");
    player.fire(right(), true);
    expect(player.facing).toBe("right");
  });

  it("takes its stats from the weapon", function () {
    const sword = player.getMeleeWeapon();
    sword.damage = 7;
    expect(player.getSlashDamage()).toBe(7);
  });

  it("chains a press buffered near the end of a swing, three deep, then starts over", function () {
    press();
    const steps = [player.comboStep];
    for (let i = 0; i < 3; i++) {
      while (framesLeft() > 4) {
        player.fire(none(), false);
        player.update();
      }
      press();
      finishSwing();
      player.fire(none(), false);
      expect(player.isSlashing()).toBe(true);
      steps.push(player.comboStep);
    }
    expect(steps).toEqual([1, 2, 3, 1]);
  });

  it("forgets a press made too early", function () {
    press();
    press();
    finishSwing();
    player.fire(none(), false);
    expect(player.isSlashing()).toBe(false);
  });

  it("resets the combo after a pause", function () {
    press();
    finishSwing();
    for (let i = 0; i <= COMBO_WINDOW_FRAMES; i++) {
      player.update();
    }
    press();
    expect(player.comboStep).toBe(1);
  });

  it("shoves harder with the finisher", function () {
    press();
    expect(player.getSlashKnockback()).toBe(1);
    player.comboStep = 3;
    expect(player.getSlashKnockback()).toBe(FINISHER_KNOCKBACK);
  });

  it("hits only in front", function () {
    const dungeon = generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 });
    const run = new Run(dungeon, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance());
    const p = run.player;
    const front = new Enemy(p.pos.x + 18, p.pos.y);
    const back = new Enemy(p.pos.x - 18, p.pos.y);
    run.room.enemies = [front, back];
    p.facing = "right";
    p.startSlash();
    while (p.isSlashing()) {
      run.resolveSlash();
      p.update();
    }
    expect(front.health).toBeLessThan(front.maxHealth);
    expect(back.health).toBe(back.maxHealth);
  });

  it("heals the player by the weapon's life steal", function () {
    const dungeon = generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 });
    const run = new Run(dungeon, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance());
    run.player.health = 1;
    run.player.getMeleeWeapon().lifeSteal = 0.5;
    const enemy = new Enemy(run.player.pos.x + 18, run.player.pos.y);
    enemy.health = 100;
    run.room.enemies = [enemy];
    run.player.facing = "right";
    run.player.startSlash();
    while (run.player.getSlashPhase() !== "active") {
      run.player.update();
    }
    run.resolveSlash();
    expect(run.player.health).toBeCloseTo(1 + 0.5 * (100 - enemy.health));
  });
});
