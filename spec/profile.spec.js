// The profile: what carries over between runs, how it is saved, and how it changes the player.
// Shared helpers live in helpers.js.

// A stand-in for the browser's localStorage.
function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value); }
  };
}

describe("Profile", function () {
  let profile;
  beforeEach(function () {
    profile = new Profile();
  });

  it("starts empty", function () {
    expect(profile.xp).toBe(0);
    expect(profile.wins).toBe(0);
    expect(profile.totalLevels).toBe(0);
    expect(Object.keys(profile.statLevels)).toEqual(STAT_NAMES);
    expect(Object.values(profile.statLevels).every((level) => level === 0)).toBe(true);
  });

  it("is not shared between profiles", function () {
    profile.raiseStat("atk");
    const other = new Profile();
    expect(other.statLevels.atk).toBe(0);
  });

  describe("experience", function () {
    it("adds up and returns the total", function () {
      expect(profile.gainXp(10)).toBe(10);
      expect(profile.gainXp(5)).toBe(15);
    });

    it("rejects an amount that is not a whole number of 0 or more", function () {
      for (const bad of [-1, 1.5, NaN, Infinity, "10", null, undefined]) {
        expect(() => profile.gainXp(bad)).toThrowError(TypeError);
        expect(() => profile.spendXp(bad)).toThrowError(TypeError);
      }
      expect(profile.xp).toBe(0);
    });

    it("can be spent when there is enough, and not when there is not", function () {
      profile.gainXp(30);
      expect(profile.spendXp(20)).toBe(true);
      expect(profile.xp).toBe(10);
      expect(profile.spendXp(11)).toBe(false);
      expect(profile.xp).toBe(10);
      expect(profile.spendXp(10)).toBe(true);
      expect(profile.xp).toBe(0);
    });
  });

  describe("stat levels", function () {
    it("go up one at a time and add up to the overall level", function () {
      expect(profile.raiseStat("atk")).toBe(1);
      expect(profile.raiseStat("atk")).toBe(2);
      expect(profile.raiseStat("hp")).toBe(1);
      expect(profile.statLevels.atk).toBe(2);
      expect(profile.totalLevels).toBe(3);
    });

    it("cannot be raised for a stat that does not exist, or one every object has", function () {
      expect(() => profile.raiseStat("luck")).toThrowError(RangeError);
      expect(() => profile.raiseStat("toString")).toThrowError(RangeError);
      expect(profile.totalLevels).toBe(0);
    });
  });

  describe("onChange", function () {
    it("is called after every change, with the profile", function () {
      const seen = [];
      profile.onChange = (p) => seen.push(p);
      profile.gainXp(10);
      profile.spendXp(5);
      profile.raiseStat("speed");
      profile.reset();
      expect(seen.length).toBe(4);
      expect(seen.every((p) => p === profile)).toBe(true);
    });

    it("is not called when nothing changed", function () {
      let calls = 0;
      profile.onChange = () => { calls++; };
      profile.spendXp(5); // none to spend
      expect(calls).toBe(0);
    });

    it("can be left unset", function () {
      expect(() => profile.gainXp(1)).not.toThrow();
    });
  });

  describe("reset", function () {
    beforeEach(function () {
      profile.gainXp(120);
      profile.raiseStat("atk");
      profile.raiseStat("hp");
    });

    it("wipes experience and levels, keeping the count of wins", function () {
      profile.wins = 2;
      profile.reset();
      expect(profile.xp).toBe(0);
      expect(profile.totalLevels).toBe(0);
      expect(profile.wins).toBe(2);
    });

    it("leaves the profile working afterwards", function () {
      profile.reset();
      expect(profile.raiseStat("atk")).toBe(1);
    });
  });
});

