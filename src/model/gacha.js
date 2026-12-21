// The wish system: Star Shards are spent on wishes that give characters, legendary weapons, rolled
// weapons and gold. Model code: no p5 drawing calls. Load after party-manager.js, weapon-gen.js,
// legendaries.js and money.js (it uses CHARACTER_DEFS, LEGENDARIES, makeGeneratedWeapon and Gold),
// and before run.js and save-game.js.
//
// Star Shards are EARNED IN THE GAME ONLY (first boss kills, hidden chests, shrines, towers,
// finishing a region's map and some cutscenes). There is no way to buy them. Every pull is made
// from a seeded rng (createRng), so the same seed and state give the same wishes.
//
// The gacha state kept in a save (plain data, see createGachaState):
//   shards         Star Shards in hand
//   pity           wishes since the last 5-star (0 to 79)
//   pity4          wishes since the last 4-star or better (0 to 9)
//   totalPulls     every wish ever made
//   constellations { characterId: 1 to 6 }, a count of duplicate copies of a character
//   found          { legendaryId: 1 }, the legendary weapons already handed out
//   log            the last WISH_LOG_MAX wishes, newest last: { n, stars, kind, id, name, dup }

const WISH_COST = 160; // Star Shards per wish
const WISH_PITY_HARD = 80; // the 80th wish since the last 5-star is always a 5-star
const WISH_PITY_SOFT = 66; // from this wish on, the 5-star chance climbs
const WISH_FOUR_STAR_PITY = 10; // every 10th wish is at least a 4-star
const WISH_LOG_MAX = 50;
const WISH_MAX_CONSTELLATION = 6;
const WISH_DUPLICATE_REFUND = 80; // Star Shards back for a duplicate that cannot add a constellation
const WISH_GOLD_PRIZE = 60; // what a 3-star is
const WISH_MAX_SHARDS = 999999;

// The base chance of each tier on a wish with no pity. These are the numbers the rates screen shows.
const WISH_RATES = Object.freeze({ 5: 0.006, 4: 0.051, 3: 0.943 });
const WISH_STAR_NAMES = Object.freeze({ 5: "Legendary", 4: "Rare", 3: "Common" });

// How many Star Shards each way of earning gives.
const SHARD_REWARDS = Object.freeze({
  boss: 160, // the first kill of a region's dungeon boss
  chest: 40, // a hidden chest
  firstChest: 80, // extra, for the first hidden chest of a region
  shrine: 20, // finding a waypoint shrine
  tower: 30, // climbing a viewpoint tower
  regionComplete: 160 // every landmark of a region found
});

// Banners. fiveStar lists what a 5-star can be, each equally likely.
function makeStandardBanner() {
  const characters = CHARACTER_DEFS.filter((def) => def.wishable !== false)
    .map((def) => ({ kind: "character", id: def.id, name: def.name }));
  const weapons = LEGENDARIES.map((l) => ({ kind: "legendary", id: l.id, name: l.name }));
  return Object.freeze({
    id: "starlit-standard",
    name: "Starlit Standard Wish",
    fiveStar: Object.freeze([...characters, ...weapons]),
    fourStar: "A rare or epic weapon, rolled new",
    threeStar: WISH_GOLD_PRIZE + " gold"
  });
}

const WISH_BANNERS = Object.freeze([makeStandardBanner()]);

function createGachaState() {
  return {
    shards: 0, pity: 0, pity4: 0, totalPulls: 0, constellations: {}, found: {}, log: []
  };
}

// A copy that shares nothing with the original.
function copyGachaState(state) {
  return {
    shards: state.shards,
    pity: state.pity,
    pity4: state.pity4,
    totalPulls: state.totalPulls,
    constellations: { ...state.constellations },
    found: { ...state.found },
    log: state.log.map((entry) => ({ ...entry }))
  };
}

// Adds Star Shards (whole, positive), up to the cap. Returns how many were added.
function grantShards(state, amount) {
  if (!Number.isInteger(amount) || amount <= 0) {
    return 0;
  }
  const added = Math.min(amount, WISH_MAX_SHARDS - state.shards);
  state.shards += added;
  return added;
}

