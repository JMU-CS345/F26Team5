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

  it("starts empty, but with the dash on the E key", function () {
    expect(profile.xp).toBe(0);
    expect(profile.skillPoints).toBe(0);
    expect(profile.unlockedSkills).toEqual(["dash"]);
    expect(profile.equippedSkill).toBe("dash");
    expect(profile.wins).toBe(0);
    expect(profile.totalLevels).toBe(0);
    expect(Object.keys(profile.statLevels)).toEqual(Object.keys(BASE_STATS));
    expect(Object.values(profile.statLevels).every((level) => level === 0)).toBe(true);
  });

  it("is not shared between profiles", function () {
    profile.raiseStat("resolve");
    profile.unlockSkill("flash");
    const other = new Profile();
    expect(other.statLevels.resolve).toBe(0);
    expect(other.unlockedSkills).toEqual(["dash"]);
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
      expect(profile.raiseStat("resolve")).toBe(1);
      expect(profile.raiseStat("resolve")).toBe(2);
      expect(profile.raiseStat("health")).toBe(1);
      expect(profile.statLevels.resolve).toBe(2);
      expect(profile.totalLevels).toBe(3);
    });

    it("cannot be raised for a stat that does not exist, or one every object has", function () {
      expect(() => profile.raiseStat("luck")).toThrowError(RangeError);
      expect(() => profile.raiseStat("toString")).toThrowError(RangeError);
      expect(profile.totalLevels).toBe(0);
    });
  });

  describe("skills", function () {
    it("collects skill points and spends them one at a time", function () {
      expect(profile.spendSkillPoint()).toBe(false);
      expect(profile.addSkillPoints(2)).toBe(2);
      expect(profile.spendSkillPoint()).toBe(true);
      expect(profile.skillPoints).toBe(1);
      expect(() => profile.addSkillPoints(-1)).toThrowError(TypeError);
    });

    it("unlocks a skill once, in the order they were got", function () {
      expect(profile.unlockSkill("flash")).toBe(true);
      expect(profile.unlockSkill("drill")).toBe(true);
      expect(profile.unlockSkill("flash")).toBe(false);
      expect(profile.unlockedSkills).toEqual(["dash", "flash", "drill"]); // everyone starts with the dash
      expect(profile.hasSkill("flash")).toBe(true);
      expect(profile.hasSkill("dash")).toBe(true);
      expect(profile.hasSkill("sprint")).toBe(false);
    });

    it("will not unlock something that is not a skill id", function () {
      for (const bad of ["", null, undefined, 5, {}]) {
        expect(profile.unlockSkill(bad)).toBe(false);
      }
      expect(profile.unlockedSkills).toEqual(["dash"]);
    });

    it("equips a skill it owns and takes it off with null, and refuses one it does not own", function () {
      profile.unlockSkill("flash");
      expect(profile.equipSkill("drill")).toBe(false);
      expect(profile.equippedSkill).toBe("dash");
      expect(profile.equipSkill("flash")).toBe(true);
      expect(profile.equippedSkill).toBe("flash");
      expect(profile.equipSkill(null)).toBe(true);
      expect(profile.equippedSkill).toBe(null);
    });
  });

  describe("onChange", function () {
    it("is called after every change, with the profile", function () {
      const seen = [];
      profile.onChange = (p) => seen.push(p);
      profile.gainXp(10);
      profile.spendXp(5);
      profile.raiseStat("speed");
      profile.addSkillPoints(1);
      profile.spendSkillPoint();
      profile.unlockSkill("flash");
      profile.equipSkill("flash");
      profile.resetAfterWin();
      expect(seen.length).toBe(8);
      expect(seen.every((p) => p === profile)).toBe(true);
    });

    it("is not called when nothing changed", function () {
      let calls = 0;
      profile.onChange = () => { calls++; };
      profile.spendXp(5); // none to spend
      profile.spendSkillPoint(); // none to spend
      profile.unlockSkill("");
      profile.equipSkill("nothing");
      expect(calls).toBe(0);
    });

    it("can be left unset", function () {
      expect(() => profile.gainXp(1)).not.toThrow();
    });
  });

  describe("winning the game", function () {
    beforeEach(function () {
      profile.gainXp(120);
      profile.raiseStat("resolve");
      profile.raiseStat("health");
      profile.addSkillPoints(2);
      profile.unlockSkill("flash");
      profile.equipSkill("flash");
    });

    it("wipes experience, levels and skills", function () {
      profile.resetAfterWin();
      expect(profile.xp).toBe(0);
      expect(profile.totalLevels).toBe(0);
      expect(profile.skillPoints).toBe(0);
      expect(profile.unlockedSkills).toEqual(["dash"]); // back to the starting skill
      expect(profile.equippedSkill).toBe("dash");
    });

    it("keeps count of the wins, which add up", function () {
      profile.resetAfterWin();
      expect(profile.wins).toBe(1);
      profile.resetAfterWin();
      expect(profile.wins).toBe(2);
    });

    it("leaves the profile working afterwards", function () {
      profile.resetAfterWin();
      expect(profile.raiseStat("resolve")).toBe(1);
      expect(profile.unlockSkill("flash")).toBe(true);
    });
  });
});

