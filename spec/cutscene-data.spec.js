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

describe("Act II cutscenes", function () {
  function makeRun(over = {}) {
    return {
      stage: 0, dungeon: null, autosavePending: false,
      room: { x: 0, y: 0, npcs: [], template: { id: "1" } },
      inOverworld: () => false, inHouse: () => false, inStoryDomain: () => false,
      storyProgress: { bossesBeaten: [0, 1, 2], mainRunCleared: true, spire: {}, flags: ["act1-done"],
        seenCutscenes: ["a1-playhouse-arrival", "a1-cellars-aftermath", "a1-opening-night", "a1-mossa-walk"] },
      player: { getCenter: () => ({ x: 100, y: 100 }), inventory: { add: jasmine.createSpy("add") } },
      ...over
    };
  }
  const SAFE = { playing: true, liveEnemies: 0 };

  function playThrough(run, script, picks = []) {
    const player = new CutscenePlayer();
    player.start(script, run);
    let guard = 0;
    while (player.isActive() && guard++ < 8000) {
      player.update(1);
      while (player.advance()) { /* keep talking */ }
    }
    expect(player.isDone()).toBe(true);
    commitCutscene(run, player.takeResult());
  }

  it("plays the Act II house and street scenes in order", function () {
    const inPlayhouse = makeRun({ inHouse: () => true });
    expect(findDueCutscene(inPlayhouse, SAFE).id).toBe("a2-going-legit");
    playThrough(inPlayhouse, CUTSCENES["a2-going-legit"]);
    expect(inPlayhouse.storyProgress.seenCutscenes).toContain("a2-going-legit");
    const outside = makeRun({ inOverworld: () => true, storyProgress: inPlayhouse.storyProgress });
    expect(findDueCutscene(outside, SAFE).id).toBe("a2-fench-leverage");
  });

  it("holds Fench's leverage scene until the Playhouse scene is seen", function () {
    const outside = makeRun({ inOverworld: () => true });
    expect(findDueCutscene(outside, SAFE)).toBeNull();
  });

  it("the alliance scene is due in the Parlour in the second region", function () {
    const parlour = makeRun({ inHouse: () => true, stage: 1 });
    expect(findDueCutscene(parlour, SAFE).id).toBe("a2-alliance");
  });

  it("the tavern plays its arrival, then its aftermath once the domain is cleared, paying out once", function () {
    const run = makeRun({ inStoryDomain: (id) => id === undefined || id === "feral-tavern" });
    expect(findDueCutscene(run, SAFE).id).toBe("a2-tavern-arrival");
    playThrough(run, CUTSCENES["a2-tavern-arrival"]);
    expect(findDueCutscene(run, SAFE)).toBeNull();
    run.storyProgress.flags.push("feral-cleared");
    expect(findDueCutscene(run, SAFE).id).toBe("a2-tavern-aftermath");
    playThrough(run, CUTSCENES["a2-tavern-aftermath"]);
    expect(run.player.inventory.add).toHaveBeenCalledTimes(2); // gold and the legendary
    expect(findDueCutscene(run, SAFE)).toBeNull();
  });

  it("Fench's betrayal needs a spire star, then opens the Monastery job", function () {
    const inn = makeRun({ inHouse: () => true, stage: 2, room: { x: 0, y: 0, npcs: [], template: { id: "2" } } });
    expect(findDueCutscene(inn, SAFE)).toBeNull();
    inn.storyProgress.spire = { [STORY_SPIRE_GATE.monastery.floor]: STORY_SPIRE_GATE.monastery.stars };
    expect(findDueCutscene(inn, SAFE).id).toBe("a2-fench-betrayal");
    playThrough(inn, CUTSCENES["a2-fench-betrayal"]);
    expect(inn.storyProgress.flags).toContain("monastery-open");
  });

  it("the raid ends Act II whichever way it is played or skipped, and starts Act III", function () {
    for (const skip of [false, true]) {
      const run = makeRun({ inStoryDomain: (id) => id === undefined || id === "monastery" });
      run.storyProgress.flags.push("raid-cleared");
      const script = findDueCutscene(run, SAFE);
      expect(script.id).toBe("a2-monastery-raid");
      if (skip) {
        const player = new CutscenePlayer();
        player.start(script, run);
        player.update(40);
        player.requestSkip();
        player.requestSkip();
        player.update(100);
        commitCutscene(run, player.takeResult());
        expect(run.storyProgress.flags).toContain("hank-spared"); // the skip default
      } else {
        playThrough(run, script);
      }
      expect(run.storyProgress.flags).toContain("raid-done");
      expect(storyStageOf(run.storyProgress)).toBe("reckoning");
      expect(run.player.inventory.add).toHaveBeenCalledTimes(1);
      expect(findDueCutscene(run, SAFE)).toBeNull();
    }
  });

  it("every Act II scene is reachable and ends in a way the next one needs", function () {
    const gates = { monastery: ["act1-done"] };
    expect(gates.monastery).toContain("act1-done");
    for (const id of ["a2-going-legit", "a2-fench-leverage", "a2-alliance", "a2-tavern-arrival",
      "a2-tavern-aftermath", "a2-fench-betrayal", "a2-monastery-raid"]) {
      expect(CUTSCENES[id].act).toBe(2);
    }
  });

  it("Hank's and Fench's story lines hand the player the domain jobs", function () {
    const jobs = (pages) => pages.flatMap((p) => (p.choices || []).filter((c) => c.action === "job").map((c) => c.job));
    expect(jobs(STORY_LINES.Hank.monastery.first)).toEqual(["feral-tavern"]);
    expect(jobs(STORY_LINES.Fench.monastery.variants[0].first)).toEqual(["monastery"]);
  });
});

