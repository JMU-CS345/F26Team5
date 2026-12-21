// Trainers: buying stat levels with XP, the rising cost, and the training screen's state and keys.
// Shared helpers live in helpers.js.

function makeTrainer() {
  return new Trainer(10, 20, "Mentor", ["Hello"]);
}

// A player with this much XP, and a profile of their own.
function playerWithXp(xp) {
  const player = new Player(0, 0);
  if (xp > 0) {
    player.gainXp(xp);
  }
  return player;
}

describe("levelUpCost", function () {
  it("starts at LEVEL_COST_BASE and goes up by LEVEL_COST_STEP for every level already bought", function () {
    expect(levelUpCost(0)).toBe(LEVEL_COST_BASE);
    expect(levelUpCost(1)).toBe(LEVEL_COST_BASE + LEVEL_COST_STEP);
    expect(levelUpCost(10)).toBe(LEVEL_COST_BASE + 10 * LEVEL_COST_STEP);
  });

  it("costs something, and more every level", function () {
    expect(levelUpCost(0)).toBeGreaterThan(0);
    for (let level = 0; level < 60; level++) {
      expect(levelUpCost(level + 1)).toBeGreaterThan(levelUpCost(level));
    }
  });

  it("is a whole number of XP", function () {
    for (let level = 0; level < 60; level++) {
      expect(Number.isInteger(levelUpCost(level))).toBe(true);
    }
  });
});

describe("stat levels: caps, labels and effects", function () {
  it("have a cap and a label for every stat", function () {
    for (const stat of STAT_NAMES) {
      expect(STAT_LEVEL_CAP[stat]).toBeGreaterThan(0);
      expect(STAT_LABELS[stat].length).toBeGreaterThan(0);
    }
    expect(Object.keys(STAT_LEVEL_CAP).sort()).toEqual([...STAT_NAMES].sort());
  });

  it("cap speed so that it stays a gentle change", function () {
    expect(STAT_LEVEL_CAP.speed * STAT_LEVEL_BONUS.speed).toBeLessThanOrEqual(0.5);
  });

  it("describe what one level does", function () {
    expect(describeStatLevel("hp")).toBe("+1 max HP");
    expect(describeStatLevel("speed")).toBe("+5% walking speed");
    expect(describeStatLevel("atk")).toBe("+1 ATK (+10% damage)");
    expect(describeStatLevel("def")).toBe("+1 DEF (less damage taken)");
  });
});

