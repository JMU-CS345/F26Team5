// Locked chests and keys: the Key item, a locked chest and its key, the choice of skills it offers,
// the Mend skill, the choice screen's state and keys, and the keys and chests a dungeon is
// stocked with. Shared helpers live in helpers.js.

function lockedRun(stage = 0) {
  return {
    room: new NormalRoom(0, 0, 640, 400),
    stage,
    chestsSinceRare: 0,
    player: new Player(100, 100, "Fire")
  };
}

// The skills a chest can teach: all but the dash, which everybody starts with (on the E key).
const LEARNABLE_SKILLS = SKILL_IDS.filter((id) => id !== STARTING_SKILL);

// A player who knows just these skills, the first of them on E (skills.spec.js has the same helper,
// but this file stands alone). Not even the dash, so the skill under test is the one on E.
function mendPlayer(...ids) {
  const profile = new Profile();
  profile.unlockedSkills = [];
  profile.equippedSkill = null;
  const player = new Player(100, 100, "Fire", "Tall", undefined, profile);
  for (const id of ids) {
    learnSkill(player.profile, id);
  }
  return player;
}

// Something with getItem and setItem, standing in for the browser's localStorage.
function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value))
  };
}

function giveKey(run, color, quantity = 1) {
  run.player.inventory.add(createKey(color), quantity);
}

function lockedChestsOf(dungeon) {
  const found = [];
  for (const room of dungeon.rooms) {
    for (const chest of room.chests) {
      if (chest.lockColor !== null) {
        found.push({ room, chest });
      }
    }
  }
  return found;
}

function keyDropsOf(dungeon) {
  const found = [];
  for (const room of dungeon.rooms) {
    for (const drop of room.items) {
      if (drop.item instanceof Key) {
        found.push({ room, drop });
      }
    }
  }
  return found;
}

describe("Key", function () {
  it("comes in the three lock colors, each with a name", function () {
    expect(LOCK_COLORS).toEqual(["red", "blue", "green"]);
    for (const color of LOCK_COLORS) {
      expect(LOCK_TYPES[color].keyName).toBe(LOCK_TYPES[color].name + " Key");
    }
  });

  it("is made by createKey, one color at a time", function () {
    const key = createKey("blue");
    expect(key instanceof Key).toBe(true);
    expect(key instanceof Item).toBe(true);
    expect(key.color).toBe("blue");
    expect(key.id).toBe(keyIdFor("blue"));
    expect(key.name).toBe("Blue Key");
    expect(key.description.length).toBeGreaterThan(0);
    expect(() => createKey("purple")).toThrowError(RangeError);
    expect(() => createKey("toString")).toThrowError(RangeError);
    expect(() => new Key({ id: "x", name: "X", color: "purple" })).toThrowError(TypeError);
    expect(() => new Key({ id: "x", name: "X" })).toThrowError(TypeError);
  });

  it("is not a weapon, armor or something to drink", function () {
    const key = createKey("red");
    expect(key instanceof Weapon || key instanceof Armor || key instanceof Consumable).toBe(false);
  });

  it("stacks with keys of its color only", function () {
    const bag = new PlayerInventory();
    bag.add(createKey("red"));
    bag.add(createKey("red"));
    bag.add(createKey("blue"));
    expect(bag.quantityOf(keyIdFor("red"))).toBe(2);
    expect(bag.quantityOf(keyIdFor("blue"))).toBe(1);
    expect(bag.contents().length).toBe(2);
  });

  it("is not sold or bought by shops, which price only the catalog", function () {
    expect(catalogPriceOf(createKey("red"))).toBe(null);
  });
});

describe("hasKey and takeKey", function () {
  it("find a key of the color in the bag and use one up", function () {
    const bag = new PlayerInventory();
    expect(hasKey(bag, "red")).toBe(false);
    bag.add(createKey("red"), 2);
    expect(hasKey(bag, "red")).toBe(true);
    expect(hasKey(bag, "blue")).toBe(false);
    expect(takeKey(bag, "red")).toBe(true);
    expect(bag.quantityOf(keyIdFor("red"))).toBe(1);
    expect(takeKey(bag, "red")).toBe(true);
    expect(hasKey(bag, "red")).toBe(false);
    expect(takeKey(bag, "red")).toBe(false);
  });

  it("take nothing for another color, or for something that is not a color", function () {
    const bag = new PlayerInventory();
    bag.add(createKey("green"));
    expect(takeKey(bag, "red")).toBe(false);
    expect(takeKey(bag, "gold")).toBe(false);
    expect(takeKey(bag, undefined)).toBe(false);
    expect(bag.quantityOf(keyIdFor("green"))).toBe(1);
  });

  it("are picked up by walking over a key lying on the floor", function () {
    const room = new NormalRoom(0, 0, 320, 320);
    const player = new Player(100, 100, "Fire");
    room.items = [new ItemDrop(102, 102, createKey("red"))];
    expect(pickupItemDrops(player, room).length).toBe(1);
    expect(hasKey(player.inventory, "red")).toBe(true);
    expect(room.items.length).toBe(0);
  });
});

