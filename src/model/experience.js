// Experience points: what the player earns for each enemy defeated. It is added the moment the
// enemy dies (run.js), with nothing to pick up, and shown beside the gold on the HUD.
// No p5 drawing calls, so Jasmine can test it without a canvas.
// Load after money.js, which scores how dangerous an enemy is (enemyPower).

// An enemy pays its power (see enemyPower) times XP_PER_POWER, times the xpMultiplier of its loot
// table if it has one (a boss pays three times as much). A Jelly pays 10 and the Demon Knight 282.
const XP_PER_POWER = 2;

// The experience one defeated enemy is worth: a whole number, never under 1. An enemy that fell
// into a pit still counts as defeated, unlike its gold, which is lost down the pit. A room can
// spawn an enemy with extra health, and that pays more, as it does for gold.
function xpForEnemy(enemy, scale = 1) {
  const table = LOOT_TABLES[enemy.type.lootTable];
  const multiplier = table && table.xpMultiplier !== undefined ? table.xpMultiplier : 1;
  const power = enemyPower(enemy.type, enemy.maxHealth);
  return Math.max(1, Math.round(power * XP_PER_POWER * multiplier * scale));
}
