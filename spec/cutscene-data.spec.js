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
