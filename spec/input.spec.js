describe("Input through key bindings", function () {
  const held = (...codes) => (code) => codes.includes(code);
  const classic = new KeyBindings("classic");
  const twinStick = new KeyBindings("twinStick");

  it("moves with WASD under both presets", function () {
    for (const bindings of [classic, twinStick]) {
      expect(getMoveDirection(held(65), bindings)).toEqual(new p5.Vector(-1, 0));
    }
  });

  it("follows a rebound key", function () {
    const bindings = new KeyBindings("classic");
    bindings.rebind("moveUp", 90);
    expect(getMoveDirection(held(90), bindings)).toEqual(new p5.Vector(0, -1));
    expect(getMoveDirection(held(87), bindings).magSq()).toBe(0);
  });

  it("attacks the way the player faces with the Classic fire key", function () {
    const left = new p5.Vector(-1, 0);
    expect(getFireDirection(held(75), classic, left)).toEqual(left);
    expect(getFireDirection(held(38), classic, left).magSq()).toBe(0);
  });

  it("attacks with the arrows under Twin-stick", function () {
    expect(getFireDirection(held(39), twinStick)).toEqual(new p5.Vector(1, 0));
    expect(getFireDirection(held(75), twinStick).magSq()).toBe(0);
  });

  it("can swing the sword and shoot under both presets", function () {
    for (const [bindings, code] of [[classic, 75], [twinStick, 40]]) {
      const player = new Player(50, 50, "Fire");
      const dir = () => getFireDirection(held(code), bindings, player.facingVector());
      expect(player.fire(dir())).toBeInstanceOf(Projectile);
      expect(isWeaponSwitchKey("q", bindings)).toBe(true);
      player.switchWeapon();
      player.fire(dir());
      expect(player.isSlashing()).toBe(true);
    }
  });

  it("counts the preset's movement and attack keys as held gameplay input", function () {
    expect(isGameplayInputHeld(held(75), classic)).toBe(true);
    expect(isGameplayInputHeld(held(75), twinStick)).toBe(false);
  });

  it("interacts with F only, not E (the skill key) or Space (jump)", function () {
    for (const bindings of [classic, twinStick]) {
      expect(bindings.getAction(70)).toBe("interact");
      expect(bindings.getAction(69)).not.toBe("interact");
      expect(bindings.getAction(32)).not.toBe("interact");
    }
  });

  it("opens the debug menu with F3 as well as F4", function () {
    expect(isDebugMenuToggleKey("F3", 114)).toBe(true);
  });
});
