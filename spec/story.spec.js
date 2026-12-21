// The Barrow story model: stages, flags and dialogue picking.

describe("storyStageOf", function () {
  const stage = (bossesBeaten) => storyStageOf({ bossesBeaten });

  it("follows the bosses beaten", function () {
    expect(stage([])).toBe("contract");
    expect(stage([0])).toBe("two-lives");
    expect(stage([0, 1])).toBe("loose-ends");
    expect(stage([0, 1, 2])).toBe("finale");
  });

  it("does not depend on order", function () {
    expect(stage([1, 0])).toBe("loose-ends");
    expect(stage([2, 1, 0])).toBe("finale");
  });
});

describe("storyFlagsOf", function () {
  it("adds cleared only when the main run is cleared", function () {
    expect(storyFlagsOf({ flags: ["a"], mainRunCleared: false }).has("cleared")).toBe(false);
    const flags = storyFlagsOf({ flags: ["a"], mainRunCleared: true });
    expect(flags.has("cleared")).toBe(true);
    expect(flags.has("a")).toBe(true);
  });

  it("tolerates a missing flags field", function () {
    expect(storyFlagsOf({ mainRunCleared: false }).size).toBe(0);
  });
});

describe("isValidStoryFlags", function () {
  it("accepts good lists", function () {
    expect(isValidStoryFlags([])).toBe(true);
    expect(isValidStoryFlags(["met:Fench:contract"])).toBe(true);
  });

  it("rejects bad lists", function () {
    expect(isValidStoryFlags("a")).toBe(false);
    expect(isValidStoryFlags(["Bad Flag!"])).toBe(false);
    expect(isValidStoryFlags([5])).toBe(false);
    expect(isValidStoryFlags(["a", "a"])).toBe(false);
    const many = Array.from({ length: 193 }, (_, i) => "f" + i);
    expect(isValidStoryFlags(many)).toBe(false);
    expect(isValidStoryFlags(many.slice(0, 192))).toBe(true);
  });
});

describe("addStoryFlag", function () {
  it("creates the list and adds a flag once", function () {
    const story = { bossesBeaten: [] };
    expect(addStoryFlag(story, "sella-truth")).toBe(true);
    expect(addStoryFlag(story, "sella-truth")).toBe(true);
    expect(story.flags).toEqual(["sella-truth"]);
  });

  it("refuses invalid flags", function () {
    const story = { flags: [] };
    expect(addStoryFlag(story, "Bad Flag!")).toBe(false);
    expect(story.flags).toEqual([]);
  });

  it("refuses a new flag when full", function () {
    const story = { flags: Array.from({ length: 192 }, (_, i) => "f" + i) };
    expect(addStoryFlag(story, "extra")).toBe(false);
    expect(story.flags.length).toBe(192);
  });
});

describe("pickStoryDialogue", function () {
  const entry = {
    first: ["first"],
    repeat: ["repeat"],
    variants: [{ flag: "sella-truth", first: ["truth first"], repeat: ["truth repeat"] }],
    cleared: ["cleared"],
  };
  const flags = (...list) => new Set(list);

  it("gives first lines, then repeat lines once met", function () {
    expect(pickStoryDialogue(entry, flags(), "contract", "Fench")).toEqual(["first"]);
    expect(pickStoryDialogue(entry, flags("met:Fench:contract"), "contract", "Fench")).toEqual(["repeat"]);
    expect(pickStoryDialogue(entry, flags("met:Fench:two-lives"), "contract", "Fench")).toEqual(["first"]);
  });

  it("falls back to first when there is no repeat", function () {
    const plain = { first: ["only"] };
    expect(pickStoryDialogue(plain, flags("met:A:contract"), "contract", "A")).toEqual(["only"]);
  });

  it("lets a variant override the base lines", function () {
    expect(pickStoryDialogue(entry, flags("sella-truth"), "contract", "Fench")).toEqual(["truth first"]);
    expect(pickStoryDialogue(entry, flags("sella-truth", "met:Fench:contract"), "contract", "Fench"))
      .toEqual(["truth repeat"]);
  });

  it("lets cleared override everything", function () {
    expect(pickStoryDialogue(entry, flags("cleared", "sella-truth", "met:Fench:contract"), "contract", "Fench"))
      .toEqual(["cleared"]);
  });

  it("returns null for a missing entry or stage", function () {
    expect(pickStoryDialogue(undefined, flags(), "contract", "Fench")).toBeNull();
    expect(pickStoryDialogue(entry, flags(), undefined, "Fench")).toBeNull();
  });
});

