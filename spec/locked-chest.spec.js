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

describe("locked chests in a room template", function () {
  const rows = ["###++###", "#......#", "#.1.2.3#", "#..C...#", "########"];

  it("reads 1, 2 and 3 as red, blue and green locked chests on floor", function () {
    const template = parseRoomTemplate({ name: "lock-test", rows });
    expect(template.chests).toEqual([
      { col: 2, row: 2, lock: "red" },
      { col: 4, row: 2, lock: "blue" },
      { col: 6, row: 2, lock: "green" },
      { col: 3, row: 3 }
    ]);
    for (const chest of template.chests) {
      expect(template.grid[chest.row][chest.col]).toBe(TILE.FLOOR);
    }
  });

  it("builds locked chests in the room, and an ordinary one beside them", function () {
    const room = new TemplateRoom(0, 0, parseRoomTemplate({ name: "lock-test", rows }));
    expect(room.chests.map((c) => c.lockColor)).toEqual(["red", "blue", "green", null]);
    expect(room.chests[0].getCenter().x).toBe(2.5 * TILE_SIZE);
  });

  it("passes the room checks, and counts as floor for the way round", function () {
    const big = ["################", "#..............#", "+...1..2..3....+", "+..............+",
      ...Array(6).fill("#..............#"), "################"];
    expect(validateRoomTemplates([{ name: "lock-test", role: "normal", rows: big }])).toEqual([]);
    // A chest walled in by the wall tiles cannot be walked to, and the checks say so.
    const walledIn = ["################", "#..............#", "+..............+", "#.xxx..........#",
      "#.x3x..........#", "#.xxx..........#", ...Array(4).fill("#..............#"), "################"];
    const problems = validateRoomTemplates([{ name: "walled", role: "normal", rows: walledIn }]).join("\n");
    expect(problems).not.toContain("unknown character");
  });

  it("has a legend line for the new letters", function () {
    expect(Object.keys(LOCKED_CHEST_CHARS)).toEqual(["1", "2", "3"]);
    expect(Object.values(LOCKED_CHEST_CHARS)).toEqual(LOCK_COLORS);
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

  it("lists the colors of locked chests in every dungeon definition", function () {
    expect(DUNGEON_DEFINITIONS.map((d) => d.lockedChests)).toEqual([["red"], ["blue"], ["green"]]);
    expect(validateDungeonDefinitions()).toEqual([]);
  });

  it("flags a locked chest color that does not exist", function () {
    const bad = { ...DUNGEON_DEFINITIONS[0], name: "Bad", lockedChests: ["purple"] };
    expect(validateDungeonDefinitions([bad]).join()).toContain("lockedChests");
    const notAList = { ...DUNGEON_DEFINITIONS[0], name: "Worse", lockedChests: "red" };
    expect(validateDungeonDefinitions([notAList]).join()).toContain("lockedChests");
  });

  it("puts one locked chest of the definition's color in an ordinary room of every dungeon", function () {
    for (const stage of stages) {
      for (let seed = 1; seed <= 15; seed++) {
        const dungeon = generateDungeonFor(stage, { seed });
        const found = lockedChestsOf(dungeon);
        expect(found.length).toBe(1);
        expect(found[0].chest.lockColor).toBe(DUNGEON_DEFINITIONS[stage].lockedChests[0]);
        expect(found[0].room.role).toBe("normal");
        expect(found[0].chest.opened).toBe(false);
      }
    }
  });

  it("leaves a matching key in a different room that is not the boss room", function () {
    for (const stage of stages) {
      for (let seed = 1; seed <= 15; seed++) {
        const dungeon = generateDungeonFor(stage, { seed });
        const [{ room: chestRoom, chest }] = lockedChestsOf(dungeon);
        const keys = keyDropsOf(dungeon);
        expect(keys.length).toBe(1);
        expect(keys[0].drop.item.color).toBe(chest.lockColor);
        expect(keys[0].room).not.toBe(chestRoom);
        expect(keys[0].room.role).not.toBe("boss");
      }
    }
  });

  it("puts both on open floor inside their rooms, clear of the walls", function () {
    for (let seed = 1; seed <= 15; seed++) {
      const dungeon = generateDungeonFor(0, { seed });
      const [{ room, chest }] = lockedChestsOf(dungeon);
      const [{ room: keyRoom, drop }] = keyDropsOf(dungeon);
      expect(room.collidesWithWall({ x: chest.x, y: chest.y, w: chest.size, h: chest.size })).toBe(false);
      expect(keyRoom.collidesWithWall(drop.getBounds())).toBe(false);
      expect(room.pitTilesUnder({ x: chest.x, y: chest.y, w: chest.size, h: chest.size }).length).toBe(0);
    }
  });

  it("lets the player pick the key up and open the chest with it", function () {
    const dungeon = generateDungeonFor(1, { seed: 6 });
    const [{ chest }] = lockedChestsOf(dungeon);
    const [{ room, drop }] = keyDropsOf(dungeon);
    const player = new Player(drop.x, drop.y, "Fire");
    expect(pickupItemDrops(player, room).length).toBe(1);
    const run = { room, stage: 1, chestsSinceRare: 0, player };
    expect(chest.open(run, createRng(1))).toBe(true);
    expect(chest.skillChoices.length).toBe(3);
  });

  it("is stocked the same way every time for a seed, and with the layout the generator made", function () {
    const snapshot = (dungeon) => JSON.stringify([
      dungeon.rooms.map((r) => r.template.name),
      lockedChestsOf(dungeon).map((f) => [f.room.id, f.chest.x, f.chest.y]),
      keyDropsOf(dungeon).map((f) => [f.room.id, f.drop.x, f.drop.y])
    ]);
    expect(snapshot(generateDungeonFor(0, { seed: 12 }))).toBe(snapshot(generateDungeonFor(0, { seed: 12 })));
    const layout = (dungeon) => dungeon.rooms.map((r) => r.template.name).join();
    const plain = generateDungeon({
      seed: 12,
      roomCount: DUNGEON_DEFINITIONS[0].roomCount,
      templates: templatesForDungeon(DUNGEON_DEFINITIONS[0]),
      caveChance: DUNGEON_DEFINITIONS[0].caveChance,
      maxCaves: DUNGEON_DEFINITIONS[0].maxCaves,
      caveEnemies: DUNGEON_DEFINITIONS[0].caveEnemies
    });
    expect(layout(generateDungeonFor(0, { seed: 12 }))).toBe(layout(plain));
    expect(lockedChestsOf(plain).length).toBe(0);
  });

  it("gives a key for every locked chest, including ones drawn into a template", function () {
    const rows = ["###++###########", ...Array(9).fill("#..............#"), "#.....1........#",
      ...Array(3).fill("#..............#"), "################"];
    const drawn = { name: "vault", role: "normal", rows };
    const room = (name) => ({ name, role: "normal", rows: [
      "################", "#..............#", "+..............+", "+..............+", "#..............#",
      "#..............#", "#..............#", "#..............#", "#..............#", "#..............#",
      "################"] });
    const templates = [ROOM_TEMPLATES.find((t) => t.name === "start-hall"),
      ROOM_TEMPLATES.find((t) => t.name === "boss-demon"), room("plain-a"), room("plain-b"), room("plain-c"),
      drawn];
    let sawDrawn = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const dungeon = generateDungeon({ seed, roomCount: 6, templates });
      stockDungeonLocks(dungeon, []);
      const found = lockedChestsOf(dungeon);
      if (found.length === 0) {
        continue;
      }
      sawDrawn++;
      const keys = keyDropsOf(dungeon);
      expect(keys.length).toBe(found.length);
      expect(keys[0].drop.item.color).toBe("red");
      expect(keys[0].room).not.toBe(found[0].room);
    }
    expect(sawDrawn).toBeGreaterThan(0);
  });

  it("adds a chest for each color asked for, in different rooms where it can", function () {
    const dungeon = generateDungeonFor(0, { seed: 3 }); // has its red one already
    stockDungeonLocks(dungeon, ["blue", "green"]);
    const found = lockedChestsOf(dungeon);
    expect(found.map((f) => f.chest.lockColor).sort()).toEqual(["blue", "green", "red"]);
    expect(new Set(found.map((f) => f.room)).size).toBe(3);
    expect(keyDropsOf(dungeon).map((f) => f.drop.item.color).sort()).toEqual(["blue", "green", "red"]);
  });

  it("adds no second key to a chest that has one, if it is stocked again", function () {
    const dungeon = generateDungeonFor(2, { seed: 9 });
    stockDungeonLocks(dungeon, []);
    expect(keyDropsOf(dungeon).length).toBe(1);
    expect(lockedChestsOf(dungeon).length).toBe(1);
  });

  describe("vaults and key rooms", function () {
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

    it("sets aside a vault for the locked chest and a different room for its key", function () {
      everyDungeon((dungeon) => {
        const [{ room: vault }] = lockedChestsOf(dungeon);
        const [{ room: keyRoom }] = keyDropsOf(dungeon);
        expect(vault.lockRole).toBe("vault");
        expect(keyRoom.lockRole).toBe("key");
        expect(keyRoom).not.toBe(vault);
        expect(dungeon.rooms.filter((r) => r.lockRole === "vault").length).toBe(1);
        expect(dungeon.rooms.filter((r) => r.lockRole === "key").length).toBe(1);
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

    it("makes them from ordinary room templates with enemies, as any ordinary room has", function () {
      everyDungeon((dungeon) => {
        for (const room of dungeon.rooms.filter((r) => r.lockRole !== null)) {
          expect(room.role).toBe("normal");
          expect(room.template.role).toBe("normal");
          expect(room.template.spawns.length).toBeGreaterThan(0);
        }
      });
    });

    it("never makes a room that has an ordinary chest into one (the dead-end rooms have one)", function () {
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

    it("sets aside no more rooms when the dungeon is stocked again", function () {
      const dungeon = generateDungeonFor(1, { seed: 4 });
      const before = dungeon.rooms.map((r) => r.lockRole).join();
      stockDungeonLocks(dungeon, []);
      expect(dungeon.rooms.map((r) => r.lockRole).join()).toBe(before);
    });

    it("makes a vault of a room with a locked chest drawn into its template, and a key room for its key", function () {
      const rows = ["###++###########", ...Array(9).fill("#..............#"), "#.....1........#", ...Array(3).fill("#..............#"), "################"];
      const plain = (name) => ({ name, role: "normal", rows: [
        "################", "#..............#", "+..............+", "+..............+", "#..............#",
        "#..............#", "#..............#", "#..............#", "#..............#", "#..............#",
        "################"] });
      const templates = [ROOM_TEMPLATES.find((t) => t.name === "start-hall"),
        ROOM_TEMPLATES.find((t) => t.name === "boss-demon"), plain("plain-a"), plain("plain-b"), plain("plain-c"),
        { name: "drawn", role: "normal", rows }];
      let sawDrawn = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const dungeon = generateDungeon({ seed, roomCount: 6, templates });
        stockDungeonLocks(dungeon, []);
        const found = lockedChestsOf(dungeon);
        if (found.length === 0) {
          continue;
        }
        sawDrawn++;
        expect(found[0].room.lockRole).toBe("vault");
        expect(keyDropsOf(dungeon)[0].room.lockRole).toBe("key");
      }
      expect(sawDrawn).toBeGreaterThan(0);
    });

    it("still gives every chest a key when there are not enough free rooms: keys share a key room", function () {
      const dungeon = generateDungeon({ seed: 2, roomCount: 5, templates: templatesForDungeon(DUNGEON_DEFINITIONS[0]) });
      stockDungeonLocks(dungeon, ["red", "blue", "green"]);
      const chests = lockedChestsOf(dungeon);
      expect(chests.length).toBe(3);
      expect(keyDropsOf(dungeon).map((f) => f.drop.item.color).sort()).toEqual(["blue", "green", "red"]);
      for (const { room } of keyDropsOf(dungeon)) {
        expect(room.role).not.toBe("boss");
      }
    });
  });

  it("does nothing for a dungeon with no locked chests asked for or drawn", function () {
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
