// The Water element and its three reactions, Marin, and picking the team of three.

describe("Water reactions", function () {
  const still = () => new p5.Vector(0, 0);
  const idle = () => ({ move: still(), fire: still() });
  let room;
  let run;
  let player;

  // An enemy with health to spare and no weakness, resistance or armor, that does not walk.
  function dummy(x, y, typeName = "Jelly") {
    const enemy = new Enemy(x, y, typeName);
    enemy.type = { ...enemy.type, weakTo: [], resists: [], damageResist: 0, contactDamage: 1 };
    enemy.health = enemy.maxHealth = 200;
    enemy.speed = 0;
    return enemy;
  }

  function hit(enemy, element, amount = 2, options = {}) {
    enemy.takeDamage(amount, null, element, options);
  }

  function wait(enemy, frames) {
    for (let i = 0; i < frames; i++) {
      enemy.update(player, room);
    }
  }

  beforeEach(function () {
    room = new NormalRoom(0, 0, 640, 400);
    room.getPlayerSpawn = () => ({ x: 100, y: 100 });
    run = new Run({ start: room, rooms: [room] }, PLAYER_MODEL_NAMES[0], makeAppearance());
    player = run.player;
  });

  it("gives every pair with Water its reaction, whichever lands first", function () {
    const table = [
      ["Fire", "Water", "vaporize", 2],
      ["Water", "Fire", "reverseVaporize", 1.5],
      ["Ice", "Water", "freeze", 1],
      ["Water", "Ice", "freeze", 1],
      ["Electric", "Water", "electroCharged", 1],
      ["Water", "Electric", "electroCharged", 1]
    ];
    for (const [aura, incoming, reaction, multiplier] of table) {
      expect(ElementalSystem.react(aura, incoming))
        .toEqual({ reaction, multiplier, consumes: true, aoe: null });
      expect(REACTION_LABELS[reaction]).toBeDefined();
    }
    expect(ElementalSystem.react("Water", "Water").reaction).toBeNull();
    expect(ElementalSystem.react(null, "Water").reaction).toBeNull();
    expect(ElementalSystem.react("Water", null).reaction).toBeNull();
  });

  it("does double damage for Water on Fire and one and a half for Fire on Water", function () {
    const burning = dummy(300, 200);
    hit(burning, "Fire");
    hit(burning, "Water", 4);
    expect(burning.health).toBe(200 - 2 - 8);
    expect(burning.statuses.has("Fire")).toBe(false); // the water puts the burn out
    const wet = dummy(300, 200);
    hit(wet, "Water");
    hit(wet, "Fire", 4);
    expect(wet.health).toBe(200 - 2 - 6);
  });

  describe("Freeze", function () {
    function freeze(enemy) {
      hit(enemy, "Water");
      hit(enemy, "Ice");
    }

    it("holds a normal enemy harmless and still for 2 seconds", function () {
      const enemy = dummy(300, 200);
      enemy.startWakeDelay(0);
      freeze(enemy);
      expect(enemy.statuses.isIced()).toBe(true);
      expect(enemy.statuses.getTintElement()).toBe("Ice");
      placePlayerRightOf(enemy, player, 0);
      expect(enemy.damagePlayer(player)).toBe(false);
      expect(enemy.tryAttack(player, room)).toEqual([]);
      wait(enemy, 119);
      expect(enemy.statuses.isIced()).toBe(true);
      expect(enemy.isStunned()).toBe(true);
      wait(enemy, 1);
      expect(enemy.statuses.isIced()).toBe(false);
      expect(enemy.isStunned()).toBe(false);
    });

    it("holds a boss for half a second", function () {
      const boss = dummy(300, 200, "DemonKnight");
      freeze(boss);
      wait(boss, 29);
      expect(boss.statuses.isIced()).toBe(true);
      wait(boss, 1);
      expect(boss.statuses.isIced()).toBe(false);
      expect(boss.isStunned()).toBe(false);
    });

    it("cannot freeze again for 4 seconds after the thaw", function () {
      const enemy = dummy(300, 200);
      freeze(enemy);
      wait(enemy, 120 + 239);
      expect(enemy.statuses.canFreeze()).toBe(false);
      freeze(enemy);
      expect(enemy.statuses.isIced()).toBe(false);
      expect(enemy.statuses.aura.element).toBe("Water"); // no reaction, so it stays
      expect(enemy.statuses.has("Ice")).toBe(true); // the Ice hit still slows
      wait(enemy, 1);
      hit(enemy, "Ice");
      expect(enemy.statuses.isIced()).toBe(true);
    });

    it("shatters under a sword for extra damage, once", function () {
      const enemy = dummy(300, 200);
      freeze(enemy);
      hit(enemy, null, 2, { melee: true });
      expect(enemy.health).toBe(200 - 2 - 2 - (2 + 4));
      expect(enemy.statuses.isIced()).toBe(false);
      expect(enemy.isStunned()).toBe(false);
      expect(enemy.lastReaction.reaction).toBe("shatter");
      expect(enemy.statuses.canFreeze()).toBe(false);
      hit(enemy, null, 2, { melee: true });
      expect(enemy.health).toBe(200 - 2 - 2 - 6 - 2);
    });

    it("does not shatter under a shot", function () {
      const enemy = dummy(300, 200);
      freeze(enemy);
      hit(enemy, null, 2);
      expect(enemy.health).toBe(200 - 6);
      expect(enemy.statuses.isIced()).toBe(true);
    });
  });

  describe("Electro-Charged", function () {
    function charge(enemy) {
      hit(enemy, "Water");
      hit(enemy, "Electric");
    }

    it("hurts three times, half a second apart", function () {
      const enemy = dummy(300, 200);
      charge(enemy);
      expect(enemy.health).toBe(196);
      wait(enemy, 29);
      expect(enemy.health).toBe(196);
      wait(enemy, 1);
      expect(enemy.health).toBe(195);
      expect(enemy.shockTick).toBe(1);
      wait(enemy, 60);
      expect(enemy.health).toBe(193);
      wait(enemy, 60);
      expect(enemy.health).toBe(193);
      expect(enemy.statuses.charge).toBeNull();
    });

    it("arcs each tick to enemies close by, without leaving an element on them", function () {
      const source = dummy(300, 200);
      const near = dummy(350, 200);
      const far = dummy(420, 200);
      room.enemies.push(source, near, far);
      for (const enemy of room.enemies) {
        enemy.contactDamage = 0;
        enemy.update = enemy === source ? enemy.update : () => {};
      }
      hit(near, "Fire"); // an aura the arc must not set off
      charge(source);
      for (let i = 0; i < 90; i++) {
        run.update(idle());
      }
      expect(source.health).toBe(193);
      expect(near.health).toBe(200 - 2 - 3);
      expect(near.statuses.aura.element).toBe("Fire");
      expect(far.health).toBe(200);
    });
  });

  it("makes some enemies weak to Water and others resist it", function () {
    for (const name of ["DemonKnight", "BrassWidow", "Ballrog", "Digger", "Rackette"]) {
      expect(getElementMultiplier(ENEMY_TYPES[name], "Water")).toBe(2, name);
    }
    for (const name of ["SplashJelly", "MossWyrm", "Guardener"]) {
      expect(getElementMultiplier(ENEMY_TYPES[name], "Water")).toBe(0.5, name);
    }
  });

  describe("Marin", function () {
    beforeEach(function () {
      player.party.replace(0, "marin");
      player.party.activeIndex = 0;
      player.resetAttack();
      player.facing = "right";
      player.pos.set(200, 200);
    });

    function step(input = {}, frames = 1) {
      for (let i = 0; i < frames; i++) {
        run.update({ ...idle(), ...input });
      }
    }

    function ahead(distance, typeName) {
      const enemy = dummy(200 + distance, 200, typeName);
      enemy.contactDamage = 0;
      enemy.update = () => {};
      room.enemies.push(enemy);
      return enemy;
    }

    it("shoots water from her staff", function () {
      const shot = shootTap(player, new p5.Vector(1, 0));
      expect(player.active.name).toBe("Marin");
      expect(shot.element).toBe("Water");
    });

    it("sends a water wave through every enemy in its way", function () {
      const first = ahead(30);
      const second = ahead(80);
      step({ skill: true });
      step({}, 30);
      for (const enemy of [first, second]) {
        expect(enemy.health).toBeLessThan(200);
        expect(enemy.statuses.aura.element).toBe("Water");
      }
    });

    it("drops a rain field that keeps wetting what is in it, for a full bar", function () {
      const enemy = ahead(40);
      player.active.energy = 70;
      step({ burst: true });
      expect(player.active.energy).toBe(0);
      expect(run.abilityAreas[0].kind).toBe("rain");
      enemy.statuses.aura.clear();
      const after = enemy.health;
      step({}, 50);
      expect(enemy.health).toBeLessThan(after);
      expect(enemy.statuses.aura.element).toBe("Water");
    });

    it("finishes a downed mummy with her wave, as a sword would", function () {
      const mummy = ahead(30, "Mummy");
      mummy.health = 0;
      mummy.goDownIfRevives();
      expect(mummy.isDowned()).toBe(true);
      shootTap(player, new p5.Vector(1, 0));
      step({}, 15);
      expect(mummy.isDowned()).toBe(true); // a plain shot flies over it
      step({ skill: true });
      step({}, 20);
      expect(mummy.isDead()).toBe(true);
    });

    it("sends a mirror orb back with her wave", function () {
      const owner = ahead(150);
      const orb = new MirrorOrb(260, 208, new p5.Vector(-1, 0), 1, 1, owner,
        { speed: 4, damage: 1 });
      run.enemyProjectiles.push(orb);
      step({ skill: true });
      step({}, 12);
      expect(orb.reflected).toBe(true);
    });

    it("lets a cursed orb go by, which would heal its owner if sent back", function () {
      const owner = ahead(150);
      const orb = new MirrorOrb(260, 208, new p5.Vector(-1, 0), 1, 1, owner,
        { speed: 4, damage: 1, heal: 5 }, "cursed");
      run.enemyProjectiles.push(orb);
      step({ skill: true });
      step({}, 12);
      expect(orb.reflected).toBe(false);
    });
  });
});

