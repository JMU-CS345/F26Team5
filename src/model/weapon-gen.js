// Random weapons: the bases, the rarity tiers, the affixes and generateWeapon. Model code: no p5
// drawing calls. Load after rng.js, items.js and weapons.js.

// Every base. Each stat is a [lowest, highest] range that a new weapon rolls inside.
//   melee   damage, recover (frames after a swing), reach (pixels), thickness (pixels)
//   ranged  damage, cooldown (frames), projectileSpeed (pixels per frame), range (pixels)
// A ranged base's `look` is the element whose art and charge it uses when no affix gives one.
// Special melee bases retain a handmade attack, while still rolling compatible affixes.
const WEAPON_BASES = Object.freeze([
  { id: "dagger", name: "Dagger", kind: "melee",
    damage: [1.6, 2.4], recover: [8, 12], reach: [16, 20], thickness: [20, 24] },
  { id: "sword", name: "Sword", kind: "melee",
    damage: [3, 3.8], recover: [14, 18], reach: [22, 26], thickness: [26, 30] },
  { id: "spear", name: "Spear", kind: "melee",
    damage: [2.6, 3.4], recover: [16, 20], reach: [32, 38], thickness: [14, 18] },
  { id: "axe", name: "Axe", kind: "melee",
    damage: [4.2, 5.2], recover: [22, 28], reach: [20, 24], thickness: [32, 38] },
  { id: "hammer", name: "Hammer", kind: "melee",
    damage: [5.2, 6.4], recover: [28, 34], reach: [18, 22], thickness: [34, 40] },
  { id: "wand", name: "Wand", kind: "ranged", look: "Electric",
    damage: [1.2, 1.6], cooldown: [20, 26], projectileSpeed: [6, 7], range: [200, 260] },
  { id: "staff", name: "Staff", kind: "ranged", look: "Fire",
    damage: [2.4, 3], cooldown: [36, 42], projectileSpeed: [4, 5], range: [260, 320] },
  { id: "tome", name: "Tome", kind: "ranged", look: "Electric",
    damage: [2, 2.6], cooldown: [30, 36], projectileSpeed: [4, 5], range: [220, 280] },
  { id: "orb", name: "Orb", kind: "ranged", look: "Ice",
    damage: [3, 3.8], cooldown: [42, 50], projectileSpeed: [3, 4], range: [180, 240] },
  { id: "scepter", name: "Scepter", kind: "ranged", look: "Ice",
    damage: [1.6, 2], cooldown: [26, 32], projectileSpeed: [5, 6], range: [300, 360] },
  { id: "ice-spike", name: "Ice Spike", kind: "melee", specialWeapon: "IceSpike", element: "Ice",
    damage: [3, 3], recover: [16, 16], reach: [40, 40], thickness: [24, 24] },
  { id: "burn-ball", name: "Burn Ball", kind: "melee", specialWeapon: "BurnBall", element: "Fire",
    damage: [3, 3], recover: [60, 60], reach: [12, 12], thickness: [24, 24] },
  { id: "brainstorm-fist", name: "Brainstorm Fist", kind: "melee",
    specialWeapon: "BrainstormFist", element: "Electric",
    damage: [1, 1], recover: [0, 0], reach: [18, 18], thickness: [18, 18] }
]);

const WEAPON_BASE_STATS = Object.freeze({
  melee: Object.freeze(["damage", "recover", "reach", "thickness"]),
  ranged: Object.freeze(["damage", "cooldown", "projectileSpeed", "range"])
});

// The art (a WEAPON_ART key) and charge effect a ranged weapon gets for each element.
const RANGED_LOOKS = Object.freeze({
  Fire: Object.freeze({ art: "fireballer", effect: "power" }),
  Ice: Object.freeze({ art: "freezer", effect: "pierce" }),
  Electric: Object.freeze({ art: "dreamcatcher", effect: "seek" }),
  Water: Object.freeze({ art: "freezer", effect: "pierce" }),
  Wind: Object.freeze({ art: "dreamcatcher", effect: "seek" }),
  Earth: Object.freeze({ art: "fireballer", effect: "power" })
});

