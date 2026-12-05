describe("KeyBindings", function () {
  // Every key code in a set of bindings, repeats included.
  function allCodes(bindings) {
    return Object.values(bindings.keys).flat();
  }

  const shared = {
    moveUp: [87],
    moveDown: [83],
    moveLeft: [65],
    moveRight: [68],
    interact: [70],
    inventory: [73],
    pause: [27],
    switchWeapon: [81],
    skill: [69],
    jump: [32]
  };

  it("has the Classic keys", function () {
    expect(new KeyBindings("classic").keys).toEqual({
      ...shared, melee: [74], fire: [75], strafe: [16], switchSkill: [82]
    });
  });

  it("has the Twin-stick keys, and is the default", function () {
    expect(new KeyBindings().keys).toEqual({
      ...shared,
      switchSkill: [16],
      fireUp: [38],
      fireDown: [40],
      fireLeft: [37],
      fireRight: [39]
    });
  });

  it("binds every action, and no key to two actions", function () {
    for (const preset of Object.keys(KEY_PRESETS)) {
      const bindings = new KeyBindings(preset);
      for (const action of Object.keys(bindings.keys)) {
        expect(bindings.keys[action].length).toBeGreaterThan(0);
        for (const code of bindings.keys[action]) {
          expect(bindings.getAction(code)).toBe(action);
        }
      }
      expect(new Set(allCodes(bindings)).size).toBe(allCodes(bindings).length);
    }
  });

  it("makes Space jump and never interact", function () {
    expect(new KeyBindings("classic").getAction(32)).toBe("jump");
    expect(new KeyBindings().getAction(32)).toBe("jump");
    expect(new KeyBindings().getAction(999)).toBeNull();
  });

  it("binds the skill keys in every preset, so a key never does two things", function () {
    for (const preset of Object.keys(KEY_PRESETS)) {
      const bindings = new KeyBindings(preset);
      expect(bindings.getAction(69)).toBe("skill");
      expect(bindings.keys.switchSkill.length).toBeGreaterThan(0);
    }
  });

  it("does not switch skills on the key that strafes (Shift in Classic)", function () {
    const classic = new KeyBindings("classic");
    expect(classic.getAction(16)).toBe("strafe");
    expect(classic.keys.switchSkill).not.toContain(16);
    expect(new KeyBindings().getAction(16)).toBe("switchSkill"); // nothing strafes in Twin-stick
  });

  it("names a key for a prompt, letters and the keys that are not", function () {
    const classic = new KeyBindings("classic");
    expect(classic.getKeyName("interact")).toBe("F");
    expect(classic.getKeyName("skill")).toBe("E");
    expect(classic.getKeyName("switchSkill")).toBe("R");
    expect(classic.getKeyName("jump")).toBe("Space");
    expect(new KeyBindings().getKeyName("switchSkill")).toBe("Shift");
    expect(new KeyBindings().getKeyName("pause")).toBe("Esc");
    expect(new KeyBindings().getKeyName("fireUp")).toBe("Up");
  });

  it("takes a skill key off its old action when rebinding onto it", function () {
    const bindings = new KeyBindings("classic");
    bindings.rebind("interact", 69); // E
    expect(bindings.getAction(69)).toBe("interact");
    expect(bindings.keys.skill).toEqual([70]); // the skill gets interact's old key, not two actions on E
  });

  it("swaps keys when rebinding onto a used key, without changing the preset", function () {
    const bindings = new KeyBindings("classic");
    expect(bindings.rebind("melee", 75)).toBe(true);
    expect(bindings.keys.melee).toEqual([75]);
    expect(bindings.keys.fire).toEqual([74]);
    expect(KEY_PRESETS.classic.melee).toEqual([74]);
  });

  it("hands an action its rival's old key when its only key is taken", function () {
    const bindings = new KeyBindings("classic");
    bindings.rebind("melee", 70);
    expect(bindings.keys.interact).toEqual([74]);
    expect(bindings.keys.melee).toEqual([70]);
  });

  it("refuses an unknown action or preset", function () {
    expect(new KeyBindings("classic").rebind("fly", 90)).toBe(false);
    expect(() => new KeyBindings("mouse")).toThrowError(RangeError);
  });
});
