// Elemental auras and reactions: an elemental hit leaves its element on the target, and a hit of a
// different element sets off a reaction that uses the aura up. Physical damage (no element) leaves
// no aura. Pure model code with no p5 calls. Load before status-effects.js.

// Fire, Ice, Electric and Water leave an aura (the reacting elements). Wind and Earth never stick:
// they only act on an aura that is already there, swirling it on or crystallizing it.
const ELEMENTS = Object.freeze(["Fire", "Ice", "Electric", "Water", "Wind", "Earth"]);
const AURA_ELEMENTS = Object.freeze(["Fire", "Ice", "Electric", "Water"]);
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
  swirl: "Swirl", // Wind on an aura: carries it to the enemies around
  crystallize: "Crystallize", // Earth on an aura: turns it into a shield for the party
  shatter: "Shatter" // not a pair of elements: a sword blow on a frozen enemy (see Enemy)
});

// damage is what an area reaction does to every enemy in reach, playerDamage what it adds to the hit
// when it goes off on the player (who has far less health). knockback 1 is a normal shove.
const OVERLOAD_AOE = Object.freeze({ damage: 4, playerDamage: 1, knockback: 2, physicalBuff: false });
// Swirl: spreads is set to the element of the aura it picked up, which every other enemy in reach
// is hit with (so it leaves that element on them and can react there).
const SWIRL_DAMAGE = 2;
const CRYSTAL_SHIELD = 3; // damage the Crystallize shield soaks up, before armor
const CRYSTAL_SHIELD_MAX = 6; // a second Crystallize adds to the shield, up to this
const CRYSTAL_SHIELD_FRAMES = 600;
const SUPERCONDUCT_AOE = Object.freeze({ damage: 2, playerDamage: 1, knockback: 1, physicalBuff: true });

const ElementalSystem = Object.freeze({
  // What happens when a hit of the incoming element lands on a target with this aura (or null).
  // Returns { reaction, multiplier, consumes, aoe }: reaction is a REACTION_LABELS key or null,
  // multiplier applies to the hit, consumes is true when the aura is used up.
  react(auraElement, incoming) {
    const result = (reaction, multiplier = 1, aoe = null) =>
      ({ reaction, multiplier, consumes: reaction !== null, aoe });
    if (!AURA_ELEMENTS.includes(auraElement) || !ELEMENTS.includes(incoming) || auraElement === incoming) {
      return result(null);
    }
    // Wind and Earth first: they react with any aura, and the rules below know only the four.
    if (incoming === "Wind") {
      return result("swirl", 1, Object.freeze({ damage: SWIRL_DAMAGE, playerDamage: 1, knockback: 1.5,
        physicalBuff: false, spreads: auraElement }));
    }
    if (incoming === "Earth") {
      return result("crystallize", 1);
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
    } else if (AURA_ELEMENTS.includes(element)) {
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
    this.shield = 0; // Crystallize: damage still to be soaked up
    this.shieldFrames = 0;
  }

  // Crystallize: adds to the shield (up to the cap) and starts its time again.
  grantShield(amount = CRYSTAL_SHIELD) {
    this.shield = Math.min(CRYSTAL_SHIELD_MAX, this.shield + amount);
    this.shieldFrames = CRYSTAL_SHIELD_FRAMES;
  }

  // Takes a hit's damage and returns what gets through the shield.
  absorb(amount) {
    const soaked = Math.min(this.shield, amount);
    this.shield -= soaked;
    if (this.shield <= 0) {
      this.shield = 0;
      this.shieldFrames = 0;
    }
    return amount - soaked;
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
    if (this.shieldFrames > 0 && --this.shieldFrames === 0) {
      this.shield = 0;
    }
  }
}
