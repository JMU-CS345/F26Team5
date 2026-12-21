// The handmade legendary weapons. Each has one hook that changes how it plays:
//   onHit(run, targets)         melee: called once per swing, when it first lands (see hitbox.js)
//   onFire(shots, player, dir)  ranged: called once per shot press, and may change or add shots
// `stats` are fixed, in the units of WEAPON_BASES. No p5 drawing calls.
// Load after weapon-gen.js.

const EMBER_DAMAGE = 2; // Emberbrand's fireball, before the player's stats
const EMBER_SPEED = 4;
const FROST_RADIUS = 64; // pixels from the player that Frostfang chills
const THORN_HEAL = 0.5;
const GRAVE_RADIUS = 96; // pixels from the player that Gravemaul pulls from
const NOVA_EVERY = 5; // shots
const NOVA_SHOTS = 8;
const STAR_HOMING = 0.06; // radians per frame

const AURELIAN_RADIUS = 56; // pixels the Aurelian Edge's finisher pulses
const AURELIAN_DAMAGE = 1.5;
const AURELIAN_HEAL = 0.5;
const MISTRAL_RADIUS = 40; // pixels around the target that get soaked
const WOLF_FRACTION = 0.35; // health fraction under which Wolfsbane bites harder
const WOLF_BONUS = 2.5;
const VERDANT_PER_STEP = 0.4;
const QUAKE_RADIUS = 80;
const LUNAR_BONUS = 1.5;
const GALE_CYCLE = 5; // shots
const GALE_STEP = 0.15;
const SKYFALL_ANGLE = 0.35; // radians
const LONGSHOT_PIERCE = 2;
const LONGSHOT_RANGE = 1.5;
const BLOODMOON_STEAL = 0.2;
const PRISM_STATUS = 2;
const STORM_EVERY = 3; // shots
const STORM_SHOTS = 6;

// Extra melee damage to one enemy, as the player's own blow.
function bonusHit(run, enemy, amount, element) {
  const from = p5.Vector.sub(enemy.getCenter(), run.player.getCenter());
  enemy.takeDamage(run.player.getDamage(amount, element), from, element, { melee: true });
}

// The enemies within radius pixels of the player.
function enemiesNear(run, radius) {
  const center = run.player.getCenter();
  return run.room.enemies.filter((e) => !e.isDead() && !e.isSpawning()
    && p5.Vector.dist(center, e.getCenter()) <= radius);
}

