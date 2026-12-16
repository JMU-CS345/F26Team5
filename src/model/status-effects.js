// What an elemental hit leaves on an enemy: Fire burns, Ice slows and Electric stuns. No p5 calls.
// It also holds the enemy's elemental aura, which reactions come from. Load after elemental-system.js.
// Hitting again restarts the effect. Only the burn stacks, up to its cap.

const STATUS_EFFECTS = Object.freeze({
  Fire: Object.freeze({ frames: 180, maxStacks: 3 }),
  Ice: Object.freeze({ frames: 120, maxStacks: 1 }),
  // shortcut: shorter than the 40 frame weapon cooldown so one Electric weapon cannot stun forever,
  // add a stun immunity window if faster Electric weapons appear.
  Electric: Object.freeze({ frames: 30, maxStacks: 1 })
});
const BURN_INTERVAL = 60; // frames between burn ticks
const BURN_DAMAGE = 0.25; // per stack, each tick
const SLOW_FACTOR = 0.5; // share of its speed a slowed enemy keeps

class StatusEffects {
  constructor() {
    this.active = {}; // element -> { frames left, stacks, frames until the next burn tick }
    this.aura = new ElementalAura();
  }

  // Anything that is not an element is ignored. duration stretches how long it lasts. auraElement is
  // the element of the hit itself, which can leave an aura or set off a reaction even when the hit
  // leaves no effect (element is null). Returns the reaction (see ElementalSystem.react) or null.
  // A reaction uses the hit up and takes the old aura's effect with it.
  apply(element, duration = 1, auraElement = element) {
    const previous = this.aura.element;
    const result = this.aura.apply(auraElement, duration);
    if (result.reaction !== null) {
      delete this.active[previous];
      return result;
    }
    const effect = STATUS_EFFECTS[element];
    if (!effect) {
      return null;
    }
    if (!this.active[element]) {
      // The tick timer is not restarted by a refresh, so rapid hits cannot hold the burn off.
      this.active[element] = { frames: 0, stacks: 0, tickTimer: BURN_INTERVAL };
    }
    const status = this.active[element];
    status.frames = Math.round(effect.frames * duration);
    status.stacks = Math.min(status.stacks + 1, effect.maxStacks);
    return null;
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

  // The aura, or else an element that has an effect running, for tinting, or null.
  getTintElement() {
    if (this.aura.element !== null) {
      return this.aura.element;
    }
    const elements = Object.keys(this.active);
    if (elements.length === 0) {
      return null;
    }
    return elements[elements.length - 1];
  }

  isStunned() {
    return this.has("Electric");
  }

  // Call once per frame. Returns the burn damage due this frame, usually 0.
  update() {
    this.aura.update();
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
