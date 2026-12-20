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
