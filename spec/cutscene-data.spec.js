// Every shipped cutscene script. No fakeStorage.

describe("CUTSCENES", function () {
  const scripts = Object.values(CUTSCENES);

  it("has scenes keyed by their own id", function () {
    expect(scripts.length).toBeGreaterThan(0);
    for (const [key, script] of Object.entries(CUTSCENES)) {
      expect(script.id).toBe(key);
    }
  });

  it("passes findCutsceneProblems", function () {
    for (const script of scripts) {
      expect(findCutsceneProblems(script)).withContext(script.id).toEqual([]);
    }
  });

  it("only has triggers on stages that exist, and next ids that resolve without a loop", function () {
    for (const script of scripts) {
      const stages = [].concat(script.trigger && script.trigger.stage || []);
      for (const stage of stages) expect(STORY_STAGES).withContext(script.id).toContain(stage);
      const seen = new Set([script.id]);
      let next = script.next;
      while (next !== undefined) {
        expect(CUTSCENES[next]).withContext(script.id + " -> " + next).toBeDefined();
        expect(seen.has(next)).withContext(script.id + " loops").toBe(false);
        seen.add(next);
        next = CUTSCENES[next].next;
      }
    }
  });

  it("plays to the end and commits, with no dead end: the Playhouse arrival", function () {
    const script = CUTSCENES["a1-playhouse-arrival"];
    const run = {
      stage: 0, dungeon: null, autosavePending: false,
      room: { x: 0, y: 0, npcs: [], template: { id: "1" } },
      inOverworld: () => false, inHouse: () => true,
      storyProgress: { bossesBeaten: [], mainRunCleared: false, spire: {}, flags: [], seenCutscenes: [] },
      player: { getCenter: () => ({ x: 0, y: 0 }), inventory: { add() {} } }
    };
    const state = { playing: true, liveEnemies: 0 };
    expect(findDueCutscene(run, state).id).toBe(script.id);
    const player = new CutscenePlayer();
    player.start(script, run);
    let guard = 0;
    while (player.isActive() && guard++ < 5000) {
      player.update(1);
      while (player.advance()) { /* keep talking */ }
    }
    expect(player.isDone()).toBe(true);
    commitCutscene(run, player.takeResult());
    expect(run.storyProgress.seenCutscenes).toEqual([script.id]);
    expect(findDueCutscene(run, state)).toBeNull();
  });
});

describe("Act I cutscenes", function () {
  function makeRun(over = {}) {
    return {
      stage: 0, dungeon: null, autosavePending: false,
      room: { x: 0, y: 0, npcs: [], template: { id: "1" } },
      inOverworld: () => false, inHouse: () => false,
      storyProgress: { bossesBeaten: [], mainRunCleared: false, spire: {}, flags: [], seenCutscenes: [] },
      player: { getCenter: () => ({ x: 100, y: 100 }), inventory: { add: jasmine.createSpy("add") } },
      ...over
    };
  }
  const SAFE = { playing: true, liveEnemies: 0 };

  function playThrough(run, script) {
    const player = new CutscenePlayer();
    player.start(script, run);
    let guard = 0;
    while (player.isActive() && guard++ < 6000) {
      player.update(1);
      while (player.advance()) { /* keep talking */ }
    }
    expect(player.isDone()).toBe(true);
    commitCutscene(run, player.takeResult());
  }

  it("the Cellars scene is due after the first boss, in that dungeon, and pays 150 gold once", function () {
    const run = makeRun({ dungeon: {} });
    expect(findDueCutscene(run, SAFE)).toBeNull();
    run.storyProgress.bossesBeaten = [0];
    const script = findDueCutscene(run, SAFE);
    expect(script.id).toBe("a1-cellars-aftermath");
    playThrough(run, script);
    expect(run.player.inventory.add).toHaveBeenCalledTimes(1);
    expect(findDueCutscene(run, SAFE)).toBeNull();
  });

  it("the Cellars scene waits while the player is wiped and plays after the respawn", function () {
    const run = makeRun({ dungeon: {} });
    run.storyProgress.bossesBeaten = [0];
    expect(findDueCutscene(run, { ...SAFE, wiped: true })).toBeNull();
    expect(findDueCutscene(run, SAFE)).not.toBeNull();
  });

  it("opening night is due in the Playhouse once the main run is cleared", function () {
    const run = makeRun({ inHouse: () => true });
    run.storyProgress.bossesBeaten = [0, 1, 2];
    run.storyProgress.seenCutscenes = ["a1-playhouse-arrival"];
    expect(findDueCutscene(run, SAFE)).toBeNull();
    run.storyProgress.mainRunCleared = true;
    expect(findDueCutscene(run, SAFE).id).toBe("a1-opening-night");
  });

  it("Mossa's walk is due once the walk flag is raised, ends Act I and cannot repeat", function () {
    const run = makeRun({ inOverworld: () => true });
    run.storyProgress.flags = ["mossa-walk"];
    const script = findDueCutscene(run, SAFE);
    expect(script.id).toBe("a1-mossa-walk");
    playThrough(run, script);
    expect(run.storyProgress.flags).toContain("act1-done");
    expect(findDueCutscene(run, SAFE)).toBeNull();
  });

  it("skipping Mossa's walk still ends Act I", function () {
    const run = makeRun({ inOverworld: () => true });
    run.storyProgress.flags = ["mossa-walk"];
    const player = new CutscenePlayer();
    player.start(CUTSCENES["a1-mossa-walk"], run);
    player.update(30);
    player.requestSkip();
    player.requestSkip();
    player.update(100);
    commitCutscene(run, player.takeResult());
    expect(run.storyProgress.flags).toContain("act1-done");
    expect(run.storyProgress.seenCutscenes).toContain("a1-mossa-walk");
  });

  it("Mossa's cleared page raises the walk flag", function () {
    const pages = STORY_LINES.Mossa.finale.cleared;
    const last = pages[pages.length - 1];
    expect(last.choices[0].flag).toBe("mossa-walk");
  });
});
