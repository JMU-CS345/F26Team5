// The stats every character has: HP, ATK, DEF and speed. No p5 drawing calls, so Jasmine can test
// it without a canvas. Load this before party-manager.js, profile.js and player.js.

const ATK_BASE = 10; // the attack at which a weapon does the damage written on it
const BASE_SPEED = 2; // pixels per frame at 60 fps
const STAFF_POWER = 2; // staff shots hit this many times as hard as the number on the staff

// How much one level bought in each stat adds (see Profile.statLevels). Speed goes up in small
// steps because it is pixels per frame: 0.1 of it is about 5 percent faster walking.
const STAT_LEVEL_BONUS = Object.freeze({
  hp: 1,
  atk: 1,
  def: 1,
  speed: 0.1
});
const STAT_NAMES = Object.freeze(Object.keys(STAT_LEVEL_BONUS));

// The most levels that can be bought in each stat (see Trainer). Speed stops sooner because it is
// pixels per frame: 5 levels is +0.5, a quarter faster.
const STAT_LEVEL_CAP = Object.freeze({
  hp: 10,
  atk: 10,
  def: 10,
  speed: 5
});

// Damage for an attack, scaled by attack.
function scaleDamage(baseDamage, atk) {
  return baseDamage * atk / ATK_BASE;
}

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
