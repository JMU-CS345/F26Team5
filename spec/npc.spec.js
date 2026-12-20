// NPCs and dialogue.
// Shared helpers live in helpers.js.

// ===== from npc.spec.js =====
describe("Npc", function () {
  it("stores its position and name", function () {
    const npc = new Npc(100, 200, "Elder");
    expect(npc.pos.x).toBe(100);
    expect(npc.pos.y).toBe(200);
    expect(npc.name).toBe("Elder");
  });

  it("has a 16x16 size by default", function () {
    const npc = new Npc(0, 0, "Guard");
    expect(npc.length).toBe(16);
    expect(npc.width).toBe(16);
  });

  it("getBounds returns the correct rectangle", function () {
    const npc = new Npc(50, 75, "Merchant");
    const bounds = npc.getBounds();
    expect(bounds).toEqual({ x: 50, y: 75, w: 16, h: 16 });
  });

  it("getCenter returns the middle of the NPC", function () {
    const npc = new Npc(100, 200, "Sage");
    const center = npc.getCenter();
    expect(center.x).toBe(108);
    expect(center.y).toBe(208);
  });

  it("throws if created without a name", function () {
    expect(function () { new Npc(0, 0); }).toThrowError("NPC must have a name");
    expect(function () { new Npc(0, 0, ""); }).toThrowError("NPC must have a name");
    expect(function () { new Npc(0, 0, 42); }).toThrowError("NPC must have a name");
  });

  describe("dialogue and proximity", function () {
    it("defaults to a single placeholder page when no dialogue provided", function () {
      const npc = new Npc(0, 0, "Quiet Guy");
      expect(npc.getDialoguePages()).toEqual(["..."]);
    });

    it("accepts a string and normalizes to an array", function () {
      const npc = new Npc(0, 0, "Greeter", "Hello world!");
      expect(npc.getDialoguePages()).toEqual(["Hello world!"]);
    });

    it("stores multiple dialogue pages when provided an array", function () {
      const npc = new Npc(0, 0, "Storyteller", ["Page 1", "Page 2", "Page 3"]);
      expect(npc.getDialoguePages()).toEqual(["Page 1", "Page 2", "Page 3"]);
    });

    it("uses first lines until talked, then repeat lines", function () {
      const npc = new Npc(0, 0, "Elder", { first: ["Welcome."], repeat: ["Back again?"] });
      expect(npc.getDialoguePages()).toEqual(["Welcome."]);
      npc.markTalked();
      expect(npc.getDialoguePages()).toEqual(["Back again?"]);
    });

    it("keeps first lines after talking when no repeat lines are given", function () {
      const npc = new Npc(0, 0, "Elder", ["Hello."]);
      npc.markTalked();
      expect(npc.getDialoguePages()).toEqual(["Hello."]);
    });

    it("keeps choice pages as objects", function () {
      const page = { text: "Shop?", choices: [{ label: "Yes", action: "shop" }] };
      const npc = new Npc(0, 0, "Seller", [page]);
      expect(npc.getDialoguePages()).toEqual([page]);
    });

    it("findNearestNpc picks the closest NPC in reach", function () {
      const far = new Npc(120, 100, "Far"); // 22 px away, in reach
      const near = new Npc(130, 100, "Near"); // 12 px away
      const away = new Npc(500, 500, "Away");
      const player = { getCenter: () => new p5.Vector(150, 108) };
      expect(far.isPlayerNear(player)).toBe(true);
      expect(findNearestNpc([far, near, away], player)).toBe(near);
      expect(findNearestNpc([near, far], player)).toBe(near);
      expect(findNearestNpc([away], player)).toBeNull();
      expect(findNearestNpc([], player)).toBeNull();
    });

    it("isPlayerNear returns true when player is within range", function () {
      const npc = new Npc(100, 100, "Guard");
      const fakePlayer = {
        getCenter: function () {
          return new p5.Vector(110, 100);
        }
      };
      expect(npc.isPlayerNear(fakePlayer, 30)).toBe(true);
    });

    it("isPlayerNear returns false when player is beyond range", function () {
      const npc = new Npc(100, 100, "Guard");
      const fakePlayer = {
        getCenter: function () {
          return new p5.Vector(200, 200);
        }
      };
      expect(npc.isPlayerNear(fakePlayer, 30)).toBe(false);
    });

    it("isPlayerNear handles missing or invalid player gracefully", function () {
      const npc = new Npc(100, 100, "Guard");
      expect(npc.isPlayerNear(null)).toBe(false);
      expect(npc.isPlayerNear({})).toBe(false);
    });
  });
});


