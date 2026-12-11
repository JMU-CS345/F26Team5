// The saved game: items kept as plain objects and built again, and a whole run saved and restored.

describe("Saved items", function () {
  // The item with its fields as JSON, apart from instanceId, which is always new.
  function describeItem(item) {
    return JSON.stringify({ ...item, instanceId: null });
  }

  // The item after a trip through a save, the JSON text included.
  function roundTrip(item) {
    const entry = itemToSave(item);
    expect(entry).not.toBeNull();
    return itemFromSave(JSON.parse(JSON.stringify(entry)));
  }

  function expectSameItem(item) {
    const copy = roundTrip(item);
    expect(copy.constructor).toBe(item.constructor);
    expect(describeItem(copy)).toBe(describeItem(item));
  }

  it("keeps every handmade weapon", function () {
    for (const name of Object.keys(WEAPON_DEFS)) {
      expectSameItem(createWeapon(name));
    }
  });

  it("keeps every legendary, with its powers", function () {
    for (const legendary of LEGENDARIES) {
      const original = createLegendary(legendary.id);
      const copy = roundTrip(original);
      expect(describeItem(copy)).toBe(describeItem(original));
      expect(copy.onHit).toBe(original.onHit);
      expect(copy.onFire).toBe(original.onFire);
    }
  });

  it("keeps rolled weapons, affixes and all", function () {
    const rng = createRng(11);
    for (let i = 0; i < 100; i++) {
      expectSameItem(generateWeapon(rng, { depth: 6, source: "boss" }));
    }
  });

  it("keeps generated special weapons and their native attacks through a save", function () {
    for (const base of WEAPON_BASES.filter((candidate) => candidate.specialWeapon)) {
      const weapon = makeGeneratedWeapon(createRng(19), base, RARITIES[3]);
      expectSameItem(weapon);
      const copy = roundTrip(weapon);
      expect(copy.element).toBe(base.element);
      expect(copy.art).toBe(createWeapon(base.specialWeapon).art);
    }
  });

  it("keeps the weapons a shop sells", function () {
    expectSameItem(createCatalogItem("Freezer"));
  });

  it("keeps armor and potions, the shop's and the debug menu's", function () {
    for (const name of Object.keys(ITEM_CATALOG)) {
      expectSameItem(createCatalogItem(name));
    }
    expectSameItem(new Helmet({ id: "iron-helm", name: "Iron Helm", defense: 3 }));
  });

  it("keeps a key of every color", function () {
    for (const color of LOCK_COLORS) {
      expectSameItem(createKey(color));
    }
  });

  it("cannot keep gold", function () {
    expect(itemToSave(new Gold())).toBeNull();
  });

  it("gives null, never an error, for objects a save would not make", function () {
    const bad = [
      null,
      7,
      "sword",
      {},
      { kind: "spell" },
      { kind: "weapon", name: "Excalibur" },
      { kind: "weapon", name: "toString" },
      { kind: "legendary", id: "nope" },
      { kind: "generated", base: "sword", rarity: "rare", stats: { damage: 2 }, affixes: [] },
      { kind: "generated", base: "nope", rarity: "rare", stats: {}, affixes: [] },
      { kind: "generated", base: "wand", rarity: "rare",
        stats: { damage: 1, cooldown: 25, projectileSpeed: 6, range: 220 }, affixes: ["Sparkly"] },
      { kind: "generated", base: "wand", rarity: "rare", stats: null, affixes: [] },
      { kind: "armor", slot: "feet", id: "boots", name: "Boots", defense: 1 },
      { kind: "armor", slot: "head", id: "cap", name: "Cap", defense: -1 },
      { kind: "consumable", id: "", name: "Potion", healthRestore: 2 }
    ];
    for (const entry of bad) {
      expect(itemFromSave(entry)).toBeNull();
    }
  });
});

