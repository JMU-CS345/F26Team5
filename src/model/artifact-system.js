// Artifacts: the set "Relic of the Ancient Skull", their rolls, levels and set bonuses. Model
// code: no p5 drawing calls. Load after rng.js.
//
// An artifact is plain data, { slot, level, main, subs: [{ stat, value }] }. main is the stat key
// of the slot's fixed main stat, whose value follows from the level. A loadout is what one
// character wears, { trowel, brush, lantern, skull }, each an artifact or null. Nothing here
// changes what it is given: rolling and levelling return new objects. Percent stats are in
// percentage points, so atkPercent 18 is +18%.

const ARTIFACT_SET_NAME = "Relic of the Ancient Skull";
const ARTIFACT_MAX_LEVEL = 20;
const ARTIFACT_MILESTONE = 5; // every this many levels adds or upgrades a substat
const ARTIFACT_MAX_SUBSTATS = 4;
const ARTIFACT_START_SUBSTATS = Object.freeze({ min: 2, max: 3 });

// The main stat is base + perLevel * level.
const ARTIFACT_SLOT_DEFS = Object.freeze({
  trowel: Object.freeze({ name: "Trowel", main: "atk", base: 1, perLevel: 0.2 }),
  brush: Object.freeze({ name: "Brush", main: "hp", base: 2, perLevel: 0.3 }),
  lantern: Object.freeze({ name: "Lantern", main: "defPercent", base: 10, perLevel: 2 }),
  skull: Object.freeze({ name: "Skull", main: "atkPercent", base: 8, perLevel: 1.6 })
});
const ARTIFACT_SLOTS = Object.freeze(Object.keys(ARTIFACT_SLOT_DEFS));

// What one roll of each substat can give. Flat values are small because a character has only a
// few points of HP.
const ARTIFACT_SUBSTAT_ROLLS = Object.freeze({
  atk: Object.freeze([0.3, 0.4, 0.5]),
  atkPercent: Object.freeze([3, 4, 5]),
  def: Object.freeze([0.4, 0.5, 0.6]),
  defPercent: Object.freeze([4, 5, 6]),
  hp: Object.freeze([0.4, 0.5, 0.6]),
  hpPercent: Object.freeze([3, 4, 5])
});
const ARTIFACT_SUBSTATS = Object.freeze(Object.keys(ARTIFACT_SUBSTAT_ROLLS));
const ARTIFACT_STAT_LABELS = Object.freeze({
  atk: "ATK", atkPercent: "ATK%", def: "DEF", defPercent: "DEF%", hp: "HP", hpPercent: "HP%"
});

// ARTIFACT_LEVEL_COST[level] is the gold to go from level to level + 1.
const ARTIFACT_LEVEL_COST = Object.freeze(
  Array.from({ length: ARTIFACT_MAX_LEVEL }, (_, level) => 20 + 5 * level));

const SET_TWO_ATK_PERCENT = 18;
const ECHO_PERCENT_PER_STACK = 8; // to ATK, and again to elemental and Physical damage
const ECHO_MAX_STACKS = 4;
const ECHO_FRAMES = 600;

// Two decimals, so adding rolls leaves no stray slivers.
function roundArtifactValue(value) {
  return Math.round(value * 100) / 100;
}

function getMainStatValue(artifact) {
  const def = ARTIFACT_SLOT_DEFS[artifact.slot];
  return roundArtifactValue(def.base + def.perLevel * artifact.level);
}

// A new substat that is neither the main stat nor one already there.
function rollSubstat(main, subs, rng) {
  const open = ARTIFACT_SUBSTATS.filter(
    (stat) => stat !== main && !subs.some((sub) => sub.stat === stat));
  const stat = pick(open, rng);
  return { stat, value: pick(ARTIFACT_SUBSTAT_ROLLS[stat], rng) };
}

