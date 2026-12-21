// The wishing model: pity, the 50/50, ten-pulls and saving.

describe("Wishing", function () {
  const miss = () => 0.9999; // never a lucky roll
  const BANNER = "ember-rising";

  it("prices pulls", function () {
    expect(costFor(1)).toBe(WISH_COST);
    expect(costFor(10)).toBe(10 * WISH_COST);
    expect(canAfford(WISH_COST, 1)).toBe(true);
    expect(canAfford(WISH_COST - 1, 1)).toBe(false);
    expect(canAfford(1600, 10)).toBe(true);
    expect(() => costFor(-1)).toThrow();
    expect(() => costFor(1.5)).toThrow();
  });

  it("rejects an unknown banner", function () {
    const state = new WishState();
    expect(() => state.wish("nope", miss)).toThrowError(RangeError);
    expect(() => state.wishTen("nope", miss)).toThrowError(RangeError);
    expect(() => state.pullsUntilHardPity("nope")).toThrowError(RangeError);
  });

  it("gives a real 5 star exactly at hard pity 90 when every roll misses", function () {
    const state = new WishState();
    for (let i = 1; i < HARD_PITY_5; i++) {
      expect(state.wish("standard", miss).rarity).not.toBe(5);
    }
    expect(state.pullsUntilHardPity("standard")).toBe(1);
    const result = state.wish("standard", miss);
    expect(result.rarity).toBe(5);
    expect(result.pityAtPull).toBe(HARD_PITY_5);
    expect(result.reward.rarity).toBe("legendary");
    expect(result.reward.legendaryId).toBe(result.rewardId);
    expect(state.pity5).toBe(0);
    expect(state.pullsUntilHardPity("standard")).toBe(HARD_PITY_5);
  });

  it("ramps the 5 star chance from the 74th pull", function () {
    expect(fiveStarChance(0)).toBe(WISH_RATES.five);
    expect(fiveStarChance(72)).toBe(WISH_RATES.five);
    expect(fiveStarChance(73)).toBeCloseTo(0.066, 10);
    expect(fiveStarChance(74)).toBeCloseTo(0.126, 10);
    expect(fiveStarChance(88)).toBeCloseTo(0.966, 10);
    expect(fiveStarChance(89)).toBe(1);
    // A roll of 0.07 misses before soft pity but hits on the 75th pull (chance 0.126).
    const early = new WishState();
    early.pity5 = 10;
    expect(early.wish("standard", () => 0.07).rarity).not.toBe(5);
    const late = new WishState();
    late.pity5 = 74;
    expect(late.wish("standard", () => 0.07).rarity).toBe(5);
  });

  it("loses the 50/50 and then guarantees the featured 5 star", function () {
    const state = new WishState();
    state.pity5 = HARD_PITY_5 - 1;
    const lost = state.wish(BANNER, miss); // featured roll 0.9999 >= 0.5
    expect(lost.rarity).toBe(5);
    expect(lost.featured).toBe(false);
    expect(lost.wasGuaranteed).toBe(false);
    expect(lost.rewardId).not.toBe("emberbrand");
    expect(state.guaranteedFeatured[BANNER]).toBe(true);

    state.pity5 = HARD_PITY_5 - 1;
    const won = state.wish(BANNER, miss);
    expect(won.rarity).toBe(5);
    expect(won.featured).toBe(true);
    expect(won.wasGuaranteed).toBe(true);
    expect(won.rewardId).toBe("emberbrand");
    expect(state.guaranteedFeatured[BANNER]).toBeUndefined();
  });

  it("wins the 50/50 outright with a low roll", function () {
    const state = new WishState();
    state.pity5 = HARD_PITY_5 - 1;
    const won = state.wish(BANNER, () => 0); // 5 star, featured roll 0 < 0.5
    expect(won.featured).toBe(true);
    expect(won.wasGuaranteed).toBe(false);
    expect(state.guaranteedFeatured[BANNER]).toBeUndefined();
  });

  it("has no 50/50 on the standard banner", function () {
    const state = new WishState();
    state.pity5 = HARD_PITY_5 - 1;
    state.wish("standard", miss);
    expect(state.guaranteedFeatured).toEqual({});
  });

  it("gives a 4 star on the 10th pull without one", function () {
    const state = new WishState();
    for (let i = 1; i < HARD_PITY_4; i++) {
      expect(state.wish(BANNER, miss).rarity).toBe(3);
    }
    const result = state.wish(BANNER, miss);
    expect(result.rarity).toBe(4);
    expect(result.reward.rarity).toBe("epic");
    expect(state.pity4).toBe(0);
  });

  it("makes every ten-pull hold a 4 star or better, even starting at pity 9", function () {
    for (let seed = 1; seed <= 200; seed++) {
      const state = new WishState();
      state.pity4 = seed % HARD_PITY_4; // 0 to 9
      const pulls = state.wishTen(BANNER, createRng(seed));
      expect(pulls.length).toBe(10);
      expect(pulls.some((p) => p.rarity >= 4)).toBe(true);
    }
    const state = new WishState();
    expect(state.wishTen(BANNER, miss).filter((p) => p.rarity === 4).length).toBe(1);
  });

  it("counts a 5 star toward 4 star pity", function () {
    const state = new WishState();
    state.pity5 = HARD_PITY_5 - 1;
    state.pity4 = 3;
    expect(state.wish("standard", miss).rarity).toBe(5);
    expect(state.pity4).toBe(4);
  });

  it("carries pity across ten-pulls", function () {
    const state = new WishState();
    state.wishTen("standard", miss); // pulls 1-10, a 4 star on the 10th
    expect(state.pity5).toBe(10);
    expect(state.pity4).toBe(0);
    state.wishTen("standard", miss);
    expect(state.pity5).toBe(20);
    expect(state.totalWishes).toBe(20);
    let fives = 0;
    while (state.totalWishes < 90) {
      fives += state.wishTen("standard", miss).filter((p) => p.rarity === 5).length;
    }
    expect(fives).toBe(1); // the 90th pull, the end of the ninth ten-pull
    expect(state.pity5).toBe(0);
  });

  it("keeps only the last 100 wishes in the history", function () {
    const state = new WishState();
    const rng = createRng(3);
    for (let i = 0; i < 25; i++) {
      state.wishTen("standard", rng);
    }
    expect(state.history.length).toBe(WISH_HISTORY_CAP);
    expect(state.history[0].pull).toBe(151);
    expect(state.history[99].pull).toBe(250);
    expect(Object.keys(state.history[0]).sort()).toEqual(["bannerId", "pull", "rarity", "rewardId"]);
  });

  it("round trips through toSave and fromSave", function () {
    const state = new WishState();
    state.pity5 = 80;
    state.wishTen(BANNER, createRng(11));
    const saved = JSON.parse(JSON.stringify(state.toSave()));
    const loaded = WishState.fromSave(saved);
    expect(loaded.toSave()).toEqual(state.toSave());
    // And it goes on the same way.
    const a = state.wish(BANNER, createRng(5));
    const b = loaded.wish(BANNER, createRng(5));
    expect(b.rewardId).toBe(a.rewardId);
    expect(loaded.toSave()).toEqual(state.toSave());
  });

  it("survives garbage saves", function () {
    const fresh = new WishState().toSave();
    for (const bad of [undefined, null, 5, "x", [], { pity5: "a" }]) {
      expect(WishState.fromSave(bad).toSave()).toEqual(fresh);
    }
    const odd = WishState.fromSave({ pity5: 500, pity4: -2, totalWishes: 1.5,
      guaranteedFeatured: { "ember-rising": "yes", standard: true, bogus: true },
      history: [null, 4, { rarity: 9 }, { rarity: 5, rewardId: "emberbrand", bannerId: "ember-rising", pull: 3 }] });
    expect(odd.pity5).toBe(0);
    expect(odd.pity4).toBe(0);
    expect(odd.totalWishes).toBe(0);
    expect(odd.guaranteedFeatured).toEqual({});
    expect(odd.history.length).toBe(1);
  });

  it("is deterministic for a seed and gives real items", function () {
    const run = (seed) => {
      const state = new WishState();
      const rng = createRng(seed);
      const out = [];
      for (let i = 0; i < 4; i++) {
        out.push(...state.wishTen(BANNER, rng));
      }
      return out;
    };
    const a = run(77);
    const b = run(77);
    expect(a.map((r) => [r.rarity, r.rewardId, r.featured])).toEqual(b.map((r) => [r.rarity, r.rewardId, r.featured]));
    expect(a.map((r) => r.reward.name)).toEqual(b.map((r) => r.reward.name));
    expect(a.map((r) => r.rewardId)).not.toEqual(run(78).map((r) => r.rewardId));
    for (const r of a) {
      expect(r.reward instanceof Item).toBe(true);
    }
  });

  it("has sane statistics over 20000 seeded pulls", function () {
    const state = new WishState();
    const rng = createRng(2024);
    let fives = 0;
    let fours = 0;
    let longest = 0;
    for (let i = 0; i < 20000; i++) {
      const r = state.wish("standard", rng);
      if (r.rarity === 5) {
        fives++;
        longest = Math.max(longest, r.pityAtPull);
      } else if (r.rarity === 4) {
        fours++;
      }
    }
    expect(fives / 20000).toBeGreaterThan(0.005);
    expect(fives / 20000).toBeLessThan(0.02);
    expect(20000 / fives).toBeLessThan(HARD_PITY_5); // average pulls per 5 star
    expect(longest).toBeLessThanOrEqual(HARD_PITY_5);
    expect(fours / 20000).toBeGreaterThan(0.04);
  });
});
