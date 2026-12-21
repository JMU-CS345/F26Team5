// Prints the estimates behind the numbers in src/model/balance.js, worked out from the game's own
// enemy, weapon and wave tables. Run it from anywhere: node tools/estimate-balance.mjs
// It is a paper estimate, not a simulation: the assumptions below are guesses to tune after playing.

import fs from "node:fs";
import vm from "node:vm";

const ATK_BONUS = [3, 5, 8]; // ATK over a character's own that a party has on floors 1, 2 and 3
const UPTIME = 0.5; // share of the time an attack is landing; the rest is dodging, aiming and missing
const ABILITY_BONUS = 1.3; // skills and bursts add this much damage on top of the weapons
const APPROACH_SECONDS = 1.5; // getting to each enemy
const FRONT_SHIELD_FACTOR = 1.5; // a front shield wastes some hits
const DEFLECT_FACTOR = 2; // shots bounce off, so only a sword or a lucky angle hurts
const TARGET_SHARE = 0.55; // an average chamber should use this much of the clock: 2 stars

const root = new URL("..", import.meta.url);
const read = (path) => fs.readFileSync(new URL(path, root), "utf8");

// Just enough of p5.Vector to build enemies.
class Vector {
  constructor(x = 0, y = 0) { this.x = x; this.y = y; }
  copy() { return new Vector(this.x, this.y); }
  set(x, y) { this.x = x; this.y = y; return this; }
}
const context = vm.createContext({ console, p5: { Vector } });
const scripts = [...read("index.html").matchAll(/src="(src\/(?:model|controller)\/[^"]+)"/g)];
for (const [, path] of scripts) {
  vm.runInContext(read(path), context, { filename: path });
}
const game = vm.runInContext(`({ ENEMY_TYPES, CHARACTER_DEFS, WEAPON_DEFS, STAFF_POWER, ATK_BASE,
  SPIRE_FLOORS, SKULL_ROOMS, LOOT_TABLES, GOLD_PER_POWER, WAVE_PAUSE_FRAMES,
  ENEMY_SPAWN_FRAMES, rollGoldDrop, xpForEnemy, BALANCE })`, context);

// Damage per second of the three party members' starting weapons, averaged.
function partyDps(atkBonus) {
  const each = game.CHARACTER_DEFS.filter((member) => member.unlock === "starter").map((member) => {
    const weapon = game.WEAPON_DEFS[member.weapon].options;
    const atk = (member.base.atk + atkBonus) / game.ATK_BASE;
    if (member.weaponType === "staff") {
      return weapon.damage * game.STAFF_POWER * atk * 60 / weapon.cooldown;
    }
    const swing = weapon.swing;
    return weapon.damage * atk * 60 / (swing.windup + swing.reaches.length + swing.recover);
  });
  return each.reduce((sum, dps) => sum + dps, 0) / each.length;
}

// Every enemy a list of type names leads to, minions from splitting included.
function withMinions(names) {
  return names.flatMap((name) => {
    const split = game.ENEMY_TYPES[name].splitOnDeath;
    return split ? [name, ...withMinions(Array(split.count).fill(split.minion))] : [name];
  });
}

const healthOf = (name, scale) => Math.max(1, Math.round(game.ENEMY_TYPES[name].maxHealth * scale));

function toughness(name, scale) {
  const type = game.ENEMY_TYPES[name];
  return healthOf(name, scale) / (1 - (type.damageResist || 0))
    * (type.blocksFront ? FRONT_SHIELD_FACTOR : 1) * (type.deflects ? DEFLECT_FACTOR : 1);
}

function chamberSeconds(waves, scale, atkBonus) {
  const dps = partyDps(atkBonus) * UPTIME * ABILITY_BONUS;
  return waves.reduce((total, wave) => {
    const enemies = withMinions(wave);
    const health = enemies.reduce((sum, name) => sum + toughness(name, scale), 0);
    return total + (game.WAVE_PAUSE_FRAMES + game.ENEMY_SPAWN_FRAMES) / 60
      + enemies.length * APPROACH_SECONDS + health / dps;
  }, 0);
}

console.log("Chaos Spire");
game.SPIRE_FLOORS.forEach((floor, i) => {
  const times = floor.chambers.map((waves) => chamberSeconds(waves, floor.healthScale, ATK_BONUS[i]));
  const average = times.reduce((a, b) => a + b, 0) / times.length;
  const limit = floor.seconds;
  console.log(`  floor ${i + 1}: health x${floor.healthScale}, ATK +${ATK_BONUS[i]}, `
    + `DPS ${(partyDps(ATK_BONUS[i]) * UPTIME * ABILITY_BONUS).toFixed(1)}`);
  console.log(`    chambers ${times.map((t) => t.toFixed(0) + "s").join(", ")}; `
    + `average ${average.toFixed(0)}s, suggested limit ${Math.round(average / TARGET_SHARE / 5) * 5}s`
    + (limit ? `, set to ${limit}s (${times.map((t) => Math.round(100 * t / limit) + "%").join(", ")})` : ""));
});

// What one clear of the Skull Domain pays, at the middle of each gold roll.
function skullPay(scale) {
  const pay = { gold: 0, xp: 0 };
  for (const room of game.SKULL_ROOMS) {
    for (const name of withMinions(room.waves.flat())) {
      const enemy = { type: game.ENEMY_TYPES[name], maxHealth: healthOf(name, room.healthScale) };
      pay.gold += game.rollGoldDrop(enemy, () => 0.5, scale);
      pay.xp += game.xpForEnemy(enemy, scale);
    }
  }
  return `about ${pay.gold} gold and ${pay.xp} XP a clear`;
}
console.log("Skull Domain");
console.log("  unscaled: " + skullPay(1));
console.log(`  at x${game.BALANCE.skullRewardScale}: ` + skullPay(game.BALANCE.skullRewardScale));
