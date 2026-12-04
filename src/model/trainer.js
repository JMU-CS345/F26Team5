// Trainers: NPCs that sell levels in the five stats for experience points (XP), the Dark Souls
// way. Every level costs more than the one before it, whichever stat it goes in, so the cost
// depends on the player's overall level (the levels in every stat added up). The levels live in
// the Profile, so they carry over between runs; nothing is charged but XP.
// No p5 drawing calls, so Jasmine can test it without a canvas.
// Load after npc.js and shop.js (whose createNpcFromTemplate makes one), and before house.js.
//
// A trainer is written in an npcs list like a shopkeeper, with trainer: true in place of a shop:
//   { name: "Mentor", col: 54, row: 60, dialogue: [...], trainer: true }

// What a level costs: LEVEL_COST_BASE XP for the first, and LEVEL_COST_STEP more for each level
// the player already has. A new player pays 20, 30, 40..., and a player at level 10 pays 120.
const LEVEL_COST_BASE = 20;
const LEVEL_COST_STEP = 10;

// What the player pays for their next level, given their overall level (profile.totalLevels).
function levelUpCost(totalLevels) {
  return LEVEL_COST_BASE + LEVEL_COST_STEP * totalLevels;
}

// How a stat is shown to the player.
const STAT_LABELS = Object.freeze({
  health: "Health",
  speed: "Speed",
  resolve: "Resolve",
  constitution: "Constitution",
  intelligence: "Intelligence"
});

// What one level in a stat does, in words: "+1 max health", "+25% Fire damage".
function describeStatLevel(statName) {
  const bonus = STAT_LEVEL_BONUS[statName];
  if (statName === "health") {
    return "+" + bonus + " max health";
  }
  if (statName === "speed") {
    return "+" + Math.round((bonus / BASE_STATS.speed) * 100) + "% walking speed";
  }
  const element = Object.keys(ELEMENT_STAT).find((name) => ELEMENT_STAT[name] === statName);
  return "+" + Math.round(bonus * DAMAGE_PER_STAT_POINT * 100) + "% " + element + " damage";
}

class Trainer extends Npc {
  // What there is to buy, one row per stat, in the order the stats are listed:
  // { stat, label, level, cap, maxed, cost, current, next, effect }. cost is what the next level
  // costs, the same for every stat, and null when the stat is at its cap. current is the stat now
  // (counting armor) and next what it would be after one more level.
  getRows(player) {
    const profile = player.profile;
    const stats = player.stats;
    const cost = levelUpCost(profile.totalLevels);
    return Object.keys(BASE_STATS).map((stat) => {
      const level = profile.statLevels[stat];
      const maxed = level >= STAT_LEVEL_CAP[stat];
      return {
        stat,
        label: STAT_LABELS[stat],
        level,
        cap: STAT_LEVEL_CAP[stat],
        maxed,
        cost: maxed ? null : cost,
        current: stats[stat],
        next: stats[stat] + STAT_LEVEL_BONUS[stat],
        effect: describeStatLevel(stat)
      };
    });
  }

  // Sells the player one level in a stat. Takes the XP and raises the level together, or does
  // neither. Returns { success, reason, stat, cost, level } where reason is "ok", "xp" (not
  // enough), "maxed" (the stat cannot go higher) or "unknown" (no such stat).
  train(player, statName) {
    const profile = player.profile;
    if (!Object.prototype.hasOwnProperty.call(STAT_LEVEL_CAP, statName)) {
      return { success: false, reason: "unknown", stat: statName, cost: 0, level: 0 };
    }
    const level = profile.statLevels[statName];
    if (level >= STAT_LEVEL_CAP[statName]) {
      return { success: false, reason: "maxed", stat: statName, cost: 0, level };
    }
    const cost = levelUpCost(profile.totalLevels);
    if (!profile.spendXp(cost)) {
      return { success: false, reason: "xp", stat: statName, cost, level };
    }
    return { success: true, reason: "ok", stat: statName, cost, level: profile.raiseStat(statName) };
  }
}