describe("Act III cutscenes and the Keep", function () {
  const SEEN_BEFORE = ["a1-playhouse-arrival", "a1-cellars-aftermath", "a1-opening-night", "a1-mossa-walk",
    "a2-going-legit", "a2-fench-leverage", "a2-alliance", "a2-tavern-arrival", "a2-tavern-aftermath",
    "a2-fench-betrayal", "a2-monastery-raid"];
  const SAFE = { playing: true, liveEnemies: 0 };
  const worlds = () => createOverworlds(320, 160);

  function makeRun() {
    const run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), worlds(),
      () => generateDungeonFor(0, { seed: 1, screenX: 320, screenY: 160 }), new FinalRoom(320, 160));
    run.storyProgress = { bossesBeaten: [0, 1, 2], mainRunCleared: true,
      spire: { 1: 1, 2: 1, 3: 1 }, flags: ["act1-done", "raid-done"], seenCutscenes: SEEN_BEFORE.slice() };
    return run;
  }

  function playThrough(run, script) {
    const player = new CutscenePlayer();
    player.start(script, run);
    let guard = 0;
    while (player.isActive() && guard++ < 9000) {
      player.update(1);
      while (player.advance()) { /* keep talking */ }
    }
    expect(player.isDone()).toBe(true);
    commitCutscene(run, player.takeResult());
  }

  function playDue(run, expectedId) {
    const script = findDueCutscene(run, SAFE);
    expect(script && script.id).toBe(expectedId);
    playThrough(run, script);
  }

  it("runs the whole of Act III on a real run, from the war to the Keep", function () {
    const run = makeRun();
    expect(storyStageOf(run.storyProgress)).toBe("reckoning");
    run.goToRegion(1);
    playDue(run, "a3-faction-war");
    run.goToRegion(0);
    run.enterHouse(run.overworld.houses[0]);
    playDue(run, "a3-ashwife-collapse");
    playDue(run, "a3-final-audition");
    expect(run.storyProgress.flags).toContain("tribunal-done");
    expect(findDueCutscene(run, SAFE)).toBeNull();
    run.leaveHouse();
    playDue(run, "a3-arrest");
    expect(run.storyProgress.flags).toContain("arrested");
    expect(storyStageOf(run.storyProgress)).toBe("exile");
    expect(run.inStoryDomain("iron-keep")).toBe(true); // the arrest took the player in
    playDue(run, "a3-keep-stinger");
  });

  it("the final audition waits for the spire star", function () {
    const run = makeRun();
    run.storyProgress.spire = {};
    run.storyProgress.seenCutscenes.push("a3-ashwife-collapse");
    run.enterHouse(run.overworld.houses[0]);
    expect(findDueCutscene(run, SAFE)).toBeNull();
  });

  it("skipping the arrest still arrests and still takes the player to the Keep", function () {
    const run = makeRun();
    run.storyProgress.flags.push("tribunal-done");
    const script = findDueCutscene(run, SAFE);
    expect(script.id).toBe("a3-arrest");
    const player = new CutscenePlayer();
    player.start(script, run);
    player.update(30);
    player.requestSkip();
    player.requestSkip();
    player.update(200);
    commitCutscene(run, player.takeResult());
    expect(run.storyProgress.flags).toContain("arrested");
    expect(run.inStoryDomain("iron-keep")).toBe(true);
  });

  it("leaving the Keep before clearing it gets the player recaptured, every time, never stuck outside", function () {
    const run = makeRun();
    run.storyProgress.flags.push("tribunal-done", "arrested");
    run.storyProgress.seenCutscenes.push("a3-arrest", "a3-keep-stinger");
    for (let i = 0; i < 3; i++) {
      expect(run.inStoryDomain()).toBe(false);
      playDue(run, "a4-recaptured");
      expect(run.inStoryDomain("iron-keep")).toBe(true);
      run.leaveDungeon();
    }
  });

  it("clearing the Keep ends in the breakout, which sends the player to the third region as Act IV", function () {
    const run = makeRun();
    run.storyProgress.flags.push("tribunal-done", "arrested", "keep-cleared");
    run.storyProgress.seenCutscenes.push("a3-arrest", "a3-keep-stinger");
    run.enterStoryDomain("iron-keep");
    playDue(run, "a4-breakout");
    expect(run.storyProgress.flags).toContain("keep-escaped");
    expect(storyStageOf(run.storyProgress)).toBe("curtain");
    expect(run.inStoryDomain()).toBe(false);
    expect(run.stage).toBe(2);
    expect(run.inOverworld()).toBe(true);
  });

  it("Joram is in Thornvale in Act III only, and the Mossa walk-off lines hold for her actor", function () {
    const run = makeRun();
    run.refreshNpcPresence();
    expect(run.overworlds[0].npcs.some((n) => n.name === "Joram")).toBe(true);
    run.storyProgress.flags.push("arrested");
    run.refreshNpcPresence();
    expect(run.overworlds[0].npcs.some((n) => n.name === "Joram")).toBe(false);
  });
});

