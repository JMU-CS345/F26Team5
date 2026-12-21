// Artifacts: rolls, levels, set bonuses, stats and saving.

describe("Artifact system", function () {
  const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);
  const BASE = Object.freeze({ hp: 8, atk: 10, def: 5, speed: 2 });

  function levelTo(artifact, level, rng) {
    let result = artifact;
    while (result.level < level) {
      result = levelUp(result, rng);
    }
    return result;
  }

  // An artifact with no substats, to make sums easy to read.
  function bare(slot, level = 0, subs = []) {
    return { slot, level, main: ARTIFACT_SLOT_DEFS[slot].main, subs };
  }

  function wearing(...artifacts) {
    return artifacts.reduce((loadout, a) => equipArtifact(loadout, a).loadout, createLoadout());
  }

  const fullSet = () => wearing(...ARTIFACT_SLOTS.map((slot) => bare(slot)));

  function checkSubs(artifact) {
    const stats = artifact.subs.map((sub) => sub.stat);
    expect(new Set(stats).size).toBe(stats.length);
    expect(stats).not.toContain(artifact.main);
    for (const stat of stats) {
      expect(ARTIFACT_SUBSTATS).toContain(stat);
    }
  }

  describe("rolling", function () {
    it("has four slots with fixed main stats", function () {
      expect(ARTIFACT_SET_NAME).toBe("Relic of the Ancient Skull");
      expect(ARTIFACT_SLOTS.map((slot) => rollArtifact(createRng(1), slot).main))
        .toEqual(["atk", "hp", "defPercent", "atkPercent"]);
    });

    it("draws substats only from the six-stat pool", function () {
      expect(ARTIFACT_SUBSTATS).toEqual(
        ["atk", "atkPercent", "def", "defPercent", "hp", "hpPercent"]);
    });

    it("starts at +0 with 2 or 3 substats, no dupes and none like the main", function () {
      const counts = new Set();
      for (const seed of SEEDS) {
        const artifact = rollArtifact(createRng(seed));
        expect(artifact.level).toBe(0);
        counts.add(artifact.subs.length);
        checkSubs(artifact);
        for (const sub of artifact.subs) {
          expect(ARTIFACT_SUBSTAT_ROLLS[sub.stat]).toContain(sub.value);
        }
      }
      expect([...counts].sort()).toEqual([2, 3]);
    });

    it("rolls every slot, and the same seed gives the same artifact", function () {
      expect(new Set(SEEDS.map((s) => rollArtifact(createRng(s)).slot)).size).toBe(4);
      expect(rollArtifact(createRng(7))).toEqual(rollArtifact(createRng(7)));
    });

    it("refuses an unknown slot", function () {
      expect(() => rollArtifact(createRng(1), "head")).toThrowError(RangeError);
    });
  });

  describe("levelling", function () {
    it("goes up one level without changing the artifact given", function () {
      const rng = createRng(2);
      const artifact = rollArtifact(rng);
      const before = JSON.stringify(artifact);
      expect(levelUp(artifact, rng).level).toBe(1);
      expect(JSON.stringify(artifact)).toBe(before);
    });

    it("grows the main stat every level", function () {
      const rng = createRng(3);
      for (const slot of ARTIFACT_SLOTS) {
        let artifact = rollArtifact(rng, slot);
        while (artifact.level < ARTIFACT_MAX_LEVEL) {
          const next = levelUp(artifact, rng);
          expect(getMainStatValue(next)).toBeGreaterThan(getMainStatValue(artifact));
          artifact = next;
        }
      }
    });

    it("changes substats only at +5, +10, +15 and +20", function () {
      for (const seed of SEEDS.slice(0, 20)) {
        const rng = createRng(seed);
        let artifact = rollArtifact(rng);
        while (artifact.level < ARTIFACT_MAX_LEVEL) {
          const next = levelUp(artifact, rng);
          if (next.level % 5 !== 0) {
            expect(next.subs).toEqual(artifact.subs);
          } else if (artifact.subs.length < 4) {
            expect(next.subs.length).toBe(artifact.subs.length + 1);
            expect(next.subs.slice(0, -1)).toEqual(artifact.subs);
          } else {
            const raised = next.subs.filter((sub, i) => sub.value > artifact.subs[i].value);
            expect(raised.length).toBe(1);
            expect(next.subs.length).toBe(4);
          }
          checkSubs(next);
          artifact = next;
        }
        expect(artifact.subs.length).toBe(4);
      }
    });

    it("stops at +20", function () {
      const rng = createRng(4);
      const top = levelTo(rollArtifact(rng), 20, rng);
      expect(levelUp(top, rng)).toBeNull();
      expect(getArtifactLevelCost(top)).toBeNull();
      expect(buyLevel(top, 100000, rng)).toBeNull();
    });

    it("costs more gold each level", function () {
      expect(ARTIFACT_LEVEL_COST.length).toBe(20);
      for (let i = 1; i < ARTIFACT_LEVEL_COST.length; i++) {
        expect(ARTIFACT_LEVEL_COST[i]).toBeGreaterThan(ARTIFACT_LEVEL_COST[i - 1]);
      }
    });

    it("buys a level only with enough gold", function () {
      const rng = createRng(5);
      const artifact = rollArtifact(rng);
      const cost = getArtifactLevelCost(artifact);
      expect(cost).toBe(ARTIFACT_LEVEL_COST[0]);
      expect(buyLevel(artifact, cost - 1, rng)).toBeNull();
      const bought = buyLevel(artifact, cost, rng);
      expect(bought.cost).toBe(cost);
      expect(bought.artifact.level).toBe(1);
    });
  });

  describe("equipping", function () {
    it("puts an artifact in its own slot and hands back what was there", function () {
      const first = bare("brush");
      const second = bare("brush", 3);
      const empty = createLoadout();
      const one = equipArtifact(empty, first);
      expect(one.replaced).toBeNull();
      const two = equipArtifact(one.loadout, second);
      expect(two.replaced).toBe(first);
      expect(two.loadout.brush).toBe(second);
      expect(empty.brush).toBeNull();
      const off = unequipArtifact(two.loadout, "brush");
      expect(off.removed).toBe(second);
      expect(off.loadout).toEqual(createLoadout());
      expect(() => unequipArtifact(empty, "legs")).toThrowError(RangeError);
    });
  });

  describe("set bonus", function () {
    it("gives ATK +18% at two pieces and Ancestral Echo at four", function () {
      expect(getSetBonus(wearing(bare("trowel"))).atkPercent).toBe(0);
      const two = getSetBonus(wearing(bare("trowel"), bare("brush")));
      expect(two.atkPercent).toBe(18);
      expect(two.ancestralEcho).toBeFalse();
      expect(getSetBonus(fullSet()).ancestralEcho).toBeTrue();
    });

    it("gives no stacks without four pieces", function () {
      const loadout = wearing(bare("trowel"), bare("brush"), bare("skull"));
      expect(addEchoStack(createEchoStacks(), loadout)).toEqual(createEchoStacks());
    });

    it("stacks up to four times, +8% ATK and damage each", function () {
      const loadout = fullSet();
      let stacks = createEchoStacks();
      for (let i = 1; i <= 6; i++) {
        stacks = addEchoStack(stacks, loadout);
        const count = Math.min(i, 4);
        expect(stacks.count).toBe(count);
        const bonus = applyStacks(getSetBonus(loadout), stacks);
        expect(bonus.atkPercent).toBe(18 + 8 * count);
        expect(bonus.damagePercent).toBe(8 * count);
      }
      expect(getDamageMultiplier(loadout, stacks)).toBeCloseTo(1.32, 10);
      expect(getDamageMultiplier(loadout)).toBe(1);
    });

    it("loses the stacks after 600 frames, restarted by each gain", function () {
      const loadout = fullSet();
      let stacks = addEchoStack(createEchoStacks(), loadout);
      for (let i = 0; i < 599; i++) {
        stacks = tickEchoStacks(stacks);
      }
      expect(stacks.count).toBe(1);
      stacks = addEchoStack(stacks, loadout);
      expect(stacks).toEqual({ count: 2, frames: 600 });
      for (let i = 0; i < 600; i++) {
        stacks = tickEchoStacks(stacks);
      }
      expect(stacks).toEqual(createEchoStacks());
    });

    it("ignores stacks once a piece is taken off", function () {
      const loadout = unequipArtifact(fullSet(), "skull").loadout;
      expect(getDamageMultiplier(loadout, { count: 4, frames: 100 })).toBe(1);
    });
  });

  describe("stats", function () {
    it("leaves a bare character at the base and keeps other fields", function () {
      expect(computeStats(BASE, createLoadout())).toEqual(BASE);
    });

    it("adds flat main stats and substats", function () {
      const loadout = wearing(bare("trowel", 20, [{ stat: "def", value: 0.5 }]));
      expect(computeStats(BASE, loadout)).toEqual({ hp: 8, atk: 15, def: 5.5, speed: 2 });
    });

    it("takes percentages of the base and adds them before flat values", function () {
      const loadout = wearing(
        bare("lantern", 0, [{ stat: "hpPercent", value: 50 }, { stat: "hp", value: 1 }]),
        bare("skull", 0, [{ stat: "atk", value: 2 }]));
      // DEF 5 +10%; HP 8 +50% +1; ATK 10 +(8 main + 18 set)% +2
      expect(computeStats(BASE, loadout)).toEqual({ hp: 13, atk: 14.6, def: 5.5, speed: 2 });
    });

    it("adds Echo stacks to ATK", function () {
      // ATK 10 +(8 skull + 18 set + 32 stacks)% + 1 trowel
      expect(computeStats(BASE, fullSet(), { count: 4, frames: 1 }).atk).toBe(16.8);
      expect(computeStats(BASE, fullSet()).atk).toBe(13.6);
    });
  });

  describe("saving", function () {
    it("comes back the same through JSON at every level", function () {
      for (const seed of SEEDS.slice(0, 20)) {
        const rng = createRng(seed);
        let artifact = rollArtifact(rng);
        while (artifact !== null) {
          const entry = JSON.parse(JSON.stringify(artifactToSave(artifact)));
          expect(entry.kind).toBe("artifact");
          expect(artifactFromSave(entry)).toEqual(artifact);
          artifact = levelUp(artifact, rng);
        }
      }
    });

    it("refuses anything the game could not have made", function () {
      const good = () => artifactToSave(
        bare("trowel", 0, [{ stat: "hp", value: 0.5 }, { stat: "def", value: 0.5 }]));
      expect(artifactFromSave(good())).not.toBeNull();
      const changes = [
        (e) => { e.kind = "weapon"; },
        (e) => { e.slot = "head"; },
        (e) => { e.slot = "toString"; },
        (e) => { e.main = "hp"; },
        (e) => { e.level = 21; },
        (e) => { e.level = -1; },
        (e) => { e.level = 1.5; },
        (e) => { e.level = 20; }, // too few substats for the level
        (e) => { e.subs = null; },
        (e) => { e.subs = [e.subs[0]]; },
        (e) => { e.subs.push({ stat: "hpPercent", value: 3 }, { stat: "atkPercent", value: 3 }); },
        (e) => { e.subs[1] = null; },
        (e) => { e.subs[1].stat = "hp"; },
        (e) => { e.subs[1].stat = "atk"; }, // the main stat
        (e) => { e.subs[1].stat = "speed"; },
        (e) => { e.subs[1].value = "1"; },
        (e) => { e.subs[1].value = 0; },
        (e) => { e.subs[1].value = Infinity; }
      ];
      changes.forEach((change, i) => {
        const entry = good();
        change(entry);
        expect(artifactFromSave(entry)).withContext("change " + i).toBeNull();
      });
      expect(artifactFromSave(null)).toBeNull();
      expect(artifactFromSave(undefined)).toBeNull();
    });

    it("saves and loads a whole loadout, empty slots included", function () {
      const rng = createRng(9);
      const loadout = wearing(rollArtifact(rng, "trowel"), rollArtifact(rng, "skull"));
      const data = JSON.parse(JSON.stringify(loadoutToSave(loadout)));
      expect(loadoutFromSave(data)).toEqual(loadout);
    });

    it("refuses a loadout with a bad, missing or misplaced piece", function () {
      const data = loadoutToSave(fullSet());
      data.trowel.subs = [{ stat: "hp", value: 0.5 }, { stat: "def", value: 0.5 }];
      expect(loadoutFromSave(null)).toBeNull();
      expect(loadoutFromSave({})).toBeNull();
      expect(loadoutFromSave({ ...loadoutToSave(createLoadout()), brush: data.trowel }))
        .toBeNull();
      expect(loadoutFromSave({ ...loadoutToSave(createLoadout()), brush: 3 })).toBeNull();
    });
  });
});
