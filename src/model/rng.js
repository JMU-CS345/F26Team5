// Seeded random numbers, shared by the dungeon generator and loot. Model code: no p5 drawing
// calls. Load this before dungeon-generator.js and weapon-gen.js.

// A small seeded random number generator (mulberry32). Same seed, same dungeon, which
// makes bugs reproducible and tests stable. Returns a function that gives 0 <= n < 1.
function createRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A shuffled copy of a list. Not called shuffle: p5 puts its own shuffle over any global of that
// name when the sketch starts.
function shuffled(items, rng) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// A whole number from min to max, both included.
function randInt(min, max, rng) {
  return min + Math.floor(rng() * (max - min + 1));
}

// One item from a list.
function pick(items, rng) {
  return items[Math.floor(rng() * items.length)];
}

// One item from a list, where weights[i] says how likely items[i] is compared with the others.
// A weight of 0 means never.
function weightedPick(items, weights, rng) {
  let total = 0;
  for (const weight of weights) {
    total += weight;
  }
  if (items.length !== weights.length || !(total > 0)) {
    throw new RangeError("weightedPick needs one weight per item and a total above 0");
  }
  let roll = rng() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= weights[i];
    if (roll < 0) {
      return items[i];
    }
  }
  return items[items.length - 1]; // only reached through rounding
}