describe("a locked chest", function () {
  it("is an ordinary chest unless it is given a color", function () {
    const plain = new Chest(10, 10);
    expect(plain.lockColor).toBe(null);
    expect(plain.isLocked()).toBe(false);
    expect(plain.canBeOpenedBy(new Player(0, 0, "Fire"))).toBe(true);
    expect(() => new Chest(10, 10, "purple")).toThrowError(TypeError);
    for (const color of LOCK_COLORS) {
      const chest = new Chest(10, 10, color);
      expect(chest.lockColor).toBe(color);
      expect(chest.isLocked()).toBe(true);
    }
  });

  it("stays shut without a key, and uses nothing up", function () {
    const run = lockedRun();
    const chest = new Chest(100, 100, "red");
    giveKey(run, "blue");
    expect(chest.canBeOpenedBy(run.player)).toBe(false);
    expect(chest.open(run, createRng(1))).toBe(false);
    expect(chest.opened).toBe(false);
    expect(chest.isLocked()).toBe(true);
    expect(chest.skillChoices).toEqual([]);
    expect(run.room.items.length).toBe(0);
    expect(hasKey(run.player.inventory, "blue")).toBe(true);
  });

  it("opens for a key of its color, which is used up", function () {
    for (const color of LOCK_COLORS) {
      const run = lockedRun();
      const chest = new Chest(100, 100, color);
      giveKey(run, color, 2);
      expect(chest.canBeOpenedBy(run.player)).toBe(true);
      expect(chest.open(run, createRng(1))).toBe(true);
      expect(chest.opened).toBe(true);
      expect(chest.isLocked()).toBe(false);
      expect(run.player.inventory.quantityOf(keyIdFor(color))).toBe(1);
    }
  });

  it("offers all three skills, and drops no weapon or gold", function () {
    const run = lockedRun();
    const chest = new Chest(100, 100, "green");
    giveKey(run, "green");
    chest.open(run, createRng(1));
    expect(chest.skillChoices).toEqual(["flash", "drill", "basketball"]);
    expect(chest.skillChoices.length).toBe(SKILL_CHOICE_COUNT);
    expect(chest.isOfferingSkills()).toBe(true);
    expect(run.room.items.length).toBe(0);
    expect(chest.rarity).toBe(null);
  });

  it("opens only once", function () {
    const run = lockedRun();
    const chest = new Chest(100, 100, "red");
    giveKey(run, "red", 2);
    expect(chest.open(run, createRng(1))).toBe(true);
    expect(chest.open(run, createRng(1))).toBe(false);
    expect(run.player.inventory.quantityOf(keyIdFor("red"))).toBe(1);
  });

  it("does not offer the skills the player already knows", function () {
    const run = lockedRun();
    learnSkill(run.player.profile, "drill");
    const chest = new Chest(100, 100, "red");
    giveKey(run, "red");
    chest.open(run, createRng(1));
    expect(chest.skillChoices).toEqual(["flash", "mend", "basketball"]);
  });

  it("teaches the skill that is picked, once", function () {
    const run = lockedRun();
    const profile = run.player.profile;
    const chest = new Chest(100, 100, "blue");
    giveKey(run, "blue");
    chest.open(run, createRng(1));
    expect(chest.chooseSkill(profile, "bogus")).toBe(false);
    expect(profile.unlockedSkills).toEqual([STARTING_SKILL]);
    expect(chest.chooseSkill(profile, "basketball")).toBe(true);
    expect(profile.hasSkill("basketball")).toBe(true);
    expect(profile.equippedSkill).toBe(STARTING_SKILL); // the dash stays on E; Shift switches to Basketball
    expect(chest.learnedSkill).toBe("basketball");
    expect(chest.isOfferingSkills()).toBe(false);
    expect(chest.chooseSkill(profile, "flash")).toBe(false);
    expect(profile.unlockedSkills).toEqual([STARTING_SKILL, "basketball"]);
  });

  it("refuses a skill it did not offer, even a real one", function () {
    const run = lockedRun();
    learnSkill(run.player.profile, "drill");
    const chest = new Chest(100, 100, "blue");
    giveKey(run, "blue");
    chest.open(run, createRng(1));
    run.player.profile.unlockedSkills.splice(0); // forgets drill after the chest was rolled
    expect(chest.chooseSkill(run.player.profile, "drill")).toBe(false);
    expect(chest.learnedSkill).toBe(null);
  });

  it("throws treasure out when the player knows every skill: a rare weapon and double gold", function () {
    const rank = (id) => RARITIES.findIndex((r) => r.id === id);
    for (let seed = 1; seed <= 20; seed++) {
      const run = lockedRun();
      for (const id of SKILL_IDS) {
        learnSkill(run.player.profile, id);
      }
      const chest = new Chest(100, 100, "red");
      giveKey(run, "red");
      expect(chest.open(run, createRng(seed))).toBe(true);
      expect(chest.skillChoices).toEqual([]);
      expect(chest.isOfferingSkills()).toBe(false);
      const weapons = run.room.items.filter((d) => d.item instanceof Weapon);
      expect(weapons.length).toBe(1);
      expect(rank(weapons[0].item.rarity)).toBeGreaterThanOrEqual(rank("rare"));
      expect(chest.rarity).toBe(weapons[0].item.rarity);
      const gold = run.room.items.filter((d) => d instanceof MoneyDrop)
        .reduce((sum, d) => sum + d.quantity, 0);
      expect(gold).toBeGreaterThanOrEqual(CHEST_MIN_COINS * 10 * LOCKED_CHEST_GOLD_FACTOR);
      expect(gold).toBeLessThanOrEqual(CHEST_MAX_COINS * 10 * LOCKED_CHEST_GOLD_FACTOR);
      expect(hasKey(run.player.inventory, "red")).toBe(false);
    }
  });

  it("leaves the bad-luck count of ordinary chests alone", function () {
    const run = lockedRun();
    run.chestsSinceRare = 3;
    const chest = new Chest(100, 100, "red");
    giveKey(run, "red");
    chest.open(run, createRng(1));
    expect(run.chestsSinceRare).toBe(3);
  });

  it("leaves an ordinary chest as it was: no key needed, loot and no skills", function () {
    const run = lockedRun();
    const chest = new Chest(100, 100);
    expect(chest.open(run, createRng(2))).toBe(true);
    expect(chest.skillChoices).toEqual([]);
    expect(run.room.items.filter((d) => d.item instanceof Weapon).length).toBe(1);
  });

  it("can be opened only from close by, like any chest", function () {
    const chest = new Chest(100, 100, "red");
    expect(chest.isPlayerNear(new Player(110, 100, "Fire"))).toBe(true);
    expect(chest.isPlayerNear(new Player(200, 100, "Fire"))).toBe(false);
  });
});

