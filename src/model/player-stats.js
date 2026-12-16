// Player stats model. No p5 drawing calls, so Jasmine can test it without a canvas.
// Load this before player.js in index.html.

// Which stat scales damage for each element.
const ELEMENT_STAT = Object.freeze({
  Fire: "resolve",
  Ice: "constitution",
  Electric: "intelligence"
});

// A damage stat of 1 means no bonus. Each extra point adds this fraction of base damage.
const DAMAGE_PER_STAT_POINT = 0.15;

// Starting values shared by every class.
const BASE_STATS = Object.freeze({
  health: 8,
  speed: 2, // pixels per frame at 60 fps
  resolve: 1,
  constitution: 1,
  intelligence: 1
});

// Each class changes a few stats from the base. Numbers are first-pass tuning.
const CLASS_STAT_BONUSES = Object.freeze({
  Fire: { resolve: 2 },
  Ice: { constitution: 2 },
  Electric: { intelligence: 2 }
});

// Returns a fresh stats object for a class (or the plain base when class is null).
function getStatsForClass(mageClass) {
  const stats = { ...BASE_STATS };
  const bonuses = CLASS_STAT_BONUSES[mageClass] || {};
  for (const key of Object.keys(bonuses)) {
    stats[key] += bonuses[key];
  }
  return stats;
}

// The stat blurb on a class card.
function getClassStatLine(mageClass) {
  const stats = getStatsForClass(mageClass);
  return "HP " + stats.health + "  SPD " + stats.speed + "  RES " + stats.resolve
    + "  CON " + stats.constitution + "  INT " + stats.intelligence;
}

// Damage for an attack of a given element, scaled by the matching stat.
// Unknown elements (or null) are not scaled.
function scaleDamage(baseDamage, element, stats) {
  const key = ELEMENT_STAT[element];
  if (!key) {
    return baseDamage;
  }
  return baseDamage * (1 + (stats[key] - 1) * DAMAGE_PER_STAT_POINT);
}

// The stats with the bonuses of the given armor added on. Each piece may carry statBonuses, like
// { resolve: 1 }. Returns a new object and leaves stats alone. A bonus to a stat that does not
// exist is skipped (the item catalog spec checks every piece for that).
function applyStatBonuses(stats, armorPieces) {
  const result = { ...stats };
  for (const piece of armorPieces) {
    for (const [statName, amount] of Object.entries(piece.statBonuses || {})) {
      if (statName in result) {
        result[statName] += amount;
      }
    }
  }
  return result;
}

// How much one level bought in each stat adds (see Profile.statLevels). Speed goes up in small
// steps because it is pixels per frame: 0.1 of it is about 5 percent faster walking.
const STAT_LEVEL_BONUS = Object.freeze({
  health: 1,
  speed: 0.1,
  resolve: 1,
  constitution: 1,
  intelligence: 1
});

// The most levels that can be bought in each stat (see Trainer). Speed stops sooner because it is
// pixels per frame: 5 levels is +0.5, a quarter faster.
const STAT_LEVEL_CAP = Object.freeze({
  health: 10,
  speed: 5,
  resolve: 10,
  constitution: 10,
  intelligence: 10
});

// The stats with the levels bought added on: each stat plus its level times STAT_LEVEL_BONUS.
// Returns a new object and leaves stats alone. A level for a stat that does not exist is skipped.
function applyStatLevels(stats, levels) {
  const result = { ...stats };
  for (const [statName, level] of Object.entries(levels)) {
    if (statName in result && statName in STAT_LEVEL_BONUS) {
      result[statName] += level * STAT_LEVEL_BONUS[statName];
    }
  }
  return result;
}
