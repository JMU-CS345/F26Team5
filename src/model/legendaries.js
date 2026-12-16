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
