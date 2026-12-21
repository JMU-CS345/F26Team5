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
    menu: [9],
    pause: [27],
    member1: [49],
    member2: [50],
    member3: [51],
    quick1: [52],
    quick2: [53],
    quick3: [54],
    elementalSkill: [69],
    elementalBurst: [81],
    jump: [32], dodge: [16],
    wish: [80]
  };

  it("has the Classic keys", function () {
    expect(new KeyBindings("classic").keys).toEqual({
      ...shared, melee: [74], fire: [75], strafe: [76]
    });
  });

  it("has the Twin-stick keys, and is the default", function () {
    expect(new KeyBindings().keys).toEqual({
      ...shared,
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

  it("casts with E and Q in every preset, and leaves R unbound", function () {
    for (const preset of Object.keys(KEY_PRESETS)) {
      const bindings = new KeyBindings(preset);
      expect(bindings.getAction(69)).toBe("elementalSkill");
      expect(bindings.getAction(81)).toBe("elementalBurst");
      expect(bindings.getAction(82)).toBeNull();
    }
  });

  it("names a key for a prompt, letters and the keys that are not", function () {
    const classic = new KeyBindings("classic");
    expect(classic.getKeyName("interact")).toBe("F");
    expect(classic.getKeyName("jump")).toBe("Space");
    expect(classic.getKeyName("strafe")).toBe("L");
    expect(classic.getKeyName("member1")).toBe("1");
    expect(new KeyBindings().getKeyName("pause")).toBe("Esc");
    expect(new KeyBindings().getKeyName("menu")).toBe("Tab");
    expect(new KeyBindings().getKeyName("quick1")).toBe("4");
    expect(new KeyBindings().getKeyName("fireUp")).toBe("Up");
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
