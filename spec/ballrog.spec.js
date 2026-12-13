describe("Ballrog", () => {
  const room = () => {
    const template = ROOM_TEMPLATES.find((t) => t.name === "ballrog-den");
    return new TemplateRoom(0, 0, parseRoomTemplate(template));
  };

  it("spins in place until a back hit launches him in the hit direction", () => {
    const boss = createEnemy("Ballrog", 100, 100);
    const den = room();
    const start = boss.pos.copy();
    ENEMY_MOVES.spin.run(boss, null, den);
    expect(boss.spinAngle).toBeGreaterThan(0);
    expect(boss.pos.x).toBe(start.x);
    expect(boss.pos.y).toBe(start.y);
    expect(boss.spinVelocity).toBeNull();
    den.enemies = [boss, createEnemy("Jelly", 100, 100)];
    boss.separate(den);
    expect(boss.pos.x).toBe(start.x);
    expect(boss.pos.y).toBe(start.y);

    expect(boss.takeDamage(1, new p5.Vector(0, -1))).toBeFalse();
    expect(boss.takeDamage(1)).toBeFalse();
    expect(boss.spinLevel).toBe(0);
    expect(boss.takeDamage(1, new p5.Vector(0, 1))).toBeTrue();
    expect(boss.health).toBe(boss.maxHealth);
    expect(boss.spinLevel).toBe(1);
    expect(boss.spinVelocity).toEqual({ x: 0, y: 1 });
    expect(boss.spinMomentum).toBe(1);
    ENEMY_MOVES.spin.run(boss, null, den);
    expect(boss.pos.y).toBeGreaterThan(start.y);
    for (let i = 0; i < 6; i++) {
      boss.takeDamage(1, new p5.Vector(0, 1));
    }
    expect(boss.spinLevel).toBe(boss.type.maxSpinLevel);
    expect(boss.health).toBe(boss.maxHealth);

    const center = boss.getCenter();
    const shot = new Projectile(center.x, center.y, new p5.Vector(1, 0));
    expect(boss.damageFromProjectile(shot)).toBeTrue();
    expect(shot.alive).toBeFalse();
    expect(boss.spinLevel).toBe(boss.type.maxSpinLevel);
    expect(boss.health).toBe(boss.maxHealth);
  });

  it("keeps spinning in place during the room-entry wake delay", () => {
    const boss = createEnemy("Ballrog", 100, 100);
    const den = room();
    boss.spinVelocity = { x: 1, y: 0 };
    boss.spinMomentum = 1;
    boss.spinLevel = 3;
    boss.startWakeDelay(2);
    const start = boss.pos.copy();
    const angle = boss.spinAngle;

    boss.update(null, den);
    expect(boss.spinAngle).toBeGreaterThan(angle);
    expect(boss.pos.x).toBe(start.x);
    expect(boss.pos.y).toBe(start.y);
    expect(boss.spinVelocity).toBeNull();
    expect(boss.spinLevel).toBe(0);

    expect(boss.takeDamage(1, new p5.Vector(0, 1))).toBeTrue();
    boss.update(null, den);
    expect(boss.pos.x).toBe(start.x);
    expect(boss.pos.y).toBe(start.y);
    expect(boss.spinVelocity).toEqual({ x: 0, y: 1 });
    expect(boss.wakeTimer).toBe(0);
    ENEMY_MOVES.spin.run(boss, null, den);
    expect(boss.pos.y).toBeGreaterThan(start.y);
  });

  it("takes damage from a spiked wall but not a bare one", () => {
    const den = room();
    const ts = den.tileSize;
    for (const [col, expectedSpin, expectedHealth] of [[5, 2, 1], [10.2, 0, 0]]) {
      const boss = createEnemy("Ballrog", col * ts, ts + 0.5);
      boss.spinLevel = 2;
      boss.spinVelocity = { x: 0, y: -1 };
      boss.spinMomentum = 1;
      ENEMY_MOVES.spin.run(boss, null, den);
      expect(boss.spinVelocity.y).toBe(1);
      expect(boss.spinLevel).toBe(expectedSpin);
      expect(boss.health).toBe(boss.maxHealth - expectedHealth);
    }
  });

  it("gradually slows down after hitting a wall spike", () => {
    const den = room();
    const boss = createEnemy("Ballrog", 5 * den.tileSize, den.tileSize + 0.5);
    boss.spinLevel = 2;
    boss.spinVelocity = { x: 0, y: -1 };
    boss.spinMomentum = 1;

    ENEMY_MOVES.spin.run(boss, null, den);
    const afterSpikeY = boss.pos.y;
    expect(boss.spinDecelerationTimer).toBe(ENEMY_SPIN_DECELERATION_FRAMES);
    expect(boss.spinLevel).toBe(2);
    for (let i = 0; i < ENEMY_SPIN_DECELERATION_FRAMES / 2; i++) {
      ENEMY_MOVES.spin.run(boss, null, den);
    }
    expect(boss.spinDecelerationTimer).toBe(ENEMY_SPIN_DECELERATION_FRAMES / 2);
    expect(boss.spinMomentum).toBe(0.5);
    expect(boss.spinLevel).toBe(2);
    expect(boss.pos.y).toBeGreaterThan(afterSpikeY);

    for (let i = 0; i < ENEMY_SPIN_DECELERATION_FRAMES / 2; i++) {
      ENEMY_MOVES.spin.run(boss, null, den);
    }
    expect(boss.spinDecelerationTimer).toBe(0);
    expect(boss.spinMomentum).toBe(0);
    expect(boss.spinVelocity).toBeNull();
    expect(boss.spinLevel).toBe(0);
  });

  it("only adds explicitly placed wall spikes to rooms containing him", () => {
    const editor = new RoomEditor();
    editor.paint(12, 7, "R");
    expect(parseRoomTemplate(editor.toTemplate()).wallSpikes).toEqual([]);
    expect(validateRoomTemplates([editor.toTemplate()]))
      .toContain("new-room: a room with Ballrog needs at least one wall spike");
    expect(editor.paint(10, 0, WALL_SPIKE_TOOL)).toBeTrue();
    expect(parseRoomTemplate(editor.toTemplate()).wallSpikes).toEqual([
      { side: "N", col: 10, row: 0 }
    ]);
    expect(validateRoomTemplates([editor.toTemplate()])).toEqual([]);
  });

  it("is one of the bosses the first two dungeons can end in, and is only ever its last room", () => {
    const ends = new Set();
    for (let seed = 1; seed <= 40; seed++) {
      const dungeon = generateDungeonFor(0, { seed });
      ends.add(dungeon.boss.template.name);
      expect(dungeon.rooms.filter((r) => r.template.name === "ballrog-den").length)
        .toBe(dungeon.boss.template.name === "ballrog-den" ? 1 : 0);
      expect(generateDungeonFor(2, { seed }).rooms.some((r) => r.template.name === "ballrog-den")).toBe(false);
    }
    expect(ends.has("ballrog-den")).toBe(true);
  });
});