// What is wrong with one row of the base table, as a list of messages. An empty list is a good row.
function validateWeaponBase(base) {
  const problems = [];
  for (const key of ["id", "name"]) {
    if (typeof base[key] !== "string" || base[key] === "") {
      problems.push("missing " + key);
    }
  }
  const stats = WEAPON_BASE_STATS[base.kind];
  if (stats === undefined) {
    problems.push(base.id + ": kind must be melee or ranged");
    return problems;
  }
  if (base.kind === "ranged" && RANGED_LOOKS[base.look] === undefined) {
    problems.push(base.id + ": look must be an element");
  }
  if (base.specialWeapon !== undefined
      && (base.kind !== "melee" || !Object.hasOwn(WEAPON_DEFS, base.specialWeapon))) {
    problems.push(base.id + ": specialWeapon must name a handmade melee weapon");
  }
  if (base.specialWeapon !== undefined && !["Fire", "Ice", "Electric"].includes(base.element)) {
    problems.push(base.id + ": special weapons need a native element");
  }
  for (const stat of stats) {
    const range = base[stat];
    const minimum = stat === "recover" ? 0 : Number.MIN_VALUE;
    if (!Array.isArray(range) || range.length !== 2
        || !Number.isFinite(range[0]) || range[0] < minimum
        || !Number.isFinite(range[1]) || range[1] < range[0]) {
      problems.push(base.id + ": " + stat + " must be a valid [low, high] range");
    }
  }
  return problems;
}

// Rarity tiers, worst first. `weight` is how common a tier is at depth 1 from a chest, `affixes`
// how many ordinary affixes it rolls and `uniques` how many unique ones. color is [r, g, b].
const RARITIES = Object.freeze([
  { id: "common", color: [200, 200, 200], weight: 60, affixes: 0, uniques: 0 },
  { id: "uncommon", color: [90, 210, 90], weight: 25, affixes: 1, uniques: 0 },
  { id: "rare", color: [80, 140, 255], weight: 10, affixes: 2, uniques: 0 },
  { id: "epic", color: [180, 90, 230], weight: 4, affixes: 3, uniques: 0 },
  { id: "legendary", color: [255, 160, 30], weight: 1, affixes: 2, uniques: 1 }
]);

// `luck` is added to the depth, and tiers below `floor` (an index in RARITIES) never drop.
const LOOT_SOURCES = Object.freeze({
  chest: { luck: 0, floor: 0 },
  elite: { luck: 2, floor: 1 },
  boss: { luck: 4, floor: 2 }
});

// Each point of luck raises a tier's weight by this fraction, times the tier's index.
const RARITY_LUCK_BONUS = 0.15;

function adjustMeleeTiming(weapon, factor) {
  if (weapon.swing !== null) {
    if (weapon.repeatWhileHeld) {
      const activeFrames = Math.max(1, Math.round(weapon.swing.reaches.length * factor));
      const reach = Math.max(...weapon.swing.reaches);
      weapon.swing.reaches = Array(activeFrames).fill(reach);
    } else {
      weapon.swing.recover = Math.round(weapon.swing.recover * factor);
    }
  }
  if (weapon.chargeAttack !== null) {
    weapon.chargeAttack.chargeFrames = Math.max(
      1, Math.round(weapon.chargeAttack.chargeFrames * factor)
    );
    if (weapon.chargeAttack.recover !== undefined) {
      weapon.chargeAttack.recover = Math.round(weapon.chargeAttack.recover * factor);
    }
    if (weapon.chargeAttack.cooldown !== undefined) {
      weapon.chargeAttack.cooldown = Math.max(1, Math.round(weapon.chargeAttack.cooldown * factor));
    }
  }
}

// How likely each tier is, in the order of RARITIES. depth starts at 1. floor is the id of the
// worst tier allowed, on top of the source's own floor.
function getRarityWeights(depth, source, floor = "common") {
  const from = LOOT_SOURCES[source];
  if (from === undefined) {
    throw new RangeError("unknown loot source: " + source);
  }
  const luck = depth - 1 + from.luck;
  const lowest = Math.max(from.floor, RARITIES.findIndex((r) => r.id === floor));
  return RARITIES.map((rarity, i) => {
    if (i < lowest) {
      return 0;
    }
    return rarity.weight * (1 + RARITY_LUCK_BONUS * luck * i);
  });
}

function rollRarity(rng, { depth = 1, source = "chest", floor = "common" } = {}) {
  return weightedPick(RARITIES, getRarityWeights(depth, source, floor), rng);
}