describe("Trainer", function () {
  it("is an NPC that talks like any other", function () {
    const trainer = makeTrainer();
    expect(trainer instanceof Npc).toBe(true);
    expect(trainer.name).toBe("Mentor");
    expect(trainer.getDialoguePages()).toEqual(["Hello"]);
  });

  describe("getRows", function () {
    it("has one row for each stat, in order, all at the first price for a new player", function () {
      const rows = makeTrainer().getRows(playerWithXp(0));
      expect(rows.map((r) => r.stat)).toEqual(STAT_NAMES);
      expect(rows.map((r) => r.label)).toEqual(STAT_NAMES.map((s) => STAT_LABELS[s]));
      expect(rows.every((r) => r.level === 0 && !r.maxed && r.cost === levelUpCost(0))).toBe(true);
    });

    it("shows the stat of the member who is out and what one more level would make it", function () {
      const player = playerWithXp(0);
      const atk = makeTrainer().getRows(player).find((r) => r.stat === "atk");
      expect(atk.current).toBe(player.stats.atk);
      expect(atk.next).toBe(atk.current + STAT_LEVEL_BONUS.atk);
      expect(atk.cap).toBe(STAT_LEVEL_CAP.atk);
    });

    it("charges the same for every stat, and more for every level already bought in any of them", function () {
      const player = playerWithXp(1000);
      const trainer = makeTrainer();
      trainer.train(player, "hp");
      trainer.train(player, "atk");
      const rows = trainer.getRows(player);
      expect(rows.every((r) => r.cost === levelUpCost(2))).toBe(true);
      expect(rows.find((r) => r.stat === "hp").level).toBe(1);
      expect(rows.find((r) => r.stat === "speed").level).toBe(0);
    });

    it("shows a stat at its cap as maxed, with no cost", function () {
      const player = playerWithXp(0);
      player.profile.statLevels.hp = STAT_LEVEL_CAP.hp;
      const health = makeTrainer().getRows(player).find((r) => r.stat === "hp");
      expect(health.maxed).toBe(true);
      expect(health.cost).toBe(null);
    });
  });

  describe("train", function () {
    it("takes the XP and raises the level", function () {
      const player = playerWithXp(100);
      const result = makeTrainer().train(player, "atk");
      expect(result).toEqual({ success: true, reason: "ok", stat: "atk", cost: 20, level: 1 });
      expect(player.xp).toBe(80);
      expect(player.profile.statLevels.atk).toBe(1);
    });

    it("makes the whole party stronger straight away", function () {
      const player = playerWithXp(500);
      const trainer = makeTrainer();
      const before = player.party.members.map((m) => ({ ...m.stats }));
      trainer.train(player, "atk");
      trainer.train(player, "hp");
      trainer.train(player, "speed");
      player.party.members.forEach((member, i) => {
        expect(member.stats.atk).toBe(before[i].atk + 1);
        expect(member.maxHealth).toBe(before[i].hp + 1);
        expect(member.stats.speed).toBeCloseTo(before[i].speed + STAT_LEVEL_BONUS.speed);
      });
    });

    it("gets dearer with every level: 20, then 30, then 40", function () {
      const player = playerWithXp(90);
      const trainer = makeTrainer();
      expect(trainer.train(player, "hp").cost).toBe(20);
      expect(trainer.train(player, "speed").cost).toBe(30);
      expect(trainer.train(player, "atk").cost).toBe(40);
      expect(player.xp).toBe(0);
    });

    it("says \"xp\" and changes nothing when the player cannot pay", function () {
      const player = playerWithXp(19);
      const result = makeTrainer().train(player, "hp");
      expect(result.success).toBe(false);
      expect(result.reason).toBe("xp");
      expect(result.cost).toBe(20);
      expect(player.xp).toBe(19);
      expect(player.profile.totalLevels).toBe(0);
    });

    it("lets the player spend every last point", function () {
      const player = playerWithXp(20);
      expect(makeTrainer().train(player, "hp").success).toBe(true);
      expect(player.xp).toBe(0);
    });

    it("says \"maxed\" and charges nothing at the cap", function () {
      const player = playerWithXp(1000);
      player.profile.statLevels.speed = STAT_LEVEL_CAP.speed;
      const result = makeTrainer().train(player, "speed");
      expect(result.success).toBe(false);
      expect(result.reason).toBe("maxed");
      expect(player.xp).toBe(1000);
      expect(player.profile.statLevels.speed).toBe(STAT_LEVEL_CAP.speed);
    });

    it("can take a stat all the way to its cap and no further", function () {
      const player = playerWithXp(100000);
      const trainer = makeTrainer();
      let bought = 0;
      while (trainer.train(player, "speed").success) {
        bought++;
      }
      expect(bought).toBe(STAT_LEVEL_CAP.speed);
      expect(player.speed).toBeCloseTo(BASE_SPEED + STAT_LEVEL_CAP.speed * STAT_LEVEL_BONUS.speed);
    });

    it("says \"unknown\" for a stat that does not exist, or one every object has", function () {
      const player = playerWithXp(100);
      for (const bad of ["luck", "toString", "", undefined]) {
        expect(makeTrainer().train(player, bad).reason).toBe("unknown");
      }
      expect(player.xp).toBe(100);
    });

    it("is saved as it happens, because it goes through the profile", function () {
      const storage = fakeStorage();
      const player = playerWithXp(100);
      player.profile.onChange = () => saveProfile(player.profile, storage);
      makeTrainer().train(player, "def");
      const saved = loadProfile(storage);
      expect(saved.statLevels.def).toBe(1);
      expect(saved.xp).toBe(80);
    });

    it("keeps the levels for the next run, with the same profile", function () {
      const profile = new Profile();
      profile.gainXp(100);
      const first = new Player(0, 0, "Tall", undefined, profile);
      makeTrainer().train(first, "hp");
      const second = new Player(0, 0, "Short", undefined, profile);
      expect(second.maxHealth).toBe(second.active.base.hp + 1);
      expect(second.xp).toBe(80);
    });
  });
});

describe("the trainers in the game", function () {
  it("are in each overworld, out in the open", function () {
    for (const world of createOverworlds(320, 160)) {
      expect(world.npcs.some((n) => n instanceof Trainer)).toBe(true);
    }
  });

  it("are all written well", function () {
    expect(validateOverworldTemplates()).toEqual([]);
  });

  it("are made from trainer: true in a template, and not from anything else", function () {
    const trainer = createNpcFromTemplate({ name: "Mentor", dialogue: ["Hi"], trainer: true }, 5, 6);
    expect(trainer instanceof Trainer).toBe(true);
    expect(createNpcFromTemplate({ name: "Elder", dialogue: ["Hi"] }, 5, 6) instanceof Trainer).toBe(false);
  });

  it("are checked by validateNpcList: trainer must be true, and not a shopkeeper too", function () {
    const problems = [];
    const check = (npc) => validateNpcList([npc], () => true, (m) => problems.push(m));
    check({ name: "A", col: 1, row: 1, trainer: "yes" });
    expect(problems.length).toBe(1);
    check({ name: "B", col: 2, row: 2, trainer: true, shop: { stock: [{ item: "HealthPotion" }] } });
    expect(problems.length).toBe(2);
    check({ name: "C", col: 3, row: 3, trainer: true });
    expect(problems.length).toBe(2);
  });
});