describe("The team", function () {
  let overworlds;
  let run;
  let party;
  const ids = () => party.members.map((m) => m.id);

  beforeEach(function () {
    overworlds = createOverworlds(320, 160);
    run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), overworlds);
    party = run.player.party;
  });

  it("starts as Pyra, Frost and Volt, with Marin on the bench", function () {
    expect(ids()).toEqual(["pyra", "frost", "volt"]);
    expect(party.bench().map((m) => m.name)).toEqual(["Marin"]);
    const marin = party.member("marin");
    expect([marin.element, marin.weaponType, marin.weapon.name, marin.health, marin.maxEnergy])
      .toEqual(["Water", "staff", "Tidecaller", 9, 70]);
  });

  it("takes only three different characters", function () {
    for (const bad of [null, ["pyra", "frost"], ["pyra", "pyra", "volt"],
      ["pyra", "frost", "nobody"], ["pyra", "frost", "volt", "marin"]]) {
      expect(party.setTeam(bad)).toBe(false);
    }
    expect(ids()).toEqual(["pyra", "frost", "volt"]);
    expect(party.replace(3, "marin")).toBe(false);
    expect(party.replace(0, "frost")).toBe(false);
  });

  it("swaps the benched one into a slot, in the overworld", function () {
    party.activeIndex = 1;
    expect(run.swapTeamMember(2)).toBe(true);
    expect(ids()).toEqual(["pyra", "frost", "marin"]);
    expect(party.active().id).toBe("frost");
    expect(run.autosavePending).toBe(true);
    expect(run.swapTeamMember(1)).toBe(true); // the one out leaves: the newcomer steps out
    expect(ids()).toEqual(["pyra", "volt", "marin"]);
    expect(party.active().id).toBe("volt");
  });

  it("cannot change in a dungeon", function () {
    run.enterDungeon(run.overworld.entrances[0]);
    // without a dungeon factory the run stays outside, so stand it in a plain room
    run.enterRoom(new NormalRoom(0, 0, 640, 400));
    expect(run.swapTeamMember(0)).toBe(false);
    expect(ids()).toEqual(["pyra", "frost", "volt"]);
  });

  it("keeps a sword usable when Frost is on the bench", function () {
    run.swapTeamMember(1);
    expect(party.member("frost").weapon.name).toBe("Default Sword");
    expect(party.wielderFor(createWeapon("IceSpike")).id).toBe("frost");
    expect(party.wielderFor(createWeapon("Fireballer")).id).toBe("pyra");
  });

  it("restores the bench with everyone else, and counts only the team as standing", function () {
    party.member("marin").health = 1;
    party.restore();
    expect(party.member("marin").health).toBe(9);
    for (const member of party.members) {
      member.health = 0;
    }
    expect(party.isWiped()).toBe(true);
  });

  it("is picked on the party tab by key or click", function () {
    const ui = new UIManager();
    expect(handleTeamKey(83, ui, run)).toBe("move"); // S
    expect(handleTeamKey(83, ui, run)).toBe("move");
    expect(handleTeamKey(13, ui, run)).toBe("swap");
    expect(ids()).toEqual(["pyra", "frost", "marin"]);
    expect(handleTeamKey(87, ui, run)).toBe("move"); // W
    expect(ui.teamSlot).toBe(1);
    expect(handleTeamKey(70, ui, run)).toBeNull();
    for (let slot = 0; slot < 3; slot++) {
      const button = teamSwapRect(slot);
      expect(teamSwapAt(button.x + 5, button.y + 5)).toBe(slot);
      expect(uiPointInRect(button.x + button.w, button.y + button.h, MENU_PANEL)).toBe(true);
    }
    expect(teamSwapAt(0, 0)).toBe(-1);
  });
});