describe("Profile saving", function () {
  function busyProfile() {
    const profile = new Profile();
    profile.gainXp(250);
    profile.raiseStat("resolve");
    profile.raiseStat("resolve");
    profile.raiseStat("speed");
    profile.addSkillPoints(3);
    profile.unlockSkill("flash");
    profile.unlockSkill("drill");
    profile.equipSkill("drill");
    profile.resetAfterWin();
    profile.gainXp(75);
    profile.raiseStat("health");
    profile.unlockSkill("flash");
    profile.equipSkill("flash");
    return profile;
  }

  it("turns into plain data and back without losing anything", function () {
    const original = busyProfile();
    const copy = Profile.fromJSON(JSON.parse(JSON.stringify(original)));
    expect(copy.toJSON()).toEqual(original.toJSON());
    expect(copy.xp).toBe(75);
    expect(copy.wins).toBe(1);
    expect(copy.statLevels.health).toBe(1);
    expect(copy.equippedSkill).toBe("flash");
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
    profile.raiseStat("health");
    expect(loadProfile(storage).statLevels.health).toBe(1);
  });

  describe("reading damaged data", function () {
    it("ignores anything that is not an object", function () {
      for (const bad of [null, undefined, 5, "text", [1, 2], true]) {
        expect(Profile.fromJSON(bad).toJSON()).toEqual(new Profile().toJSON());
      }
    });

    it("replaces a wrong number with 0 and keeps the rest", function () {
      const profile = Profile.fromJSON({
        xp: -5, skillPoints: 2.5, wins: "many",
        statLevels: { resolve: 3, health: -1, speed: "fast", luck: 9 },
        unlockedSkills: ["flash"], equippedSkill: "flash"
      });
      expect(profile.xp).toBe(0);
      expect(profile.skillPoints).toBe(0);
      expect(profile.wins).toBe(0);
      expect(profile.statLevels.resolve).toBe(3);
      expect(profile.statLevels.health).toBe(0);
      expect(profile.statLevels.speed).toBe(0);
      expect(Object.keys(profile.statLevels)).not.toContain("luck");
      expect(profile.equippedSkill).toBe("flash");
    });

    it("fills in whatever is missing", function () {
      const profile = Profile.fromJSON({ xp: 12 });
      expect(profile.xp).toBe(12);
      expect(profile.statLevels.resolve).toBe(0);
      expect(profile.unlockedSkills).toEqual(["dash"]);
      expect(profile.equippedSkill).toBe("dash");
    });

    it("keeps only real, different skill ids, and falls back to the dash for an equipped skill that is not owned", function () {
      const profile = Profile.fromJSON({
        unlockedSkills: ["flash", "flash", "", 5, null, "drill"], equippedSkill: "sprint"
      });
      expect(profile.unlockedSkills).toEqual(["dash", "flash", "drill"]);
      expect(profile.equippedSkill).toBe("dash");
      expect(Profile.fromJSON({ unlockedSkills: "flash" }).unlockedSkills).toEqual(["dash"]);
    });

    it("gives a save from before the dash was a skill the dash, keeping what was equipped", function () {
      const profile = Profile.fromJSON({ unlockedSkills: ["flash"], equippedSkill: "flash" });
      expect(profile.unlockedSkills).toEqual(["dash", "flash"]);
      expect(profile.equippedSkill).toBe("flash");
      expect(Profile.fromJSON({}).equippedSkill).toBe("dash");
    });

    it("cannot be made to share a skill list with the data it was made from", function () {
      const data = { unlockedSkills: ["dash", "flash"] };
      const profile = Profile.fromJSON(data);
      profile.unlockSkill("drill");
      expect(data.unlockedSkills).toEqual(["dash", "flash"]);
    });
  });
});