// Affixes. `name` goes before the base name (a prefix) or after it (a suffix). A weapon gets at
// most one affix of each `group`, so one element and one suffix. `kind` limits an affix to melee
// or ranged weapons. apply changes the new weapon's stats.
const AFFIXES = Object.freeze([
  { name: "Swift", group: "swift", apply: (w) => {
    if (w instanceof MeleeWeapon) {
      adjustMeleeTiming(w, 0.7);
    } else {
      w.cooldown = Math.round(w.cooldown * 0.75);
    }
  } },
  { name: "Heavy", group: "heavy", apply: (w) => {
    w.damage *= 1.4;
    if (w instanceof MeleeWeapon) {
      adjustMeleeTiming(w, 1.2);
    } else {
      w.cooldown = Math.round(w.cooldown * 1.2);
    }
  } },
  { name: "Keen", group: "keen", apply: (w) => {
    w.damage *= 1.2;
  } },
  { name: "Blazing", group: "element", element: "Fire" },
  { name: "Frozen", group: "element", element: "Ice" },
  { name: "Shocking", group: "element", element: "Electric" },
  // The player heals this fraction of the damage the weapon deals (see Run.recordHit).
  { name: "Vampiric", group: "vampiric", apply: (w) => {
    w.lifeSteal = 0.1;
  } },
  { name: "of Reach", group: "suffix", suffix: true, apply: (w) => {
    if (w instanceof MeleeWeapon) {
      if (w.swing !== null) {
        w.swing.reaches = w.swing.reaches.map((reach) => Math.round(reach * 1.3));
      }
      if (w.ram !== null) {
        w.ram.reach = Math.round(w.ram.reach * 1.3);
      }
      if (w.spin !== null) {
        w.spin.reaches = w.spin.reaches.map((reach) => Math.round(reach * 1.3));
      }
      if (w.chargeAttack !== null && w.chargeAttack.reach !== undefined) {
        w.chargeAttack.reach = Math.round(w.chargeAttack.reach * 1.3);
      }
    } else {
      w.range = Math.round(w.range * 1.3);
    }
  } },
  { name: "of the Volley", group: "suffix", suffix: true, kind: "ranged", apply: (w) => {
    w.count += 2;
    w.spread = 0.5;
  } },
  { name: "of Piercing", group: "suffix", suffix: true, kind: "ranged", apply: (w) => {
    w.pierce += 2;
  } },
  { name: "of Splitting", group: "suffix", suffix: true, kind: "ranged", apply: (w) => {
    w.count += 1;
    w.spread = 1;
  } }
]);

// Legendaries get one of these on top. They lead the name.
const UNIQUE_AFFIXES = Object.freeze([
  { name: "Ancient", apply: (w) => {
    w.damage *= 1.6;
  } },
  { name: "Starforged", apply: (w) => {
    w.damage *= 1.3;
    if (w instanceof MeleeWeapon) {
      adjustMeleeTiming(w, 0.8);
    } else {
      w.cooldown = Math.round(w.cooldown * 0.8);
    }
  } }
]);

// The affixes for a new weapon: the rarity's unique ones first, then ordinary ones in table
// order, which is also the order they appear in the name.
function rollAffixes(rng, base, rarity) {
  const chosen = [];
  let pool = AFFIXES.filter((a) => a.kind === undefined || a.kind === base.kind);
  if (base.specialWeapon) {
    pool = pool.filter((a) => a.group !== "element");
  }
  for (let i = 0; i < rarity.affixes; i++) {
    const affix = pick(pool, rng);
    chosen.push(affix);
    pool = pool.filter((a) => a.group !== affix.group);
  }
  chosen.sort((a, b) => AFFIXES.indexOf(a) - AFFIXES.indexOf(b));
  return shuffled(UNIQUE_AFFIXES, rng).slice(0, rarity.uniques).concat(chosen);
}

// "Blazing Spear of Reach": prefixes, the base name, then the suffix.
function buildWeaponName(base, affixes) {
  const prefixes = affixes.filter((a) => !a.suffix).map((a) => a.name);
  const suffixes = affixes.filter((a) => a.suffix).map((a) => a.name);
  return [...prefixes, base.name, ...suffixes].join(" ");
}

// One number from each of the base's ranges. Damage keeps one decimal, the rest are whole.
function rollBaseStats(rng, base) {
  const stats = {};
  for (const stat of WEAPON_BASE_STATS[base.kind]) {
    const [low, high] = base[stat];
    if (stat === "damage") {
      stats[stat] = randInt(Math.round(low * 10), Math.round(high * 10), rng) / 10;
    } else {
      stats[stat] = randInt(low, high, rng);
    }
  }
  return stats;
}