// ===== from dialogue.spec.js =====
describe("DialogueBox", function () {
  let dialogue;
  let singlePageNpc;
  let multiPageNpc;

  beforeEach(function () {
    dialogue = new DialogueBox();
    singlePageNpc = new Npc(0, 0, "Bob", "Hello there!");
    multiPageNpc = new Npc(0, 0, "Alice", ["Line 1", "Line 2", "Line 3"]);
  });

  it("starts inactive with no speaker", function () {
    expect(dialogue.isActive()).toBe(false);
    expect(dialogue.getCurrentText()).toBe("");
    expect(dialogue.getSpeakerName()).toBe("");
  });

  it("starts dialogue for a single page NPC", function () {
    const started = dialogue.start(singlePageNpc);
    expect(started).toBe(true);
    expect(dialogue.isActive()).toBe(true);
    expect(dialogue.getSpeakerName()).toBe("Bob");
    expect(dialogue.getCurrentText()).toBe("Hello there!");
    expect(dialogue.isLastPage()).toBe(true);
  });

  it("advancing a fully shown single-page dialogue closes it", function () {
    dialogue.start(singlePageNpc);
    dialogue.revealAll();
    const hasMore = dialogue.advance();
    expect(hasMore).toBe(false);
    expect(dialogue.isActive()).toBe(false);
    expect(dialogue.getCurrentText()).toBe("");
  });

  it("advances through multi-page dialogue in order", function () {
    dialogue.start(multiPageNpc);
    expect(dialogue.getCurrentText()).toBe("Line 1");
    expect(dialogue.isLastPage()).toBe(false);

    dialogue.revealAll();
    expect(dialogue.advance()).toBe(true);
    expect(dialogue.getCurrentText()).toBe("Line 2");
    expect(dialogue.isLastPage()).toBe(false);

    dialogue.revealAll();
    expect(dialogue.advance()).toBe(true);
    expect(dialogue.getCurrentText()).toBe("Line 3");
    expect(dialogue.isLastPage()).toBe(true);

    dialogue.revealAll();
    expect(dialogue.advance()).toBe(false);
    expect(dialogue.isActive()).toBe(false);
  });

  describe("story pages and flags", function () {
    const askPages = [
      { id: "ask", text: "Well?", choices: [
        { label: "Yes", flag: "met:yes", action: "end" },
        { label: "No", goto: "no" }] },
      { id: "no", text: "Oh.", choices: [{ label: "Bye", action: "end" }] }
    ];

    it("starts with a pages override instead of the NPC's own lines", function () {
      dialogue.start(singlePageNpc, ["Override."]);
      expect(dialogue.getCurrentText()).toBe("Override.");
    });

    it("raises a flag on choose and hands it over after finish", function () {
      dialogue.start(singlePageNpc, askPages);
      dialogue.revealAll();
      expect(dialogue.advance()).toBe(false);
      expect(dialogue.completed).toBe(true);
      expect(dialogue.takeRaisedFlags()).toEqual(["met:yes"]);
      expect(dialogue.takeRaisedFlags()).toEqual([]);
    });

    it("raises nothing for a choice without a flag", function () {
      dialogue.start(singlePageNpc, askPages);
      dialogue.revealAll();
      dialogue.moveChoice(1);
      expect(dialogue.advance()).toBe(true);
      expect(dialogue.takeRaisedFlags()).toEqual([]);
    });

    it("clears raised flags and is not completed after cancel", function () {
      dialogue.start(singlePageNpc, askPages);
      dialogue.revealAll();
      dialogue.advance();
      dialogue.cancel();
      expect(dialogue.completed).toBe(false);
      expect(dialogue.takeRaisedFlags()).toEqual([]);
    });

    it("start resets flags and completed", function () {
      dialogue.start(singlePageNpc, askPages);
      dialogue.revealAll();
      dialogue.advance();
      dialogue.start(singlePageNpc);
      expect(dialogue.completed).toBe(false);
      expect(dialogue.takeRaisedFlags()).toEqual([]);
    });

    it("findDialogueProblems rejects a bad flag", function () {
      expect(findDialogueProblems([{ text: "Q?", choices: [{ label: "x", flag: "ok:flag-1" }] }])).toEqual([]);
      expect(findDialogueProblems([{ text: "Q?", choices: [{ label: "x", flag: "has space" }] }])).toEqual(["bad flag has space"]);
      expect(findDialogueProblems([{ text: "Q?", choices: [{ label: "x", flag: 5 }] }]).length).toBe(1);
    });
  });

  describe("typewriter", function () {
    it("starts each page with nothing shown", function () {
      dialogue.start(singlePageNpc);
      expect(dialogue.getVisibleText()).toBe("");
      expect(dialogue.isPageRevealed()).toBe(false);
    });

    it("shows 40 characters a second at 60 frames a second", function () {
      const npc = new Npc(0, 0, "Talker", "x".repeat(100));
      dialogue.start(npc);
      dialogue.update(60);
      expect(dialogue.getVisibleText().length).toBe(40);
      dialogue.update(3);
      expect(dialogue.getVisibleText().length).toBe(42);
    });

    it("never shows more than the page", function () {
      dialogue.start(singlePageNpc);
      dialogue.update(10000);
      expect(dialogue.getVisibleText()).toBe("Hello there!");
      expect(dialogue.isPageRevealed()).toBe(true);
    });

    it("first press shows the whole page, second press moves on", function () {
      dialogue.start(multiPageNpc);
      expect(dialogue.advance()).toBe(true);
      expect(dialogue.getVisibleText()).toBe("Line 1");
      expect(dialogue.advance()).toBe(true);
      expect(dialogue.getCurrentText()).toBe("Line 2");
      expect(dialogue.getVisibleText()).toBe("");
    });

    it("does nothing while inactive", function () {
      dialogue.update(60);
      expect(dialogue.getVisibleText()).toBe("");
    });
  });

  describe("meeting an NPC", function () {
    const split = { first: ["Welcome, stranger."], repeat: ["You again."] };

    function readToEnd(box) {
      while (box.isActive()) {
        box.revealAll();
        box.advance();
      }
    }

    it("reading to the end marks the NPC as met", function () {
      const npc = new Npc(0, 0, "Elder", split);
      dialogue.start(npc);
      readToEnd(dialogue);
      expect(npc.talked).toBe(true);
      dialogue.start(npc);
      expect(dialogue.getCurrentText()).toBe("You again.");
    });

    it("cancelling does not mark the NPC as met", function () {
      const npc = new Npc(0, 0, "Elder", split);
      dialogue.start(npc);
      dialogue.cancel();
      expect(dialogue.isActive()).toBe(false);
      expect(npc.talked).toBe(false);
    });
  });

  describe("choices", function () {
    const pages = [
      { id: "ask", text: "Need anything?", choices: [
        { label: "Browse", action: "shop" },
        { label: "Lore", goto: "lore" },
        { label: "Bye", action: "end" },
        { label: "Go on" }
      ] },
      "After the question.",
      { id: "lore", text: "Long ago..." }
    ];
    let npc;

    beforeEach(function () {
      npc = new Npc(0, 0, "Sage", pages);
      dialogue.start(npc);
    });

    it("hides choices until the page is fully shown, but counts them at once", function () {
      expect(dialogue.getChoiceCount()).toBe(4);
      expect(dialogue.hasChoices()).toBe(false);
      expect(dialogue.getChoices()).toEqual([]);
      dialogue.revealAll();
      expect(dialogue.getChoices()).toEqual(["Browse", "Lore", "Bye", "Go on"]);
      expect(dialogue.getSelectedChoice()).toBe(0);
    });

    it("moves the highlight with wrap-around", function () {
      dialogue.revealAll();
      dialogue.moveChoice(1);
      expect(dialogue.getSelectedChoice()).toBe(1);
      dialogue.moveChoice(-1);
      dialogue.moveChoice(-1);
      expect(dialogue.getSelectedChoice()).toBe(3);
    });

    it("a shop choice closes and leaves the shop action once", function () {
      dialogue.revealAll();
      expect(dialogue.advance()).toBe(false);
      expect(dialogue.isActive()).toBe(false);
      expect(npc.talked).toBe(true);
      expect(dialogue.takeAction()).toBe("shop");
      expect(dialogue.takeAction()).toBeNull();
    });

    it("a goto choice jumps to the page with that id", function () {
      dialogue.revealAll();
      dialogue.moveChoice(1);
      expect(dialogue.advance()).toBe(true);
      expect(dialogue.getCurrentText()).toBe("Long ago...");
      expect(dialogue.hasChoices()).toBe(false);
    });

    it("an end choice closes without an action", function () {
      dialogue.revealAll();
      dialogue.moveChoice(2);
      expect(dialogue.advance()).toBe(false);
      expect(dialogue.takeAction()).toBeNull();
      expect(npc.talked).toBe(true);
    });

    it("a choice without goto or action goes to the next page", function () {
      dialogue.revealAll();
      dialogue.moveChoice(3);
      expect(dialogue.advance()).toBe(true);
      expect(dialogue.getCurrentText()).toBe("After the question.");
    });

    it("moveChoice does nothing on a page without choices", function () {
      dialogue.close();
      dialogue.start(multiPageNpc);
      dialogue.revealAll();
      dialogue.moveChoice(1);
      expect(dialogue.getSelectedChoice()).toBe(-1);
    });
  });
});