// The chance of a 5-star on the next wish, given how many wishes have passed since the last one.
// The base rate until the soft pity, then a straight climb to 1 on the 80th wish.
function fiveStarChance(pity) {
  const number = pity + 1; // the wish about to be made
  if (number >= WISH_PITY_HARD) {
    return 1;
  }
  if (number < WISH_PITY_SOFT) {
    return WISH_RATES[5];
  }
  const steps = WISH_PITY_HARD - (WISH_PITY_SOFT - 1);
  return WISH_RATES[5] + (1 - WISH_RATES[5]) * (number - (WISH_PITY_SOFT - 1)) / steps;
}

// Wishes left before a 5-star is certain.
function winsToGuarantee(state) {
  return WISH_PITY_HARD - state.pity;
}

function wishOwnsCharacter(run, id) {
  if (run && Array.isArray(run.ownedCharacters)) {
    return run.ownedCharacters.includes(id);
  }
  // Until the roster can hold more than the starting party, everyone in CHARACTER_DEFS is owned.
  return true;
}

// Adds a character to the roster when the run keeps one (ownedCharacters); does nothing safely when
// it does not. Returns true when it added one.
function wishGrantCharacter(run, id) {
  if (run && Array.isArray(run.ownedCharacters) && !run.ownedCharacters.includes(id)) {
    run.ownedCharacters.push(id);
    return true;
  }
  return false;
}

// The 5-star reward at index of the banner's list, with duplicates turned into a constellation or
// a refund. Changes state.
function settleFiveStar(state, entry, owned) {
  if (entry.kind === "character") {
    if (!owned) {
      return { kind: "character", id: entry.id, name: entry.name, dup: false, grant: true };
    }
    const count = state.constellations[entry.id] || 0;
    if (count < WISH_MAX_CONSTELLATION) {
      state.constellations[entry.id] = count + 1;
      return { kind: "character", id: entry.id, name: entry.name, dup: true, constellation: count + 1 };
    }
    grantShards(state, WISH_DUPLICATE_REFUND);
    return { kind: "character", id: entry.id, name: entry.name, dup: true, refund: WISH_DUPLICATE_REFUND };
  }
  if ((state.found[entry.id] || 0) === 0) {
    state.found[entry.id] = 1;
    return { kind: "legendary", id: entry.id, name: entry.name, dup: false, item: createLegendary(entry.id) };
  }
  grantShards(state, WISH_DUPLICATE_REFUND);
  return { kind: "legendary", id: entry.id, name: entry.name, dup: true, refund: WISH_DUPLICATE_REFUND };
}

// One wish. rng is a function giving 0 <= n < 1 (createRng). owns(characterId) says whether the
// player has that character already (default: wishOwnsCharacter with no run, so everyone is owned).
// Returns null (and changes nothing) when there are too few Star Shards, else the result:
//   { n, stars, kind, id, name, dup, constellation?, refund?, item?, gold?, grant? }
// kind is "character", "legendary", "weapon" or "gold". The state's shards, pity, counts and log
// are updated.
function wishPull(rng, state, banner = WISH_BANNERS[0], owns = null) {
  if (state.shards < WISH_COST) {
    return null;
  }
  state.shards -= WISH_COST;
  const chance5 = fiveStarChance(state.pity);
  const roll = rng();
  let stars = 3;
  if (roll < chance5) {
    stars = 5;
  } else if (state.pity4 + 1 >= WISH_FOUR_STAR_PITY || roll < chance5 + WISH_RATES[4]) {
    stars = 4;
  }
  state.totalPulls += 1;
  state.pity = stars === 5 ? 0 : state.pity + 1;
  state.pity4 = stars >= 4 ? 0 : state.pity4 + 1;

  let reward;
  if (stars === 5) {
    const entry = banner.fiveStar[Math.floor(rng() * banner.fiveStar.length)];
    const has = entry.kind === "character" && (owns ? owns(entry.id) : wishOwnsCharacter(null, entry.id));
    reward = settleFiveStar(state, entry, has);
  } else if (stars === 4) {
    const rarityId = rng() < 0.75 ? "rare" : "epic";
    const rarity = RARITIES.find((r) => r.id === rarityId);
    const base = WEAPON_BASES[Math.floor(rng() * WEAPON_BASES.length)];
    const item = makeGeneratedWeapon(rng, base, rarity);
    reward = { kind: "weapon", id: item.baseId, name: item.name, dup: false, item };
  } else {
    reward = { kind: "gold", id: "gold", name: WISH_GOLD_PRIZE + " Gold", dup: false, gold: WISH_GOLD_PRIZE };
  }
  const result = { n: state.totalPulls, stars, ...reward };
  state.log.push({
    n: result.n, stars, kind: result.kind, id: result.id, name: result.name, dup: result.dup
  });
  if (state.log.length > WISH_LOG_MAX) {
    state.log.splice(0, state.log.length - WISH_LOG_MAX);
  }
  return result;
}