describe("Saving the team", function () {
  // A version 4 save exactly as the game before Marin wrote it, with Volt out.
  const VERSION_4_SAVE = [
    '{"version":4,"updatedAt":1700000000000,"stage":0,"house":null,"player":{"x":800,"y":960,',
    '"facing":"down","modelName":"Tall","appearance":{"body":"#f0d0b0","eyes":"#0078f8","shir',
    't":"#0058f8","pants":"#503000"}},"party":{"active":2,"members":[{"id":"pyra","health":8,',
    '"energy":0,"weapon":{"kind":"weapon","name":"Fireballer"},"artifacts":{"trowel":null,"br',
    'ush":null,"lantern":null,"skull":null}},{"id":"frost","health":7,"energy":0,"weapon":{"k',
    'ind":"weapon","name":"DefaultSword"},"artifacts":{"trowel":null,"brush":null,"lantern":n',
    'ull,"skull":null}},{"id":"volt","health":8,"energy":30,"weapon":{"kind":"weapon","name":',
    '"Dreamcatcher"},"artifacts":{"trowel":null,"brush":null,"lantern":null,"skull":null}}]},',
    '"entrySpot":{"x":808,"y":968},"houseReturn":null,"bag":[null,null,null,null,null,null,nu',
    'll,null,null,null,null,null,null,null,null,null],"gold":250,"loot":[],"openedChests":[],',
    '"takenKeys":[],"completionPending":false,"dungeonSeeds":[1878366266,4160515083,178693427',
    '3],"storyProgress":{"bossesBeaten":[0],"mainRunCleared":false,"spire":{}},"unlockedRegio',
    'ns":[0,1],"waypoint":0,"chestsSinceRare":0,"stats":{"roomsCleared":0,"kills":0,"bestItem',
    '":null},"talked":[]}'
  ].join("");

  function makeStorage(text) {
    const data = { [SAVE_KEY]: text };
    return {
      getItem: (key) => (Object.hasOwn(data, key) ? data[key] : null),
      setItem: (key, value) => {
        data[key] = value;
      }
    };
  }

  const load = (data, profile = null) =>
    runFromSave(data, createOverworlds(320, 160), null, null, profile);

  it("converts a version 4 save, keeping all it had, with Marin on the bench", function () {
    const original = JSON.parse(VERSION_4_SAVE);
    const run = load(original);
    expect(run).not.toBeNull();
    expect(original).toEqual(JSON.parse(VERSION_4_SAVE)); // left as it was
    const party = run.player.party;
    expect(party.members.map((m) => m.id)).toEqual(["pyra", "frost", "volt"]);
    expect(party.active().id).toBe("volt");
    expect(party.member("frost").health).toBe(7);
    expect(party.member("volt").energy).toBe(30);
    expect(run.player.inventory.gold).toBe(250);
    expect(party.member("marin").health).toBe(9);
    expect(party.member("marin").weapon.name).toBe("Tidecaller");
  });

  it("gives a converted Marin full health with stat levels bought", function () {
    const profile = new Profile();
    profile.statLevels.hp = 3;
    const marin = load(JSON.parse(VERSION_4_SAVE), profile).player.party.member("marin");
    expect(marin.maxHealth).toBeGreaterThan(9);
    expect(marin.health).toBe(marin.maxHealth);
  });

  it("keeps the team, its order and who is out", function () {
    const storage = makeStorage(VERSION_4_SAVE);
    const run = runFromSave(loadSave(storage), createOverworlds(320, 160));
    run.swapTeamMember(0);
    run.player.party.activeIndex = 0;
    run.player.party.member("pyra").energy = 12;
    expect(saveGame(storage, run)).toBe(true);
    const data = JSON.parse(storage.getItem(SAVE_KEY));
    expect(data.version).toBe(SAVE_VERSION);
    expect(data.party.team).toEqual(["marin", "frost", "volt"]);
    expect(data.party.members.map((m) => m.id)).toEqual(CHARACTER_DEFS.map((def) => def.id));
    const party = load(data).player.party;
    expect(party.members.map((m) => m.id)).toEqual(["marin", "frost", "volt"]);
    expect(party.active().id).toBe("marin");
    expect(party.member("pyra").energy).toBe(12);
  });

  it("refuses a bad team", function () {
    const good = migrateSave(JSON.parse(VERSION_4_SAVE));
    expect(validateSave(good)).toBe(true);
    for (const team of [undefined, ["pyra", "frost"], ["pyra", "frost", "frost"],
      ["pyra", "frost", "nobody"]]) {
      expect(validateSave({ ...good, party: { ...good.party, team } })).toBe(false);
    }
    expect(validateSave({ ...good, party: { ...good.party, active: 3 } })).toBe(false);
    expect(migrateSave({ ...JSON.parse(VERSION_4_SAVE), party: null }).party).toBeNull();
  });
});