// A new +0 artifact, for the given slot or a random one.
function rollArtifact(rng, slot = pick(ARTIFACT_SLOTS, rng)) {
  if (!Object.hasOwn(ARTIFACT_SLOT_DEFS, slot)) {
    throw new RangeError("Unknown artifact slot: " + slot);
  }
  const main = ARTIFACT_SLOT_DEFS[slot].main;
  const count = randInt(ARTIFACT_START_SUBSTATS.min, ARTIFACT_START_SUBSTATS.max, rng);
  const subs = [];
  for (let i = 0; i < count; i++) {
    subs.push(rollSubstat(main, subs, rng));
  }
  return { slot, level: 0, main, subs };
}

// The gold the next level costs, or null at the top level.
function getArtifactLevelCost(artifact) {
  return artifact.level < ARTIFACT_MAX_LEVEL ? ARTIFACT_LEVEL_COST[artifact.level] : null;
}

// The artifact one level higher, or null at the top level. Gold is not looked at; see buyLevel.
function levelUp(artifact, rng) {
  if (artifact.level >= ARTIFACT_MAX_LEVEL) {
    return null;
  }
  const level = artifact.level + 1;
  const subs = artifact.subs.map((sub) => ({ ...sub }));
  if (level % ARTIFACT_MILESTONE === 0) {
    if (subs.length < ARTIFACT_MAX_SUBSTATS) {
      subs.push(rollSubstat(artifact.main, subs, rng));
    } else {
      const sub = pick(subs, rng);
      sub.value = roundArtifactValue(sub.value + pick(ARTIFACT_SUBSTAT_ROLLS[sub.stat], rng));
    }
  }
  return { slot: artifact.slot, level, main: artifact.main, subs };
}

// One level paid for out of gold: { artifact, cost }, or null at the top level or when gold is
// short. The caller takes cost out of the player's gold.
function buyLevel(artifact, gold, rng) {
  const cost = getArtifactLevelCost(artifact);
  if (cost === null || !(gold >= cost)) {
    return null;
  }
  return { artifact: levelUp(artifact, rng), cost };
}

function createLoadout() {
  return Object.fromEntries(ARTIFACT_SLOTS.map((slot) => [slot, null]));
}

// { loadout, replaced }: the artifact worn in its own slot, and what was there before (or null).
function equipArtifact(loadout, artifact) {
  if (!Object.hasOwn(ARTIFACT_SLOT_DEFS, artifact.slot)) {
    throw new RangeError("Unknown artifact slot: " + artifact.slot);
  }
  return {
    loadout: { ...loadout, [artifact.slot]: artifact },
    replaced: loadout[artifact.slot]
  };
}

// { loadout, removed }: the slot emptied, and what was in it (or null).
function unequipArtifact(loadout, slot) {
  if (!Object.hasOwn(ARTIFACT_SLOT_DEFS, slot)) {
    throw new RangeError("Unknown artifact slot: " + slot);
  }
  return { loadout: { ...loadout, [slot]: null }, removed: loadout[slot] };
}

// What the pieces worn give by themselves, before any stacks.
function getSetBonus(loadout) {
  const pieces = ARTIFACT_SLOTS.filter((slot) => loadout[slot]).length;
  return {
    pieces,
    atkPercent: pieces >= 2 ? SET_TWO_ATK_PERCENT : 0,
    damagePercent: 0, // to elemental and Physical damage
    ancestralEcho: pieces >= 4
  };
}

// Ancestral Echo stacks belong to one character. They share one timer, which every gain restarts.
function createEchoStacks() {
  return { count: 0, frames: 0 };
}

// Call once for each reaction or kill. Without the four pieces nothing is gained.
function addEchoStack(stacks, loadout) {
  if (!getSetBonus(loadout).ancestralEcho) {
    return createEchoStacks();
  }
  return { count: Math.min(ECHO_MAX_STACKS, stacks.count + 1), frames: ECHO_FRAMES };
}

// The stacks one frame later.
function tickEchoStacks(stacks) {
  return stacks.frames > 1
    ? { count: stacks.count, frames: stacks.frames - 1 }
    : createEchoStacks();
}