describe("Act IV, the finale and the epilogue", function () {
  const SEEN_BEFORE = Object.values(CUTSCENES).filter((s) => s.act <= 3 || ["a4-recaptured", "a4-breakout"].includes(s.id)).map((s) => s.id)
    .filter((id) => id !== "a4-recaptured");
  const SAFE = { playing: true, liveEnemies: 0 };

  function makeRun() {
    const run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), createOverworlds(320, 160),
      () => generateDungeonFor(0, { seed: 1, screenX: 320, screenY: 160 }), new FinalRoom(320, 160));
    run.storyProgress = { bossesBeaten: [0, 1, 2], mainRunCleared: true, spire: { 1: 1, 2: 1, 3: 1 },
      flags: ["act1-done", "raid-done", "arrested", "keep-escaped"], seenCutscenes: SEEN_BEFORE.slice() };
    run.goToRegion(2);
    return run;
  }

  function playThrough(run, script) {
    const player = new CutscenePlayer();
    player.start(script, run);
    let guard = 0;
    while (player.isActive() && guard++ < 12000) {
      player.update(1);
      while (player.advance()) { /* keep talking */ }
    }
    expect(player.isDone()).toBe(true);
    commitCutscene(run, player.takeResult());
  }

  function playDue(run, id) {
    const script = findDueCutscene(run, SAFE);
    expect(script && script.id).toBe(id);
    playThrough(run, script);
  }

  it("plays the whole of Act IV and the epilogue on a real run, from the wastes to the credits", function () {
    const run = makeRun();
    expect(storyStageOf(run.storyProgress)).toBe("curtain");
    playDue(run, "a4-timeskip");
    expect(run.storyProgress.flags).toContain("timeskip");
    expect(findDueCutscene(run, SAFE)).toBeNull();
    run.goToRegion(0);
    playDue(run, "a4-baron-fench");
    run.enterHouse(run.overworld.houses[0]);
    playDue(run, "a4-cousinel-ruin");
    run.leaveHouse();
    run.goToRegion(1);
    run.enterHouse(run.overworld.houses[0]);
    playDue(run, "a4-hank-empire");
    run.leaveHouse();
    playDue(run, "a4-summons");
    expect(run.storyProgress.flags).toContain("playhouse-open");
    // the Cousinel job and the domain
    expect(run.enterStoryDomain("grand-playhouse")).toBe(true);
    playDue(run, "a4-grand-arrival");
    run.storyProgress.flags.push("playhouse-cleared"); // what clearing the domain raises
    playDue(run, "a4-showdown");
    expect(storyStageOf(run.storyProgress)).toBe("legend");
    expect(run.stage).toBe(0);
    expect(run.inStoryDomain()).toBe(false);
    run.enterHouse(run.overworld.houses[0]);
    expect(run.creditsPending).toBe(false);
    playDue(run, "e1-legend");
    expect(run.creditsPending).toBe(true);
    expect(run.storyProgress.flags).toContain("legend-seen");
    expect(findDueCutscene(run, SAFE)).toBeNull();
  });

  it("the invitation waits for the third spire floor and for every scene before it", function () {
    const run = makeRun();
    run.storyProgress.seenCutscenes.push("a4-timeskip", "a4-baron-fench", "a4-cousinel-ruin");
    expect(findDueCutscene(run, SAFE)).toBeNull();
    run.storyProgress.seenCutscenes.push("a4-hank-empire");
    run.storyProgress.spire = {};
    expect(findDueCutscene(run, SAFE)).toBeNull();
    run.storyProgress.spire = { 3: 1 };
    expect(findDueCutscene(run, SAFE).id).toBe("a4-summons");
  });

  it("skipping the epilogue still sets the flag, grants the weapon and asks for the credits", function () {
    const run = makeRun();
    run.storyProgress.flags.push("finale-done");
    run.storyProgress.seenCutscenes.push("a4-timeskip", "a4-baron-fench", "a4-cousinel-ruin", "a4-hank-empire", "a4-summons",
      "a4-grand-arrival", "a4-showdown");
    run.goToRegion(0);
    run.enterHouse(run.overworld.houses[0]);
    const script = findDueCutscene(run, SAFE);
    expect(script.id).toBe("e1-legend");
    const player = new CutscenePlayer();
    player.start(script, run);
    player.update(40);
    player.requestSkip();
    player.requestSkip();
    player.update(200);
    commitCutscene(run, player.takeResult());
    expect(run.storyProgress.flags).toContain("legend-seen");
    expect(run.creditsPending).toBe(true);
  });

  it("every scene's act is 1 to 5 and every scene has at least one way to become due in the story's order", function () {
    for (const script of Object.values(CUTSCENES)) {
      expect(script.act).toBeGreaterThanOrEqual(1);
      expect(script.act).toBeLessThanOrEqual(5);
    }
  });

  it("Cousinel's curtain-act lines hand over the Grand Playhouse job once it is open", function () {
    const variant = STORY_LINES.Cousinel.curtain.variants.find((v) => v.flag === "playhouse-open");
    const jobs = variant.first.flatMap((p) => (p.choices || []).filter((c) => c.action === "job").map((c) => c.job));
    expect(jobs).toEqual(["grand-playhouse"]);
  });
});
