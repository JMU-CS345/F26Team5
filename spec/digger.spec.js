describe("Digger", () => {
  const openRoom = (pit = false) => ({
    collidesWithWall: () => false,
    isPitAt: () => pit
  });
  const boulder = (dir = new p5.Vector(1, 0)) => new BoulderProjectile(100, 100, dir, 1, 1.6);

  it("wanders like a Shadow Wizard and shovels a boulder", () => {
    const type = ENEMY_TYPES.Digger;
    expect(type.move).toBe(ENEMY_TYPES.ShadowWizardPurple.move);
    expect(type.attack.projectile).toBe("boulder");
    const digger = createEnemy("Digger", 100, 100);
    const shots = fireShots(digger, new p5.Vector(1, 0), type.attack);
    expect(shots.length).toBe(1);
    expect(shots[0] instanceof BoulderProjectile).toBeTrue();
    expect(shots[0].shooter).toBe("Digger");
  });

  it("hops along the floor", () => {
    const shot = boulder();
    const room = openRoom();
    let highest = 0;
    let landings = 0;
    let wasInAir = false;
    for (let i = 0; i < 80; i++) {
      shot.update(room);
      highest = Math.max(highest, shot.z);
      if (wasInAir && shot.z === 0) {
        landings++;
      }
      wasInAir = shot.z > 0;
    }
    expect(shot.alive).toBeTrue();
    expect(highest).toBeGreaterThan(4);
    expect(landings).toBeGreaterThanOrEqual(3);
    expect(shot.pos.x).toBeGreaterThan(100 + 80);
  });

  it("breaks on a wall", () => {
    const shot = boulder();
    const room = { collidesWithWall: (box) => box.x > 120, isPitAt: () => false };
    for (let i = 0; i < 100 && shot.alive; i++) {
      shot.update(room);
    }
    expect(shot.alive).toBeFalse();
  });

  it("flies over a pit but breaks if it lands in one", () => {
    const shot = boulder();
    const room = openRoom(true);
    shot.update(room);
    expect(shot.z).toBeGreaterThan(0);
    expect(shot.fallingIntoPit).toBeFalse();
    for (let i = 0; i < 80 && shot.alive; i++) {
      shot.update(room);
    }
    expect(shot.fallingIntoPit).toBeTrue();
    expect(shot.alive).toBeFalse();
  });

  it("hurts the player once and breaks", () => {
    const player = new Player(100, 100, "Fire");
    const shot = new BoulderProjectile(player.getCenter().x, player.getCenter().y, new p5.Vector(1, 0), 1, 1.6);
    const before = player.health;
    expect(projectileHitsPlayer(shot, player)).toBe(true);
    expect(player.health).toBeLessThan(before);
    expect(shot.alive).toBeFalse();
  });

  it("can be jumped over once the player is high enough", () => {
    const player = new Player(100, 100, "Fire");
    player.z = BOULDER_SIZE + 1;
    const shot = new BoulderProjectile(player.getCenter().x, player.getCenter().y, new p5.Vector(1, 0), 1, 1.6);
    expect(projectileHitsPlayer(shot, player)).toBe(false);
  });

  it("shows a poof when a boulder breaks in a run", () => {
    const overworlds = createOverworlds(320, 160);
    const factory = () => generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 });
    const run = new Run(null, "Fire", PLAYER_MODEL_NAMES[1], makeAppearance(), overworlds, factory, null, null, 0);
    run.room.enemies = [];
    const shot = new BoulderProjectile(run.player.getCenter().x, run.player.getCenter().y, new p5.Vector(-1, 0), 1, 3);
    run.enemyProjectiles.push(shot);
    for (let i = 0; i < 120 && run.enemyProjectiles.includes(shot); i++) {
      run.update({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) });
    }
    expect(run.enemyProjectiles.includes(shot)).toBeFalse();
    expect(run.effects.list.some((e) => e.kind === "poof")).toBeTrue();
  });

  it("digs through four frames, ending on the throw", () => {
    const digger = createEnemy("Digger", 100, 100);
    const sprite = ENEMY_ART.Digger.sprite;
    const frames = sprite.walk.down.act;
    expect(frames.length).toBe(4);
    digger.facingDir = "down";
    digger.setState("windup", digger.type.attack.windup);
    expect(enemySpriteFrame(digger, sprite, 0)).toBe(frames[0]);
    digger.stateTimer = Math.floor(digger.type.attack.windup / 2);
    expect(enemySpriteFrame(digger, sprite, 0)).toBe(frames[1]);
    digger.stateTimer = 1;
    expect(enemySpriteFrame(digger, sprite, 0)).toBe(frames[2]);
    digger.setState("recover", digger.type.attack.recover);
    expect(enemySpriteFrame(digger, sprite, 0)).toBe(frames[3]);
  });

  it("draws Digger frames at 24x24 and boulders at 16x16", () => {
    const art = ENEMY_ART.Digger;
    expect(art.sprite.scale).toBe(1);
    for (const dir of ["down", "up", "right", "left"]) {
      for (const frame of [art.sprite.walk[dir].still, ...art.sprite.walk[dir].cycle, ...art.sprite.walk[dir].act]) {
        expect(frame.w).toBe(24);
        expect(frame.h).toBe(24);
      }
    }
    for (const frame of art.projectile.frames) {
      expect(frame.w).toBe(16);
      expect(frame.h).toBe(16);
    }
  });

  it("only shows up in the second dungeon", () => {
    const where = DUNGEON_DEFINITIONS.map((d) => d.rooms.includes("dig-site") && d.rooms.includes("dig-crew"));
    expect(where).toEqual([false, true, false]);
    expect(DUNGEON_DEFINITIONS[1].caveEnemies).toContain("H");
    expect(DUNGEON_DEFINITIONS[0].caveEnemies).not.toContain("H");
    expect(DUNGEON_DEFINITIONS[2].caveEnemies).not.toContain("H");
  });

  it("is placed by H in a room", () => {
    const template = ROOM_TEMPLATES.find((room) => room.name === "dig-site");
    const room = new TemplateRoom(0, 0, parseRoomTemplate(template));
    room.spawnEnemies();
    expect(room.enemies.filter((e) => e.typeName === "Digger").length).toBe(4);
  });
});