describe("findDialogueProblems", function () {
  it("accepts plain pages, split dialogue and valid choices", function () {
    expect(findDialogueProblems(["Hi."])).toEqual([]);
    expect(findDialogueProblems({ first: ["Hi."], repeat: ["Again."] })).toEqual([]);
    expect(findDialogueProblems([
      { id: "a", text: "Q?", choices: [
        { label: "Go", goto: "b" },
        { label: "Buy", action: "shop" }
      ] },
      { id: "b", text: "A." }
    ])).toEqual([]);
  });

  it("reports unknown actions, missing labels, missing gotos and pages without text", function () {
    expect(findDialogueProblems([{ text: "Q?", choices: [{ label: "x", action: "fly" }] }]))
      .toEqual(["unknown action fly"]);
    expect(findDialogueProblems([{ text: "Q?", choices: [{ goto: "a" }] }]))
      .toEqual(["a choice needs a label"]);
    expect(findDialogueProblems([{ text: "Q?", choices: [{ label: "x", goto: "nope" }] }]))
      .toEqual(["goto to missing page nope"]);
    expect(findDialogueProblems([{ choices: [] }])).toEqual(["a page needs text"]);
  });
});

describe("wrapDialogueText", function () {
  const measure = (text) => text.length; // one unit a character

  it("breaks between words to fit the width", function () {
    expect(wrapDialogueText("the quick brown fox", 9, measure))
      .toEqual(["the quick", "brown fox"]);
  });

  it("keeps a word longer than the width on its own line", function () {
    expect(wrapDialogueText("a supercalifragilistic b", 5, measure))
      .toEqual(["a", "supercalifragilistic", "b"]);
  });

  it("keeps newlines from the text", function () {
    expect(wrapDialogueText("one\ntwo", 50, measure)).toEqual(["one", "two"]);
  });

  it("keeps the characters in order so the typewriter can count through lines", function () {
    const text = "the quick brown fox jumps";
    const lines = wrapDialogueText(text, 10, measure);
    expect(lines.join(" ")).toBe(text);
  });
});

