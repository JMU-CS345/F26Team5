// The saved game: one slot, kept in localStorage under SAVE_KEY as JSON. Model code: no p5 drawing
// calls. Load after items.js, locks.js, weapons.js, weapon-gen.js, legendaries.js, overworld.js and run.js.
//
// Save Game on the pause menu saves, but only out in the overworld or inside a house (canSaveRun):
// dungeons are random and made new, so a save never holds one. Continue on the title screen loads
// it into a new run (runFromSave). The game also saves by itself on every walk into an overworld
// (Run.autosavePending). Saving writes over the last save; a wipe and quitting leave it alone. Only
// New Run erases it (deleteSave).
//
// What a save holds
//   version         SAVE_VERSION. Older saves cannot be loaded; change this comment whenever the
//                   format changes.
//   stage           which overworld (an index into OVERWORLD_TEMPLATES)
//   house           the id of the house the player is in (from overworld-map.js), or null
//   player          { x, y, facing, activeSlot, health, mageClass, modelName, appearance }. x and y
//                   are the top-left of the player; a spot outside the room falls back to entrySpot.
//   entrySpot       { x, y }, where a fall into a pit puts the player back
//   houseReturn     { x, y }, where the player comes out of the house, or null
//   bag             one entry per bag slot, in order: null, or { item, quantity }
//   equipment       { melee, projectile, head, body, legs }: an item each, or null
//   gold            all the gold carried
//   dungeonSeeds    one seed per overworld, so its dungeon is laid out the same
//   storyProgress   { bossesBeaten, mainRunCleared, spire }: the stages whose boss is dead, whether
//                   the Archmage is, and the endgame's results (a plain object, kept as it is)
//   unlockedRegions the overworlds the waypoints travel to, by index; stage and waypoint are in it
//   waypoint        the overworld whose waypoint a wiped player comes back to
//   chestsSinceRare bad-luck protection (chest.js)
//   stats           { roomsCleared, kills, bestItem } for the completion screen
//   talked          the NPCs the player has heard out, as "overworld-1:Wanderer" or
//                   "overworld-2/house-1:Healer". House ids repeat between overworlds, so the key
//                   starts with the overworld's id.
// loadSave checks every field and builds every item before it says a save can be loaded. Anything
// wrong (bad JSON, a missing field, an item or house that is no longer in the game) and there is no
// save to load: Continue is greyed out.

// Items hold functions (a weapon's onHit, an affix's apply), so a save cannot keep them as they
// are. It keeps a small plain object for each one and builds the item again on load:
//   { kind: "weapon", name }                  one of WEAPON_DEFS, like the starting weapons
//   { kind: "legendary", id }                 one of LEGENDARIES
//   { kind: "generated", base, rarity, stats, affixes }
//                                            a rolled weapon: its base id, rarity id, the stats it
//                                            rolled and its affix names, built with no rolling
//   { kind: "armor", slot, id, name, value, defense, description, statBonuses, rarity }
//   { kind: "consumable", id, name, value, maxStackSize, healthRestore, description }
//   { kind: "key", color }                    a key for a locked chest, made by createKey (locks.js)
// Armor and potions are plain data, so their fields are kept as they are.

const SAVE_ARMOR_TYPES = Object.freeze({ head: Helmet, body: ChestArmor, legs: LegArmor });

// The plain object a save keeps for an item, or null for an item a save cannot hold (gold is kept
// as a number instead, see runToSave).
function itemToSave(item) {
  if (item instanceof Key) {
    return { kind: "key", color: item.color };
  }
  if (item instanceof Weapon) {
    return weaponToSave(item);
  }
  if (item instanceof Armor) {
    const slot = Object.keys(SAVE_ARMOR_TYPES).find((s) => item.constructor === SAVE_ARMOR_TYPES[s]);
    if (slot === undefined) {
      return null;
    }
    const { id, name, value, defense, description, statBonuses } = item;
    return { kind: "armor", slot, id, name, value, defense, description, statBonuses: { ...statBonuses },
      rarity: item.rarity };
  }
  if (item instanceof Consumable && Number.isFinite(item.maxStackSize)) {
    const { id, name, value, maxStackSize, healthRestore, description } = item;
    return { kind: "consumable", id, name, value, maxStackSize, healthRestore, description };
  }
  return null;
}

