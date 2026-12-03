describe("Dash", function () {
  const none = () => new p5.Vector(0, 0);
  const right = () => new p5.Vector(1, 0);
  let room;
  let player;

  const finish = () => {
    while (player.isDashing()) {
      player.update(room);
    }
  };

  beforeEach(function () {
    room = new NormalRoom(0, 0, 320, 160);
    player = new Player(50, 50, "Fire");
  });

  it("covers its distance the way it is pushed", function () {
    expect(player.dash(right())).toBe(true);
    finish();
    expect(player.pos.x).toBeCloseTo(50 + DASH_SPEED * DASH_FRAMES);
    expect(player.pos.y).toBe(50);
  });

  it("goes the way the player faces with no direction", function () {
    player.facing = "down";
    player.dash(none());
    finish();
    expect(player.pos.y).toBeGreaterThan(50);
  });

  it("cannot be hit for a few frames", function () {
    player.dash(right());
    player.takeDamage(1);
    expect(player.health).toBe(player.maxHealth);
    for (let i = 0; i < DASH_IFRAMES; i++) {
      player.update(room);
    }
    player.takeDamage(1);
    expect(player.health).toBe(player.maxHealth - 1);
  });

  it("has to cool down", function () {
    player.dash(right());
    for (let i = 0; i < DASH_COOLDOWN - 1; i++) {
      player.update(room);
    }
    expect(player.dash(right())).toBe(false);
    player.update(room);
    expect(player.dash(right())).toBe(true);
  });

  it("stops at walls", function () {
    player.pos.set(280, 50);
    player.dash(right());
    finish();
    expect(room.collidesWithWall(player.getBounds())).toBe(false);
  });

  it("breaks off a sword swing, and wins over an attack pressed with it", function () {
    expect(player.dash(right())).toBe(true);
    expect(player.fire(right(), true)).toBeNull();
    expect(player.isSlashing()).toBe(false);
  });

  it("has no key of its own any more: it is the dash skill, on E", function () {
    expect(typeof player.pressDash).toBe("undefined");
    for (const preset of Object.values(KEY_PRESETS)) {
      expect(preset.dash).toBeUndefined();
    }
  });
});