describe("revealDialogueLines", function () {
  const lines = ["the quick", "brown fox"];

  it("shows nothing at zero", function () {
    expect(revealDialogueLines(lines, 0)).toEqual([]);
  });

  it("cuts inside the first line", function () {
    expect(revealDialogueLines(lines, 3)).toEqual(["the"]);
  });

  it("counts the dropped space at a line break", function () {
    expect(revealDialogueLines(lines, 9)).toEqual(["the quick"]);
    expect(revealDialogueLines(lines, 10)).toEqual(["the quick"]);
    expect(revealDialogueLines(lines, 11)).toEqual(["the quick", "b"]);
  });

  it("shows every line once the whole text is counted", function () {
    expect(revealDialogueLines(lines, "the quick brown fox".length)).toEqual(lines);
  });
});

describe("DialogueBox legacy", function () {
  let dialogue;
  let multiPageNpc;

  beforeEach(function () {
    dialogue = new DialogueBox();
    multiPageNpc = new Npc(0, 0, "Alice", ["Line 1", "Line 2", "Line 3"]);
  });

  it("close() immediately ends the conversation", function () {
    dialogue.start(multiPageNpc);
    dialogue.close();
    expect(dialogue.isActive()).toBe(false);
    expect(dialogue.getSpeakerName()).toBe("");
    expect(dialogue.getCurrentText()).toBe("");
  });

  it("handles start with null safely", function () {
    expect(dialogue.start(null)).toBe(false);
    expect(dialogue.isActive()).toBe(false);
  });
});

