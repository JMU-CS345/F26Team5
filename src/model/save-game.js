// The saved game: one slot, kept in localStorage under SAVE_KEY as JSON. Model code: no p5 drawing
// calls. Load after story.js, items.js, locks.js, weapons.js, weapon-gen.js, legendaries.js, artifact-system.js,
// overworld.js and run.js.
//
// The game saves by itself (Run.autosavePending): on every change of room, a boss kill, a chest, a
// pickup, a relic level and a Spire chamber. Save Game on the pause menu saves too, out in the
// overworld or inside a house (canSaveRun). Every write goes through saveGame, and onGameSaved
// hears of it. Dungeons are made new, so a save never holds one: a save made in a dungeon, the
// Spire or the final room puts the party at the last waypoint. Continue on the title screen loads
// it into a new run (runFromSave). Saving writes over the last save; a wipe and quitting leave it
// alone. Only New Run erases it (deleteSave).
//
// What a save holds
//   version         SAVE_VERSION. Older saves are converted (migrateSave): when the format changes,
//                   raise it, add a step to SAVE_MIGRATIONS and change this comment.
//   updatedAt       when it was written, in milliseconds since 1970 (0 for one converted from 3)
//   stage           which overworld (an index into OVERWORLD_TEMPLATES)
//   house           the id of the house the player is in (from overworld-map.js), or null
//   player          { x, y, facing, modelName, appearance }. x and y are the top-left of the
//                   player; a spot outside the room falls back to entrySpot.
//   party           { active, team, members }: team is the ids of the three on the team, active the
//                   index in it of the member who is out, and members has one { id, health, energy,
//                   weapon, artifacts } for each of CHARACTER_DEFS. On load they are matched by id,
//                   so a save from before more characters came (four of them) still loads: whoever
//                   is not in it starts fresh. Who the player owns is not here but in the profile
//                   (Profile.ownedCharacters); a team member the profile does not list is granted.
//                   weapon is an item
//                   (below); artifacts is { trowel, brush, lantern, skull }, each an artifact entry
//                   or null.
//   entrySpot       { x, y }, where a fall into a pit puts the player back
//   houseReturn     { x, y }, where the player comes out of the house, or null
//   bag             one entry per bag slot, in order: null, or { item, quantity }
//   gold            all the gold carried
//   dungeonSeeds    one seed per overworld, so its dungeon is laid out the same
//   storyProgress   { bossesBeaten, mainRunCleared, spire, flags, seenCutscenes }: the stages whose
//                   boss is dead, whether the Archmage is, the endgame's results (a plain object,
//                   kept as it is), the story flags raised by conversations (story.js; a list of
//                   short strings) and the ids of the cutscenes already seen (same kind of list)
//   unlockedRegions the overworlds the waypoints travel to, by index; stage and waypoint are in it
//   waypoint        the overworld whose waypoint a wiped player comes back to
//   chestsSinceRare bad-luck protection (chest.js)
//   stats           { roomsCleared, kills, bestItem } for the completion screen
//   openedChests    names of the chests opened, so a dungeon made again keeps them shut for good
//   takenKeys       names of the dungeon keys picked up, so they are not left there again
//   loot            reward items still on the floor when it was saved; a load puts them in the bag
//                   (or at the player's feet when it is full). Their gold is already in gold.
//   wish            { starlight, claimed, state }: the Starlight held, the keys of the one-time
//                   bonuses already paid (bosses, cutscenes) and WishState.toSave() (the pity
//                   counters and wish history, wish.js). Items won are ordinary bag items. Saves
//                   from before version 8 start with an empty wallet. A bad wish field never
//                   spoils a save: it loads as a fresh wallet and state (see wishFromSave).
//   exploration     { found, revealed, completed }: landmarks found and map fog seen (exploration.js).
//                   Left out of saves written before it existed (they load with none found); a bad
//                   one refuses the save.
//   completionPending  the Archmage is dead but the completion screen has not been shown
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
//   { kind: "artifact", slot, level, main, subs }   see artifactToSave (artifact-system.js)
//   { kind: "consumable", id, name, value, maxStackSize, healthRestore, description }
//   { kind: "key", color }                    a key for a locked chest, made by createKey (locks.js)
// Potions are plain data, so their fields are kept as they are.

