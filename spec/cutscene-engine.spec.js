// The cutscene engine: playing, skipping and committing. Plain objects stand in for the run, so
// nothing here needs a canvas. No fakeStorage.

describe("CutscenePlayer", function () {
  function makeRun(extra = {}) {
    return {
      storyProgress: { bossesBeaten: [], mainRunCleared: false, spire: {}, flags: [], seenCutscenes: [] },
      room: { x: 0, y: 0, npcs: [{ name: "Cousinel", pos: { x: 100, y: 60 }, length: 12, width: 12 }] },
      player: { getCenter: () => ({ x: 10, y: 20 }), inventory: { add: jasmine.createSpy("add") } },
      autosavePending: false,
      ...extra
    };
  }

  function play(script, run = makeRun(), frames = 2000) {
    const player = new CutscenePlayer();
    player.start(script, run);
    player.update(frames);
    return player;
  }

  const WAIT = { id: "t-wait", steps: [{ type: "wait", frames: 30 }] };

  describe("state machine", function () {
    it("is idle, then active after start, then done", function () {
      const player = new CutscenePlayer();
      expect(player.isActive()).toBe(false);
      expect(player.start(WAIT, makeRun())).toBe(true);
      expect(player.isActive()).toBe(true);
      expect(player.isDone()).toBe(false);
      player.update(2000);
      expect(player.isActive()).toBe(false);
      expect(player.isDone()).toBe(true);
    });

    it("refuses a script without steps, and a second start while playing", function () {
      const player = new CutscenePlayer();
      expect(player.start({ id: "x" }, makeRun())).toBe(false);
      player.start(WAIT, makeRun());
      expect(player.start(WAIT, makeRun())).toBe(false);
    });

    it("slides the bars in at the start and out at the end", function () {
      const player = new CutscenePlayer();
      player.start({ id: "t-bars", steps: [{ type: "wait", frames: 100 }] }, makeRun());
      expect(player.view().letterbox).toBe(0);
      player.update(CUTSCENE_BAR_FRAMES + 5);
      expect(player.view().letterbox).toBe(1);
      player.update(100);
      expect(player.view().letterbox).toBeLessThan(1);
      player.update(1000);
      expect(player.view().letterbox).toBe(0);
    });

    it("can be started again once it is done", function () {
      const player = play(WAIT);
      expect(player.start(WAIT, makeRun())).toBe(true);
    });
  });

  describe("steps", function () {
    it("a wait holds the script for its frames", function () {
      const player = new CutscenePlayer();
      player.start({ id: "t", steps: [{ type: "wait", frames: 50 }, { type: "setFlag", flag: "after" }] }, makeRun());
      player.update(CUTSCENE_BAR_FRAMES + 40);
      expect(player.effects.length).toBe(0);
      player.update(15);
      expect(player.effects).toEqual([{ type: "setFlag", flag: "after" }]);
    });

    it("pans the camera to a tile and back to the player", function () {
      const player = new CutscenePlayer();
      player.start({ id: "t", steps: [
        { type: "cameraPan", to: { col: 2, row: 3 }, frames: 10 },
        { type: "wait", frames: 20 },
        { type: "cameraPan", to: "player", frames: 10 }
      ] }, makeRun());
      expect(player.view().camera).toBeNull();
      player.update(CUTSCENE_BAR_FRAMES + 12);
      const size = typeof TILE_SIZE !== "undefined" ? TILE_SIZE : CUTSCENE_FALLBACK_TILE;
      expect(player.view().camera).toEqual({ x: 2.5 * size, y: 3.5 * size });
      player.update(40);
      expect(player.view().camera).toBeNull();
    });

    it("moves an actor from where its NPC stands", function () {
      const player = new CutscenePlayer();
      player.start({ id: "t", steps: [{ type: "moveActor", actor: "Cousinel", to: { col: 5, row: 5 }, frames: 10 }] }, makeRun());
      player.update(CUTSCENE_BAR_FRAMES + 1);
      const mid = player.view().actors.find((a) => a.name === "Cousinel");
      expect(mid.x).toBeGreaterThan(100 - 1);
      player.update(10);
      const size = typeof TILE_SIZE !== "undefined" ? TILE_SIZE : CUTSCENE_FALLBACK_TILE;
      expect(player.view().actors[0].x).toBeCloseTo(5.5 * size, 5);
    });

    it("a moved actor is drawn by the overlay, and tile offsets are from the player", function () {
      const player = new CutscenePlayer();
      player.start({ id: "t", steps: [{ type: "moveActor", actor: "Hank", from: { dx: -4, dy: 0 }, to: { dx: -2, dy: 1 }, frames: 5 }] }, makeRun());
      player.update(CUTSCENE_BAR_FRAMES + 10);
      const size = typeof TILE_SIZE !== "undefined" ? TILE_SIZE : CUTSCENE_FALLBACK_TILE;
      const actor = player.view().actors[0];
      expect(actor.spawned).toBe(true);
      expect(actor.x).toBeCloseTo(10 - 2 * size, 5);
      expect(actor.y).toBeCloseTo(20 + size, 5);
    });

    it("emotes fade out, poses stay, flash and shake and tint show in the view", function () {
      const player = new CutscenePlayer();
      player.start({ id: "t", steps: [
        { type: "emote", actor: "Cousinel", glyph: "!", frames: 5 },
        { type: "setPose", actor: "Cousinel", pose: "down" },
        { type: "flash", frames: 10 },
        { type: "shake", frames: 10, power: 3 },
        { type: "tint", color: [1, 2, 3], alpha: 80, frames: 10 },
        { type: "wait", frames: 100 }
      ] }, makeRun());
      player.update(CUTSCENE_BAR_FRAMES + 1);
      let view = player.view();
      expect(view.actors[0].emote).toBe("!");
      expect(view.actors[0].pose).toBe("down");
      expect(view.flash).toBeGreaterThan(0);
      expect(view.shake).toBe(3);
      expect(view.tint.alpha).toBeGreaterThan(0);
      player.update(15);
      view = player.view();
      expect(view.actors[0].emote).toBeNull();
      expect(view.flash).toBe(0);
      expect(view.shake).toBe(0);
      expect(view.tint).toEqual({ color: [1, 2, 3], alpha: 80 });
    });

    it("shows a title card that fades and ends", function () {
      const player = new CutscenePlayer();
      player.start({ id: "t", steps: [{ type: "title", text: "ACT II", frames: 40 }] }, makeRun());
      player.update(CUTSCENE_BAR_FRAMES + 20);
      expect(player.view().title.text).toBe("ACT II");
      expect(player.view().title.alpha).toBe(1);
      player.update(30);
      expect(player.view().title).toBeNull();
    });

    it("hands out sound names once", function () {
      const player = play({ id: "t", steps: [{ type: "sfx", name: "chest" }] });
      expect(player.takeSounds()).toEqual(["chest"]);
      expect(player.takeSounds()).toEqual([]);
    });

    it("takes the branch its flag decides, from stored flags and raised ones", function () {
      const run = makeRun();
      run.storyProgress.flags = ["held"];
      const branch = (flag) => ({ id: "t", steps: [{ type: "branch", ifFlag: flag,
        then: [{ type: "setFlag", flag: "yes" }], else: [{ type: "setFlag", flag: "no" }] }] });
      expect(play(branch("held"), run).effects).toEqual([{ type: "setFlag", flag: "yes" }]);
      expect(play(branch("other"), run).effects).toEqual([{ type: "setFlag", flag: "no" }]);
      const notBranch = { id: "t", steps: [{ type: "branch", ifNotFlag: "held", then: [{ type: "setFlag", flag: "gone" }] }] };
      expect(play(notBranch, run).effects).toEqual([]);
    });
  });

  describe("dialogue", function () {
    const TALK = { id: "t-talk", steps: [
      { type: "dialogue", speaker: "Cousinel", pages: [
        "Hello.",
        { id: "ask", text: "Well?", choices: [
          { label: "Yes", goto: "yes", flag: "said-yes", skipDefault: true },
          { label: "No", goto: "no", flag: "said-no" }
        ] },
        { id: "yes", text: "Good.", choices: [{ label: "Bye", action: "end" }] },
        { id: "no", text: "Pity." }
      ] },
      { type: "setFlag", flag: "after-talk" }
    ] };

    function openTalk(run = makeRun()) {
      const player = new CutscenePlayer();
      player.start(TALK, run);
      player.update(CUTSCENE_BAR_FRAMES + 1);
      return player;
    }

    it("shows the dialogue box and the speaker while it holds", function () {
      const player = openTalk();
      const view = player.view();
      expect(view.dialogue.isActive()).toBe(true);
      expect(view.speaker).toBe("Cousinel");
    });

    it("moves through pages, raises the picked flag and carries on", function () {
      const player = openTalk();
      player.update(60);
      player.advance(); // on to the question
      player.update(60);
      player.moveChoice(1);
      player.advance(); // picks "No", which goes to its own page
      player.update(60);
      player.advance(); // the last page ends the conversation
      player.update(5);
      expect(player.effects.map((e) => e.flag)).toEqual(["said-no", "after-talk"]);
      expect(player.view().dialogue).toBeNull();
    });

    it("ignores advance when no dialogue is open", function () {
      const player = new CutscenePlayer();
      player.start(WAIT, makeRun());
      expect(player.advance()).toBe(false);
    });
  });

  describe("skip", function () {
    const SCRIPT = { id: "t-skip", steps: [
      { type: "wait", frames: 500 },
      { type: "dialogue", speaker: "Cousinel", pages: [
        { id: "ask", text: "Well?", choices: [
          { label: "Yes", flag: "said-yes", skipDefault: true },
          { label: "No", flag: "said-no" }
        ] }
      ] },
      { type: "branch", ifFlag: "said-yes", then: [
        { type: "grantItem", gold: 100 },
        { type: "enterDomain", domain: "monastery" }
      ], else: [{ type: "grantItem", gold: 1 }] },
      { type: "setFlag", flag: "done" }
    ] };

    it("the first Esc only shows the prompt, a second one skips", function () {
      const player = new CutscenePlayer();
      player.start(SCRIPT, makeRun());
      player.update(30);
      expect(player.requestSkip()).toBe(false);
      expect(player.view().skipPrompt).toBe(true);
      expect(player.requestSkip()).toBe(true);
      player.update(2000);
      expect(player.isDone()).toBe(true);
    });

    it("the prompt times out", function () {
      const player = new CutscenePlayer();
      player.start(SCRIPT, makeRun());
      player.update(30);
      player.requestSkip();
      player.update(CUTSCENE_SKIP_WINDOW + 1);
      expect(player.view().skipPrompt).toBe(false);
      expect(player.requestSkip()).toBe(false);
    });

    it("applies every effect on the path, with each choice's skipDefault", function () {
      const player = new CutscenePlayer();
      player.start(SCRIPT, makeRun());
      player.update(30);
      player.skip();
      expect(player.effects).toEqual([
        { type: "setFlag", flag: "said-yes" },
        { type: "grantItem", gold: 100 },
        { type: "enterDomain", domain: "monastery" },
        { type: "setFlag", flag: "done" }
      ]);
    });

    it("keeps a flag the player already picked and takes defaults for the rest of a conversation", function () {
      const script = { id: "t", steps: [{ type: "dialogue", speaker: "Cousinel", pages: [
        { id: "a", text: "One?", choices: [{ label: "A", flag: "pick-a", goto: "b", skipDefault: true }, { label: "B", flag: "pick-b", goto: "b" }] },
        { id: "b", text: "Two?", choices: [{ label: "C", flag: "pick-c", skipDefault: true }, { label: "D", flag: "pick-d" }] }
      ] }] };
      const player = new CutscenePlayer();
      player.start(script, makeRun());
      player.update(CUTSCENE_BAR_FRAMES + 1);
      player.update(60);
      player.moveChoice(1);
      player.advance(); // picks B, now on page "b"
      player.skip();
      expect(player.effects.map((e) => e.flag)).toEqual(["pick-b", "pick-c"]);
    });

    it("skips while the bars are still opening", function () {
      const player = new CutscenePlayer();
      player.start(SCRIPT, makeRun());
      player.skip();
      expect(player.effects.length).toBe(4);
    });

    it("does nothing during the closing slide", function () {
      const player = play(WAIT, makeRun(), CUTSCENE_BAR_FRAMES + 40);
      expect(player.isActive()).toBe(true);
      expect(player.requestSkip()).toBe(false);
    });
  });

  describe("commitCutscene", function () {
    const SCRIPT = { id: "t-commit", steps: [
      { type: "setFlag", flag: "raid-done" },
      { type: "grantItem", gold: 150 },
      { type: "enterDomain", domain: "monastery" }
    ] };

    it("applies nothing before the scene ends", function () {
      const run = makeRun();
      const player = new CutscenePlayer();
      player.start(SCRIPT, run);
      player.update(CUTSCENE_BAR_FRAMES + 5);
      expect(player.takeResult()).toBeNull();
      expect(run.storyProgress.flags).toEqual([]);
      expect(run.player.inventory.add).not.toHaveBeenCalled();
    });

    it("applies the effects together, marks the scene seen and asks for a save", function () {
      const run = makeRun({ enterStoryDomain: jasmine.createSpy("enterStoryDomain") });
      const player = play(SCRIPT, run);
      expect(commitCutscene(run, player.takeResult())).toBe(true);
      expect(run.storyProgress.flags).toEqual(["raid-done"]);
      expect(run.player.inventory.add).toHaveBeenCalledTimes(1);
      expect(run.enterStoryDomain).toHaveBeenCalledWith("monastery");
      expect(run.storyProgress.seenCutscenes).toEqual(["t-commit"]);
      expect(run.autosavePending).toBe(true);
    });

    it("is idempotent: a second commit grants nothing", function () {
      const run = makeRun();
      const result = play(SCRIPT, run).takeResult();
      expect(commitCutscene(run, result)).toBe(true);
      expect(commitCutscene(run, result)).toBe(false);
      expect(run.player.inventory.add).toHaveBeenCalledTimes(1);
    });

    it("a skip commits the same effects as playing through", function () {
      const run = makeRun();
      const player = new CutscenePlayer();
      player.start(SCRIPT, run);
      player.skip();
      player.update(2000);
      commitCutscene(run, player.takeResult());
      expect(run.storyProgress.flags).toEqual(["raid-done"]);
      expect(run.storyProgress.seenCutscenes).toEqual(["t-commit"]);
    });

    it("a preview commits nothing", function () {
      const run = makeRun();
      const player = new CutscenePlayer();
      player.start(SCRIPT, run, { preview: true });
      player.update(2000);
      expect(commitCutscene(run, player.takeResult())).toBe(false);
      expect(run.storyProgress.flags).toEqual([]);
      expect(run.storyProgress.seenCutscenes).toEqual([]);
    });

    it("a repeatable scene is not marked seen and commits every time", function () {
      const run = makeRun();
      const script = { ...SCRIPT, id: "t-again", repeatable: true };
      commitCutscene(run, play(script, run).takeResult());
      commitCutscene(run, play(script, run).takeResult());
      expect(run.storyProgress.seenCutscenes).toEqual([]);
      expect(run.player.inventory.add).toHaveBeenCalledTimes(2);
    });

    it("gives the result once", function () {
      const player = play(SCRIPT);
      expect(player.takeResult()).not.toBeNull();
      expect(player.takeResult()).toBeNull();
    });
  });
});

