describe("Wishes (gacha)", function () {
  const stuck = (value) => () => value;

  function funded(shards = 160 * 100) {
    const state = createGachaState();
    state.shards = shards;
    return state;
  }

  it("shows rates that add up to 100 percent and a cost of 160 shards", function () {
    const sum = Object.values(WISH_RATES).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 10);
    expect(WISH_COST).toBe(160);
    expect(getWishRateLines().map((l) => l.stars)).toEqual([5, 4, 3]);
    expect(getWishRateLines()[0].percent).toBe("0.60%");
  });

  it("will not pull without the shards, and charges nothing then", function () {
    const state = funded(159);
    expect(wishPull(createRng(1), state)).toBeNull();
    expect(state.shards).toBe(159);
    expect(state.totalPulls).toBe(0);
  });

  it("makes ten pulls all or nothing", function () {
    const poor = funded(160 * 10 - 1);
    expect(wishTenPull(createRng(1), poor)).toBeNull();
    expect(poor.shards).toBe(1599);
    expect(poor.totalPulls).toBe(0);
    const state = funded(160 * 10);
    const results = wishTenPull(createRng(1), state);
    expect(results.length).toBe(10);
    expect(state.shards).toBeGreaterThanOrEqual(0);
    expect(state.totalPulls).toBe(10);
    expect(results.some((r) => r.stars >= 4)).toBe(true); // every tenth is a 4-star or better
  });

  it("gives the same wishes for the same seed and state", function () {
    const run = (seed) => {
      const state = funded();
      return wishTenPull(createRng(seed), state).map((r) => [r.stars, r.kind, r.id, r.name]);
    };
    expect(run(7)).toEqual(run(7));
    expect(run(7)).not.toEqual(run(8));
  });

  it("gives a 5-star on exactly the 80th wish even with the worst luck, then starts over", function () {
    const state = funded();
    const roll = stuck(0.99999);
    for (let i = 1; i < WISH_PITY_HARD; i++) {
      const result = wishPull(roll, state);
      expect(result.stars).withContext("pull " + i).not.toBe(5);
    }
    expect(state.pity).toBe(WISH_PITY_HARD - 1);
    expect(winsToGuarantee(state)).toBe(1);
    const last = wishPull(roll, state);
    expect(last.stars).toBe(5);
    expect(last.n).toBe(80);
    expect(state.pity).toBe(0);
    expect(wishPull(roll, state).stars).not.toBe(5);
  });

  it("raises the 5-star chance from the soft pity and reaches 1 at the 80th", function () {
    expect(fiveStarChance(0)).toBe(WISH_RATES[5]);
    expect(fiveStarChance(WISH_PITY_SOFT - 2)).toBe(WISH_RATES[5]);
    expect(fiveStarChance(WISH_PITY_SOFT - 1)).toBeGreaterThan(WISH_RATES[5]);
    let last = 0;
    for (let pity = WISH_PITY_SOFT - 1; pity < WISH_PITY_HARD; pity++) {
      expect(fiveStarChance(pity)).toBeGreaterThan(last);
      last = fiveStarChance(pity);
    }
    expect(fiveStarChance(WISH_PITY_HARD - 1)).toBe(1);
  });

  it("gives at least a 4-star on every tenth wish", function () {
    const state = funded();
    const roll = stuck(0.9999); // no luck at all
    const stars = [];
    for (let i = 0; i < 9; i++) {
      stars.push(wishPull(roll, state).stars);
    }
    expect(stars.every((s) => s === 3)).toBe(true);
    const tenth = wishPull(roll, state);
    expect(tenth.stars).toBe(4);
    expect(tenth.kind).toBe("weapon");
    expect(tenth.item).toBeDefined();
    expect(["rare", "epic"]).toContain(tenth.item.rarity);
    expect(state.pity4).toBe(0);
  });

  it("turns a 3-star into gold", function () {
    const result = wishPull(stuck(0.9), funded());
    expect(result.stars).toBe(3);
    expect(result.kind).toBe("gold");
    expect(result.gold).toBe(WISH_GOLD_PRIZE);
  });

  it("settles a duplicate character as a constellation, then as a refund", function () {
    const state = funded();
    const owns = () => true;
    // roll 0 is a 5-star; the second number picks the first banner entry, a character
    const first = wishPull(stuck(0), state, WISH_BANNERS[0], owns);
    expect(first.kind).toBe("character");
    expect(first.dup).toBe(true);
    expect(first.constellation).toBe(1);
    expect(state.constellations[first.id]).toBe(1);
    for (let i = 2; i <= WISH_MAX_CONSTELLATION; i++) {
      wishPull(stuck(0), state, WISH_BANNERS[0], owns);
    }
    expect(state.constellations[first.id]).toBe(WISH_MAX_CONSTELLATION);
    const before = state.shards;
    const refunded = wishPull(stuck(0), state, WISH_BANNERS[0], owns);
    expect(refunded.refund).toBe(WISH_DUPLICATE_REFUND);
    expect(state.shards).toBe(before - WISH_COST + WISH_DUPLICATE_REFUND);
  });

  it("marks a new character to be granted, and gives a legendary weapon once", function () {
    const state = funded();
    const fresh = wishPull(stuck(0), state, WISH_BANNERS[0], () => false);
    expect(fresh.dup).toBe(false);
    expect(fresh.grant).toBe(true);
    // 0.9999 for the pick lands on the last entry of the list: a legendary weapon
    const rolls = [0, 0.9999];
    const pickLast = () => rolls.shift();
    const weapon = wishPull(pickLast, state);
    expect(weapon.kind).toBe("legendary");
    expect(weapon.item.legendaryId).toBe(weapon.id);
    expect(state.found[weapon.id]).toBe(1);
    const again = [0, 0.9999];
    const second = wishPull(() => again.shift(), state);
    expect(second.id).toBe(weapon.id);
    expect(second.dup).toBe(true);
    expect(second.item).toBeUndefined();
    expect(second.refund).toBe(WISH_DUPLICATE_REFUND);
  });

  it("only offers characters in CHARACTER_DEFS, and every legendary", function () {
    const banner = WISH_BANNERS[0];
    const characters = banner.fiveStar.filter((e) => e.kind === "character").map((e) => e.id);
    expect(characters.every((id) => CHARACTER_DEFS.some((d) => d.id === id))).toBe(true);
    expect(banner.fiveStar.filter((e) => e.kind === "legendary").length).toBe(LEGENDARIES.length);
  });

  it("keeps only the last 50 wishes in the log", function () {
    const state = funded(160 * 60);
    const roll = createRng(3);
    for (let i = 0; i < 60; i++) {
      wishPull(roll, state);
    }
    expect(state.log.length).toBe(WISH_LOG_MAX);
    expect(state.log[state.log.length - 1].n).toBe(60);
    expect(isValidGachaState(state)).toBe(true);
  });

  it("adapts to a run with no ownedCharacters, and with one", function () {
    const bare = {};
    expect(wishOwnsCharacter(bare, "pyra")).toBe(true);
    expect(wishGrantCharacter(bare, "pyra")).toBe(false);
    const roster = { ownedCharacters: ["pyra"] };
    expect(wishOwnsCharacter(roster, "pyra")).toBe(true);
    expect(wishOwnsCharacter(roster, "frost")).toBe(false);
    expect(wishGrantCharacter(roster, "frost")).toBe(true);
    expect(roster.ownedCharacters).toEqual(["pyra", "frost"]);
    expect(wishGrantCharacter(roster, "frost")).toBe(false);
  });

  describe("delivering to a run", function () {
    let run;
    beforeEach(function () {
      run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), createOverworlds(320, 160));
    });

    it("puts gold and weapons in the bag", function () {
      const gold = run.player.inventory.gold;
      expect(deliverWish(run, { kind: "gold", gold: 60 })).toBe("bag");
      expect(run.player.inventory.gold).toBe(gold + 60);
      const weapon = createLegendary("emberbrand");
      expect(deliverWish(run, { kind: "legendary", item: weapon })).toBe("bag");
    });

    it("drops a weapon at the player's feet when the bag is full", function () {
      let n = 0;
      while (run.player.inventory.canAdd(createLegendary("emberbrand"), 1) && n++ < 100) {
        run.player.inventory.add(createLegendary("emberbrand"), 1);
      }
      const before = run.room.items.length;
      expect(deliverWish(run, { kind: "legendary", item: createLegendary("frostfang") })).toBe("floor");
      expect(run.room.items.length).toBe(before + 1);
    });

    it("does nothing harmful for a character on a run without a roster", function () {
      expect(deliverWish(run, { kind: "character", id: "pyra", grant: true })).toBe("none");
    });
  });

  it("grants shards only as whole positive numbers, up to a cap", function () {
    const state = createGachaState();
    expect(grantShards(state, 40)).toBe(40);
    expect(grantShards(state, -5)).toBe(0);
    expect(grantShards(state, 1.5)).toBe(0);
    expect(grantShards(state, WISH_MAX_SHARDS)).toBe(WISH_MAX_SHARDS - 40);
    expect(state.shards).toBe(WISH_MAX_SHARDS);
  });

  describe("validation", function () {
    it("accepts a new state and refuses bad ones", function () {
      expect(isValidGachaState(createGachaState())).toBe(true);
      const bad = [
        (g) => { g.shards = -1; }, (g) => { g.shards = 1.5; }, (g) => { g.shards = "5"; },
        (g) => { g.pity = WISH_PITY_HARD; }, (g) => { g.pity4 = 10; },
        (g) => { g.totalPulls = -1; }, (g) => { g.constellations = { nobody: 1 }; },
        (g) => { g.constellations = { pyra: 7 }; }, (g) => { g.found = { "no-such": 1 }; },
        (g) => { g.log = new Array(WISH_LOG_MAX + 1).fill({ n: 1, stars: 3, kind: "gold", id: "gold", name: "x", dup: false }); },
        (g) => { g.log = [{ n: 1, stars: 9, kind: "gold", id: "gold", name: "x", dup: false }]; },
        (g) => { g.log = "no"; }
      ];
      for (const mutate of bad) {
        const g = createGachaState();
        mutate(g);
        expect(isValidGachaState(g)).withContext(mutate.toString()).toBe(false);
      }
      expect(isValidGachaState(null)).toBe(false);
      expect(isValidGachaState([])).toBe(false);
    });
  });
});