function weaponToSave(weapon) {
  if (weapon.legendaryId !== undefined) {
    return { kind: "legendary", id: weapon.legendaryId };
  }
  if (weapon.baseId !== undefined) {
    return {
      kind: "generated",
      base: weapon.baseId,
      rarity: weapon.rarity,
      stats: { ...weapon.baseStats },
      affixes: weapon.affixes.slice()
    };
  }
  const name = Object.keys(WEAPON_DEFS).find((n) => WEAPON_DEFS[n].options.id === weapon.id);
  return name === undefined ? null : { kind: "weapon", name };
}

// The item a saved object stands for, built new, or null when the object is not one a save makes
// (unknown kind, base, affix or id, or bad numbers). Never throws.
function itemFromSave(entry) {
  if (entry === null || typeof entry !== "object") {
    return null;
  }
  try {
    switch (entry.kind) {
      case "key":
        return createKey(entry.color); // throws for an unknown color
      case "weapon":
        return Object.hasOwn(WEAPON_DEFS, entry.name) ? createWeapon(entry.name) : null;
      case "legendary":
        return LEGENDARIES.some((l) => l.id === entry.id) ? createLegendary(entry.id) : null;
      case "generated":
        return generatedWeaponFromSave(entry);
      case "armor": {
        const type = Object.hasOwn(SAVE_ARMOR_TYPES, entry.slot) ? SAVE_ARMOR_TYPES[entry.slot] : null;
        if (type === null) {
          return null;
        }
        const { id, name, value, defense, description, statBonuses } = entry;
        const piece = new type({ id, name, value, defense, description, statBonuses });
        if (RARITIES.some((r) => r.id === entry.rarity)) {
          piece.rarity = entry.rarity; // gear from a chest
        }
        return piece;
      }
      case "consumable": {
        const { id, name, value, maxStackSize, healthRestore, description } = entry;
        return new Consumable({ id, name, value, maxStackSize, healthRestore, description });
      }
      default:
        return null;
    }
  } catch (error) {
    return null; // the item classes throw on bad fields
  }
}

function generatedWeaponFromSave(entry) {
  const base = WEAPON_BASES.find((b) => b.id === entry.base);
  const rarity = RARITIES.find((r) => r.id === entry.rarity);
  if (base === undefined || rarity === undefined || !Array.isArray(entry.affixes)) {
    return null;
  }
  const allAffixes = AFFIXES.concat(UNIQUE_AFFIXES);
  const affixes = entry.affixes.map((name) => allAffixes.find((a) => a.name === name));
  if (affixes.includes(undefined)) {
    return null;
  }
  const stats = {};
  for (const stat of WEAPON_BASE_STATS[base.kind]) {
    const value = entry.stats === null || typeof entry.stats !== "object" ? undefined : entry.stats[stat];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return null;
    }
    stats[stat] = value;
  }
  return buildGeneratedWeapon(base, rarity, stats, affixes);
}

const SAVE_KEY = "mageQuest.save";
const SAVE_VERSION = 2; // version 2 added the story progress, the unlocked regions and the waypoint
const SAVE_FACINGS = Object.freeze(["down", "up", "left", "right"]);
const SAVE_ACTIVE_SLOTS = Object.freeze(["projectile", "melee"]);

// True when the run is somewhere it can be saved: out in the overworld or inside a house, alive.
// Dungeons are made new each run, so a save never holds one.
function canSaveRun(run) {
  return run !== null && run !== undefined && !run.player.isDead()
    && (run.inOverworld() || run.inHouse());
}

// Calls visit(key, npc) for every NPC in the overworlds and their houses. The key names the NPC
// across the whole game: house ids repeat from one overworld to the next, so it starts with the
// overworld's id.
function forEachSavedNpc(overworlds, visit) {
  for (const overworld of overworlds) {
    for (const room of [overworld, ...overworld.houses]) {
      const where = room === overworld ? overworld.id : overworld.id + "/" + room.id;
      for (const npc of room.npcs) {
        visit(where + ":" + npc.name, npc);
      }
    }
  }
}