describe("key rooms and chest rooms in a room template", function () {
  const plainRows = (middle) => ["################", "#..............#", "+..............+", "+..............+",
    "#..............#", ...middle, "#..............#", "#..............#", "################"];
  const keyRows = plainRows(["#.....k........#", "#..............#"]);
  const chestRows = plainRows(["#.....$........#", "#..............#"]);
  const keyRoom = { name: "k-room", role: "key", rows: keyRows };
  const chestRoom = { name: "c-room", role: "chest", rows: chestRows };

  it("reads k as where the key goes and $ as where the locked chest goes, both on floor", function () {
    const withKey = parseRoomTemplate(keyRoom);
    expect(withKey.keySpot).toEqual({ col: 6, row: 5 });
    expect(withKey.chestSpot).toBe(null);
    expect(withKey.grid[5][6]).toBe(TILE.FLOOR);
    const withChest = parseRoomTemplate(chestRoom);
    expect(withChest.chestSpot).toEqual({ col: 6, row: 5 });
    expect(withChest.keySpot).toBe(null);
    expect(withChest.grid[5][6]).toBe(TILE.FLOOR);
  });

  it("is not a chest or a key until a dungeon stocks it: the color is the dungeon's to give", function () {
    expect(new TemplateRoom(0, 0, parseRoomTemplate(chestRoom)).chests).toEqual([]);
    expect(new TemplateRoom(0, 0, parseRoomTemplate(keyRoom)).items).toEqual([]);
  });

  it("passes the room checks, with the k and the $ counting as floor for the way round", function () {
    expect(validateRoomTemplates([keyRoom, chestRoom, { name: "n", role: "normal", rows: plainRows(["#..............#", "#..............#"]) }]))
      .toEqual([]);
  });

  it("wants exactly one k in a key room and exactly one $ in a chest room", function () {
    const none = (role) => validateRoomTemplates([{ name: "r", role, rows: plainRows(["#..............#", "#..............#"]) }]).join();
    expect(none("key")).toContain("a key room needs exactly one k (it has 0)");
    expect(none("chest")).toContain("a chest room needs exactly one $ (it has 0)");
    const two = plainRows(["#.....k..k.....#", "#..............#"]);
    expect(validateRoomTemplates([{ name: "r", role: "key", rows: two }]).join()).toContain("(it has 2)");
    const twoChests = plainRows(["#.....$..$.....#", "#..............#"]);
    expect(validateRoomTemplates([{ name: "r", role: "chest", rows: twoChests }]).join()).toContain("(it has 2)");
  });

  it("keeps the k to key rooms and the $ to chest rooms", function () {
    const check = (role, rows) => validateRoomTemplates([{ name: "r", role, rows }]).join();
    expect(check("normal", keyRows)).toContain("only a key room can have a k");
    expect(check("chest", keyRows)).toContain("only a key room can have a k");
    expect(check("normal", chestRows)).toContain("only a chest room can have a $");
    expect(check("key", chestRows)).toContain("only a chest room can have a $");
  });

  it("no longer reads 1, 2 and 3 as locked chests", function () {
    const old = plainRows(["#.....1........#", "#..............#"]);
    expect(validateRoomTemplates([{ name: "r", role: "normal", rows: old }]).join()).toContain("unknown character");
  });

  it("has the new letters and kinds of room", function () {
    expect(KEY_CHAR).toBe("k");
    expect(LOCKED_CHEST_CHAR).toBe("$");
    expect(ROOM_ROLES).toEqual(["start", "normal", "boss", "key", "chest"]);
  });

  describe("the rooms that come with the game", function () {
    const ofRole = (role) => ROOM_TEMPLATES.filter((t) => t.role === role);

    it("has key rooms and chest rooms, each with enemies guarding the way in", function () {
      expect(ofRole("key").length).toBeGreaterThanOrEqual(3);
      expect(ofRole("chest").length).toBeGreaterThanOrEqual(3);
      for (const template of [...ofRole("key"), ...ofRole("chest")]) {
        expect(parseRoomTemplate(template).spawns.length).withContext(template.name).toBeGreaterThan(0);
      }
    });

    it("gives every dungeon at least one chest room and one key room to build from", function () {
      for (const definition of DUNGEON_DEFINITIONS) {
        const pool = templatesForDungeon(definition);
        expect(pool.some((t) => t.role === "chest")).withContext(definition.name).toBe(true);
        expect(pool.some((t) => t.role === "key")).withContext(definition.name).toBe(true);
      }
    });

    it("gives the later dungeons the harder chest rooms too", function () {
      const chestRooms = DUNGEON_DEFINITIONS.map((d) => templatesForDungeon(d).filter((t) => t.role === "chest").length);
      expect(chestRooms[0]).toBeLessThan(chestRooms[1]);
      expect(chestRooms[1]).toBeLessThan(chestRooms[2]);
    });
  });
});

