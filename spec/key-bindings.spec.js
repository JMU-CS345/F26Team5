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
    interact: [69, 70],
    inventory: [73],
    pause: [27],
    switchWeapon: [81]
  };

  it("has the Classic keys", function () {
    expect(new KeyBindings("classic").keys).toEqual({
      ...shared, melee: [74], fire: [75], dash: [32], strafe: [16]
    });
  });

  it("has the Twin-stick keys, and is the default", function () {
    expect(new KeyBindings().keys).toEqual({
      ...shared,
      fireUp: [38],
      fireDown: [40],
      fireLeft: [37],
      fireRight: [39],
      melee: [32],
      dash: [16]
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

  it("lets Space interact only while no combat action uses it", function () {
    const bindings = new KeyBindings("classic");
    expect(bindings.getAction(32)).toBe("dash");
    bindings.rebind("dash", 76);
    expect(bindings.getAction(32)).toBe("interact");
    expect(bindings.getAction(999)).toBeNull();
  });

  it("swaps keys when rebinding onto a used key, without changing the preset", function () {
    const bindings = new KeyBindings("classic");
    expect(bindings.rebind("melee", 75)).toBe(true);
    expect(bindings.keys.melee).toEqual([75]);
    expect(bindings.keys.fire).toEqual([74]);
    expect(KEY_PRESETS.classic.melee).toEqual([74]);
  });

  it("takes one of two keys without handing anything back", function () {
    const bindings = new KeyBindings("classic");
    bindings.rebind("melee", 70);
    expect(bindings.keys.interact).toEqual([69]);
    expect(bindings.keys.melee).toEqual([70]);
  });

  it("refuses an unknown action or preset", function () {
    expect(new KeyBindings("classic").rebind("fly", 90)).toBe(false);
    expect(() => new KeyBindings("mouse")).toThrowError(RangeError);
  });
});