describe("story NPC helpers", function () {
  it("have no story lines until STORY_LINES exists", function () {
    if (typeof STORY_LINES !== "undefined") return;
    const run = { storyProgress: { bossesBeaten: [], mainRunCleared: false, flags: [] } };
    expect(storyPagesFor({ name: "Fench" }, run)).toBeNull();
    expect(isStoryNpc({ name: "Fench" })).toBe(false);
  });

  it("recordStoryTalk stores the raised flags and the met flag, and asks for an autosave", function () {
    const run = { autosavePending: false, storyProgress: { bossesBeaten: [0], mainRunCleared: false } };
    recordStoryTalk(run, { name: "Fench" }, ["contract-taken"]);
    expect(run.storyProgress.flags).toEqual(["contract-taken", "met:Fench:two-lives"]);
    expect(run.autosavePending).toBe(true);
  });

  it("recordStoryTalk is safe to repeat", function () {
    const run = { storyProgress: { bossesBeaten: [], flags: [] } };
    recordStoryTalk(run, { name: "Hank" }, []);
    recordStoryTalk(run, { name: "Hank" }, []);
    expect(run.storyProgress.flags).toEqual(["met:Hank:contract"]);
  });
});

describe("seen cutscenes", function () {
  it("accepts a list of short unique ids and rejects the rest", function () {
    expect(isValidSeenCutscenes([])).toBe(true);
    expect(isValidSeenCutscenes(["a1-playhouse-arrival"])).toBe(true);
    expect(isValidSeenCutscenes("a")).toBe(false);
    expect(isValidSeenCutscenes(["Bad Id!"])).toBe(false);
    expect(isValidSeenCutscenes([5])).toBe(false);
    expect(isValidSeenCutscenes(["a", "a"])).toBe(false);
    const many = Array.from({ length: 65 }, (_, i) => "c" + i);
    expect(isValidSeenCutscenes(many)).toBe(false);
    expect(isValidSeenCutscenes(many.slice(0, 64))).toBe(true);
  });

  it("adds an id once, refuses a bad one, and reads a save with no list as none seen", function () {
    const story = { bossesBeaten: [] };
    expect(hasSeenCutscene(story, "c1")).toBe(false);
    expect(addSeenCutscene(story, "c1")).toBe(true);
    expect(addSeenCutscene(story, "c1")).toBe(true);
    expect(story.seenCutscenes).toEqual(["c1"]);
    expect(hasSeenCutscene(story, "c1")).toBe(true);
    expect(addSeenCutscene(story, "Bad Id!")).toBe(false);
    expect(hasSeenCutscene(null, "c1")).toBe(false);
  });

  it("refuses a new id when the list is full", function () {
    const story = { seenCutscenes: Array.from({ length: 64 }, (_, i) => "c" + i) };
    expect(addSeenCutscene(story, "extra")).toBe(false);
  });
});