// The default sword's swing, spin and ram, resized to this weapon's reach and thickness. These are
// new objects, so affixes can change them.
function makeMeleeMoves(stats) {
  const scale = stats.reach / Math.max(...SWORD_SWING.reaches);
  const resize = (reach) => Math.round(reach * scale);
  return {
    swing: {
      ...SWORD_SWING,
      reaches: SWORD_SWING.reaches.map(resize),
      recover: stats.recover,
      thickness: stats.thickness
    },
    spin: { ...SWORD_SPIN, reaches: SWORD_SPIN.reaches.map(resize), thickness: stats.thickness },
    ram: { ...SWORD_RAM, reach: resize(SWORD_RAM.reach) }
  };
}

function makeSpecialMeleeWeapon(base, stats, options) {
  const template = createWeapon(base.specialWeapon);
  const reachScale = stats.reach / base.reach[0];
  const thicknessScale = stats.thickness / base.thickness[0];
  const scaleReach = (reach) => Math.round(reach * reachScale);
  const scaleThickness = (thickness) => Math.round(thickness * thicknessScale);
  const swing = template.swing === null ? null : {
    ...template.swing,
    reaches: template.swing.reaches.map(scaleReach),
    recover: stats.recover,
    thickness: stats.thickness
  };
  const spin = template.spin === null ? null : {
    ...template.spin,
    reaches: template.spin.reaches.map(scaleReach),
    thickness: scaleThickness(template.spin.thickness)
  };
  const ram = template.ram === null ? null : {
    ...template.ram,
    reach: scaleReach(template.ram.reach),
    thickness: scaleThickness(template.ram.thickness)
  };
  const chargeAttack = template.chargeAttack === null ? null : {
    ...template.chargeAttack,
    reach: template.chargeAttack.reach === undefined
      ? undefined
      : scaleReach(template.chargeAttack.reach),
    thickness: template.chargeAttack.thickness === undefined
      ? undefined
      : scaleThickness(template.chargeAttack.thickness)
  };
  if (chargeAttack !== null && chargeAttack.kind === "fireDash") {
    chargeAttack.cooldown = stats.recover;
  }
  return new MeleeWeapon({
    ...options,
    description: template.description,
    art: template.art,
    swing,
    spin,
    ram,
    chargeAttack,
    repeatWhileHeld: template.repeatWhileHeld
  });
}

// A weapon of this base and rarity, with its stats and affixes rolled.
function makeGeneratedWeapon(rng, base, rarity) {
  const stats = rollBaseStats(rng, base);
  const affixes = rollAffixes(rng, base, rarity);
  return buildGeneratedWeapon(base, rarity, stats, affixes);
}

// The weapon that rolled these stats and affixes, built again with no rolling. A saved game keeps
// only the rolls (see save-game.js) and makes the weapon over with this.
function buildGeneratedWeapon(base, rarity, stats, affixes) {
  const elemental = base.specialWeapon ? undefined : affixes.find((a) => a.element !== undefined);
  let element = base.specialWeapon ? base.element : null;
  if (elemental !== undefined) {
    element = elemental.element;
  }
  const options = {
    id: "generated-" + base.id,
    name: buildWeaponName(base, affixes),
    damage: stats.damage,
    element
  };
  let weapon;
  if (base.specialWeapon) {
    weapon = makeSpecialMeleeWeapon(base, stats, options);
  } else if (base.kind === "melee") {
    weapon = new MeleeWeapon({ ...options, art: "defaultSword", ...makeMeleeMoves(stats) });
  } else {
    const look = RANGED_LOOKS[element || base.look];
    weapon = new ProjectileWeapon({
      ...options,
      art: look.art,
      projectileSpeed: stats.projectileSpeed,
      cooldown: stats.cooldown,
      range: stats.range,
      charge: { ...WEAPON_DEFS.Fireballer.options.charge, effect: look.effect }
    });
  }
  for (const affix of affixes) {
    if (affix.apply !== undefined) {
      affix.apply(weapon);
    }
  }
  weapon.baseId = base.id;
  weapon.baseStats = stats; // as rolled, before affixes
  weapon.rarity = rarity.id;
  weapon.affixes = affixes.map((a) => a.name);
  return weapon;
}

// A random weapon for a chest or a drop. The same rng seed, depth, source and floor give the same
// weapon (apart from its instanceId, which is always new). A legendary roll gives one of the
// handmade ones (legendaries.js).
function generateWeapon(rng, { depth = 1, source = "chest", floor = "common" } = {}) {
  const rarity = rollRarity(rng, { depth, source, floor });
  if (rarity.id === "legendary") {
    return createLegendary(pick(LEGENDARIES, rng).id);
  }
  return makeGeneratedWeapon(rng, pick(WEAPON_BASES, rng), rarity);
}