describe("TrainingMenu", function () {
  let menu;
  let trainer;
  let player;
  beforeEach(function () {
    menu = new TrainingMenu();
    trainer = makeTrainer();
    player = playerWithXp(200);
  });

  it("starts closed, with nothing to show", function () {
    expect(menu.isActive()).toBe(false);
    expect(menu.getRows(player)).toEqual([]);
    expect(menu.getHighlightedRow(player)).toBe(null);
    expect(menu.getSpeakerName()).toBe("");
  });

  it("opens on a trainer, highlighting the first stat", function () {
    expect(menu.open(trainer)).toBe(true);
    expect(menu.isActive()).toBe(true);
    expect(menu.getSpeakerName()).toBe("Mentor");
    expect(menu.getRows(player).length).toBe(STAT_NAMES.length);
    expect(menu.getHighlightedRow(player).stat).toBe("hp");
  });

  it("will not open for a shopkeeper, an ordinary NPC or nothing", function () {
    expect(menu.open(new Shopkeeper(0, 0, "Trader", [], { stock: [{ item: "HealthPotion" }] }))).toBe(false);
    expect(menu.open(new Npc(0, 0, "Elder"))).toBe(false);
    expect(menu.open(null)).toBe(false);
    expect(menu.isActive()).toBe(false);
  });

  it("closes and forgets the trainer", function () {
    menu.open(trainer);
    menu.moveCursor(2, player);
    menu.close();
    expect(menu.isActive()).toBe(false);
    expect(menu.index).toBe(0);
  });

  it("moves the highlight and wraps round at both ends", function () {
    menu.open(trainer);
    menu.moveCursor(1, player);
    expect(menu.getHighlightedRow(player).stat).toBe("atk");
    menu.moveCursor(-2, player);
    expect(menu.getHighlightedRow(player).stat).toBe("speed");
    menu.moveCursor(1, player);
    expect(menu.getHighlightedRow(player).stat).toBe("hp");
  });

  it("cannot move when closed", function () {
    expect(menu.moveCursor(1, player)).toBe(false);
  });

  it("buys a level in the highlighted stat, and says so", function () {
    menu.open(trainer);
    menu.moveCursor(1, player); // atk
    const result = menu.trainHighlighted(player);
    expect(result.success).toBe(true);
    expect(player.profile.statLevels.atk).toBe(1);
    expect(player.xp).toBe(180);
    expect(menu.message).toBe("ATK is now level 1.");
  });

  it("keeps the highlight on the same stat after buying, so the player can buy again", function () {
    menu.open(trainer);
    menu.moveCursor(3, player);
    menu.trainHighlighted(player);
    menu.trainHighlighted(player);
    expect(menu.getHighlightedRow(player).stat).toBe("speed");
    expect(player.profile.statLevels.speed).toBe(2);
  });

  it("says when the player cannot afford it, and when a stat is at its cap", function () {
    const poor = playerWithXp(5);
    menu.open(trainer);
    menu.trainHighlighted(poor);
    expect(menu.message).toBe("Not enough XP. The next level costs 20.");
    const strong = playerWithXp(500);
    strong.profile.statLevels.hp = STAT_LEVEL_CAP.hp;
    menu.trainHighlighted(strong);
    expect(menu.message).toBe("HP cannot go any higher.");
  });

  it("clears the message when the highlight moves", function () {
    menu.open(trainer);
    menu.trainHighlighted(player);
    expect(menu.message).not.toBe("");
    menu.moveCursor(1, player);
    expect(menu.message).toBe("");
  });

  it("has nothing to buy when it is closed", function () {
    expect(menu.trainHighlighted(player).success).toBe(false);
    expect(player.xp).toBe(200);
  });
});

describe("training keys", function () {
  it("move, buy and close with the shop's keys", function () {
    const menu = new TrainingMenu();
    const player = playerWithXp(100);
    menu.open(makeTrainer());
    expect(performTrainingAction(menu, player, getShopAction("s", 83))).toBe(true);
    expect(menu.getHighlightedRow(player).stat).toBe("atk");
    expect(performTrainingAction(menu, player, getShopAction(" ", 32))).toBe(true);
    expect(player.profile.statLevels.atk).toBe(1);
    expect(performTrainingAction(menu, player, getShopAction("Escape", 27))).toBe(true);
    expect(menu.isActive()).toBe(false);
  });

  it("ignore the key that switches between buying and selling, and keys that mean nothing", function () {
    const menu = new TrainingMenu();
    const player = playerWithXp(100);
    menu.open(makeTrainer());
    expect(performTrainingAction(menu, player, getShopAction("d", 68))).toBe(true);
    expect(menu.isActive()).toBe(true);
    expect(menu.index).toBe(0);
    expect(performTrainingAction(menu, player, getShopAction("q", 81))).toBe(false);
    expect(performTrainingAction(menu, player, null)).toBe(false);
  });
});
