// Short effects left where something happened: a spark where a hit lands and a poof where an enemy
// dies. No p5 drawing calls: the view draws them from their age (see drawEffects).

const EFFECT_FRAMES = Object.freeze({ spark: 10, poof: 24, blast: 28 }); // how long each kind lasts

class Effects {
  constructor() {
    this.list = []; // { kind, x, y, age }
  }

  add(kind, x, y) {
    if (EFFECT_FRAMES[kind] === undefined) {
      throw new RangeError("unknown effect: " + kind);
    }
    this.list.push({ kind, x, y, age: 0 });
  }

  // Call once per frame.
  update() {
    for (const effect of this.list) {
      effect.age++;
    }
    this.list = this.list.filter((effect) => effect.age < EFFECT_FRAMES[effect.kind]);
  }

  clear() {
    this.list = [];
  }
}