describe("applyStatLevels", function () {
  const base = { health: 5, speed: 2, resolve: 3, constitution: 1, intelligence: 1 };

  it("adds each stat's level times its bonus per level", function () {
    const result = applyStatLevels(base, { health: 2, speed: 3, resolve: 1, constitution: 0, intelligence: 4 });
    expect(result.health).toBe(5 + 2 * STAT_LEVEL_BONUS.health);
    expect(result.speed).toBeCloseTo(2 + 3 * STAT_LEVEL_BONUS.speed);
    expect(result.resolve).toBe(3 + STAT_LEVEL_BONUS.resolve);
    expect(result.constitution).toBe(1);
    expect(result.intelligence).toBe(1 + 4 * STAT_LEVEL_BONUS.intelligence);
  });

  it("leaves the stats it was given alone, and skips a stat that does not exist", function () {
    const result = applyStatLevels(base, { luck: 5, resolve: 1 });
    expect(base.resolve).toBe(3);
    expect(Object.keys(result)).not.toContain("luck");
  });

  it("has a bonus for every stat", function () {
    expect(Object.keys(STAT_LEVEL_BONUS).sort()).toEqual(Object.keys(BASE_STATS).sort());
  });

  it("gives speed small steps, so a few levels do not change how the game plays", function () {
    expect(STAT_LEVEL_BONUS.speed).toBeLessThanOrEqual(0.2);
  });
});

describe("a Player with a profile", function () {
  it("has its own new profile when it is not given one", function () {
    const a = new Player(0, 0, "Fire");
    const b = new Player(0, 0, "Fire");
    a.gainXp(5);
    expect(b.xp).toBe(0);
    expect(a.profile).not.toBe(b.profile);
  });

  it("keeps its experience in the profile", function () {
    const profile = new Profile();
    const player = new Player(0, 0, "Fire", "Tall", undefined, profile);
    player.gainXp(30);
    expect(profile.xp).toBe(30);
    expect(player.xp).toBe(30);
  });

  it("is stronger for the levels in the profile: class, plus levels, plus armor", function () {
    const profile = new Profile();
    profile.raiseStat("resolve");
    profile.raiseStat("resolve");
    const player = new Player(0, 0, "Fire", "Tall", undefined, profile);
    expect(player.baseStats.resolve).toBe(3); // the class alone
    expect(player.stats.resolve).toBe(3 + 2 * STAT_LEVEL_BONUS.resolve + 3); // plus levels, plus the set
  });

  it("scales damage with a level bought", function () {
    const profile = new Profile();
    const player = new Player(0, 0, "Fire", "Tall", undefined, profile);
    const before = player.getDamage(1, "Fire");
    profile.raiseStat("resolve");
    expect(player.getDamage(1, "Fire")).toBeCloseTo(
      before + DAMAGE_PER_STAT_POINT * STAT_LEVEL_BONUS.resolve * CLASS_DAMAGE_BONUS
    );
  });

  it("has more health and walks faster as those levels are bought", function () {
    const profile = new Profile();
    const player = new Player(0, 0, "Fire", "Tall", undefined, profile);
    const health = player.maxHealth;
    const speed = player.speed;
    profile.raiseStat("health");
    profile.raiseStat("speed");
    expect(player.maxHealth).toBe(health + STAT_LEVEL_BONUS.health);
    expect(player.speed).toBeCloseTo(speed + STAT_LEVEL_BONUS.speed);
  });

  it("starts at full health, counting the health levels already bought", function () {
    const profile = new Profile();
    profile.raiseStat("health");
    profile.raiseStat("health");
    const player = new Player(0, 0, "Fire", "Tall", undefined, profile);
    expect(player.maxHealth).toBe(BASE_STATS.health + 2 * STAT_LEVEL_BONUS.health);
    expect(player.health).toBe(player.maxHealth);
  });

  it("is a new body with the same profile: a second player keeps what the first earned", function () {
    const profile = new Profile();
    const first = new Player(0, 0, "Fire", "Tall", undefined, profile);
    first.gainXp(80);
    profile.raiseStat("intelligence");
    const second = new Player(0, 0, "Ice", "Short", undefined, profile);
    expect(second.xp).toBe(80);
    expect(second.stats.intelligence).toBe(1 + STAT_LEVEL_BONUS.intelligence);
  });
});

describe("a Run with a profile", function () {
  const none = () => new p5.Vector(0, 0);
  const makeRun = (profile) => new Run(
    generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 }),
    "Fire", PLAYER_MODEL_NAMES[0], makeAppearance(), null, null, null, profile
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

  it("keeps experience, levels and skills into the next run, and not gold or gear", function () {
    const profile = new Profile();
    const first = makeRun(profile);
    first.player.gainXp(60);
    profile.raiseStat("resolve");
    profile.unlockSkill("flash");
    first.player.inventory.add(new Gold(), 200);
    first.player.inventory.add(createCatalogItem("HealthPotion"));
    const second = makeRun(profile);
    expect(second.player.xp).toBe(60);
    expect(second.player.profile.statLevels.resolve).toBe(1);
    expect(second.player.profile.hasSkill("flash")).toBe(true);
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

  it("keeps it when a new run starts after dying", function () {
    const game = new Game();
    const profile = game.profile;
    profile.gainXp(10);
    game.state = GAME_STATES.DEAD;
    game.newRun();
    expect(game.profile).toBe(profile);
    expect(game.profile.xp).toBe(10);
  });
});