describe("NPC art", function () {
  // Every NPC name in the overworlds and their houses.
  function allNpcNames() {
    const names = [];
    for (const template of OVERWORLD_TEMPLATES) {
      names.push(...(template.npcs || []).map((n) => n.name));
      for (const house of template.houses || []) {
        names.push(...(house.npcs || []).map((n) => n.name));
      }
    }
    // Characters who only appear in cutscenes (Rook and Lilt) have art but no place in the world.
    names.push(...cutsceneActorNames());
    return names;
  }

  it("turns names into kebab-case file paths", function () {
    expect(npcSpritePath("Trader")).toBe("assets/npc/trader.png");
    expect(npcSpritePath("Old Tom")).toBe("assets/npc/old-tom.png");
    expect(npcSpritePath("Mage's  Cat")).toBe("assets/npc/mages-cat.png");
  });

  it("gives the default path, a chosen path, or null without an entry", function () {
    const art = { Trader: {}, Smith: { sprite: "assets/npc/blacksmith.png" } };
    expect(getNpcSpritePath("Trader", art)).toBe("assets/npc/trader.png");
    expect(getNpcSpritePath("Smith", art)).toBe("assets/npc/blacksmith.png");
    expect(getNpcSpritePath("Elder", art)).toBeNull();
  });

  it("reports art for names no NPC has, and bad entries", function () {
    expect(validateNpcArt(["Trader"], { Trader: {} })).toEqual([]);
    expect(validateNpcArt(["Trader"], { Tradr: {} }).join()).toContain("no NPC has that name");
    expect(validateNpcArt(["Trader"], { Trader: true }).join()).toContain("must be an object");
    expect(validateNpcArt(["Trader"], { Trader: { sprite: 3 } }).join()).toContain("file path");
  });

  it("checks frames and frameTime", function () {
    const bad = (entry) => validateNpcArt(["Trader"], { Trader: entry }).join();
    expect(bad({ frames: 2, frameTime: 30 })).toBe("");
    expect(bad({ frames: 1 })).toBe("");
    expect(bad({ frames: 0 })).toContain("frames");
    expect(bad({ frames: 1.5, frameTime: 3 })).toContain("frames");
    expect(bad({ frames: 2 })).toContain("frameTime");
    expect(bad({ frames: 2, frameTime: 0 })).toContain("frameTime");
    expect(bad({ frames: 2, frameTime: "x" })).toContain("frameTime");
  });

  describe("getNpcFrame", function () {
    const art = { Trader: { frames: 2, frameTime: 10 }, Smith: {}, Elder: { frames: 3, frameTime: 5 } };

    it("is always 0 for a single-frame sheet or an unknown name", function () {
      expect(getNpcFrame("Smith", 999, 0, art)).toBe(0);
      expect(getNpcFrame({}, 999)).toBe(0);
      expect(getNpcFrame("Nobody", 50, 0, art)).toBe(0);
    });

    it("steps through the frames every frameTime ticks", function () {
      expect(getNpcFrame("Trader", 0, 0, art)).toBe(0);
      expect(getNpcFrame("Trader", 9, 0, art)).toBe(0);
      expect(getNpcFrame("Trader", 10, 0, art)).toBe(1);
      expect(getNpcFrame("Trader", 20, 0, art)).toBe(0);
      expect(getNpcFrame("Elder", 10, 0, art)).toBe(2);
      expect(getNpcFrame("Elder", 15, 0, art)).toBe(0);
    });

    it("takes an entry as well as a name", function () {
      expect(getNpcFrame({ frames: 2, frameTime: 4 }, 4, 0)).toBe(1);
    });

    it("moves with the phase", function () {
      expect(getNpcFrame("Trader", 0, 10, art)).toBe(1);
      expect(getNpcFrame("Trader", 5, 5, art)).toBe(1);
    });

    it("gives different NPCs different default phases", function () {
      const phases = new Set(Object.keys(NPC_ART).map(function (n) { return npcPhase(n); }));
      expect(phases.size).toBeGreaterThan(10);
    });

    it("never gives a negative or out of range frame", function () {
      for (let t = -5; t < 100; t++) {
        const f = getNpcFrame("Elder", t, 3, art);
        expect(f).toBeGreaterThanOrEqual(0);
        expect(f).toBeLessThan(3);
      }
    });
  });

  it("registers every NPC sheet as 2 idle frames", function () {
    for (const name of Object.keys(NPC_ART)) {
      expect(NPC_ART[name].frames).withContext(name).toBe(2);
      expect(NPC_ART[name].frameTime).withContext(name).toBeGreaterThan(0);
    }
  });

  it("only has entries for NPCs that exist", function () {
    expect(validateNpcArt(allNpcNames())).toEqual([]);
  });
});
