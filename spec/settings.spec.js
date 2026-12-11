describe("Settings", function () {
  // A stand in for localStorage, so the specs never touch the real one.
  function makeStorage(text = null) {
    const data = {};
    if (text !== null) {
      data[SETTINGS_KEY] = text;
    }
    return {
      getItem: (key) => data[key] || null,
      setItem: (key, value) => {
        data[key] = value;
      }
    };
  }

  it("loads the defaults when nothing is saved", function () {
    expect(loadSettings(makeStorage())).toEqual({ ...DEFAULT_SETTINGS });
  });

  it("loads the defaults for bad JSON or the wrong kind of value", function () {
    for (const text of ["{nope", "7", "null", "\"hi\""]) {
      expect(loadSettings(makeStorage(text))).toEqual({ ...DEFAULT_SETTINGS });
    }
  });

  it("replaces only the fields that are invalid", function () {
    const text = JSON.stringify({ preset: "mouse", musicVolume: 3, sfxVolume: 0, shake: "no" });
    expect(loadSettings(makeStorage(text))).toEqual({ ...DEFAULT_SETTINGS, sfxVolume: 0 });
  });

  it("copes with storage that throws or is missing", function () {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      }
    };
    expect(loadSettings(broken)).toEqual({ ...DEFAULT_SETTINGS });
    expect(loadSettings(undefined)).toEqual({ ...DEFAULT_SETTINGS });
    expect(saveSettings(broken, DEFAULT_SETTINGS)).toBe(false);
  });

  it("loads an old save without the graphics fields using their defaults", function () {
    const text = JSON.stringify({ preset: "classic", musicVolume: 0.2, shake: false });
    const loaded = loadSettings(makeStorage(text));
    expect(loaded.preset).toBe("classic");
    expect(loaded.lighting).toBe("full");
    expect(loaded.glow).toBe(true);
    expect(loaded.particles).toBe(true);
  });

  it("falls back to the defaults for broken graphics values", function () {
    const text = JSON.stringify({ lighting: "ultra", glow: 1, particles: "yes" });
    const loaded = loadSettings(makeStorage(text));
    expect(loaded.lighting).toBe("full");
    expect(loaded.glow).toBe(true);
    expect(loaded.particles).toBe(true);
    const wrongType = loadSettings(makeStorage(JSON.stringify({ lighting: 2, glow: null })));
    expect(wrongType.lighting).toBe("full");
    expect(wrongType.glow).toBe(true);
  });

  it("keeps valid graphics values and ignores unknown fields", function () {
    const text = JSON.stringify({ lighting: "off", glow: false, particles: false, extra: 1 });
    const loaded = loadSettings(makeStorage(text));
    expect(loaded.lighting).toBe("off");
    expect(loaded.glow).toBe(false);
    expect(loaded.particles).toBe(false);
    expect(loaded.extra).toBeUndefined();
  });

  it("names the graphics preset the rows match, or Custom", function () {
    const settings = { ...DEFAULT_SETTINGS };
    expect(getGraphicsPreset(settings)).toBe("High");
    applyGraphicsPreset(settings, "Low");
    expect(settings.lighting).toBe("off");
    expect(getGraphicsPreset(settings)).toBe("Low");
    applyGraphicsPreset(settings, "Medium");
    expect(getGraphicsPreset(settings)).toBe("Medium");
    settings.glow = !settings.glow;
    expect(getGraphicsPreset(settings)).toBe("Custom");
  });

  it("refuses an unknown graphics preset and changes nothing", function () {
    const settings = { ...DEFAULT_SETTINGS };
    expect(applyGraphicsPreset(settings, "Ultra")).toBe(false);
    expect(applyGraphicsPreset(settings, "Custom")).toBe(false);
    expect(settings).toEqual({ ...DEFAULT_SETTINGS });
  });

  it("round trips saved settings under mageQuest.settings", function () {
    const storage = makeStorage();
    const settings = {
      preset: "classic",
      musicVolume: 0,
      sfxVolume: 1,
      shake: false,
      damageNumbers: false,
      lighting: "simple",
      glow: false,
      particles: false
    };
    expect(saveSettings(storage, settings)).toBe(true);
    expect(storage.getItem("mageQuest.settings")).not.toBeNull();
    expect(loadSettings(storage)).toEqual(settings);
  });
});