describe("Ballrog's attack pattern", () => {
  it("stalks, charges and throws fire off the walls, without hurting himself", () => {
    const den = new TemplateRoom(0, 0, parseRoomTemplate(ROOM_TEMPLATES.find((t) => t.name === "ballrog-den")));
    const boss = createEnemy("Ballrog", 200, 120);
    const player = new Player(80, 120, "Fire");
    const modes = new Set();
    let shots = 0;
    for (let i = 0; i < 600; i++) {
      ENEMY_MOVES.spin.run(boss, player, den);
      shots += boss.tryAttack(player, den).length;
      modes.add(boss.memory.ballrog.mode);
    }
    expect([...modes].sort()).toEqual(["charge", "dizzy", "stalk", "windup"]);
    expect(shots).toBeGreaterThan(0);
    expect(boss.health).toBe(boss.maxHealth);
  });
});

describe("Aiming Ballrog", () => {
  it("angles him away from the side he is struck on", () => {
    const launch = (offset) => {
      const boss = createEnemy("Ballrog", 100, 100);
      const c = boss.getCenter();
      boss.damageFromSlash({ x: c.x + offset - 5, y: c.y - 35, w: 10, h: 10 }, 1, new p5.Vector(0, 1));
      return boss.spinVelocity;
    };
    expect(launch(0).x).toBeCloseTo(0);
    expect(launch(-20).x).toBeGreaterThan(0.4);
    expect(launch(20).x).toBeLessThan(-0.4);
    expect(launch(20).y).toBeGreaterThan(0.6);
  });
});
