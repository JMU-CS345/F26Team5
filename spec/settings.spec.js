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

  it("round trips saved settings under mageQuest.settings", function () {
    const storage = makeStorage();
    const settings = {
      preset: "classic",
      musicVolume: 0,
      sfxVolume: 1,
      shake: false,
      damageNumbers: false
    };
    expect(saveSettings(storage, settings)).toBe(true);
    expect(storage.getItem("mageQuest.settings")).not.toBeNull();
    expect(loadSettings(storage)).toEqual(settings);
  });
});