// Everything a save keeps about the run, as plain data for JSON. Null when the run holds an item a
// save cannot keep.
function runToSave(run) {
  const player = run.player;
  const inventory = player.inventory;
  let lost = false;
  const keep = (item) => {
    const entry = itemToSave(item);
    lost = lost || entry === null;
    return entry;
  };
  const bag = inventory.slots.map((slot) => {
    const held = slot.inspect();
    return held === null ? null : { item: keep(held.item), quantity: held.quantity };
  });
  const equipment = {};
  for (const [name, worn] of Object.entries(inventory.equipment)) {
    equipment[name] = worn === null ? null : keep(worn.item);
  }
  if (lost) {
    return null;
  }
  const talked = [];
  forEachSavedNpc(run.overworlds, (key, npc) => {
    if (npc.talked) {
      talked.push(key);
    }
  });
  const best = run.stats.bestItem;
  return {
    version: SAVE_VERSION,
    stage: run.stage,
    house: run.inHouse() ? run.room.template.id : null, // null for out in the overworld
    player: {
      x: player.pos.x,
      y: player.pos.y,
      facing: player.facing,
      activeSlot: player.activeSlot,
      health: player.health,
      mageClass: player.mageClass,
      modelName: player.modelName,
      appearance: { ...player.appearance }
    },
    entrySpot: { x: run.entrySpot.x, y: run.entrySpot.y },
    houseReturn: run.inHouse() && run.houseReturn ? { x: run.houseReturn.x, y: run.houseReturn.y } : null,
    bag,
    equipment,
    gold: inventory.gold,
    dungeonSeeds: run.dungeonSeeds.slice(),
    storyProgress: {
      bossesBeaten: run.storyProgress.bossesBeaten.slice(),
      mainRunCleared: run.storyProgress.mainRunCleared,
      spire: run.storyProgress.spire
    },
    unlockedRegions: run.unlockedRegions.slice(),
    waypoint: run.waypoint,
    chestsSinceRare: run.chestsSinceRare,
    stats: {
      roomsCleared: run.stats.roomsCleared,
      kills: run.stats.kills,
      bestItem: best === null ? null : itemToSave(best) // only shown on the completion screen
    },
    talked
  };
}

// The player's inventory as the save had it, built new, or null when any of it is bad.
function inventoryFromSave(data) {
  if (!Array.isArray(data.bag) || data.bag.length > PLAYER_BAG_SIZE
      || data.equipment === null || typeof data.equipment !== "object"
      || !isWholeNumber(data.gold)) {
    return null;
  }
  const inventory = new PlayerInventory(PLAYER_BAG_SIZE);
  try {
    data.bag.forEach((held, index) => {
      if (held === null) {
        return;
      }
      const item = itemFromSave(held && held.item);
      if (item === null) {
        throw new TypeError("bad item");
      }
      inventory.placeInSlot(index, item, held.quantity);
    });
    for (const [name, entry] of Object.entries(data.equipment)) {
      if (entry === null) {
        continue;
      }
      const item = itemFromSave(entry);
      if (item === null) {
        throw new TypeError("bad item");
      }
      inventory.placeEquipped(name, item);
    }
    if (data.gold > 0) {
      inventory.add(new Gold(), data.gold);
    }
  } catch (error) {
    return null; // a bad item, slot or amount: the inventory refuses it
  }
  return inventory;
}

function isWholeNumber(value) {
  return Number.isInteger(value) && value >= 0;
}