describe("Profile saving", function () {
  function busyProfile() {
    const profile = new Profile();
    profile.gainXp(250);
    profile.raiseStat("atk");
    profile.raiseStat("atk");
    profile.raiseStat("speed");
    profile.wins = 1;
    profile.reset();
    profile.gainXp(75);
    profile.raiseStat("hp");
    return profile;
  }

  it("turns into plain data and back without losing anything", function () {
    const original = busyProfile();
    const copy = Profile.fromJSON(JSON.parse(JSON.stringify(original)));
    expect(copy.toJSON()).toEqual(original.toJSON());
    expect(copy.xp).toBe(75);
    expect(copy.wins).toBe(1);
    expect(copy.statLevels.hp).toBe(1);
  });

  it("does not put the onChange function in the saved data", function () {
    const profile = new Profile();
    profile.onChange = () => {};
    expect(Object.keys(profile.toJSON())).not.toContain("onChange");
    expect(JSON.parse(JSON.stringify(profile)).version).toBe(PROFILE_VERSION);
  });

  it("goes into a storage and comes out again", function () {
    const storage = fakeStorage();
    const original = busyProfile();
    expect(saveProfile(original, storage)).toBe(true);
    expect(Object.keys(storage.data)).toEqual([PROFILE_STORAGE_KEY]);
    expect(loadProfile(storage).toJSON()).toEqual(original.toJSON());
  });

  it("gives a new profile when nothing is saved, there is no storage, or the data is damaged", function () {
    const fresh = new Profile().toJSON();
    expect(loadProfile(fakeStorage()).toJSON()).toEqual(fresh);
    expect(loadProfile(null).toJSON()).toEqual(fresh);
    expect(loadProfile(undefined).toJSON()).toEqual(fresh);
    expect(loadProfile(fakeStorage({ [PROFILE_STORAGE_KEY]: "{not json" })).toJSON()).toEqual(fresh);
    expect(loadProfile(fakeStorage({ [PROFILE_STORAGE_KEY]: "null" })).toJSON()).toEqual(fresh);
    const refuses = { getItem() { throw new Error("denied"); }, setItem() {} };
    expect(loadProfile(refuses).toJSON()).toEqual(fresh);
  });

  it("says false and carries on when it cannot save", function () {
    const full = { getItem: () => null, setItem() { throw new Error("quota"); } };
    expect(saveProfile(new Profile(), full)).toBe(false);
    expect(saveProfile(new Profile(), null)).toBe(false);
  });

  it("is saved on every change when the sketch hooks onChange up", function () {
    const storage = fakeStorage();
    const profile = new Profile();
    profile.onChange = () => saveProfile(profile, storage);
    profile.gainXp(40);
    expect(loadProfile(storage).xp).toBe(40);
    profile.raiseStat("hp");
    expect(loadProfile(storage).statLevels.hp).toBe(1);
  });

  describe("reading damaged data", function () {
    it("ignores anything that is not an object", function () {
      for (const bad of [null, undefined, 5, "text", [1, 2], true]) {
        expect(Profile.fromJSON(bad).toJSON()).toEqual(new Profile().toJSON());
      }
    });

    it("replaces a wrong number with 0 and keeps the rest", function () {
      const profile = Profile.fromJSON({
        xp: -5, wins: "many",
        statLevels: { atk: 3, hp: -1, speed: "fast", luck: 9 }
      });
      expect(profile.xp).toBe(0);
      expect(profile.wins).toBe(0);
      expect(profile.statLevels.atk).toBe(3);
      expect(profile.statLevels.hp).toBe(0);
      expect(profile.statLevels.speed).toBe(0);
      expect(Object.keys(profile.statLevels)).not.toContain("luck");
    });

    it("fills in whatever is missing", function () {
      const profile = Profile.fromJSON({ xp: 12 });
      expect(profile.xp).toBe(12);
      expect(profile.statLevels.atk).toBe(0);
    });

    it("ignores the skill fields of a version 1 profile", function () {
      const data = Profile.fromJSON({
        version: 1, xp: 7, skillPoints: 2, unlockedSkills: ["dash", "flash"], equippedSkill: "flash"
      }).toJSON();
      expect(data).toEqual({ ...new Profile().toJSON(), xp: 7 });
      expect(data.version).toBe(PROFILE_VERSION);
    });
  });
});

