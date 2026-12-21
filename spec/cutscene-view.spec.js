// Cutscene layout helpers and the dialogue box's bottom inset.

describe("letterboxRects", function () {
  it("has no height at t = 0", function () {
    const r = letterboxRects(0, 1280, 720);
    expect(r.top.h).toBe(0);
    expect(r.bottom.h).toBe(0);
    expect(r.bottom.y).toBe(720);
  });

  it("is 72 high at the top and bottom at t = 1 on 1280x720", function () {
    const r = letterboxRects(1, 1280, 720);
    expect(r.top).toEqual({ x: 0, y: 0, w: 1280, h: 72 });
    expect(r.bottom).toEqual({ x: 0, y: 648, w: 1280, h: 72 });
  });

  it("is half way at t = 0.5 and clamps t", function () {
    expect(letterboxRects(0.5, 1280, 720).top.h).toBe(36);
    expect(letterboxRects(3, 1280, 720).top.h).toBe(72);
    expect(letterboxRects(-1, 1280, 720).top.h).toBe(0);
  });
});

describe("cutscenePortraitCrop", function () {
  it("is the top 16x16 of an NPC sheet", function () {
    expect(cutscenePortraitCrop("Mentor")).toEqual({ sx: 0, sy: 0, sw: 16, sh: 16 });
  });

  it("is null for a name without art", function () {
    expect(cutscenePortraitCrop("Nobody")).toBeNull();
    expect(cutscenePortraitCrop("toString")).toBeNull();
  });
});

describe("cutscenePortraitFallback", function () {
  it("gives a palette color and the initial", function () {
    const f = cutscenePortraitFallback("Barrow");
    expect(f.initial).toBe("B");
    expect(Object.values(PALETTE)).toContain(f.color);
  });

  it("is the same every time and survives an empty name", function () {
    expect(cutscenePortraitFallback("Barrow")).toEqual(cutscenePortraitFallback("Barrow"));
    expect(cutscenePortraitFallback("").initial).toBe("?");
  });
});

describe("dialogueBoxRect bottomInset", function () {
  it("defaults to no inset", function () {
    expect(dialogueBoxRect(2, 1280, 720)).toEqual(dialogueBoxRect(2, 1280, 720, 0, 0));
  });

  it("lifts the box by the inset and changes nothing else", function () {
    const plain = dialogueBoxRect(2, 1280, 720);
    const lifted = dialogueBoxRect(2, 1280, 720, 0, 72);
    expect(lifted.y).toBe(plain.y - 72);
    expect(lifted.x).toBe(plain.x);
    expect(lifted.h).toBe(plain.h);
  });
});