describe("findCutsceneProblems", function () {
  const ok = () => ({ id: "t-ok", steps: [{ type: "wait", frames: 5 }] });

  it("finds nothing wrong with a good script", function () {
    expect(findCutsceneProblems(ok())).toEqual([]);
  });

  it("reports a bad id, missing steps and unknown step types", function () {
    expect(findCutsceneProblems({ id: "Bad Id!", steps: [{ type: "wait", frames: 1 }] }).length).toBe(1);
    expect(findCutsceneProblems({ id: "t" }).length).toBe(1);
    expect(findCutsceneProblems({ id: "t", steps: [{ type: "explode" }] })[0]).toContain("unknown step type");
    expect(findCutsceneProblems(null)).toEqual(["not a script"]);
  });

  it("reports missing frames, unknown actors, bad flags and empty grants", function () {
    const problems = findCutsceneProblems({ id: "t", steps: [
      { type: "wait" },
      { type: "emote", actor: "Nobody", glyph: "!", frames: 5 },
      { type: "setFlag", flag: "Bad Flag!" },
      { type: "grantItem" },
      { type: "grantItem", item: "NoSuchItem" },
      { type: "enterDomain" }
    ] });
    expect(problems.length).toBe(6);
  });

  it("checks dialogue: speaker, long pages, long labels and a missing skipDefault", function () {
    const long = "x".repeat(171);
    const problems = findCutsceneProblems({ id: "t", steps: [{ type: "dialogue", speaker: "Nobody", pages: [
      long,
      { id: "a", text: "Hi", choices: [{ label: "y".repeat(27), goto: "a" }, { label: "B", goto: "a" }] }
    ] }] });
    expect(problems.some((p) => p.includes("unknown speaker"))).toBe(true);
    expect(problems.some((p) => p.includes("page over"))).toBe(true);
    expect(problems.some((p) => p.includes("label over"))).toBe(true);
    expect(problems.some((p) => p.includes("skipDefault"))).toBe(true);
  });

  it("checks inside both arms of a branch", function () {
    const problems = findCutsceneProblems({ id: "t", steps: [{ type: "branch", ifFlag: "a",
      then: [{ type: "wait" }], else: [{ type: "explode" }] }] });
    expect(problems.length).toBe(2);
    expect(findCutsceneProblems({ id: "t", steps: [{ type: "branch", then: [] }] }).length).toBe(1);
  });
});