const LEGENDARIES = Object.freeze([
  { id: "emberbrand", name: "Emberbrand", base: "sword", element: "Fire",
    stats: { damage: 3, recover: 14, reach: 26, thickness: 30 },
    description: "The third swing of a combo throws a fireball.",
    onHit: (run) => {
      const player = run.player;
      if (player.comboStep !== COMBO_STEPS) {
        return;
      }
      const center = player.getCenter();
      const shot = new Projectile(center.x, center.y, player.facingVector(),
        player.getDamage(EMBER_DAMAGE, "Fire"), EMBER_SPEED);
      shot.element = "Fire";
      shot.art = "fireballer";
      shot.pierce = 2;
      run.projectiles.push(shot);
    } },
  { id: "gravemaul", name: "Gravemaul", base: "hammer", element: null,
    stats: { damage: 4.5, recover: 28, reach: 22, thickness: 40 },
    description: "A hit drags the other enemies nearby toward you.",
    onHit: (run, targets) => {
      for (const enemy of enemiesNear(run, GRAVE_RADIUS)) {
        if (!targets.includes(enemy)) {
          enemy.applyKnockback(p5.Vector.sub(run.player.getCenter(), enemy.getCenter()));
        }
      }
    } },
  { id: "frostfang", name: "Frostfang", base: "dagger", element: "Ice",
    stats: { damage: 1.8, recover: 8, reach: 20, thickness: 24 },
    description: "A hit chills every enemy around you.",
    onHit: (run) => {
      for (const enemy of enemiesNear(run, FROST_RADIUS)) {
        enemy.statuses.apply("Ice");
      }
    } },
  { id: "thornspire", name: "Thornspire", base: "spear", element: null,
    stats: { damage: 2.8, recover: 16, reach: 38, thickness: 18 },
    description: "A swing that lands heals you a little.",
    onHit: (run) => {
      run.player.heal(THORN_HEAL);
    } },
  { id: "echo-tome", name: "Echo Tome", base: "tome", element: "Electric",
    stats: { damage: 1.4, cooldown: 34, projectileSpeed: 5, range: 180 },
    description: "Shots pass through enemies and come back.",
    onFire: (shots) => {
      for (const shot of shots) {
        shot.returns = true;
        shot.pierce = 99;
      }
    } },
  { id: "nova-orb", name: "Nova Orb", base: "orb", element: "Ice",
    stats: { damage: 1.8, cooldown: 44, projectileSpeed: 4, range: 220 },
    description: "Every fifth shot bursts in all directions.",
    onFire: (shots, player, dir, weapon) => {
      weapon.shotsFired = (weapon.shotsFired || 0) + 1;
      if (weapon.shotsFired % NOVA_EVERY !== 0) {
        return;
      }
      for (let i = 0; i < NOVA_SHOTS; i++) {
        const angle = (i / NOVA_SHOTS) * Math.PI * 2;
        const way = new p5.Vector(Math.cos(angle), Math.sin(angle));
        shots.push(player.makeShot(way, weapon));
      }
    } },
  { id: "janus-staff", name: "Janus Staff", base: "staff", element: "Fire",
    stats: { damage: 1.6, cooldown: 40, projectileSpeed: 5, range: 300 },
    description: "Also shoots behind you.",
    onFire: (shots, player, dir, weapon) => {
      shots.push(player.makeShot(p5.Vector.mult(dir, -1), weapon));
    } },
  { id: "starseeker", name: "Starseeker", base: "wand", element: "Electric",
    stats: { damage: 1, cooldown: 22, projectileSpeed: 5, range: 320 },
    description: "Shots curve toward enemies.",
    onFire: (shots) => {
      for (const shot of shots) {
        shot.homing = STAR_HOMING;
      }
    } },
  { id: "aurelian-edge", name: "Aurelian Edge", base: "sword", element: null,
    stats: { damage: 3.4, recover: 16, reach: 24, thickness: 28 },
    description: "A gilded blade whose last strike rings out in a wave of light.",
    onHit: (run) => {
      if (run.player.comboStep !== COMBO_STEPS) {
        return;
      }
      for (const enemy of enemiesNear(run, AURELIAN_RADIUS)) {
        bonusHit(run, enemy, AURELIAN_DAMAGE, null);
      }
      run.player.heal(AURELIAN_HEAL);
    } },
  { id: "mistral-saber", name: "Mistral Saber", base: "sword", element: "Water",
    stats: { damage: 3.2, recover: 15, reach: 25, thickness: 28 },
    description: "Each cut sprays a cold sea-mist over everything beside the target.",
    onHit: (run, targets) => {
      for (const target of targets) {
        const at = target.getCenter();
        for (const enemy of run.room.enemies) {
          if (!enemy.isDead() && !enemy.isSpawning()
              && p5.Vector.dist(at, enemy.getCenter()) <= MISTRAL_RADIUS) {
            enemy.statuses.apply("Water");
          }
        }
      }
    } },
  { id: "wolfsbane-cleaver", name: "Wolfsbane Cleaver", base: "axe", element: null,
    stats: { damage: 4.6, recover: 25, reach: 22, thickness: 35 },
    description: "Hunters swear it bites deepest into prey that is already limping.",
    onHit: (run, targets) => {
      for (const enemy of targets) {
        if (!enemy.isDead() && enemy.health / enemy.maxHealth < WOLF_FRACTION) {
          bonusHit(run, enemy, WOLF_BONUS, null);
        }
      }
    } },
  { id: "verdant-pike", name: "Verdant Pike", base: "spear", element: null,
    stats: { damage: 2.9, recover: 18, reach: 36, thickness: 16 },
    description: "Vines tighten along the shaft, and every chained strike lands harder.",
    onHit: (run, targets) => {
      const extra = VERDANT_PER_STEP * run.player.comboStep;
      for (const enemy of targets) {
        if (!enemy.isDead()) {
          bonusHit(run, enemy, extra, null);
        }
      }
    } },
  { id: "quakebreaker", name: "Quakebreaker", base: "hammer", element: null,
    stats: { damage: 5.6, recover: 31, reach: 20, thickness: 37 },
    description: "The ground heaves when it lands and throws everything nearby aside.",
    onHit: (run) => {
      const center = run.player.getCenter();
      for (const enemy of enemiesNear(run, QUAKE_RADIUS)) {
        enemy.applyKnockback(p5.Vector.sub(enemy.getCenter(), center));
      }
    } },
  { id: "lunar-dirk", name: "Lunar Dirk", base: "dagger", element: "Ice",
    stats: { damage: 2, recover: 10, reach: 18, thickness: 22 },
    description: "Moonlit steel that finds the cracks in anything already frozen.",
    onHit: (run, targets) => {
      for (const enemy of targets) {
        if (!enemy.isDead() && enemy.statuses.has("Ice")) {
          bonusHit(run, enemy, LUNAR_BONUS, "Ice");
        }
      }
    } },
  { id: "gale-codex", name: "Gale Codex", base: "tome", element: "Water",
    stats: { damage: 2.2, cooldown: 33, projectileSpeed: 4.5, range: 250 },
    description: "Its pages turn faster with every cast, building toward a tempest.",
    onFire: (shots, player, dir, weapon) => {
      const step = (weapon.shotsFired || 0) % GALE_CYCLE;
      weapon.shotsFired = (weapon.shotsFired || 0) + 1;
      for (const shot of shots) {
        shot.damage *= 1 + GALE_STEP * step;
      }
    } },
  { id: "skyfall-scepter", name: "Skyfall Scepter", base: "scepter", element: "Electric",
    stats: { damage: 1.8, cooldown: 29, projectileSpeed: 5.5, range: 330 },
    description: "Three bolts fall for every one raised, spread like a falling crown.",
    onFire: (shots, player, dir, weapon) => {
      const angle = Math.atan2(dir.y, dir.x);
      for (const turn of [-SKYFALL_ANGLE, SKYFALL_ANGLE]) {
        shots.push(player.makeShot(
          new p5.Vector(Math.cos(angle + turn), Math.sin(angle + turn)), weapon));
      }
    } },
  { id: "longshot-wand", name: "Longshot Wand", base: "wand", element: "Electric",
    stats: { damage: 1.4, cooldown: 23, projectileSpeed: 6.5, range: 230 },
    description: "A slender wand that sends its sparks far and straight through the crowd.",
    onFire: (shots) => {
      for (const shot of shots) {
        shot.pierce += LONGSHOT_PIERCE;
        shot.range *= LONGSHOT_RANGE;
      }
    } },
  { id: "bloodmoon-orb", name: "Bloodmoon Orb", base: "orb", element: "Fire",
    stats: { damage: 3.4, cooldown: 46, projectileSpeed: 3.5, range: 210 },
    description: "A crimson sphere that drinks a share of every wound it makes.",
    onFire: (shots) => {
      for (const shot of shots) {
        shot.lifeSteal = BLOODMOON_STEAL;
      }
    } },
  { id: "prism-staff", name: "Prism Staff", base: "staff", element: "Fire",
    stats: { damage: 2.7, cooldown: 39, projectileSpeed: 4.5, range: 290 },
    description: "A beam of bent light that burns through everything in its line.",
    onFire: (shots) => {
      for (const shot of shots) {
        shot.pierce = 99;
        shot.statusBonus = PRISM_STATUS;
      }
    } },
  { id: "stormcaller-rod", name: "Stormcaller Rod", base: "scepter", element: "Ice",
    stats: { damage: 1.7, cooldown: 30, projectileSpeed: 5.5, range: 320 },
    description: "Every third cast calls a ring of hail down around you.",
    onFire: (shots, player, dir, weapon) => {
      weapon.shotsFired = (weapon.shotsFired || 0) + 1;
      if (weapon.shotsFired % STORM_EVERY !== 0) {
        return;
      }
      for (let i = 0; i < STORM_SHOTS; i++) {
        const angle = (i / STORM_SHOTS) * Math.PI * 2;
        shots.push(player.makeShot(new p5.Vector(Math.cos(angle), Math.sin(angle)), weapon));
      }
    } }
]);

// A new copy of a legendary.
function createLegendary(id) {
  const row = LEGENDARIES.find((legendary) => legendary.id === id);
  if (row === undefined) {
    throw new RangeError("unknown legendary: " + id);
  }
  const base = WEAPON_BASES.find((b) => b.id === row.base);
  const options = {
    id: "legendary-" + id,
    name: row.name,
    damage: row.stats.damage,
    element: row.element,
    description: row.description
  };
  let weapon;
  if (base.kind === "melee") {
    weapon = new MeleeWeapon({ ...options, art: "defaultSword", ...makeMeleeMoves(row.stats) });
    weapon.onHit = row.onHit;
  } else {
    const look = RANGED_LOOKS[row.element];
    weapon = new ProjectileWeapon({
      ...options,
      art: look.art,
      projectileSpeed: row.stats.projectileSpeed,
      cooldown: row.stats.cooldown,
      range: row.stats.range,
      charge: { ...WEAPON_DEFS.Fireballer.options.charge, effect: look.effect }
    });
    weapon.onFire = row.onFire;
  }
  weapon.baseId = base.id;
  weapon.baseStats = row.stats;
  weapon.rarity = "legendary";
  weapon.affixes = [];
  weapon.legendaryId = id;
  return weapon;
}