// The plain object a save keeps for an item, or null for an item a save cannot hold (gold is kept
// as a number instead, see runToSave).
function itemToSave(item) {
  if (item instanceof Key) {
    return { kind: "key", color: item.color };
  }
  if (item instanceof Weapon) {
    return weaponToSave(item);
  }
  if (item instanceof ArtifactItem) {
    return artifactToSave(item.artifact);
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
      case "artifact": {
        const artifact = artifactFromSave(entry);
        return artifact === null ? null : new ArtifactItem(artifact);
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
// 3 brought the party, 4 added updatedAt and what dungeons remember, 5 added Marin and the team,
// 6 added storyProgress.flags, 7 added storyProgress.seenCutscenes, 8 added wish
const SAVE_VERSION = 8;
const SAVE_FACINGS = Object.freeze(["down", "up", "left", "right"]);

// One step per old version: takes a save of that version and returns one of the next.
const SAVE_MIGRATIONS = Object.freeze({
  3: (data) => ({
    ...data, version: 4, updatedAt: 0, openedChests: [], takenKeys: [], loot: [],
    completionPending: false
  }),
  4: (data) => ({ ...data, version: 5, party: addMarinToParty(data.party) }),
  5: (data) => ({
    ...data,
    version: 6,
    storyProgress: isPlainObject(data.storyProgress)
      ? { ...data.storyProgress, flags: [] } : data.storyProgress
  }),
  6: (data) => ({
    ...data,
    version: 7,
    storyProgress: isPlainObject(data.storyProgress)
      ? { ...data.storyProgress, seenCutscenes: [] } : data.storyProgress
  }),
  7: (data) => ({ ...data, version: 8, wish: { starlight: 0, claimed: [], state: {} } })
});

// Marin as a newcomer, on the bench behind the team the save already had. Anything that is not a
// party is left for the checks to refuse.
function addMarinToParty(party) {
  if (!isPlainObject(party) || !Array.isArray(party.members)) {
    return party;
  }
  const marin = {
    id: "marin",
    health: Number.MAX_SAFE_INTEGER, // loading trims it to her most, stat levels and all
    energy: 0,
    weapon: { kind: "weapon", name: "Tidecaller" },
    artifacts: loadoutToSave(createLoadout())
  };
  return { ...party, team: ["pyra", "frost", "volt"], members: [...party.members, marin] };
}

// The save brought up to SAVE_VERSION (the one passed in is not changed), or null when there is no
// way there: not a save, older than version 3 or from a newer game. It does not check the fields.
function migrateSave(data) {
  let save = data;
  while (isPlainObject(save) && save.version !== SAVE_VERSION) {
    if (!Number.isInteger(save.version) || !Object.hasOwn(SAVE_MIGRATIONS, save.version)) {
      return null;
    }
    save = SAVE_MIGRATIONS[save.version](save);
  }
  return isPlainObject(save) ? save : null;
}

// True when Save Game on the pause menu can be chosen: out in the overworld or inside a house,
// alive. (saveGame itself also saves from anywhere else, at the last waypoint.)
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

// Where a load should put the player: { stage, house, pos, entrySpot, houseReturn }, pos being the
// top-left of the player. Out in the overworld or in a house it is where they are; anywhere else it
// is the last waypoint. Null when the run has no waypoint to go back to.
function saveSpot(run) {
  const player = run.player;
  const topLeft = (spot) => ({ x: spot.x - player.length / 2, y: spot.y - player.width / 2 });
  if (run.inOverworld() || run.inHouse()) {
    // Mid-jump or mid-fall the player may be over a wall or a pit, so use the safe spot.
    const midAir = player.isAirborne() || player.isFalling();
    return {
      stage: run.stage,
      house: run.inHouse() ? run.room.template.id : null, // null for out in the overworld
      pos: midAir ? topLeft(run.entrySpot) : { x: player.pos.x, y: player.pos.y },
      entrySpot: { x: run.entrySpot.x, y: run.entrySpot.y },
      houseReturn: run.inHouse() && run.houseReturn
        ? { x: run.houseReturn.x, y: run.houseReturn.y } : null
    };
  }
  const overworld = run.overworlds[run.waypoint];
  if (!overworld) {
    return null;
  }
  const spot = overworld.getWaypointSpot();
  return {
    stage: run.waypoint, house: null, pos: topLeft(spot),
    entrySpot: { x: spot.x, y: spot.y }, houseReturn: null
  };
}

// Everything a save keeps about the run, as plain data for JSON. now is the time it is written.
// Null when the run holds an item a save cannot keep, or has nowhere to be loaded to.
function runToSave(run, now = Date.now()) {
  const player = run.player;
  const inventory = player.inventory;
  const spot = saveSpot(run);
  if (spot === null) {
    return null;
  }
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
  const members = player.party.roster.map((member) => ({
    id: member.id,
    health: member.health,
    energy: member.energy,
    weapon: keep(member.weapon),
    artifacts: loadoutToSave(member.loadout)
  }));
  const floor = run.unclaimedLoot();
  const loot = floor.items.map(keep);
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
    updatedAt: now,
    stage: spot.stage,
    house: spot.house,
    player: {
      x: spot.pos.x,
      y: spot.pos.y,
      facing: player.facing,
      modelName: player.modelName,
      appearance: { ...player.appearance }
    },
    party: {
      active: player.party.activeIndex, team: player.party.members.map((m) => m.id), members
    },
    entrySpot: spot.entrySpot,
    houseReturn: spot.houseReturn,
    bag,
    gold: inventory.gold + floor.gold,
    loot,
    openedChests: run.spentChests(),
    takenKeys: run.takenKeys.slice(),
    completionPending: run.completionPending,
    wish: wishToSave(run),
    exploration: copyExplorationState(run.exploration),
    dungeonSeeds: run.dungeonSeeds.slice(),
    storyProgress: {
      bossesBeaten: run.storyProgress.bossesBeaten.slice(),
      mainRunCleared: run.storyProgress.mainRunCleared,
      spire: run.storyProgress.spire,
      flags: (run.storyProgress.flags || []).slice(),
      seenCutscenes: (run.storyProgress.seenCutscenes || []).slice()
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

// The wish field of a save: the wallet and, when wish.js is loaded, the pity state.
function wishToSave(run) {
  const wallet = run.wishWallet.toSave();
  return {
    starlight: wallet.starlight,
    claimed: wallet.claimed,
    state: run.wishState !== null && typeof run.wishState.toSave === "function"
      ? run.wishState.toSave() : {}
  };
}

// Puts a save's wish field into the run. Never fails: anything wrong leaves the fresh wallet and
// state the run already has (losing pity beats losing the whole save).
function wishFromSave(run, wish) {
  const data = isPlainObject(wish) ? wish : {};
  run.wishWallet = WishWallet.fromSave(data);
  if (typeof WishState === "function" && typeof WishState.fromSave === "function") {
    try {
      run.wishState = WishState.fromSave(data.state) || new WishState();
    } catch (error) {
      run.wishState = new WishState();
    }
  }
}

// The player's inventory as the save had it, built new, or null when any of it is bad.
function inventoryFromSave(data) {
  if (!Array.isArray(data.bag) || data.bag.length > PLAYER_BAG_SIZE || !isWholeNumber(data.gold)) {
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
    if (data.gold > 0) {
      inventory.add(new Gold(), data.gold);
    }
  } catch (error) {
    return null; // a bad item, slot or amount: the inventory refuses it
  }
  return inventory;
}

// The party as the save had it, built new, or null when any of it is bad. The member who is out
// has to be standing. The profile gives the stat levels, which raise the most health a member holds.
function partyFromSave(data, profile = new Profile()) {
  const saved = data.party;
  if (saved === null || typeof saved !== "object" || !Array.isArray(saved.members)
      || saved.members.length > CHARACTER_DEFS.length
      || !isWholeNumber(saved.active) || saved.active >= TEAM_SIZE) {
    return null;
  }
  const party = new PartyManager(profile);
  if (Array.isArray(saved.team)) {
    // the profile and the save can come apart (cloud sync, a cleared profile): the team wins
    for (const id of saved.team) {
      if (party.member(id) !== null) {
        profile.grantCharacter(id);
      }
    }
  }
  if (!party.setTeam(saved.team)) {
    return null;
  }
  const seen = new Set();
  for (const entry of saved.members) {
    const member = entry === null || typeof entry !== "object" ? null : party.member(entry.id);
    if (member === null || seen.has(member.id)
        || !Number.isFinite(entry.health) || entry.health < 0
        || !Number.isFinite(entry.energy) || entry.energy < 0) {
      return null;
    }
    seen.add(member.id);
    const weapon = itemFromSave(entry.weapon);
    const loadout = loadoutFromSave(entry.artifacts);
    if (!(weapon instanceof Weapon) || !member.canEquip(weapon) || loadout === null) {
      return null;
    }
    member.equip(weapon);
    for (const artifact of Object.values(loadout)) {
      if (artifact !== null) {
        member.equip(new ArtifactItem(artifact));
      }
    }
    member.health = Math.min(member.maxHealth, entry.health);
    member.gainEnergy(entry.energy);
  }
  party.activeIndex = saved.active;
  return party.active().isDown() ? null : party;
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

function isTextList(value) {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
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
    && isValidStoryFlags(story.flags) && isValidSeenCutscenes(story.seenCutscenes)
    && isRegionList(data.unlockedRegions) && data.unlockedRegions.includes(data.stage)
    && data.unlockedRegions.includes(data.waypoint);
}

// True when data is a save of SAVE_VERSION (see migrateSave) that the game can load: every field
// there and sensible, every item one it can build, and the area and house still in the game.
function validateSave(data) {
  if (data === null || typeof data !== "object" || data.version !== SAVE_VERSION) {
    return false;
  }
  const area = Number.isInteger(data.stage) ? OVERWORLD_TEMPLATES[data.stage] : undefined;
  if (area === undefined) {
    return false;
  }
  if (data.exploration !== undefined && !isValidExplorationState(data.exploration)) {
    return false;
  }
  if (data.house !== null && !(area.houses || []).some((h) => h.id === data.house)) {
    return false;
  }
  const player = data.player;
  if (!isPoint(player) || !SAVE_FACINGS.includes(player.facing)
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
  if (!isTextList(data.talked) || !isTextList(data.openedChests) || !isTextList(data.takenKeys)
      || !Number.isFinite(data.updatedAt) || data.updatedAt < 0
      || typeof data.completionPending !== "boolean" || !Array.isArray(data.loot)
      || data.loot.some((entry) => itemFromSave(entry) === null)) {
    return false;
  }
  return inventoryFromSave(data) !== null && partyFromSave(data) !== null;
}

// A new run, put back where the save left it, or null when the save is not one that can be loaded.
// overworlds, dungeonFactory, finalRoom and profile are what a new run gets (see startRun in
// sketch.js).
function runFromSave(saveData, overworlds, dungeonFactory = null, finalRoom = null,
  profile = null) {
  const data = migrateSave(saveData);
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
  const run = new Run(null, saved.modelName, saved.appearance, overworlds,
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
  player.inventory = inventoryFromSave(data);
  player.party = partyFromSave(data, player.profile);
  player.resetAttack();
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
    spire: { ...data.storyProgress.spire },
    flags: data.storyProgress.flags.slice(),
    seenCutscenes: data.storyProgress.seenCutscenes.slice()
  };
  run.refreshNpcPresence(); // the act the save is in decides who is standing here
  run.unlockedRegions = data.unlockedRegions.slice();
  run.waypoint = data.waypoint;
  run.completionPending = data.completionPending;
  wishFromSave(run, data.wish);
  run.exploration = data.exploration === undefined
    ? createExplorationState(overworlds.length) : copyExplorationState(data.exploration);
  run.openedChests = data.openedChests.slice();
  run.takenKeys = data.takenKeys.slice();
  for (const [name, lasting] of run.lastingRooms()) {
    run.restoreRoom(name, lasting);
  }
  claimSavedLoot(run, data.loot);
  run.autosavePending = false; // nothing has changed since this was saved
  const talked = new Set(data.talked);
  forEachSavedNpc(overworlds, (key, npc) => {
    if (talked.has(key)) {
      npc.markTalked();
    }
  });
  return run;
}

// Puts the loot that was lying on the floor in the bag, or at the player's feet when it is full.
function claimSavedLoot(run, loot) {
  const player = run.player;
  for (const entry of loot) {
    const item = itemFromSave(entry);
    if (player.inventory.canAdd(item, 1)) {
      player.inventory.add(item, 1);
      continue;
    }
    const drop = new ItemDrop(player.pos.x, player.pos.y, item);
    drop.collectible = item instanceof Key; // gear is picked up by choice (see compare.js)
    drop.discarded = item instanceof Key; // so the next save still counts it
    run.room.items.push(drop);
  }
}

const gameSavedListeners = new Set();

// Calls listener(data) after every save that reached storage, data being what was written. Returns
// a function that stops it.
function onGameSaved(listener) {
  gameSavedListeners.add(listener);
  return () => gameSavedListeners.delete(listener);
}

// Saves the run in the one slot, over any save there, and tells the onGameSaved listeners. Returns
// false when it did not: the party is down, the run cannot be made into a save that loads (the last
// good one is left alone), or storage refused (full, or blocked by the browser).
function saveGame(storage, run) {
  if (!storage || !run || run.player.isDead()) {
    return false;
  }
  const data = runToSave(run);
  if (data === null || !validateSave(data)) {
    return false;
  }
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (error) {
    return false;
  }
  for (const listener of gameSavedListeners) {
    try {
      listener(data);
    } catch (error) {
      console.warn("A save listener failed:", error);
    }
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

// The saved game, converted and checked, or null when there is none or it cannot be loaded. Never
// throws.
function loadSave(storage) {
  if (!storage) {
    return null;
  }
  try {
    const data = migrateSave(JSON.parse(storage.getItem(SAVE_KEY)));
    return validateSave(data) ? data : null;
  } catch (error) {
    return null;
  }
}

function hasSave(storage) {
  return loadSave(storage) !== null;
}
