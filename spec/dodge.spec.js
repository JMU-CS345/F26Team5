describe("the Shift dodge", () => {
  const RIGHT = () => new p5.Vector(1, 0);
  const openRoom = () => new NormalRoom(0, 0, 640, 480);
  const step = (player, room, frames) => {
    for (let i = 0; i < frames; i++) {
      player.update(room);
    }
  };

  it("is on Shift in both presets", () => {
    for (const preset of Object.keys(KEY_PRESETS)) {
      expect(new KeyBindings(preset).getAction(16)).toBe("dodge");
      expect(new KeyBindings(preset).getKeyName("dodge")).toBe("Shift");
    }
  });

  it("carries the player 56 pixels in 8 frames", () => {
    const player = new Player(100, 100);
    expect(player.dodge(RIGHT())).toBe(true);
    step(player, openRoom(), 8);
    expect(player.pos.x).toBe(156);
    expect(player.pos.y).toBe(100);
    expect(player.isDashing()).toBe(false);
  });

  it("goes the way the player faces with no direction held", () => {
    const player = new Player(100, 100);
    player.facing = "up";
    player.dodge(new p5.Vector(0, 0));
    step(player, openRoom(), 8);
    expect(player.pos.x).toBe(100);
    expect(player.pos.y).toBe(44);
  });

  it("goes the other way while hypnotized", () => {
    const player = new Player(200, 100);
    player.hypnotize(60);
    player.dodge(RIGHT());
    step(player, openRoom(), 8);
    expect(player.pos.x).toBe(144);
  });

  it("stops at a wall", () => {
    const room = openRoom();
    const player = new Player(600, 100);
    player.dodge(RIGHT());
    step(player, room, 8);
    expect(player.pos.x).toBe(640 - 16 - player.length);
  });

  it("takes no damage for 12 frames, then does again", () => {
    const player = noDefense(new Player(100, 100));
    const full = player.health;
    player.dodge(RIGHT());
    step(player, openRoom(), 11);
    player.takeDamage(1);
    expect(player.health).toBe(full);
    step(player, openRoom(), 1);
    player.takeDamage(1);
    expect(player.health).toBe(full - 1);
  });

  it("lets shots fly past, hypnosis rings too", () => {
    const player = new Player(100, 100);
    player.dodge(RIGHT());
    const shot = new Projectile(108, 108, RIGHT(), 1, 0);
    shot.hypnotizes = 60;
    expect(projectileHitsPlayer(shot, player)).toBe(false);
    expect(shot.alive).toBe(true);
    expect(player.isHypnotized()).toBe(false);
  });

  it("can be used once a second, and swapping does not reset that", () => {
    const player = new Player(100, 100);
    player.dodge(RIGHT());
    step(player, openRoom(), 30);
    player.swapCharacter(1);
    step(player, openRoom(), 29);
    expect(player.dodge(RIGHT())).toBe(false);
    step(player, openRoom(), 1);
    expect(player.dodge(RIGHT())).toBe(true);
  });

  it("breaks off a swing", () => {
    const player = swordPlayer(100, 100);
    player.startSlash();
    player.dodge(RIGHT());
    expect(player.isSlashing()).toBe(false);
  });

  it("does not let the player jump while it keeps hits off", () => {
    const player = new Player(100, 100);
    player.dodge(RIGHT());
    expect(player.jump()).toBe(false);
    step(player, openRoom(), 12);
    expect(player.jump()).toBe(true);
  });

  it("is refused in the air, stunned, shoved, dead or falling", () => {
    const airborne = new Player(100, 100);
    airborne.jump();
    const stunned = new Player(100, 100);
    stunned.applyStun(30, {});
    const shoved = new Player(100, 100);
    shoved.shove(RIGHT());
    const dead = new Player(100, 100);
    dead.health = 0;
    const falling = new Player(100, 100);
    falling.startFall();
    for (const player of [airborne, stunned, shoved, dead, falling]) {
      expect(player.dodge(RIGHT())).toBe(false);
    }
  });
});