function isPoint(value) {
  return value !== null && typeof value === "object"
    && Number.isFinite(value.x) && Number.isFinite(value.y);
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isRegionList(value) {
  return Array.isArray(value)
    && value.every((region) => isWholeNumber(region) && region < OVERWORLD_TEMPLATES.length);
}

// True when the story progress, unlocked regions and waypoint are sensible and agree.
function isValidWorld(data) {
  const story = data.storyProgress;
  return isPlainObject(story) && isRegionList(story.bossesBeaten)
    && typeof story.mainRunCleared === "boolean" && isPlainObject(story.spire)
    && isRegionList(data.unlockedRegions) && data.unlockedRegions.includes(data.stage)
    && data.unlockedRegions.includes(data.waypoint);
}

// True when data is a save this version of the game can load: every field there and sensible,
// every item one it can build, and the area and house still in the game.
function validateSave(data) {
  if (data === null || typeof data !== "object" || data.version !== SAVE_VERSION) {
    return false;
  }
  const area = Number.isInteger(data.stage) ? OVERWORLD_TEMPLATES[data.stage] : undefined;
  if (area === undefined) {
    return false;
  }
  if (data.house !== null && !(area.houses || []).some((h) => h.id === data.house)) {
    return false;
  }
  const player = data.player;
  if (!isPoint(player) || !SAVE_FACINGS.includes(player.facing)
      || !SAVE_ACTIVE_SLOTS.includes(player.activeSlot)
      || !Number.isFinite(player.health) || player.health <= 0
      || !MAGE_CLASSES.includes(player.mageClass)
      || !PLAYER_MODEL_NAMES.includes(player.modelName)
      || player.appearance === null || typeof player.appearance !== "object") {
    return false;
  }
  if (!isPoint(data.entrySpot) || (data.houseReturn !== null && !isPoint(data.houseReturn))) {
    return false;
  }
  const stats = data.stats;
  if (stats === null || typeof stats !== "object"
      || !isWholeNumber(stats.roomsCleared) || !isWholeNumber(stats.kills)
      || !isWholeNumber(data.chestsSinceRare)) {
    return false;
  }
  if (!(Array.isArray(data.dungeonSeeds) && data.dungeonSeeds.every(isWholeNumber))
      || !isValidWorld(data)) {
    return false;
  }
  if (!Array.isArray(data.talked) || !data.talked.every((key) => typeof key === "string")) {
    return false;
  }
  return inventoryFromSave(data) !== null;
}

// A new run, put back where the save left it, or null when the save is not one that can be loaded.
// overworlds, dungeonFactory, finalRoom and profile are what a new run gets (see startRun in
// sketch.js).
function runFromSave(data, overworlds, dungeonFactory = null, finalRoom = null, profile = null) {
  if (!validateSave(data) || overworlds[data.stage] === undefined) {
    return null;
  }
  const overworld = overworlds[data.stage];
  let room = overworld;
  if (data.house !== null) {
    room = overworld.houses.find((h) => h.template.id === data.house);
    if (room === undefined) {
      return null;
    }
  }
  const saved = data.player;
  const run = new Run(null, saved.mageClass, saved.modelName, saved.appearance, overworlds,
    dungeonFactory, finalRoom, profile);
  const player = run.player;
  run.stage = data.stage;
  run.overworld = overworld;
  run.enterRoom(room);
  if (room !== overworld) {
    run.houseReturn = data.houseReturn ? { ...data.houseReturn } : overworld.getHouseLanding(room);
  }
  run.placePlayer({ x: data.entrySpot.x, y: data.entrySpot.y }); // where a fall into a pit sends them
  const inRoom = saved.x >= room.x && saved.y >= room.y
    && saved.x < room.x + room.width && saved.y < room.y + room.height;
  if (inRoom) {
    player.pos.set(saved.x, saved.y);
  }
  player.facing = saved.facing;
  player.activeSlot = saved.activeSlot;
  player.inventory = inventoryFromSave(data);
  player.health = Math.min(player.maxHealth, saved.health);
  run.stats = {
    roomsCleared: data.stats.roomsCleared,
    kills: data.stats.kills,
    bestItem: itemFromSave(data.stats.bestItem)
  };
  run.chestsSinceRare = data.chestsSinceRare;
  run.dungeonSeeds = run.dungeonSeeds.map((seed, stage) => data.dungeonSeeds[stage] ?? seed);
  run.storyProgress = {
    bossesBeaten: data.storyProgress.bossesBeaten.slice(),
    mainRunCleared: data.storyProgress.mainRunCleared,
    spire: { ...data.storyProgress.spire }
  };
  run.unlockedRegions = data.unlockedRegions.slice();
  run.waypoint = data.waypoint;
  run.autosavePending = false; // nothing has changed since this was saved
  const talked = new Set(data.talked);
  forEachSavedNpc(overworlds, (key, npc) => {
    if (talked.has(key)) {
      npc.markTalked();
    }
  });
  return run;
}

// Saves the run in the one slot, over any save there. Returns false when the run cannot be saved
// here or now, or storage refused (full, or blocked by the browser).
function saveGame(storage, run) {
  if (!storage || !canSaveRun(run)) {
    return false;
  }
  const data = runToSave(run);
  if (data === null) {
    return false;
  }
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (error) {
    return false;
  }
  return true;
}

// Erases the saved game. Does nothing when there is no storage or it refuses.
function deleteSave(storage) {
  try {
    if (storage) {
      storage.removeItem(SAVE_KEY);
    }
  } catch (error) {
    // blocked storage: nothing could have been saved there
  }
}

// The saved game, checked, or null when there is none or it cannot be loaded. Never throws.
function loadSave(storage) {
  if (!storage) {
    return null;
  }
  try {
    const data = JSON.parse(storage.getItem(SAVE_KEY));
    return validateSave(data) ? data : null;
  } catch (error) {
    return null;
  }
}

function hasSave(storage) {
  return loadSave(storage) !== null;
}