describe("Saved game", function () {
  let storage;
  let run;

  // A stand in for localStorage, so the specs never touch the real one.
  function makeStorage() {
    const data = {};
    return {
      data,
      getItem: (key) => (Object.hasOwn(data, key) ? data[key] : null),
      setItem: (key, value) => {
        data[key] = value;
      }
    };
  }

  function makeRun(options = {}) {
    const overworlds = createOverworlds(320, 160);
    const factory = () => generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 });
    return new Run(null, options.mageClass || "Ice", PLAYER_MODEL_NAMES[1],
      setAppearanceColor(makeAppearance(), "shirt", "#123456"), overworlds, factory, null,
      null, options.bank || 0);
  }

  // The run after a save and a load, through the fake storage.
  function saveAndLoad() {
    expect(saveGame(storage, run)).toBe(true);
    const data = loadSave(storage);
    expect(data).not.toBeNull();
    return runFromSave(data, createOverworlds(320, 160));
  }

  // What is in each bag slot, as text: "id x quantity", or null for an empty slot.
  function bagOf(someRun) {
    return someRun.player.inventory.slots.map((slot) => {
      const held = slot.inspect();
      return held === null ? null : held.item.id + " x" + held.quantity;
    });
  }

  function equipmentOf(someRun) {
    const ids = {};
    for (const [name, worn] of Object.entries(someRun.player.inventory.equipment)) {
      ids[name] = worn === null ? null : worn.item.id;
    }
    return ids;
  }

  function talkedOf(someRun) {
    const keys = [];
    forEachSavedNpc(someRun.overworlds, (key, npc) => {
      if (npc.talked) {
        keys.push(key);
      }
    });
    return keys;
  }

  // A good save to break one field of at a time.
  function goodSave() {
    expect(saveGame(storage, run)).toBe(true);
    return JSON.parse(storage.data[SAVE_KEY]);
  }

  beforeEach(function () {
    storage = makeStorage();
    run = makeRun();
  });

  it("puts the player back where they stood, as they were", function () {
    const player = run.player;
    player.pos.set(run.room.x + 500, run.room.y + 420);
    run.entrySpot = { x: run.room.x + 300, y: run.room.y + 300 };
    player.facing = "left";
    player.activeSlot = "melee";
    player.health = player.maxHealth - 1;
    run.stats.kills = 4;
    run.stats.roomsCleared = 2;
    run.chestsSinceRare = 3;

    const loaded = saveAndLoad();
    expect(loaded.stage).toBe(0);
    expect(loaded.inOverworld()).toBe(true);
    expect(loaded.room).toBe(loaded.overworlds[0]);
    expect(loaded.player.pos.x).toBe(player.pos.x);
    expect(loaded.player.pos.y).toBe(player.pos.y);
    expect(loaded.entrySpot).toEqual(run.entrySpot);
    expect(loaded.player.facing).toBe("left");
    expect(loaded.player.activeSlot).toBe("melee");
    expect(loaded.player.health).toBe(player.maxHealth - 1);
    expect(loaded.player.mageClass).toBe("Ice");
    expect(loaded.player.modelName).toBe(PLAYER_MODEL_NAMES[1]);
    expect(loaded.player.appearance).toEqual(player.appearance);
    expect(loaded.stats.kills).toBe(4);
    expect(loaded.stats.roomsCleared).toBe(2);
    expect(loaded.chestsSinceRare).toBe(3);
  });

  it("still loads version 1 saves whose armor has no stat bonuses", function () {
    const data = goodSave();
    data.version = 1;
    for (const entry of data.bag) {
      if (entry && entry.item.kind === "armor") {
        delete entry.item.statBonuses;
      }
    }
    for (const entry of Object.values(data.equipment)) {
      if (entry && entry.kind === "armor") {
        delete entry.statBonuses;
      }
    }
    const loaded = runFromSave(data, createOverworlds(320, 160));
    expect(loaded).not.toBeNull();
    expect(loaded.player.getDefense()).toBe(run.player.getDefense());
  });

  it("keeps the bag slot by slot, the equipment and the gold, with no extra starting weapons", function () {
    const inventory = run.player.inventory;
    const rolled = generateWeapon(createRng(5), { depth: 3, source: "chest" });
    inventory.add(createCatalogItem("HealthPotion"), 3);
    const hood = createCatalogItem("ApprenticeHood");
    inventory.add(hood);
    const hoodIndex = inventory.slots.findIndex((slot) => {
      const held = slot.inspect();
      return held !== null && held.item.id === hood.id;
    });
    inventory.add(rolled);
    inventory.equip(hood.id); // replacing the starting hat returns it to the bag
    inventory.remove("frost-hat"); // leave a real gap before the rolled weapon
    expect(bagOf(run)[hoodIndex]).toBeNull();
    inventory.add(new Gold(), 75);
    run.stats.bestItem = rolled;

    const loaded = saveAndLoad();
    expect(bagOf(loaded)).toEqual(bagOf(run));
    expect(equipmentOf(loaded)).toEqual(equipmentOf(run));
    expect(loaded.player.inventory.gold).toBe(75);
    expect(loaded.bankedGold).toBe(75);
    const copy = loaded.player.inventory.findById(rolled.id)[0].item;
    expect(copy.name).toBe(rolled.name);
    expect(copy.damage).toBe(rolled.damage);
    expect(loaded.stats.bestItem.name).toBe(rolled.name);
  });

  it("does not count banked gold twice", function () {
    run = makeRun({ bank: 50 });
    const loaded = saveAndLoad();
    expect(loaded.player.inventory.gold).toBe(50);
    expect(loaded.bankedGold).toBe(50);
  });

  it("remembers who the player has talked to", function () {
    const [first, second] = run.overworlds;
    first.npcs[0].markTalked();
    second.houses[0].npcs[0].markTalked();

    const loaded = saveAndLoad();
    expect(talkedOf(loaded).length).toBe(2);
    expect(talkedOf(loaded)).toEqual(talkedOf(run));
  });

  it("tells apart NPCs of the same name in houses with the same id in different areas", function () {
    const houseOne = (overworld) => overworld.houses.find((h) => h.template.id === "1");
    // Every area has a house "1". Give the second area's NPC there the first area's NPC's name.
    const makeTwin = (overworlds) => {
      const twin = houseOne(overworlds[1]).npcs[0];
      twin.name = houseOne(overworlds[0]).npcs[0].name;
      return twin;
    };
    makeTwin(run.overworlds).markTalked();
    expect(saveGame(storage, run)).toBe(true);

    const overworlds = createOverworlds(320, 160);
    makeTwin(overworlds);
    const loaded = runFromSave(loadSave(storage), overworlds);
    expect(houseOne(loaded.overworlds[0]).npcs[0].talked).toBe(false);
    expect(houseOne(loaded.overworlds[1]).npcs[0].talked).toBe(true);
  });

  it("saves inside a house, and the door leads back out to the same spot", function () {
    const house = run.overworld.houses[1];
    run.enterHouse(house);
    const outside = { ...run.houseReturn };

    const loaded = saveAndLoad();
    expect(loaded.inHouse()).toBe(true);
    expect(loaded.room.template.id).toBe(house.template.id);
    expect(loaded.room).toBe(loaded.overworld.houses[1]);
    expect(loaded.leaveHouse()).toBe(true);
    expect(loaded.entrySpot).toEqual(outside);
  });

  it("saves in a later area", function () {
    const next = run.overworlds[1];
    run.stage = 1;
    run.overworld = next;
    run.enterRoom(next);
    run.placePlayer(next.getPlayerSpawn());

    const loaded = saveAndLoad();
    expect(loaded.stage).toBe(1);
    expect(loaded.overworld).toBe(loaded.overworlds[1]);
    expect(loaded.room).toBe(loaded.overworlds[1]);
  });

  it("puts the player on the entry spot when the saved position is off the map", function () {
    const data = goodSave();
    data.player.x = -99999;
    const loaded = runFromSave(data, createOverworlds(320, 160));
    expect(loaded.player.getCenter().x).toBeCloseTo(data.entrySpot.x);
  });

  it("keeps the dungeon seeds", function () {
    const run = makeRun();
    const data = runToSave(run);
    const loaded = runFromSave(data, createOverworlds(0, 0));
    expect(loaded.dungeonSeeds).toEqual(run.dungeonSeeds);
  });

  it("continues with the skills in the profile", function () {
    const profile = new Profile();
    profile.unlockSkill("test-skill");
    const loaded = runFromSave(runToSave(makeRun()), createOverworlds(0, 0), null, null, profile);
    expect(loaded.player.profile).toBe(profile);
  });

  it("erases the save", function () {
    const items = new Map([[SAVE_KEY, "{}"]]);
    deleteSave({ removeItem: (key) => items.delete(key) });
    expect(items.has(SAVE_KEY)).toBeFalse();
    expect(() => deleteSave(null)).not.toThrow();
  });

  it("will not save in a dungeon, or once the player is dead", function () {
    run.enterDungeon(run.overworld.entrances[0]);
    expect(canSaveRun(run)).toBe(false);
    expect(saveGame(storage, run)).toBe(false);
    expect(storage.data[SAVE_KEY]).toBeUndefined();

    run = makeRun();
    run.player.health = 0;
    expect(saveGame(storage, run)).toBe(false);
    expect(hasSave(storage)).toBe(false);
  });

  it("returns false when there is no storage or it refuses", function () {
    expect(saveGame(null, run)).toBe(false);
    const full = { getItem: () => null, setItem: () => {
      throw new Error("QuotaExceededError");
    } };
    expect(saveGame(full, run)).toBe(false);
  });

  it("has no save to load at first, or from storage that will not answer", function () {
    expect(loadSave(storage)).toBeNull();
    expect(hasSave(storage)).toBe(false);
    expect(loadSave(null)).toBeNull();
    expect(loadSave({ getItem: () => {
      throw new Error("blocked");
    } })).toBeNull();
  });

  it("will not load bad JSON or a save with a bad field", function () {
    const breaks = [
      (d) => { d.version = 0; },
      (d) => { d.stage = 9; },
      (d) => { d.stage = "0"; },
      (d) => { d.house = "99"; },
      (d) => { d.player.facing = "sideways"; },
      (d) => { d.player.activeSlot = "shield"; },
      (d) => { d.player.health = 0; },
      (d) => { d.player.mageClass = "Wind"; },
      (d) => { d.player.modelName = "Robot"; },
      (d) => { d.player.x = "left"; },
      (d) => { d.entrySpot = null; },
      (d) => { d.gold = -5; },
      (d) => { d.gold = 1.5; },
      (d) => { d.chestsSinceRare = -1; },
      (d) => { d.stats.kills = null; },
      (d) => { d.talked = [3]; },
      (d) => { d.bag[2] = { item: { kind: "weapon", name: "Excalibur" }, quantity: 1 }; },
      (d) => { d.bag[2] = { item: itemToSave(createCatalogItem("HealthPotion")), quantity: 9 }; },
      (d) => { d.bag = new Array(PLAYER_BAG_SIZE + 1).fill(null); },
      (d) => { d.equipment.head = { kind: "weapon", name: "DefaultSword" }; },
      (d) => { d.equipment.feet = null; d.equipment.boots = itemToSave(createCatalogItem("ApprenticeTrousers")); },
      (d) => { delete d.player; }
    ];
    for (const breakIt of breaks) {
      const data = goodSave();
      breakIt(data);
      storage.setItem(SAVE_KEY, JSON.stringify(data));
      expect(loadSave(storage)).withContext(breakIt.toString()).toBeNull();
    }
    storage.setItem(SAVE_KEY, "{nope");
    expect(loadSave(storage)).toBeNull();
    expect(hasSave(storage)).toBe(false);
  });
});