describe("the acts after the main run", function () {
  const cleared = (flags, bosses = [0, 1, 2]) => ({ bossesBeaten: bosses, mainRunCleared: true, spire: {}, flags });

  it("reads the act off the flags, the furthest winning", function () {
    expect(storyStageOf(cleared([]))).toBe("finale");
    expect(storyStageOf(cleared(["act1-done"]))).toBe("monastery");
    expect(storyStageOf(cleared(["act1-done", "raid-done"]))).toBe("reckoning");
    expect(storyStageOf(cleared(["act1-done", "raid-done", "arrested"]))).toBe("exile");
    expect(storyStageOf(cleared(["arrested", "keep-escaped"]))).toBe("curtain");
    expect(storyStageOf(cleared(["finale-done"]))).toBe("legend");
  });

  it("does not move on Unlock all (the main run cleared, no boss beaten, no flags)", function () {
    expect(storyStageOf(cleared([], []))).toBe("contract");
  });

  it("needs the main run really won for Act II, so a stray flag cannot skip Act I", function () {
    expect(storyStageOf({ bossesBeaten: [0], mainRunCleared: false, flags: ["act1-done"] })).toBe("two-lives");
    expect(storyStageOf({ bossesBeaten: [0, 1, 2], mainRunCleared: false, flags: ["act1-done"] })).toBe("finale");
  });

  it("keeps the old four stages first, in order", function () {
    expect(STORY_STAGES.slice(0, 4)).toEqual(["contract", "two-lives", "loose-ends", "finale"]);
    expect(STORY_STAGES.length).toBe(9);
  });
});

describe("storyPagesFor in the later acts", function () {
  const runAt = (flags) => ({ storyProgress: { bossesBeaten: [0, 1, 2], mainRunCleared: true, spire: {}, flags } });

  it("falls back to the NPC's latest earlier lines, never the contract ones, and skips the cleared page", function () {
    // Pazzik has no lines for the monastery act, so he says his finale ones
    const run = runAt(["act1-done"]);
    const pages = storyPagesFor({ name: "Pazzik" }, run);
    expect(pages).toEqual(STORY_LINES.Pazzik.finale.first);
    expect(pages).not.toEqual(STORY_LINES.Pazzik.contract.first);
    // Fench has none for the exile act, so he says the reckoning ones
    expect(storyPagesFor({ name: "Fench" }, runAt(["act1-done", "raid-done", "arrested"]))).toEqual(STORY_LINES.Fench.reckoning.first);
  });

  it("uses the repeat lines once met in this act", function () {
    const run = runAt(["act1-done", "met:Mossa:monastery"]);
    expect(storyPagesFor({ name: "Mossa" }, run)).toEqual(STORY_LINES.Mossa.finale.repeat);
  });

  it("gives null for an NPC with no story lines", function () {
    expect(storyPagesFor({ name: "Elder" }, runAt(["act1-done"]))).toBeNull();
  });

  it("every story NPC has lines in some act it can be found in", function () {
    for (const [name, byStage] of Object.entries(STORY_LINES)) {
      expect(Object.keys(byStage).length).withContext(name).toBeGreaterThan(0);
    }
  });
});

describe("storyJumpToAct", function () {
  it("puts the story at the start of each act, without touching the spire results", function () {
    for (const stage of ["monastery", "reckoning", "exile", "curtain", "legend"]) {
      const progress = { bossesBeaten: [], mainRunCleared: false, spire: { 1: 3 }, flags: ["x"], seenCutscenes: ["old"] };
      expect(storyJumpToAct(progress, stage)).toBe(stage);
      expect(progress.spire).toEqual({ 1: 3 });
    }
  });

  it("marks the cutscenes of the acts before as seen, and Act I's for Act II", function () {
    const progress = { bossesBeaten: [], mainRunCleared: false, spire: {}, flags: [] };
    storyJumpToAct(progress, "monastery");
    for (const id of ["a1-playhouse-arrival", "a1-cellars-aftermath", "a1-opening-night", "a1-mossa-walk"]) {
      expect(progress.seenCutscenes).toContain(id);
    }
  });

  it("returns null for an unknown act", function () {
    expect(storyJumpToAct({}, "nowhere")).toBeNull();
    expect(storyJumpToAct(null, "monastery")).toBeNull();
  });
});
