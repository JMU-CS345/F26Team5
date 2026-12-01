// What an elemental hit leaves on an enemy: Fire burns, Ice slows and Mind stuns. No p5 calls.
// Hitting again restarts the effect. Only the burn stacks, up to its cap.

const STATUS_EFFECTS = Object.freeze({
  Fire: Object.freeze({ frames: 180, maxStacks: 3 }),
  Ice: Object.freeze({ frames: 120, maxStacks: 1 }),
  // shortcut: shorter than the 40 frame weapon cooldown so one Mind weapon cannot stun forever,
  // add a stun immunity window if faster Mind weapons appear.
  Mind: Object.freeze({ frames: 30, maxStacks: 1 })
});
const BURN_INTERVAL = 60; // frames between burn ticks
const BURN_DAMAGE = 0.25; // per stack, each tick
const SLOW_FACTOR = 0.5; // share of its speed a slowed enemy keeps

class StatusEffects {
  constructor() {
    this.active = {}; // element -> { frames left, stacks, frames until the next burn tick }
  }

  // Anything that is not an element is ignored. duration stretches how long it lasts.
  apply(element, duration = 1) {
    const effect = STATUS_EFFECTS[element];
    if (!effect) {
      return;
    }
    if (!this.active[element]) {
      // The tick timer is not restarted by a refresh, so rapid hits cannot hold the burn off.
      this.active[element] = { frames: 0, stacks: 0, tickTimer: BURN_INTERVAL };
    }
    const status = this.active[element];
    status.frames = Math.round(effect.frames * duration);
    status.stacks = Math.min(status.stacks + 1, effect.maxStacks);
  }

  has(element) {
    return this.active[element] !== undefined;
  }

  getSpeedFactor() {
    if (this.has("Ice")) {
      return SLOW_FACTOR;
    }
    return 1;
  }

  // One element that has an effect running, for tinting, or null.
  getTintElement() {
    const elements = Object.keys(this.active);
    if (elements.length === 0) {
      return null;
    }
    return elements[elements.length - 1];
  }

  isStunned() {
    return this.has("Mind");
  }

  // Call once per frame. Returns the burn damage due this frame, usually 0.
  update() {
    let damage = 0;
    for (const element of Object.keys(this.active)) {
      const status = this.active[element];
      status.frames--;
      if (element === "Fire") {
        status.tickTimer--;
        if (status.tickTimer === 0) {
          damage = BURN_DAMAGE * status.stacks;
          status.tickTimer = BURN_INTERVAL;
        }
      }
      if (status.frames <= 0) {
        delete this.active[element];
      }
    }
    return damage;
  }
}