describe("a Player with a profile", function () {
  it("has its own new profile when it is not given one", function () {
    const a = new Player(0, 0);
    const b = new Player(0, 0);
    a.gainXp(5);
    expect(b.xp).toBe(0);
    expect(a.profile).not.toBe(b.profile);
  });

  it("keeps its experience in the profile", function () {
    const profile = new Profile();
    const player = new Player(0, 0, "Tall", undefined, profile);
    player.gainXp(30);
    expect(profile.xp).toBe(30);
    expect(player.xp).toBe(30);
  });

  it("is stronger for the levels in the profile", function () {
    const profile = new Profile();
    profile.raiseStat("atk");
    profile.raiseStat("atk");
    const player = new Player(0, 0, "Tall", undefined, profile);
    expect(player.stats.atk).toBe(player.active.base.atk + 2 * STAT_LEVEL_BONUS.atk);
  });

  it("scales damage with a level bought", function () {
    const profile = new Profile();
    const player = new Player(0, 0, "Tall", undefined, profile);
    const before = player.getDamage(1, "Fire");
    profile.raiseStat("atk");
    expect(player.getDamage(1, "Fire")).toBeCloseTo(before + STAT_LEVEL_BONUS.atk / ATK_BASE);
  });

  it("has more health and walks faster as those levels are bought", function () {
    const profile = new Profile();
    const player = new Player(0, 0, "Tall", undefined, profile);
    const health = player.maxHealth;
    const speed = player.speed;
    profile.raiseStat("hp");
    profile.raiseStat("speed");
    expect(player.maxHealth).toBe(health + STAT_LEVEL_BONUS.hp);
    expect(player.speed).toBeCloseTo(speed + STAT_LEVEL_BONUS.speed);
  });

  it("starts at full health, counting the health levels already bought", function () {
    const profile = new Profile();
    profile.raiseStat("hp");
    profile.raiseStat("hp");
    const player = new Player(0, 0, "Tall", undefined, profile);
    expect(player.maxHealth).toBe(player.active.base.hp + 2 * STAT_LEVEL_BONUS.hp);
    expect(player.health).toBe(player.maxHealth);
  });

  it("is a new body with the same profile: a second player keeps what the first earned", function () {
    const profile = new Profile();
    const first = new Player(0, 0, "Tall", undefined, profile);
    first.gainXp(80);
    profile.raiseStat("def");
    const second = new Player(0, 0, "Short", undefined, profile);
    expect(second.xp).toBe(80);
    expect(second.stats.def).toBe(second.active.base.def + STAT_LEVEL_BONUS.def);
  });
});

describe("a Run with a profile", function () {
  const none = () => new p5.Vector(0, 0);
  const makeRun = (profile) => new Run(
    generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 }), PLAYER_MODEL_NAMES[0], makeAppearance(), null, null, null, profile
  );

  it("gives its player the profile it was given", function () {
    const profile = new Profile();
    expect(makeRun(profile).player.profile).toBe(profile);
  });

  it("makes its player a new profile when it is not given one", function () {
    const run = makeRun(null);
    expect(run.player.profile instanceof Profile).toBe(true);
  });

  it("puts the experience from kills into the profile, saved as it happens", function () {
    const storage = fakeStorage();
    const profile = new Profile();
    profile.onChange = () => saveProfile(profile, storage);
    const run = makeRun(profile);
    const center = run.player.getCenter();
    const enemy = new Enemy(center.x + 40, center.y, "Jelly");
    run.room.enemies = [enemy];
    enemy.takeDamage(enemy.maxHealth);
    run.update({ move: none(), fire: none() });
    expect(profile.xp).toBe(xpForEnemy(enemy));
    expect(loadProfile(storage).xp).toBe(xpForEnemy(enemy));
  });

  it("keeps experience and levels into the next run, and not gold or gear", function () {
    const profile = new Profile();
    const first = makeRun(profile);
    first.player.gainXp(60);
    profile.raiseStat("atk");
    first.player.inventory.add(new Gold(), 200);
    first.player.inventory.add(createCatalogItem("HealthPotion"));
    const second = makeRun(profile);
    expect(second.player.xp).toBe(60);
    expect(second.player.profile.statLevels.atk).toBe(1);
    expect(second.player.inventory.gold).toBe(0);
    expect(second.player.inventory.quantityOf("health-potion")).toBe(0);
  });
});

describe("Game and the profile", function () {
  it("has a profile of its own, for the runs it starts", function () {
    const game = new Game();
    expect(game.profile instanceof Profile).toBe(true);
    expect(new Game().profile).not.toBe(game.profile);
  });

  it("keeps it through quitting to the title", function () {
    const game = new Game();
    const profile = game.profile;
    profile.gainXp(10);
    game.state = GAME_STATES.PAUSED;
    game.quitToTitle();
    expect(game.profile).toBe(profile);
    expect(game.profile.xp).toBe(10);
  });
});
