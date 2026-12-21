// The numbers we expect to tune after playing, in one place. Times are in frames (60 to a second)
// unless the name says seconds. tools/estimate-balance.mjs prints the estimates behind the Spire and
// Skull Domain numbers. Load early: other files read these as they load.

const BALANCE = Object.freeze({
  // The Shift dodge: speed x frames is how far it goes (56 pixels, three and a half tiles). Nothing
  // can hit for iframes, which outlasts the movement a little, and cooldown runs from its start,
  // so at most a fifth of the time is safe.
  dodge: Object.freeze({ speed: 7, frames: 8, iframes: 12, cooldown: 60 }),

  // From one potion to the next, for the whole party. A potion is 2 or 4 health out of about 10.
  potionCooldown: 8 * 60,

  // The Water reactions. Freeze holds an enemy (a boss for less), and for immunity frames after
  // it thaws it cannot be frozen again. A sword blow shatters the ice for shatterDamage extra
  // Physical damage. Electro-Charged hurts its target chargeTicks times, chargeInterval frames
  // apart, and each tick arcs to every other enemy within arcRadius pixels of it.
  reactions: Object.freeze({
    freezeFrames: 2 * 60,
    bossFreezeFrames: 30,
    freezeImmunity: 4 * 60,
    shatterDamage: 4,
    chargeTicks: 3,
    chargeInterval: 30,
    chargeDamage: 1,
    arcRadius: 64
  }),

  // What Skull Domain kills pay, as a share of the same enemy elsewhere. Unscaled, three rooms paid
  // as much as the whole first dungeon, and could be repeated without end. The relics are unchanged.
  skullRewardScale: 0.4,

  // Each Chaos Spire floor: enemy health, and the clock for each of its chambers. A chamber of
  // average size should use a little over half of it (2 stars).
  spire: Object.freeze([
    Object.freeze({ healthScale: 1.5, seconds: 90 }),
    Object.freeze({ healthScale: 2, seconds: 110 }),
    Object.freeze({ healthScale: 2.5, seconds: 130 })
  ])
});
