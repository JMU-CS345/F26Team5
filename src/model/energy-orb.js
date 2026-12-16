// Energy orbs: a skill's hit throws out a few, which fly to whoever is out and fill the party's
// energy for bursts. No p5 drawing calls.

const ORBS_PER_SKILL = Object.freeze({ min: 1, max: 3 });
const ORB_ENERGY = 6; // what one orb is worth to the one out (see PartyManager.gainEnergy)
const ORB_SCATTER_FRAMES = 14; // it flies out this long before it turns for the player
const ORB_SCATTER_SPEED = 2.5;
const ORB_TOP_SPEED = 7;
const ORB_PICKUP_RADIUS = 6;

class EnergyOrb {
  constructor(x, y, element, angle) {
    this.x = x;
    this.y = y;
    this.element = element;
    this.vx = Math.cos(angle) * ORB_SCATTER_SPEED;
    this.vy = Math.sin(angle) * ORB_SCATTER_SPEED;
    this.age = 0;
    this.collected = false;
  }

  // One frame toward target ({ x, y }). It goes through walls, so none is ever lost.
  update(target) {
    this.age++;
    if (this.age <= ORB_SCATTER_FRAMES) {
      this.x += this.vx;
      this.y += this.vy;
      this.vx *= 0.85;
      this.vy *= 0.85;
      return;
    }
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const distance = Math.hypot(dx, dy);
    const speed = Math.min(ORB_TOP_SPEED, (this.age - ORB_SCATTER_FRAMES) * 0.4);
    if (distance <= speed + ORB_PICKUP_RADIUS) {
      this.collected = true;
      return;
    }
    this.x += dx / distance * speed;
    this.y += dy / distance * speed;
  }
}

// The orbs for a cast's first hit, at a spot. cast is shared by everything one cast made, so
// later hits drop nothing.
function dropEnergyOrbs(run, cast, at, rng = Math.random) {
  if (cast.orbsDropped) {
    return;
  }
  cast.orbsDropped = true;
  const { min, max } = ORBS_PER_SKILL;
  const count = min + Math.floor(rng() * (max - min + 1));
  for (let i = 0; i < count; i++) {
    run.energyOrbs.push(new EnergyOrb(at.x, at.y, cast.element, rng() * Math.PI * 2));
  }
}

// Flies the orbs and takes in the ones that arrive. Call once per frame.
function updateEnergyOrbs(run) {
  const player = run.player;
  if (player.isDead()) {
    return;
  }
  const target = player.getCenter();
  for (const orb of run.energyOrbs) {
    orb.update(target);
    if (orb.collected) {
      player.party.gainEnergy(ORB_ENERGY);
      run.sounds.push("pickup");
    }
  }
  run.energyOrbs = run.energyOrbs.filter((orb) => !orb.collected);
}