describe("rollSkillChoices", function () {
  it("offers every skill a new player does not know, in the order of the table", function () {
    expect(rollSkillChoices(new Profile(), createRng(1), LEARNABLE_SKILLS.length))
      .toEqual(LEARNABLE_SKILLS); // it knows the dash
  });

  it("leaves out the skills that are known, and is empty when all are", function () {
    const profile = new Profile();
    learnSkill(profile, "flash");
    expect(rollSkillChoices(profile, createRng(1))).toEqual(["drill", "mend", "basketball"]);
    for (const id of SKILL_IDS) {
      learnSkill(profile, id);
    }
    expect(rollSkillChoices(profile, createRng(1))).toEqual([]);
  });

  it("picks at random from more than it offers, never offers more, and repeats for a seed", function () {
    const profile = new Profile();
    const seen = new Set();
    for (let seed = 1; seed <= 30; seed++) {
      const picks = rollSkillChoices(profile, createRng(seed), 2);
      expect(picks.length).toBe(2);
      expect(new Set(picks).size).toBe(2);
      expect(picks).toEqual(rollSkillChoices(profile, createRng(seed), 2));
      expect(picks.map((id) => SKILL_IDS.indexOf(id))).toEqual(
        picks.map((id) => SKILL_IDS.indexOf(id)).sort((a, b) => a - b));
      seen.add(picks.join());
    }
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe("the Mend", function () {
  const mend = SKILL_DEFS.mend;
  const room = () => new NormalRoom(0, 0, 320, 320);

  function hurtMender(health) {
    const player = mendPlayer("mend");
    player.health = health;
    return player;
  }

  it("is a skill with a name, a description and a long recharge", function () {
    expect(SKILL_IDS).toContain("mend");
    expect(mend.name).toBe("Mend");
    expect(mend.description.length).toBeGreaterThan(0);
    expect(mend.cooldown).toBeGreaterThan(SKILL_DEFS.flash.cooldown);
    expect(mend.duration).toBe(0);
  });

  it("gives back health, and then has to recharge", function () {
    const player = hurtMender(2);
    expect(player.useSkill(room())).toBe(true);
    expect(player.health).toBe(2 + mend.healAmount);
    expect(player.getSkillCooldown("mend")).toBe(mend.cooldown);
    expect(player.canUseSkill()).toBe(false);
    expect(player.activeSkill).toBe(null);
  });

  it("never heals past full health", function () {
    const player = hurtMender(player_max() - 0.5);
    player.useSkill(room());
    expect(player.health).toBe(player.maxHealth);
  });

  function player_max() {
    return new Player(0, 0, "Fire").maxHealth;
  }

  it("cannot be used at full health, so the recharge is not wasted", function () {
    const player = mendPlayer("mend");
    expect(player.health).toBe(player.maxHealth);
    expect(player.canUseSkill()).toBe(false);
    expect(player.useSkill(room())).toBe(false);
    expect(player.getSkillCooldown("mend")).toBe(0);
  });

  it("cannot be used by the dead", function () {
    const player = hurtMender(1);
    player.takeDamage(player.maxHealth);
    expect(player.isDead()).toBe(true);
    expect(player.useSkill(room())).toBe(false);
  });

  it("starts the glow the view draws, which fades", function () {
    const floor = room();
    const player = hurtMender(1);
    player.useSkill(floor);
    expect(player.skillEffectKind).toBe("mend");
    expect(player.skillEffectTimer).toBe(MEND_EFFECT_FRAMES);
    for (let i = 0; i < MEND_EFFECT_FRAMES; i++) {
      player.update(floor);
    }
    expect(player.skillEffectTimer).toBe(0);
  });

  it("is told apart from the flash's ring, which it does not start", function () {
    const floor = room();
    floor.enemies = [];
    const player = mendPlayer("flash");
    expect(player.skillEffectKind).toBe(null);
    player.useSkill(floor);
    expect(player.skillEffectKind).toBe("flash");
  });

  it("can be switched to like any skill", function () {
    const player = mendPlayer("flash", "mend");
    expect(player.switchSkill()).toBe(true);
    expect(player.getEquippedSkill()).toBe("mend");
  });
});

describe("SkillChoiceMenu", function () {
  function openMenu(known = []) {
    const run = lockedRun();
    for (const id of known) {
      learnSkill(run.player.profile, id);
    }
    const chest = new Chest(100, 100, "red");
    giveKey(run, "red");
    chest.open(run, createRng(1));
    const menu = new SkillChoiceMenu();
    return { run, chest, menu, opened: menu.open(chest, run.player.profile) };
  }

  it("starts shut", function () {
    const menu = new SkillChoiceMenu();
    expect(menu.isActive()).toBe(false);
    expect(menu.getRows()).toEqual([]);
    expect(menu.getHighlightedId()).toBe(null);
    expect(menu.confirmHighlighted()).toBe(null);
    expect(menu.moveCursor(1)).toBe(false);
  });

  it("opens for a chest that is offering skills, on the first of them", function () {
    const { menu, opened } = openMenu();
    expect(opened).toBe(true);
    expect(menu.isActive()).toBe(true);
    expect(menu.index).toBe(0);
    expect(menu.getRows().map((r) => r.id)).toEqual(["flash", "drill", "basketball"]);
    for (const row of menu.getRows()) {
      expect(row.name).toBe(SKILL_DEFS[row.id].name);
      expect(row.description).toBe(SKILL_DEFS[row.id].description);
      expect(row.cooldown).toBe(SKILL_DEFS[row.id].cooldown);
    }
  });

  it("does not open for an ordinary chest, one with nothing to offer or one already picked from", function () {
    const menu = new SkillChoiceMenu();
    const profile = new Profile();
    expect(menu.open(new Chest(0, 0), profile)).toBe(false);
    expect(menu.open({}, profile)).toBe(false);
    const fresh = new Chest(0, 0, "red");
    expect(menu.open(fresh, profile)).toBe(false); // still shut
    const { chest, run } = openMenu();
    chest.chooseSkill(run.player.profile, "flash");
    expect(menu.open(chest, run.player.profile)).toBe(false);
    expect(menu.isActive()).toBe(false);
  });

  it("moves the highlight round and round", function () {
    const { menu } = openMenu();
    expect(menu.moveCursor(1)).toBe(true);
    expect(menu.getHighlightedId()).toBe("drill");
    menu.moveCursor(1);
    menu.moveCursor(1);
    expect(menu.getHighlightedId()).toBe("flash");
    menu.moveCursor(-1);
    expect(menu.getHighlightedId()).toBe("basketball");
  });

  it("learns the highlighted skill, shuts, and says so", function () {
    const { menu, run, chest } = openMenu();
    menu.moveCursor(2);
    expect(menu.confirmHighlighted()).toBe("basketball");
    expect(menu.isActive()).toBe(false);
    expect(run.player.profile.hasSkill("basketball")).toBe(true);
    expect(chest.learnedSkill).toBe("basketball");
    expect(menu.noticeText).toContain("Basketball");
    expect(menu.noticeText).toContain("Shift"); // the dash is on E already
    expect(menu.noticeFrames).toBe(SKILL_NOTICE_FRAMES);
  });

  it("names the keys it is given in the notice, not fixed ones", function () {
    const { menu } = openMenu(["flash"]);
    menu.confirmHighlighted({ skill: "E", switchSkill: "R" });
    expect(menu.noticeText).toContain("Press R to switch");
    expect(menu.noticeText).not.toContain("Shift");
    const first = openMenu();
    first.run.player.profile.equippedSkill = null; // nothing on the skill key yet, so this one goes on it
    first.menu.confirmHighlighted({ skill: "Z", switchSkill: "R" });
    expect(first.menu.noticeText).toContain("Press Z to use");
  });

  it("says how to switch to a skill when another is on the E key already", function () {
    const { menu } = openMenu(["flash"]);
    expect(menu.getRows().map((r) => r.id)).toEqual(["drill", "mend", "basketball"]);
    menu.confirmHighlighted();
    expect(menu.noticeText).toContain("Drill");
    expect(menu.noticeText).toContain("Shift");
  });

  it("lets the notice run out", function () {
    const { menu } = openMenu();
    menu.confirmHighlighted();
    for (let i = 0; i < SKILL_NOTICE_FRAMES; i++) {
      menu.update();
    }
    expect(menu.noticeFrames).toBe(0);
    menu.update();
    expect(menu.noticeFrames).toBe(0);
  });

  it("forgets everything when it is closed", function () {
    const { menu } = openMenu();
    menu.moveCursor(1);
    menu.close();
    expect(menu.isActive()).toBe(false);
    expect(menu.options).toEqual([]);
    expect(menu.index).toBe(0);
    expect(menu.chest).toBe(null);
  });

  it("saves what was learned with the profile", function () {
    const storage = memoryStorage();
    const { menu, run } = openMenu();
    run.player.profile.onChange = () => saveProfile(run.player.profile, storage);
    menu.confirmHighlighted();
    expect(loadProfile(storage).unlockedSkills).toEqual([STARTING_SKILL, "flash"]);
  });
});

describe("skill choice keys", function () {
  it("move with A and D, W and S, the arrows and Tab", function () {
    for (const [key, code, step] of [["a", 65, -1], ["A", 65, -1], ["w", 87, -1], ["", 37, -1], ["", 38, -1],
      ["d", 68, 1], ["s", 83, 1], ["", 39, 1], ["", 40, 1], ["Tab", 9, 1]]) {
      expect(getSkillChoiceAction(key, code)).toEqual({ type: "move", step });
    }
  });

  it("learn with Space, Enter or F", function () {
    for (const [key, code] of [[" ", 32], ["Enter", 13], ["f", 70], ["F", 70]]) {
      expect(getSkillChoiceAction(key, code)).toEqual({ type: "pick" });
    }
  });

  it("have no way out: Escape and X do nothing", function () {
    expect(getSkillChoiceAction("Escape", 27)).toBe(null);
    expect(getSkillChoiceAction("x", 88)).toBe(null);
    expect(getSkillChoiceAction("q", 81)).toBe(null);
  });

  it("do what they say to the menu", function () {
    const run = lockedRun();
    const chest = new Chest(100, 100, "red");
    giveKey(run, "red");
    chest.open(run, createRng(1));
    const menu = new SkillChoiceMenu();
    menu.open(chest, run.player.profile);
    expect(performSkillChoiceAction(menu, null)).toBe(false);
    expect(performSkillChoiceAction(menu, getSkillChoiceAction("d", 68))).toBe(true);
    expect(menu.getHighlightedId()).toBe("drill");
    expect(performSkillChoiceAction(menu, getSkillChoiceAction(" ", 32))).toBe(true);
    expect(run.player.profile.hasSkill("drill")).toBe(true);
    expect(menu.isActive()).toBe(false);
  });
});

describe("findLockSpots", function () {
  it("finds floor with plain floor all round it, and none in a room with no space", function () {
    const room = new NormalRoom(0, 0, 320, 320);
    const spots = findLockSpots(room);
    expect(spots.length).toBeGreaterThan(50);
    for (const { col, row } of spots) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          expect(room.getTile(col + dx, row + dy)).toBe(TILE.FLOOR);
        }
      }
    }
    const crammed = new NormalRoom(0, 0, 64, 64); // 4 x 4 tiles: a 2 x 2 floor
    expect(findLockSpots(crammed)).toEqual([]);
  });

  it("keeps clear of pits, chests, enemies, the player's start and doors", function () {
    const template = parseRoomTemplate({
      name: "spots",
      rows: [
        "###++###########",
        "#..............#",
        "#..............#",
        "#..............#",
        "#..............#",
        "#...J......C...#",
        "#..............#",
        "#..............#",
        "#..............#",
        "#..........o...#",
        "################"
      ]
    });
    const room = new TemplateRoom(0, 0, template);
    room.openDoor(template.doors[0], 1, 0);
    const spots = findLockSpots(room);
    expect(spots.length).toBeGreaterThan(0);
    const near = (t, col, row) => Math.abs(t.col - col) <= LOCK_SPOT_CLEARANCE && Math.abs(t.row - row) <= LOCK_SPOT_CLEARANCE;
    for (const spot of spots) {
      expect(near(spot, 4, 5)).toBe(false); // the Jelly
      expect(near(spot, 11, 5)).toBe(false); // the chest
      expect(near(spot, 3, 0)).toBe(false); // the door
      expect(Math.abs(spot.col - 11) <= 1 && Math.abs(spot.row - 9) <= 1).toBe(false); // the pit
    }
  });
});

describe("a dungeon's locked chests and keys", function () {
  const stages = [0, 1, 2];
  const roomsOfRole = (dungeon, role) => dungeon.rooms.filter((r) => r.role === role);
  const sortedColors = (list) => list.slice().sort();

  it("lists the colors of locked chests in every dungeon definition: one, two and three", function () {
    expect(DUNGEON_DEFINITIONS.map((d) => d.lockedChests)).toEqual([["red"], ["red", "blue"], ["red", "blue", "green"]]);
    expect(validateDungeonDefinitions()).toEqual([]);
  });

  it("flags a locked chest color that does not exist", function () {
    const bad = { ...DUNGEON_DEFINITIONS[0], name: "Bad", lockedChests: ["purple"] };
    expect(validateDungeonDefinitions([bad]).join()).toContain("lockedChests");
    const notAList = { ...DUNGEON_DEFINITIONS[0], name: "Worse", lockedChests: "red" };
    expect(validateDungeonDefinitions([notAList]).join()).toContain("lockedChests");
  });

  it("flags a dungeon too small for a chest room and a key room for each of its chests", function () {
    const small = { ...DUNGEON_DEFINITIONS[2], name: "Small", roomCount: 7 }; // 5 rooms between, 3 chests need 6
    expect(validateDungeonDefinitions([small]).join()).toContain("leave room for a chest room and a key room");
    expect(validateDungeonDefinitions([{ ...small, roomCount: 8 }])).toEqual([]);
  });

  it("builds a dungeon with as many chest rooms and key rooms as it has locked chests, in its room count", function () {
    for (const stage of stages) {
      for (let seed = 1; seed <= 15; seed++) {
        const dungeon = generateDungeonFor(stage, { seed });
        expect(roomsOfRole(dungeon, "chest").length).withContext("chest rooms, dungeon " + (stage + 1)).toBe(stage + 1);
        expect(roomsOfRole(dungeon, "key").length).withContext("key rooms, dungeon " + (stage + 1)).toBe(stage + 1);
        expect(dungeon.rooms.length).toBe(DUNGEON_DEFINITIONS[stage].roomCount);
        expect(roomsOfRole(dungeon, "start").length).toBe(1);
        expect(roomsOfRole(dungeon, "boss").length).toBe(1);
      }
    }
  });

  it("puts one locked chest of each of the definition's colors in a chest room, at its $", function () {
    for (const stage of stages) {
      for (let seed = 1; seed <= 15; seed++) {
        const dungeon = generateDungeonFor(stage, { seed });
        const found = lockedChestsOf(dungeon);
        expect(found.length).toBe(stage + 1);
        expect(sortedColors(found.map((f) => f.chest.lockColor))).toEqual(sortedColors(DUNGEON_DEFINITIONS[stage].lockedChests));
        for (const { room, chest } of found) {
          expect(room.role).toBe("chest");
          expect(room.chests.length).toBe(1);
          expect(chest.opened).toBe(false);
          const spot = room.template.chestSpot;
          expect(chest.getCenter().x).toBeCloseTo(room.x + (spot.col + 0.5) * room.tileSize, 5);
          expect(chest.getCenter().y).toBeCloseTo(room.y + (spot.row + 0.5) * room.tileSize, 5);
        }
        expect(new Set(found.map((f) => f.room)).size).toBe(stage + 1);
      }
    }
  });

  it("leaves a matching key for every chest in a key room of its own, at its k, never in the chest's room", function () {
    for (const stage of stages) {
      for (let seed = 1; seed <= 15; seed++) {
        const dungeon = generateDungeonFor(stage, { seed });
        const keys = keyDropsOf(dungeon);
        expect(keys.length).toBe(stage + 1);
        expect(sortedColors(keys.map((k) => k.drop.item.color))).toEqual(sortedColors(DUNGEON_DEFINITIONS[stage].lockedChests));
        expect(new Set(keys.map((k) => k.room)).size).toBe(stage + 1);
        const chestRooms = lockedChestsOf(dungeon).map((f) => f.room);
        for (const { room, drop } of keys) {
          expect(room.role).toBe("key");
          expect(room.items.length).toBe(1);
          expect(chestRooms).not.toContain(room);
          const spot = room.template.keySpot;
          expect(drop.getBounds().x + drop.getBounds().w / 2).toBeCloseTo(room.x + (spot.col + 0.5) * room.tileSize, 5);
        }
      }
    }
  });

  it("puts both on open floor inside their rooms, clear of the walls and pits", function () {
    for (const stage of stages) {
      for (let seed = 1; seed <= 10; seed++) {
        const dungeon = generateDungeonFor(stage, { seed });
        for (const { room, chest } of lockedChestsOf(dungeon)) {
          const box = { x: chest.x, y: chest.y, w: chest.size, h: chest.size };
          expect(room.collidesWithWall(box)).toBe(false);
          expect(room.pitTilesUnder(box).length).toBe(0);
        }
        for (const { room, drop } of keyDropsOf(dungeon)) {
          expect(room.collidesWithWall(drop.getBounds())).toBe(false);
        }
      }
    }
  });

  it("lets the player pick a key up and open the chest of its color with it", function () {
    const dungeon = generateDungeonFor(1, { seed: 6 });
    const [{ room, drop }] = keyDropsOf(dungeon);
    const { chest } = lockedChestsOf(dungeon).find((f) => f.chest.lockColor === drop.item.color);
    const player = new Player(drop.x, drop.y, "Fire");
    expect(pickupItemDrops(player, room).length).toBe(1);
    const run = { room, stage: 1, chestsSinceRare: 0, player };
    expect(chest.open(run, createRng(1))).toBe(true);
    expect(chest.skillChoices.length).toBe(3);
  });

  it("is stocked the same way every time for a seed, and with the layout the generator made", function () {
    const snapshot = (dungeon) => JSON.stringify([
      dungeon.rooms.map((r) => r.template.name),
      lockedChestsOf(dungeon).map((f) => [f.room.id, f.chest.lockColor, f.chest.x, f.chest.y]),
      keyDropsOf(dungeon).map((f) => [f.room.id, f.drop.item.color, f.drop.x, f.drop.y])
    ]);
    expect(snapshot(generateDungeonFor(0, { seed: 12 }))).toBe(snapshot(generateDungeonFor(0, { seed: 12 })));
    expect(snapshot(generateDungeonFor(2, { seed: 12 }))).toBe(snapshot(generateDungeonFor(2, { seed: 12 })));
    const layout = (dungeon) => dungeon.rooms.map((r) => r.template.name).join();
    const plain = generateDungeon({
      seed: 12,
      roomCount: DUNGEON_DEFINITIONS[1].roomCount,
      lockedRooms: DUNGEON_DEFINITIONS[1].lockedChests.length,
      templates: templatesForDungeon(DUNGEON_DEFINITIONS[1]),
      caveChance: DUNGEON_DEFINITIONS[1].caveChance,
      maxCaves: DUNGEON_DEFINITIONS[1].maxCaves,
      caveEnemies: DUNGEON_DEFINITIONS[1].caveEnemies,
      bossPool: DUNGEON_DEFINITIONS[1].bossPool
    });
    expect(layout(generateDungeonFor(1, { seed: 12 }))).toBe(layout(plain));
    expect(lockedChestsOf(plain).length).toBe(0); // the generator lays rooms out; stocking is a separate step
  });

  it("deals the colors out to the chest rooms differently from seed to seed", function () {
    const colorOrders = new Set();
    for (let seed = 1; seed <= 30; seed++) {
      colorOrders.add(lockedChestsOf(generateDungeonFor(2, { seed })).map((f) => f.chest.lockColor).join());
    }
    expect(colorOrders.size).toBeGreaterThan(1);
  });

  it("builds a dungeon without lock rooms exactly as before when it is asked for none", function () {
    const templates = templatesForDungeon(DUNGEON_DEFINITIONS[0]);
    const without = generateDungeon({ seed: 5, roomCount: 8, templates });
    expect(roomsOfRole(without, "chest").length + roomsOfRole(without, "key").length).toBe(0);
    expect(without.rooms.every((r) => ["start", "normal", "boss"].includes(r.role))).toBe(true);
  });

  it("adds a chest for each extra color asked for, in a vault where there is no chest room left", function () {
    const dungeon = generateDungeonFor(0, { seed: 3 }); // has its red one already
    stockDungeonLocks(dungeon, ["red", "blue", "green"]); // red is there: only blue and green are added
    const found = lockedChestsOf(dungeon);
    expect(sortedColors(found.map((f) => f.chest.lockColor))).toEqual(["blue", "green", "red"]);
    expect(new Set(found.map((f) => f.room)).size).toBe(3);
    expect(sortedColors(keyDropsOf(dungeon).map((f) => f.drop.item.color))).toEqual(["blue", "green", "red"]);
  });

  it("adds nothing when it is stocked again", function () {
    for (const stage of stages) {
      const dungeon = generateDungeonFor(stage, { seed: 9 });
      const before = JSON.stringify([lockedChestsOf(dungeon).length, keyDropsOf(dungeon).length]);
      stockDungeonLocks(dungeon, []);
      stockDungeonLocks(dungeon, DUNGEON_DEFINITIONS[stage].lockedChests);
      expect(JSON.stringify([lockedChestsOf(dungeon).length, keyDropsOf(dungeon).length])).toBe(before);
      expect(lockedChestsOf(dungeon).length).toBe(stage + 1);
    }
  });

  describe("chest rooms and key rooms", function () {
    const everyDungeon = (check) => {
      for (const stage of stages) {
        for (let seed = 1; seed <= 25; seed++) {
          check(generateDungeonFor(stage, { seed }), stage, seed);
        }
      }
    };

    it("starts every room as an ordinary one", function () {
      expect(new Room(0, 0, 160, 160).lockRole).toBe(null);
    });

    it("sets aside a vault for each locked chest and a different room for its key", function () {
      everyDungeon((dungeon, stage) => {
        expect(dungeon.rooms.filter((r) => r.lockRole === "vault").length).toBe(stage + 1);
        expect(dungeon.rooms.filter((r) => r.lockRole === "key").length).toBe(stage + 1);
        for (const { room } of lockedChestsOf(dungeon)) {
          expect(room.lockRole).toBe("vault");
        }
        for (const { room } of keyDropsOf(dungeon)) {
          expect(room.lockRole).toBe("key");
        }
      });
    });

    it("holds nothing else in them, and no other room holds a locked chest or a key", function () {
      everyDungeon((dungeon) => {
        for (const room of dungeon.rooms) {
          const lockedHere = room.chests.filter((c) => c.lockColor !== null).length;
          const keysHere = room.items.filter((d) => d.item instanceof Key).length;
          if (room.lockRole === "vault") {
            expect(room.chests.length).toBe(1);
            expect(keysHere).toBe(0);
          } else if (room.lockRole === "key") {
            expect(room.chests.length).toBe(0);
            expect(keysHere).toBe(1);
          } else {
            expect(lockedHere + keysHere).toBe(0);
          }
        }
      });
    });

    it("are made from the chest room and key room templates, which have enemies as any room has", function () {
      everyDungeon((dungeon) => {
        for (const room of dungeon.rooms.filter((r) => r.lockRole !== null)) {
          expect(["chest", "key"]).toContain(room.role);
          expect(room.template.role).toBe(room.role);
          expect(room.template.spawns.length).toBeGreaterThan(0);
        }
      });
    });

    it("never include the start or boss room, and the boss is still reachable", function () {
      everyDungeon((dungeon) => {
        expect(dungeon.start.lockRole).toBe(null);
        expect(dungeon.boss.lockRole).toBe(null);
        expect(doorDistances(dungeon.rooms, 0)[dungeon.boss.id]).toBeGreaterThan(0);
      });
    });

    it("never make a room that has an ordinary chest into one (the dead-end rooms have one)", function () {
      let sawDeadEnd = false;
      everyDungeon((dungeon) => {
        for (const room of dungeon.rooms) {
          if (room.template.name.startsWith("dead-end")) {
            sawDeadEnd = true;
            expect(room.lockRole).toBe(null);
            expect(room.chests.length).toBe(1); // its own chest, still there and still ordinary
            expect(room.chests[0].isLocked()).toBe(false);
          }
        }
      });
      expect(sawDeadEnd).toBe(true);
    });

    it("set aside no more rooms when the dungeon is stocked again", function () {
      const dungeon = generateDungeonFor(1, { seed: 4 });
      const before = dungeon.rooms.map((r) => r.lockRole).join();
      stockDungeonLocks(dungeon, []);
      expect(dungeon.rooms.map((r) => r.lockRole).join()).toBe(before);
    });
  });

  describe("a room list with no chest rooms or key rooms", function () {
    // The way a dungeon was stocked before there were such rooms, still used where there are none.
    const ordinary = (definition) => templatesForDungeon(definition).filter((t) => t.role !== "key" && t.role !== "chest");

    it("builds none, and makes a vault and a key room from ordinary rooms instead", function () {
      for (const stage of stages) {
        for (let seed = 1; seed <= 15; seed++) {
          const definition = DUNGEON_DEFINITIONS[stage];
          const dungeon = generateDungeon({ seed, roomCount: definition.roomCount, lockedRooms: definition.lockedChests.length,
            templates: ordinary(definition) });
          expect(roomsOfRole(dungeon, "chest").length + roomsOfRole(dungeon, "key").length).toBe(0);
          stockDungeonLocks(dungeon, definition.lockedChests);
          expect(lockedChestsOf(dungeon).length).toBe(stage + 1);
          expect(keyDropsOf(dungeon).length).toBe(stage + 1);
          for (const { room } of lockedChestsOf(dungeon)) {
            expect(room.role).toBe("normal");
            expect(room.lockRole).toBe("vault");
          }
          for (const { room } of keyDropsOf(dungeon)) {
            expect(room.lockRole).toBe("key");
            expect(room.role).not.toBe("boss");
          }
        }
      }
    });

    it("builds only the kind it has: chest rooms with no key rooms still get their keys, elsewhere", function () {
      const definition = DUNGEON_DEFINITIONS[1];
      const templates = templatesForDungeon(definition).filter((t) => t.role !== "key");
      for (let seed = 1; seed <= 10; seed++) {
        const dungeon = generateDungeon({ seed, roomCount: definition.roomCount, lockedRooms: 2, templates });
        expect(roomsOfRole(dungeon, "chest").length).toBe(2);
        expect(roomsOfRole(dungeon, "key").length).toBe(0);
        stockDungeonLocks(dungeon, definition.lockedChests);
        expect(lockedChestsOf(dungeon).every((f) => f.room.role === "chest")).toBe(true);
        expect(sortedColors(keyDropsOf(dungeon).map((f) => f.drop.item.color))).toEqual(["blue", "red"]);
        for (const { room } of keyDropsOf(dungeon)) {
          expect(room.role).toBe("normal");
        }
      }
    });

    it("still gives every chest a key when there are not enough free rooms: keys share a key room", function () {
      const dungeon = generateDungeon({ seed: 2, roomCount: 5, templates: ordinary(DUNGEON_DEFINITIONS[0]) });
      stockDungeonLocks(dungeon, ["red", "blue", "green"]);
      expect(lockedChestsOf(dungeon).length).toBe(3);
      expect(sortedColors(keyDropsOf(dungeon).map((f) => f.drop.item.color))).toEqual(["blue", "green", "red"]);
      for (const { room } of keyDropsOf(dungeon)) {
        expect(room.role).not.toBe("boss");
      }
    });
  });

  it("builds a small dungeon with as many pairs as fit, never chests without keys", function () {
    const templates = templatesForDungeon(DUNGEON_DEFINITIONS[2]);
    const dungeon = generateDungeon({ seed: 4, roomCount: 7, lockedRooms: 3, templates }); // 5 slots: 2 pairs
    expect(roomsOfRole(dungeon, "chest").length).toBe(2);
    expect(roomsOfRole(dungeon, "key").length).toBe(2);
  });

  it("does nothing for a dungeon with no locked chests asked for", function () {
    const templates = templatesForDungeon(DUNGEON_DEFINITIONS[0]);
    const dungeon = generateDungeon({ seed: 5, roomCount: 8, templates });
    stockDungeonLocks(dungeon, []);
    expect(lockedChestsOf(dungeon).length).toBe(0);
    expect(keyDropsOf(dungeon).length).toBe(0);
  });
});

describe("the debug menu's keys and locked chests", function () {
  function entry(categoryName, label) {
    const menu = new DebugMenu();
    return menu.categories.find((c) => c.name === categoryName).entries.find((e) => e.label === label);
  }

  it("gives each color of key", function () {
    for (const color of LOCK_COLORS) {
      const run = lockedRun();
      const ctx = { run, dialogue: new DialogueBox() };
      expect(entry("Items", LOCK_TYPES[color].keyName).run(ctx)).toContain("Gave");
      expect(hasKey(run.player.inventory, color)).toBe(true);
    }
  });

  it("stands a locked chest of each color near the player", function () {
    for (const color of LOCK_COLORS) {
      const run = lockedRun();
      run.player.pos.set(300, 200);
      const ctx = { run, dialogue: new DialogueBox() };
      entry("Player & Room", "Spawn " + LOCK_TYPES[color].name + " locked chest").run(ctx);
      expect(run.room.chests.length).toBe(1);
      expect(run.room.chests[0].lockColor).toBe(color);
    }
  });
});
