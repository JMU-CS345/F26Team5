// Elemental auras and reactions: an elemental hit leaves its element on the target, and a hit of a
// different element sets off a reaction that uses the aura up. Physical damage (no element) leaves
// no aura. Pure model code with no p5 calls. Load before status-effects.js.

const ELEMENTS = Object.freeze(["Fire", "Ice", "Electric", "Water"]);
const AURA_FRAMES = 360; // how long an aura waits for a second element (6 s at 60 fps)
const REACTION_RADIUS = 48; // pixels, center to center, an area reaction reaches
const PHYSICAL_BUFF = 0.4; // Superconduct: this much more Physical damage
const PHYSICAL_BUFF_FRAMES = 720;
const REACTION_SHAKE = 4;

const REACTION_LABELS = Object.freeze({
  melt: "Melt",
  reverseMelt: "Reverse Melt",
  overload: "Overload",
  superconduct: "Superconduct",
  vaporize: "Vaporize",
  reverseVaporize: "Reverse Vaporize",
  freeze: "Freeze",
  electroCharged: "Electro-Charged",
  shatter: "Shatter" // not a pair of elements: a sword blow on a frozen enemy (see Enemy)
});

// damage is what an area reaction does to every enemy in reach, playerDamage what it adds to the hit
// when it goes off on the player (who has far less health). knockback 1 is a normal shove.
const OVERLOAD_AOE = Object.freeze({ damage: 4, playerDamage: 1, knockback: 2, physicalBuff: false });
const SUPERCONDUCT_AOE = Object.freeze({ damage: 2, playerDamage: 1, knockback: 1, physicalBuff: true });

const ElementalSystem = Object.freeze({
  // What happens when a hit of the incoming element lands on a target with this aura (or null).
  // Returns { reaction, multiplier, consumes, aoe }: reaction is a REACTION_LABELS key or null,
  // multiplier applies to the hit, consumes is true when the aura is used up.
  react(auraElement, incoming) {
    const result = (reaction, multiplier = 1, aoe = null) =>
      ({ reaction, multiplier, consumes: reaction !== null, aoe });
    if (!ELEMENTS.includes(auraElement) || !ELEMENTS.includes(incoming) || auraElement === incoming) {
      return result(null);
    }
    // Water first: the Fire and Electric rules below would otherwise catch its pairs.
    if (incoming === "Water" || auraElement === "Water") {
      const other = incoming === "Water" ? auraElement : incoming;
      if (other === "Fire") {
        return incoming === "Water" ? result("vaporize", 2) : result("reverseVaporize", 1.5);
      }
      // What these do over time is up to StatusEffects (and Enemy for how long it freezes).
      return result(other === "Ice" ? "freeze" : "electroCharged");
    }
    if (incoming === "Fire" && auraElement === "Ice") {
      return result("melt", 2);
    }
    if (incoming === "Ice" && auraElement === "Fire") {
      return result("reverseMelt", 1.5);
    }
    if (incoming === "Electric" ? auraElement === "Fire" : incoming === "Fire") {
      return result("overload", 1, OVERLOAD_AOE);
    }
    return result("superconduct", 1, SUPERCONDUCT_AOE);
  }
});

// True when a point is close enough to where an area reaction went off.
function inReactionRadius(at, point) {
  return Math.hypot(point.x - at.x, point.y - at.y) <= REACTION_RADIUS;
}

// The one aura a target carries.
class ElementalAura {
  constructor() {
    this.element = null;
    this.frames = 0;
  }

  // A hit of this element. Returns ElementalSystem.react's answer, plus element, the incoming one.
  // A reaction uses the aura up, the same element refreshes it, and anything else does nothing.
  apply(element, duration = 1) {
    const result = { ...ElementalSystem.react(this.element, element), element };
    if (result.consumes) {
      this.clear();
    } else if (ELEMENTS.includes(element)) {
      this.element = element;
      this.frames = Math.round(AURA_FRAMES * duration);
    }
    return result;
  }

  clear() {
    this.element = null;
    this.frames = 0;
  }

  // Call once per frame.
  update() {
    if (this.frames > 0 && --this.frames === 0) {
      this.element = null;
    }
  }
}

// Buffs every party member shares.
class PartyBuffs {
  constructor() {
    this.physicalFrames = 0;
  }

  // Another Superconduct restarts the time without adding up.
  grantPhysical() {
    this.physicalFrames = PHYSICAL_BUFF_FRAMES;
  }

  getPhysicalMultiplier() {
    return this.physicalFrames > 0 ? 1 + PHYSICAL_BUFF : 1;
  }

  // Call once per frame.
  update() {
    if (this.physicalFrames > 0) {
      this.physicalFrames--;
    }
  }
}
