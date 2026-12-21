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

  it("keeps artifacts and potions, the shop's and the debug menu's", function () {
    for (const name of Object.keys(ITEM_CATALOG)) {
      expectSameItem(createCatalogItem(name));
    }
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
      { kind: "armor", slot: "head", id: "cap", name: "Cap", defense: 1 },
      { kind: "artifact", slot: "boots", level: 0, main: "atk", subs: [] },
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
    return new Run(null, PLAYER_MODEL_NAMES[1],
      setAppearanceColor(makeAppearance(), "shirt", "#123456"), overworlds, factory);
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

  // What each member wears and how they are.
  function partyOf(someRun) {
    return someRun.player.party.members.map((member) => ({
      id: member.id,
      health: member.health,
      energy: member.energy,
      weapon: member.weapon.id,
      artifacts: member.loadout
    }));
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
    player.party.member("volt").equip(createWeapon("Freezer"));
    player.party.member("frost").equip(createCatalogItem("RelicSkull"));
    player.party.member("volt").health = 0;
    player.party.member("pyra").gainEnergy(12);
    player.swapCharacter(1);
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
    expect(loaded.player.active.id).toBe("frost");
    expect(partyOf(loaded)).toEqual(partyOf(run));
    expect(loaded.player.health).toBe(player.maxHealth - 1);
    expect(loaded.player.modelName).toBe(PLAYER_MODEL_NAMES[1]);
    expect(loaded.player.appearance).toEqual(player.appearance);
    expect(loaded.stats.kills).toBe(4);
    expect(loaded.stats.roomsCleared).toBe(2);
    expect(loaded.chestsSinceRare).toBe(3);
  });

  it("will not load an older save", function () {
    for (const version of [1, 2]) {
      const data = goodSave();
      data.version = version;
      storage.setItem(SAVE_KEY, JSON.stringify(data));
      expect(loadSave(storage)).toBeNull();
      expect(runFromSave(data, createOverworlds(320, 160))).toBeNull();
    }
  });

  it("keeps the Starlight, the claimed bonuses and the wish state through a save", function () {
    run.wishWallet.add(480);
    run.wishWallet.addOnce("boss:Test", 100);
    if (run.wishState !== null) {
      run.wishState.totalWishes = 3; // a fake WishState has these too, see below
    }
    const data = goodSave();
    expect(data.wish.starlight).toBe(580);
    expect(data.wish.claimed).toEqual(["boss:Test"]);
    const loaded = runFromSave(JSON.parse(JSON.stringify(data)), createOverworlds(320, 160));
    expect(loaded.getStarlight()).toBe(580);
    expect(loaded.wishWallet.claimed).toEqual(["boss:Test"]);
    if (run.wishState !== null) {
      expect(loaded.wishState.toSave()).toEqual(run.wishState.toSave());
    }
  });

  it("falls back to a fresh wallet when the wish field is garbage, and still loads", function () {
    for (const bad of [null, 5, "x", [], { starlight: "lots", claimed: 3, state: 7 },
      { starlight: -50 }, { starlight: NaN, claimed: [1, {}] }]) {
      const data = goodSave();
      data.wish = bad;
      expect(validateSave(data)).toBe(true);
      const loaded = runFromSave(data, createOverworlds(320, 160));
      expect(loaded).not.toBeNull();
      expect(loaded.getStarlight()).toBe(0);
      expect(loaded.wishWallet.claimed).toEqual([]);
    }
  });

  it("a new Run starts with no Starlight", function () {
    expect(makeRun().getStarlight()).toBe(0);
  });

  it("keeps the bag slot by slot and the gold", function () {
    const inventory = run.player.inventory;
    const rolled = generateWeapon(createRng(5), { depth: 3, source: "chest" });
    inventory.add(createCatalogItem("HealthPotion"), 3);
    const relic = createCatalogItem("RelicTrowel");
    inventory.add(relic);
    inventory.add(rolled);
    inventory.remove(relic); // leave a real gap before the rolled weapon
    expect(bagOf(run)[1]).toBeNull();
    inventory.add(new Gold(), 75);
    run.stats.bestItem = rolled;

    const loaded = saveAndLoad();
    expect(bagOf(loaded)).toEqual(bagOf(run));
    expect(partyOf(loaded)).toEqual(partyOf(run));
    expect(loaded.player.inventory.gold).toBe(75);
    const copy = loaded.player.inventory.findById(rolled.id)[0].item;
    expect(copy.name).toBe(rolled.name);
    expect(copy.damage).toBe(rolled.damage);
    expect(loaded.stats.bestItem.name).toBe(rolled.name);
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

  it("continues with the profile", function () {
    const profile = new Profile();
    const loaded = runFromSave(runToSave(makeRun()), createOverworlds(0, 0), null, null, profile);
    expect(loaded.player.profile).toBe(profile);
  });

  it("erases the save", function () {
    const items = new Map([[SAVE_KEY, "{}"]]);
    deleteSave({ removeItem: (key) => items.delete(key) });
    expect(items.has(SAVE_KEY)).toBeFalse();
    expect(() => deleteSave(null)).not.toThrow();
  });

  it("saves in a dungeon at the last waypoint, though not from the pause menu", function () {
    run.enterDungeon(run.overworld.entrances[0]);
    expect(canSaveRun(run)).toBe(false);

    const loaded = saveAndLoad();
    expect(loaded.inOverworld()).toBe(true);
    const spot = loaded.overworld.getWaypointSpot();
    expect(loaded.player.getCenter().x).toBeCloseTo(spot.x);
    expect(loaded.player.getCenter().y).toBeCloseTo(spot.y);
    expect(loaded.entrySpot).toEqual(spot);
  });

  it("will not save once the player is dead", function () {
    loneMember(run.player).health = 0;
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
      (d) => { d.party = null; },
      (d) => { d.party.active = 3; },
      (d) => { d.party.members[0].id = "nobody"; },
      (d) => { d.party.members[0].id = "frost"; },
      (d) => { d.party.members[0].health = 0; },
      (d) => { d.party.members[1].health = -1; },
      (d) => { d.party.members[1].weapon = { kind: "weapon", name: "Freezer" }; },
      (d) => { d.party.members[2].weapon = null; },
      (d) => { d.party.members[2].artifacts.skull = { slot: "brush" }; },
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

// What is kept from the moment it happens, not only on reaching the overworld, and how older saves
// are converted.
describe("Saving everything", function () {
  let storage;
  let run;

  const idle = { move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) };
  const frame = () => run.update(idle);
  const factory = (entrance, overworld, seed) =>
    generateDungeonFor(overworld.index, { seed, screenX: 320, screenY: 160 });

  // A version 3 save exactly as the game before version 4 wrote it.
  const VERSION_3_SAVE = [
    '{"version":3,"stage":0,"house":null,"player":{"x":800,"y":960,"facing":"down",',
    '"modelName":"Tall","appearance":{"body":"#f0d0b0","eyes":"#0078f8","shirt":"#0058f8",',
    '"pants":"#503000"}},"party":{"active":0,"members":[{"id":"pyra","health":8,"energy":0,',
    '"weapon":{"kind":"weapon","name":"Fireballer"},"artifacts":{"trowel":null,"brush":null,',
    '"lantern":null,"skull":null}},{"id":"frost","health":10,"energy":0,',
    '"weapon":{"kind":"weapon","name":"DefaultSword"},"artifacts":{"trowel":null,"brush":null,',
    '"lantern":null,"skull":null}},{"id":"volt","health":8,"energy":0,',
    '"weapon":{"kind":"weapon","name":"Dreamcatcher"},"artifacts":{"trowel":null,"brush":null,',
    '"lantern":null,"skull":null}}]},"entrySpot":{"x":808,"y":968},"houseReturn":null,',
    '"bag":[{"item":{"kind":"consumable","id":"health-potion","name":"Small Health Potion",',
    '"value":0,"maxStackSize":5,"healthRestore":2,"description":"A small restorative potion."},',
    '"quantity":2},null,null,null,null,null,null,null,null,null,null,null,null,null,null,null],',
    '"gold":120,"dungeonSeeds":[1878366266,4160515083,1786934273],',
    '"storyProgress":{"bossesBeaten":[0],"mainRunCleared":false,"spire":{}},',
    '"unlockedRegions":[0,1],"waypoint":0,"chestsSinceRare":0,"stats":{"roomsCleared":0,',
    '"kills":7,"bestItem":null},"talked":[]}'
  ].join("");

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

  const reload = () => runFromSave(loadSave(storage), createOverworlds(320, 160), factory);

  // Saves, "quits" and continues.
  function quitAndContinue() {
    expect(saveGame(storage, run)).toBe(true);
    run = reload();
    expect(run).not.toBeNull();
  }

  function enterFirstDungeon() {
    expect(run.enterDungeon(run.overworld.entrances[0])).toBe(true);
    return run.dungeon;
  }

  function goTo(room) {
    run.enterRoom(room);
    run.placePlayer(room.getPlayerSpawn());
  }

  // A room of the dungeon with a chest, and the chest, with its key in the bag if it needs one.
  function findChest(dungeon) {
    const room = dungeon.rooms.find((r) => r.chests.length > 0);
    const chest = room.chests[0];
    if (chest.isLocked()) {
      run.player.inventory.add(createKey(chest.lockColor));
    }
    return { room, chest };
  }

  function findKey(dungeon) {
    const room = dungeon.rooms.find((r) => r.items.some((d) => d.item instanceof Key));
    const drop = room && room.items.find((d) => d.item instanceof Key);
    return { room, drop };
  }

  const keysHeld = () => run.player.inventory.slots.filter(
    (slot) => !slot.empty && slot.inspect().item instanceof Key).length;

  // Walks the player onto a key lying in the current room.
  function pickUp(drop) {
    run.player.pos.set(drop.x, drop.y);
    pickupOnly(drop);
  }

  // One frame with no enemies to get in the way.
  function pickupOnly() {
    run.room.enemies = [];
    frame();
  }

  beforeEach(function () {
    storage = makeStorage();
    run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), createOverworlds(320, 160),
      factory, new FinalRoom(320, 160));
    run.dungeonSeeds = [20, 21, 22]; // the same dungeons every time
  });

  function killBoss() {
    const dungeon = enterFirstDungeon();
    goTo(dungeon.boss);
    run.autosavePending = false;
    for (const enemy of dungeon.boss.enemies.filter((e) => e.type.boss)) {
      enemy.health = 0;
    }
    frame();
  }

  it("records a boss on the kill and asks for a save, before the onward door", function () {
    killBoss();
    expect(run.storyProgress.bossesBeaten).toEqual([0]);
    expect(run.unlockedRegions).toEqual([0, 1]);
    expect(run.autosavePending).toBe(true);
  });

  it("keeps a boss beaten after a quit, with the next region and the door open", function () {
    killBoss();
    quitAndContinue();
    expect(run.storyProgress.bossesBeaten).toEqual([0]);

    const dungeon = enterFirstDungeon();
    goTo(dungeon.boss);
    expect(dungeon.boss.enemies.length).toBe(0);
    expect(dungeon.boss.cleared).toBe(true);
    expect(run.advance()).toBe(true);
    expect(run.stage).toBe(1);

    quitAndContinue();
    expect(run.travelTo(0)).toBe(true);
    expect(run.travelTo(1)).toBe(true);
  });

  // Opened chests and taken keys are named by room and place, so this has to hold.
  it("builds the same chests and keys from the same seed", function () {
    const contents = (stage) => generateDungeonFor(stage, { seed: 20, screenX: 320, screenY: 160 })
      .rooms.map((room) => ({
        chests: room.chests.map((c) => [c.x, c.y, c.lockColor]),
        keys: room.items.filter((d) => d.item instanceof Key).map((d) => [d.x, d.y, d.item.color])
      }));
    for (let stage = 0; stage < DUNGEON_DEFINITIONS.length; stage++) {
      expect(contents(stage)).toEqual(contents(stage));
    }
  });

  it("keeps a chest shut for good once opened, and the loot left on the floor", function () {
    const { room, chest } = findChest(enterFirstDungeon());
    goTo(room);
    run.autosavePending = false;
    expect(run.openChest(chest)).toBe(true);
    expect(run.autosavePending).toBe(true);
    const gear = room.items.filter((d) => !(d.item instanceof Gold)).map((d) => d.item.name);
    const gold = room.items.filter((d) => d.item instanceof Gold)
      .reduce((sum, d) => sum + d.quantity, 0);
    expect(gear.length).toBe(2);
    expect(gold).toBeGreaterThan(0);

    quitAndContinue();
    expect(run.player.inventory.gold).toBe(gold);
    const bag = run.player.inventory.slots.filter((s) => !s.empty)
      .map((s) => s.inspect().item.name);
    expect(bag.sort()).toEqual(gear.sort());

    const again = findChestAt(enterFirstDungeon(), room.id);
    expect(again.opened).toBe(true);
    expect(again.open(run)).toBe(false);

    // and again, after another quit, with nothing doubled
    quitAndContinue();
    expect(run.player.inventory.gold).toBe(gold);
    expect(run.player.inventory.slots.filter((s) => !s.empty).length).toBe(2);
    expect(findChestAt(enterFirstDungeon(), room.id).opened).toBe(true);
  });

  function findChestAt(dungeon, roomId) {
    return dungeon.rooms[roomId].chests[0];
  }

  it("keeps a chest opened after the party has walked out and reloaded", function () {
    const { room, chest } = findChest(enterFirstDungeon());
    goTo(room);
    run.openChest(chest);
    run.leaveDungeon();
    quitAndContinue();
    expect(findChestAt(enterFirstDungeon(), room.id).opened).toBe(true);
  });

  it("does not leave a key that was picked up there again", function () {
    const { room, drop } = findKey(enterFirstDungeon());
    goTo(room);
    run.autosavePending = false;
    pickUp(drop);
    expect(keysHeld()).toBe(1);
    expect(run.autosavePending).toBe(true);

    quitAndContinue();
    expect(keysHeld()).toBe(1);
    expect(findKey(enterFirstDungeon()).drop).toBeUndefined();
  });

  it("gives back a key thrown down in a dungeon", function () {
    const { room, drop } = findKey(enterFirstDungeon());
    goTo(room);
    pickUp(drop);
    const inventory = run.player.inventory;
    const slot = inventory.slots.map((s) => s.inspect())
      .find((held) => held && held.item instanceof Key);
    dropInventorySlot(inventory, run.player, run.room,
      { item: slot.item, quantity: 1, kind: "bag" });
    expect(keysHeld()).toBe(0);

    quitAndContinue();
    expect(keysHeld()).toBe(1);
  });

  it("does not give back gear the player threw down", function () {
    const inventory = run.player.inventory;
    const rolled = generateWeapon(createRng(5), { depth: 3, source: "chest" });
    inventory.add(rolled);
    dropInventorySlot(inventory, run.player, run.room, { item: rolled, quantity: 1, kind: "bag" });
    quitAndContinue();
    expect(run.player.inventory.slots.every((s) => s.empty)).toBe(true);
  });

  it("leaves loot at the player's feet when the bag is full, and keeps it", function () {
    const { room, chest } = findChest(enterFirstDungeon());
    goTo(room);
    run.openChest(chest);
    for (let i = 0; i < PLAYER_BAG_SIZE; i++) {
      run.player.inventory.add(createCatalogItem("RelicSkull"));
    }
    quitAndContinue();
    const waiting = () => run.room.items.filter((d) => !(d.item instanceof Gold));
    expect(waiting().length).toBe(2);
    quitAndContinue();
    expect(waiting().length).toBe(2);
  });

  it("keeps money and pickups from the frame they are picked up", function () {
    enterFirstDungeon();
    goTo(run.dungeon.start);
    run.autosavePending = false;
    const center = run.player.getCenter();
    run.room.items.push(new MoneyDrop(center.x - 4, center.y - 4, "coin"));
    frame();
    expect(run.player.inventory.gold).toBe(10);
    expect(run.autosavePending).toBe(true);
    quitAndContinue();
    expect(run.player.inventory.gold).toBe(10);
  });

  it("asks for a save when a Spire chamber is beaten", function () {
    run.storyProgress.mainRunCleared = true;
    expect(run.enterSpire(1)).toBe(true);
    run.autosavePending = false;
    run.spire.room.enemies = [];
    run.spire.room.isBeaten = () => true;
    frame();
    expect(run.spire.result).not.toBeNull();
    expect(run.autosavePending).toBe(true);
    quitAndContinue();
    expect(getSpireStars(run.storyProgress, 1)).toBeGreaterThan(0);
  });

  it("remembers that the completion screen is still to come", function () {
    run.storyProgress.mainRunCleared = true;
    run.completionPending = true;
    quitAndContinue();
    expect(run.completionPending).toBe(true);
  });

  it("never writes over a good save with one that would not load", function () {
    expect(saveGame(storage, run)).toBe(true);
    const good = storage.data[SAVE_KEY];
    run.chestsSinceRare = -1;
    expect(saveGame(storage, run)).toBe(false);
    expect(storage.data[SAVE_KEY]).toBe(good);
  });

  it("stamps the time it was written", function () {
    const before = Date.now();
    expect(saveGame(storage, run)).toBe(true);
    expect(loadSave(storage).updatedAt).toBeGreaterThanOrEqual(before);
    expect(runToSave(run, 1234).updatedAt).toBe(1234);
  });

  it("tells listeners about each save that was written, and only those", function () {
    const heard = [];
    spyOn(console, "warn");
    const stopBad = onGameSaved(() => {
      throw new Error("offline");
    });
    const stop = onGameSaved((data) => heard.push(data));
    expect(saveGame(storage, run)).toBe(true);
    expect(heard).toEqual([JSON.parse(storage.data[SAVE_KEY])]);
    expect(saveGame(null, run)).toBe(false);
    loneMember(run.player).health = 0;
    expect(saveGame(storage, run)).toBe(false);
    expect(heard.length).toBe(1);
    stop();
    stopBad();
    run.player.party.restore();
    saveGame(storage, run);
    expect(heard.length).toBe(1);
  });

  it("converts a version 3 save, without changing the one given", function () {
    const old = JSON.parse(VERSION_3_SAVE);
    const converted = migrateSave(old);
    expect(converted.version).toBe(SAVE_VERSION);
    expect(converted.updatedAt).toBe(0);
    expect(old).toEqual(JSON.parse(VERSION_3_SAVE));
    expect(validateSave(converted)).toBe(true);

    storage.setItem(SAVE_KEY, VERSION_3_SAVE);
    expect(hasSave(storage)).toBe(true);
    run = reload();
    expect(run.player.inventory.gold).toBe(120);
    expect(run.stats.kills).toBe(7);
    expect(run.storyProgress.bossesBeaten).toEqual([0]);
    expect(run.travelTo(1)).toBe(true);
    expect(runFromSave(old, createOverworlds(320, 160))).not.toBeNull();
  });

  it("converts a version 5 save to 8 with no story flags and no seen cutscenes", function () {
    const v5 = { ...migrateSave(JSON.parse(VERSION_3_SAVE)), version: 5 };
    delete v5.storyProgress.flags;
    delete v5.storyProgress.seenCutscenes;
    const converted = migrateSave(v5);
    expect(converted.version).toBe(8);
    expect(converted.storyProgress.flags).toEqual([]);
    expect(converted.storyProgress.seenCutscenes).toEqual([]);
    expect(converted.storyProgress.bossesBeaten).toEqual([0]);
    expect(v5.storyProgress.flags).toBeUndefined();
    expect(validateSave(converted)).toBe(true);
    expect(migrateSave({ version: 5 })).toEqual({ version: 8, storyProgress: undefined, wish: { starlight: 0, claimed: [], state: {} } });
  });

  it("converts a version 7 save to 8 with an empty wallet and fresh pity", function () {
    const v7 = { ...migrateSave(JSON.parse(VERSION_3_SAVE)), version: 7 };
    delete v7.wish;
    const converted = migrateSave(v7);
    expect(converted.version).toBe(8);
    expect(converted.wish).toEqual({ starlight: 0, claimed: [], state: {} });
    expect(v7.wish).toBeUndefined();
    expect(validateSave(converted)).toBe(true);
    const loaded = runFromSave(converted, createOverworlds(320, 160));
    expect(loaded.getStarlight()).toBe(0);
  });

  it("converts a version 6 save to 8 with no seen cutscenes, keeping its flags", function () {
    const v6 = { ...migrateSave(JSON.parse(VERSION_3_SAVE)), version: 6 };
    delete v6.storyProgress.seenCutscenes;
    v6.storyProgress.flags = ["contract-taken"];
    const converted = migrateSave(v6);
    expect(converted.version).toBe(8);
    expect(converted.storyProgress.seenCutscenes).toEqual([]);
    expect(converted.storyProgress.flags).toEqual(["contract-taken"]);
    expect(v6.storyProgress.seenCutscenes).toBeUndefined();
    expect(validateSave(converted)).toBe(true);
  });

  it("keeps seen cutscenes through a save and refuses a bad list", function () {
    run.storyProgress.seenCutscenes = ["a1-playhouse-arrival"];
    quitAndContinue();
    expect(run.storyProgress.seenCutscenes).toEqual(["a1-playhouse-arrival"]);
    const data = JSON.parse(JSON.stringify(runToSave(run)));
    data.storyProgress.seenCutscenes = ["Bad Id!"];
    expect(validateSave(data)).toBe(false);
    data.storyProgress.seenCutscenes = "nope";
    expect(validateSave(data)).toBe(false);
    delete data.storyProgress.seenCutscenes;
    expect(validateSave(data)).toBe(false);
  });

  it("keeps story flags through a save and refuses bad ones", function () {
    run.storyProgress.flags = ["contract-taken", "met:Fench:two-lives"];
    const before = run.storyProgress.flags;
    quitAndContinue();
    expect(run.storyProgress.flags).toEqual(["contract-taken", "met:Fench:two-lives"]);
    expect(run.storyProgress.flags).not.toBe(before);
    run.storyProgress.flags = before;
    for (const bad of [["bad flag"], ["a", "a"], "met", null, [3], ["x".repeat(41)]]) {
      const data = JSON.parse(JSON.stringify(runToSave(run)));
      data.storyProgress.flags = bad;
      storage.setItem(SAVE_KEY, JSON.stringify(data));
      expect(loadSave(storage)).withContext(JSON.stringify(bad)).toBeNull();
    }
  });

  it("has no way to convert what is not a save, or one from a newer game", function () {
    for (const data of [null, 3, [], {}, { version: 2 }, { version: "3" },
      { version: SAVE_VERSION + 1 }]) {
      expect(migrateSave(data)).withContext(JSON.stringify(data)).toBeNull();
    }
  });
});
