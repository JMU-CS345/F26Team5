// When a cutscene is due. Plain objects stand in for the run. No fakeStorage.

describe("cutscene triggers", function () {
  const SAFE = { playing: true, liveEnemies: 0 };

  function makeRun(over = {}) {
    return {
      stage: 0,
      dungeon: null,
      room: { template: { id: "1" } },
      storyProgress: { bossesBeaten: [], mainRunCleared: false, spire: {}, flags: [], seenCutscenes: [] },
      inOverworld: () => false,
      inHouse: () => true,
      ...over
    };
  }

  const table = (trigger, extra = {}) => ({ a: { id: "a", trigger, steps: [{ type: "wait", frames: 1 }], ...extra } });

  describe("isCutsceneSafePoint", function () {
    it("is true only while playing with nothing else open", function () {
      expect(isCutsceneSafePoint(SAFE)).toBe(true);
      for (const blocker of ["dialogue", "shop", "training", "menuOpen", "debugOpen", "cutscene", "dead", "wiped"]) {
        expect(isCutsceneSafePoint({ ...SAFE, [blocker]: true })).toBe(false);
      }
      expect(isCutsceneSafePoint({ ...SAFE, liveEnemies: 2 })).toBe(false);
      expect(isCutsceneSafePoint({ liveEnemies: 0 })).toBe(false);
      expect(isCutsceneSafePoint(null)).toBe(false);
    });
  });

  describe("findDueCutscene", function () {
    it("finds a scene whose trigger holds, and not one already seen", function () {
      const run = makeRun();
      expect(findDueCutscene(run, SAFE, table({ stage: "contract" })).id).toBe("a");
      run.storyProgress.seenCutscenes.push("a");
      expect(findDueCutscene(run, SAFE, table({ stage: "contract" }))).toBeNull();
    });

    it("plays a repeatable scene again", function () {
      const run = makeRun();
      run.storyProgress.seenCutscenes.push("a");
      expect(findDueCutscene(run, SAFE, table({ stage: "contract" }, { repeatable: true }))).not.toBeNull();
    });

    it("is not due at an unsafe point, such as when the player is wiped on the boss's last frame", function () {
      const run = makeRun();
      run.storyProgress.bossesBeaten = [0];
      const t = table({ bossesAll: [0] });
      expect(findDueCutscene(run, { ...SAFE, wiped: true }, t)).toBeNull();
      expect(findDueCutscene(run, { ...SAFE, dead: true }, t)).toBeNull();
      expect(findDueCutscene(run, SAFE, t)).not.toBeNull(); // after the respawn
    });

    it("checks stage, flags, bosses, spire stars and seen scenes", function () {
      const run = makeRun();
      run.storyProgress.flags = ["x"];
      run.storyProgress.bossesBeaten = [0];
      run.storyProgress.spire = { 1: 2 };
      run.storyProgress.seenCutscenes = ["first"];
      expect(findDueCutscene(run, SAFE, table({ stage: "two-lives" }))).not.toBeNull();
      expect(findDueCutscene(run, SAFE, table({ stage: ["contract", "finale"] }))).toBeNull();
      expect(findDueCutscene(run, SAFE, table({ flagsAll: ["x"] }))).not.toBeNull();
      expect(findDueCutscene(run, SAFE, table({ flagsAll: ["x", "y"] }))).toBeNull();
      expect(findDueCutscene(run, SAFE, table({ flagsNone: ["x"] }))).toBeNull();
      expect(findDueCutscene(run, SAFE, table({ bossesAll: [0, 1] }))).toBeNull();
      expect(findDueCutscene(run, SAFE, table({ spire: { floor: 1, stars: 2 } }))).not.toBeNull();
      expect(findDueCutscene(run, SAFE, table({ spire: { floor: 2, stars: 1 } }))).toBeNull();
      expect(findDueCutscene(run, SAFE, table({ seenAll: ["first"] }))).not.toBeNull();
      expect(findDueCutscene(run, SAFE, table({ seenAll: ["second"] }))).toBeNull();
    });

    it("checks the place: house, region, overworld and dungeon", function () {
      const inHouse = makeRun();
      expect(findDueCutscene(inHouse, SAFE, table({ place: { kind: "house", region: 0, house: "1" } }))).not.toBeNull();
      expect(findDueCutscene(inHouse, SAFE, table({ place: { kind: "house", region: 0, house: "2" } }))).toBeNull();
      expect(findDueCutscene(inHouse, SAFE, table({ place: { kind: "house", region: 1, house: "1" } }))).toBeNull();
      expect(findDueCutscene(inHouse, SAFE, table({ place: { kind: "overworld" } }))).toBeNull();
      const outside = makeRun({ inHouse: () => false, inOverworld: () => true });
      expect(findDueCutscene(outside, SAFE, table({ place: { kind: "overworld", region: 0 } }))).not.toBeNull();
      const delving = makeRun({ inHouse: () => false, dungeon: {} });
      expect(findDueCutscene(delving, SAFE, table({ place: { kind: "dungeon" } }))).not.toBeNull();
      expect(findDueCutscene(delving, SAFE, table({ place: { kind: "domain", domain: "monastery" } }))).toBeNull();
    });

    it("does not care which party member is out, because it reads only saved story state", function () {
      const run = makeRun();
      run.player = { party: { active: 2 } };
      expect(findDueCutscene(run, SAFE, table({ stage: "contract" }))).not.toBeNull();
    });

    it("Unlock all (mainRunCleared with no boss beaten) makes no later act's scene due", function () {
      const run = makeRun();
      run.storyProgress.mainRunCleared = true;
      expect(findDueCutscene(run, SAFE, table({ bossesAll: [2], flagsAll: ["cleared"] }))).toBeNull();
    });

    it("returns null with no run", function () {
      expect(findDueCutscene(null, SAFE)).toBeNull();
    });
  });
});