// Ten wishes, all or none: null when there are fewer than ten wishes' worth of Star Shards.
function wishTenPull(rng, state, banner = WISH_BANNERS[0], owns = null) {
  if (state.shards < WISH_COST * 10) {
    return null;
  }
  const results = [];
  for (let i = 0; i < 10; i++) {
    results.push(wishPull(rng, state, banner, owns));
  }
  return results;
}

// Hands a result's prize to the run: gold and weapons into the bag (a weapon at the player's feet
// when the bag is full) and a new character onto the roster, when the run keeps one. Returns
// "bag", "floor", "roster" or "none".
function deliverWish(run, result) {
  const player = run.player;
  if (result.kind === "gold") {
    player.inventory.add(new Gold(), result.gold);
    return "bag";
  }
  if (result.kind === "character") {
    return result.grant && wishGrantCharacter(run, result.id) ? "roster" : "none";
  }
  const item = result.item;
  if (!item) {
    return "none";
  }
  if (player.inventory.canAdd(item, 1)) {
    player.inventory.add(item, 1);
    return "bag";
  }
  const drop = new ItemDrop(player.pos.x, player.pos.y, item);
  run.room.items.push(drop);
  return "floor";
}

// The lines the rates screen shows: tier, chance (as a percent with 1 or 2 decimals), and a note.
function getWishRateLines() {
  return [5, 4, 3].map((stars) => ({
    stars,
    label: WISH_STAR_NAMES[stars],
    percent: (WISH_RATES[stars] * 100).toFixed(stars === 5 ? 2 : 1) + "%"
  }));
}

// True when state is a well-formed gacha state, for validating a save.
function isValidGachaState(state) {
  const whole = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  if (state === null || typeof state !== "object" || Array.isArray(state)) {
    return false;
  }
  if (!whole(state.shards, WISH_MAX_SHARDS) || !whole(state.pity, WISH_PITY_HARD - 1)
      || !whole(state.pity4, WISH_FOUR_STAR_PITY - 1) || !whole(state.totalPulls, 1e9)) {
    return false;
  }
  const plain = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  if (!plain(state.constellations) || !plain(state.found) || !Array.isArray(state.log)) {
    return false;
  }
  const knownCharacter = (id) => CHARACTER_DEFS.some((def) => def.id === id);
  if (!Object.entries(state.constellations).every(
    ([id, count]) => knownCharacter(id) && Number.isInteger(count) && count >= 1
      && count <= WISH_MAX_CONSTELLATION)) {
    return false;
  }
  if (!Object.entries(state.found).every(
    ([id, count]) => LEGENDARIES.some((l) => l.id === id) && count === 1)) {
    return false;
  }
  return state.log.length <= WISH_LOG_MAX && state.log.every((e) => plain(e)
    && whole(e.n, 1e9) && [3, 4, 5].includes(e.stars)
    && ["character", "legendary", "weapon", "gold"].includes(e.kind)
    && typeof e.id === "string" && typeof e.name === "string" && typeof e.dup === "boolean");
}
