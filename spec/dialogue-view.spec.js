// Dialogue text wrapping, reveal progress and box layout.

describe("wrapDialogueText", function () {
  const tenPerChar = (text) => text.length * 10;

  it("keeps short text on one line", function () {
    expect(wrapDialogueText("Hello there", 500, tenPerChar)).toEqual(["Hello there"]);
  });

  it("breaks between words so no line is wider than the space", function () {
    const lines = wrapDialogueText("one two three four five six", 120, tenPerChar);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(tenPerChar(line)).toBeLessThanOrEqual(120);
    }
    expect(lines.join(" ")).toBe("one two three four five six");
  });

  it("gives a word wider than the line a line to itself", function () {
    expect(wrapDialogueText("a extraordinarily b", 100, tenPerChar)).toEqual(["a", "extraordinarily", "b"]);
  });

  it("starts new lines at line breaks in the text", function () {
    expect(wrapDialogueText("first\nsecond", 500, tenPerChar)).toEqual(["first", "second"]);
  });

  it("loses no words, however narrow it is", function () {
    const text = "Metal rings differently in the crypt. The air down there is damp.";
    expect(wrapDialogueText(text, 30, tenPerChar).join(" ")).toBe(text);
  });

  it("gives one empty line for no text", function () {
    expect(wrapDialogueText("", 100, tenPerChar)).toEqual([""]);
  });
});

describe("revealDialogueLines", function () {
  it("reveals characters across wrapped lines without adding line breaks", function () {
    expect(revealDialogueLines(["first", "second"], 9)).toEqual(["first", "sec"]);
  });

  it("returns no text before the typewriter starts", function () {
    expect(revealDialogueLines(["first", "second"], 0)).toEqual([]);
  });
});

describe("dialogueBoxRect", function () {
  it("centers the box above the bottom margin in the scaled viewport", function () {
    const box = dialogueBoxRect(2, 640, 360);
    expect(box.x + box.w / 2).toBeCloseTo(320);
    expect(box.y + box.h).toBe(360 - DIALOGUE_BOX.bottomMargin);
  });

  it("grows upward as wrapped text adds lines", function () {
    const three = dialogueBoxRect(3, 640, 360);
    const five = dialogueBoxRect(5, 640, 360);
    expect(five.h - three.h).toBe(2 * DIALOGUE_BOX.lineHeight);
    expect(five.y + five.h).toBe(three.y + three.h);
    expect(five.y).toBeLessThan(three.y);
  });

  it("stays within a narrow viewport and retains its side margins", function () {
    const box = dialogueBoxRect(2, 400, 300);
    expect(box.w).toBe(400 - 2 * DIALOGUE_BOX.sideMargin);
    expect(box.x).toBe(DIALOGUE_BOX.sideMargin);
  });

  it("accounts for choices when sizing the box", function () {
    const withoutChoices = dialogueBoxRect(2, 640, 360);
    const withChoices = dialogueBoxRect(2, 640, 360, 2);
    expect(withChoices.h - withoutChoices.h).toBe(DIALOGUE_BOX.lineHeight);
  });

  it("fits every overworld dialogue page in the viewport", function () {
    let pageCount = 0;
    for (const template of OVERWORLD_TEMPLATES) {
      const npcs = [...template.npcs, ...template.houses.flatMap((house) => house.npcs)];
      for (const npc of npcs) {
        let pages = npc.dialogue;
        if (!Array.isArray(pages)) {
          pages = [...pages.first, ...(pages.repeat || [])];
        }
        for (const page of pages) {
          pageCount++;
          const text = typeof page === "string" ? page : page.text;
          const choices = page && Array.isArray(page.choices) ? page.choices.length : 0;
          const width = DIALOGUE_BOX.maxWidth - 2 * DIALOGUE_BOX.padding;
          const lines = wrapDialogueText(text, width, (value) => value.length * 6);
          expect(dialogueBoxRect(lines.length, 640, 360, choices).y).toBeGreaterThanOrEqual(0);
        }
      }
    }
    expect(pageCount).toBeGreaterThan(5);
  });
});