// The set bonus with the stacks added. Stacks count for nothing once a piece has been taken off.
function applyStacks(bonus, stacks) {
  if (!bonus.ancestralEcho || !stacks) {
    return { ...bonus };
  }
  const extra = stacks.count * ECHO_PERCENT_PER_STACK;
  return {
    ...bonus,
    atkPercent: bonus.atkPercent + extra,
    damagePercent: bonus.damagePercent + extra
  };
}

// What to multiply elemental and Physical damage by.
function getDamageMultiplier(loadout, stacks = null) {
  return 1 + applyStacks(getSetBonus(loadout), stacks).damagePercent / 100;
}

// The stats of a character with base { hp, atk, def, ... } wearing the loadout. Every percentage
// is of the base stat, and they add together before flat values go on. Other fields of base, like
// speed, are passed through.
function computeStats(base, loadout, stacks = null) {
  const totals = Object.fromEntries(ARTIFACT_SUBSTATS.map((stat) => [stat, 0]));
  for (const slot of ARTIFACT_SLOTS) {
    const artifact = loadout[slot];
    if (!artifact) {
      continue;
    }
    totals[artifact.main] += getMainStatValue(artifact);
    for (const sub of artifact.subs) {
      totals[sub.stat] += sub.value;
    }
  }
  totals.atkPercent += applyStacks(getSetBonus(loadout), stacks).atkPercent;
  const result = { ...base };
  for (const stat of ["hp", "atk", "def"]) {
    result[stat] = roundArtifactValue(
      base[stat] * (1 + totals[stat + "Percent"] / 100) + totals[stat]);
  }
  return result;
}

// The plain object a save keeps for an artifact.
function artifactToSave(artifact) {
  const { slot, level, main, subs } = artifact;
  return { kind: "artifact", slot, level, main, subs: subs.map((sub) => ({ ...sub })) };
}

// The artifact a saved object stands for, or null when it is not one this game could have made.
// Never throws.
function artifactFromSave(entry) {
  if (entry === null || typeof entry !== "object" || entry.kind !== "artifact"
      || !Object.hasOwn(ARTIFACT_SLOT_DEFS, entry.slot)
      || entry.main !== ARTIFACT_SLOT_DEFS[entry.slot].main
      || !Number.isInteger(entry.level) || entry.level < 0 || entry.level > ARTIFACT_MAX_LEVEL
      || !Array.isArray(entry.subs)) {
    return null;
  }
  const gained = Math.floor(entry.level / ARTIFACT_MILESTONE);
  const fewest = Math.min(ARTIFACT_MAX_SUBSTATS, ARTIFACT_START_SUBSTATS.min + gained);
  const most = Math.min(ARTIFACT_MAX_SUBSTATS, ARTIFACT_START_SUBSTATS.max + gained);
  if (entry.subs.length < fewest || entry.subs.length > most) {
    return null;
  }
  const seen = new Set([entry.main]);
  const subs = [];
  for (const sub of entry.subs) {
    if (sub === null || typeof sub !== "object" || !ARTIFACT_SUBSTATS.includes(sub.stat)
        || seen.has(sub.stat) || !Number.isFinite(sub.value) || sub.value <= 0) {
      return null;
    }
    seen.add(sub.stat);
    subs.push({ stat: sub.stat, value: sub.value });
  }
  return { slot: entry.slot, level: entry.level, main: entry.main, subs };
}

function loadoutToSave(loadout) {
  return Object.fromEntries(ARTIFACT_SLOTS.map(
    (slot) => [slot, loadout[slot] ? artifactToSave(loadout[slot]) : null]));
}

// The loadout a save holds, or null when any of it is bad. A missing slot is bad; an empty one is
// saved as null. Never throws.
function loadoutFromSave(data) {
  if (data === null || typeof data !== "object") {
    return null;
  }
  const loadout = createLoadout();
  for (const slot of ARTIFACT_SLOTS) {
    if (data[slot] === null) {
      continue;
    }
    const artifact = artifactFromSave(data[slot]);
    if (artifact === null || artifact.slot !== slot) {
      return null;
    }
    loadout[slot] = artifact;
  }
  return loadout;
}
