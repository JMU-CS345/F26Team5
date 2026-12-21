// The Barrow story text: every NPC has art and a home, and every page fits the dialogue box.

describe("STORY_LINES", function () {
  const KNOWN_FLAGS = ["contract-taken", "contract-balked", "sella-truth", "sella-lie", "mossa-walk",
    "monastery-open", "playhouse-open"];
  const LATER_ACT_NPCS = ["Corvallo", "Joram"]; // not around in Season 1, so no lines for it
  // Season 1 (the first four stages) has lines for every NPC; later acts fall back to the latest of these.
  const SEASON_ONE_STAGES = STORY_STAGES.slice(0, 4);
  const MAX_PAGE_CHARS = 170;
  const MAX_LABEL_CHARS = 26;
  const MAX_LINES = 3;
  const measure = (s) => s.length * 6;

  function templateNpcNames() {
    const names = [];
    for (const template of OVERWORLD_TEMPLATES) {
      names.push(...(template.npcs || []).map((n) => n.name));
      for (const house of template.houses || []) {
        names.push(...(house.npcs || []).map((n) => n.name));
      }
    }
    return names;
  }

  // Every page list in one entry, labelled for failure messages.
  function pageLists(name, stage, entry) {
    const lists = [[name + "/" + stage + "/first", entry.first]];
    if (entry.repeat) lists.push([name + "/" + stage + "/repeat", entry.repeat]);
    if (entry.cleared) lists.push([name + "/" + stage + "/cleared", entry.cleared]);
    for (const v of entry.variants || []) {
      if (v.first) lists.push([name + "/" + stage + "/" + v.flag + "/first", v.first]);
      if (v.repeat) lists.push([name + "/" + stage + "/" + v.flag + "/repeat", v.repeat]);
    }
    return lists;
  }

  function allLists() {
    const all = [];
    for (const name of Object.keys(STORY_LINES)) {
      for (const stage of Object.keys(STORY_LINES[name])) {
        all.push(...pageLists(name, stage, STORY_LINES[name][stage]));
      }
    }
    return all;
  }

  const textOf = (page) => (typeof page === "string" ? page : page.text);

  it("covers the six Season 1 story NPCs and the later ones", function () {
    expect(Object.keys(STORY_LINES).sort()).toEqual(
      ["Corvallo", "Cousinel", "Fench", "Hank", "Joram", "Mossa", "Pazzik", "Sella"]);
  });

  it("gives every NPC art and a place in some template", function () {
    const placed = templateNpcNames();
    for (const name of Object.keys(STORY_LINES)) {
      expect(NPC_ART[name]).withContext(name + " art").toBeDefined();
      expect(placed.includes(name)).withContext(name + " placed").toBe(true);
    }
  });

  it("has first lines for every NPC in every stage", function () {
    for (const name of Object.keys(STORY_LINES).filter((n) => !LATER_ACT_NPCS.includes(n))) {
      for (const stage of SEASON_ONE_STAGES) {
        const entry = STORY_LINES[name][stage];
        expect(entry).withContext(name + "/" + stage).toBeDefined();
        expect(Array.isArray(entry.first) && entry.first.length > 0)
          .withContext(name + "/" + stage + " first").toBe(true);
      }
    }
  });

  it("only uses known stages", function () {
    for (const name of Object.keys(STORY_LINES)) {
      for (const stage of Object.keys(STORY_LINES[name])) {
        expect(STORY_STAGES.includes(stage)).withContext(name + "/" + stage).toBe(true);
      }
    }
  });

  it("passes findDialogueProblems for every page list", function () {
    for (const [label, pages] of allLists()) {
      expect(findDialogueProblems(pages)).withContext(label).toEqual([]);
    }
  });

  it("keeps every page within 170 characters and every label within 26", function () {
    for (const [label, pages] of allLists()) {
      for (const page of pages) {
        expect(textOf(page).length).withContext(label + ": " + textOf(page))
          .toBeLessThanOrEqual(MAX_PAGE_CHARS);
        for (const choice of page.choices || []) {
          expect(choice.label.length).withContext(label + ": " + choice.label)
            .toBeLessThanOrEqual(MAX_LABEL_CHARS);
        }
      }
    }
  });

  it("fits every page in three wrapped lines", function () {
    for (const [label, pages] of allLists()) {
      for (const page of pages) {
        const lines = wrapDialogueText(textOf(page), 544, measure);
        expect(lines.length).withContext(label + ": " + textOf(page))
          .toBeLessThanOrEqual(MAX_LINES);
      }
    }
  });

  it("only raises the known choice flags", function () {
    for (const [label, pages] of allLists()) {
      for (const page of pages) {
        for (const choice of page.choices || []) {
          if (choice.flag !== undefined) {
            expect(KNOWN_FLAGS).withContext(label).toContain(choice.flag);
          }
        }
      }
    }
  });

  it("only keys variants by known choice flags", function () {
    for (const name of Object.keys(STORY_LINES)) {
      for (const stage of Object.keys(STORY_LINES[name])) {
        for (const v of STORY_LINES[name][stage].variants || []) {
          expect(KNOWN_FLAGS).withContext(name + "/" + stage).toContain(v.flag);
        }
      }
    }
  });

  it("gives every NPC a stage's pages through the resolver", function () {
    for (const name of Object.keys(STORY_LINES).filter((n) => !LATER_ACT_NPCS.includes(n))) {
      for (const stage of SEASON_ONE_STAGES) {
        const pages = pickStoryDialogue(STORY_LINES[name][stage], new Set(), stage, name);
        expect(Array.isArray(pages) && pages.length > 0).withContext(name + "/" + stage).toBe(true);
      }
    }
  });
});
