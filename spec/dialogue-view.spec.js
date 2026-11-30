// The dialogue box layout: how text wraps and where the box goes on the screen.
// Shared helpers live in helpers.js.

describe("wrapTextLines", function () {
  const tenPerChar = (text) => text.length * 10;

  it("keeps short text on one line", function () {
    expect(wrapTextLines("Hello there", 500, tenPerChar)).toEqual(["Hello there"]);
  });

  it("breaks between words so no line is wider than the space", function () {
    const lines = wrapTextLines("one two three four five six", 120, tenPerChar);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(tenPerChar(line)).toBeLessThanOrEqual(120);
    }
    expect(lines.join(" ")).toBe("one two three four five six");
  });

  it("gives a word wider than the line a line to itself", function () {
    expect(wrapTextLines("a extraordinarily b", 100, tenPerChar)).toEqual(["a", "extraordinarily", "b"]);
  });

  it("starts new lines at line breaks in the text", function () {
    expect(wrapTextLines("first\nsecond", 500, tenPerChar)).toEqual(["first", "second"]);
  });

  it("loses no words, however narrow it is", function () {
    const text = "Metal rings differently in the crypt. The air down there is damp.";
    expect(wrapTextLines(text, 30, tenPerChar).join(" ")).toBe(text);
  });

  it("gives one empty line for no text", function () {
    expect(wrapTextLines("", 100, tenPerChar)).toEqual([""]);
  });
});

describe("dialogueBoxRect", function () {
  it("sits at the bottom middle of a 1280 by 720 screen", function () {
    const box = dialogueBoxRect(2, 1280, 720);
    expect(box.x + box.w / 2).toBeCloseTo(640);
    expect(box.y + box.h).toBe(720 - DIALOGUE_BOX.bottomMargin);
  });

  it("is the same width and place however small the room is: it only knows the screen", function () {
    expect(dialogueBoxRect(2, 1280, 720)).toEqual(dialogueBoxRect(2, 1280, 720));
    expect(dialogueBoxRect(2, 1280, 720).w).toBe(DIALOGUE_BOX.maxWidth);
  });

  it("is taller for more lines, growing upward from the same bottom", function () {
    const two = dialogueBoxRect(2, 1280, 720);
    const four = dialogueBoxRect(4, 1280, 720);
    expect(four.h - two.h).toBe(2 * DIALOGUE_BOX.lineHeight);
    expect(four.y + four.h).toBe(two.y + two.h);
    expect(four.y).toBeLessThan(two.y);
  });

  it("stays on the screen, even with a lot of text", function () {
    const box = dialogueBoxRect(6, 1280, 720);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.w).toBeLessThanOrEqual(1280);
    expect(box.y).toBeGreaterThanOrEqual(0);
  });

  it("is narrower on a narrow screen, with the side margins kept", function () {
    const box = dialogueBoxRect(2, 800, 600);
    expect(box.w).toBe(800 - 2 * DIALOGUE_BOX.sideMargin);
    expect(box.x).toBe(DIALOGUE_BOX.sideMargin);
  });

  it("is big enough to read: text well over the old 11 pixels", function () {
    expect(DIALOGUE_BOX.textSize).toBeGreaterThanOrEqual(20);
  });

  it("holds every line the NPCs say, with room to spare, at the real text width", function () {
    // Every page of every NPC and shopkeeper fits in the box, wrapped at about 14 pixels a letter.
    const pages = [];
    for (const template of OVERWORLD_TEMPLATES) {
      for (const n of template.npcs) pages.push(...n.dialogue);
      for (const h of template.houses) for (const n of h.npcs) pages.push(...n.dialogue);
    }
    const inner = DIALOGUE_BOX.maxWidth - 2 * DIALOGUE_BOX.padding;
    expect(pages.length).toBeGreaterThan(5);
    for (const page of pages) {
      const lines = wrapTextLines(page, inner, (t) => t.length * 14);
      expect(dialogueBoxRect(lines.length, 1280, 720).y).toBeGreaterThan(300);
    }
  });
});
