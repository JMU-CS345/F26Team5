// Specs for the party list and health bar helpers (view/hud-party-art.js, hudPartySlotAt in
// model/ui-manager.js): who is lit or dimmed, which fill a bar uses, and where a click lands.
describe("HUD party list", () => {
  it("lights the member who is out and dims the others", () => {
    expect(hudSlotLook(1, 1, false)).toEqual({ lit: true, dim: false, down: false, frame: "slotLit" });
    expect(hudSlotLook(0, 1, false)).toEqual({ lit: false, dim: true, down: false, frame: "slot" });
  });

  it("greys a downed member, even the one who is out", () => {
    expect(hudSlotLook(2, 0, true)).toEqual({ lit: false, dim: true, down: true, frame: "slotDim" });
    expect(hudSlotLook(0, 0, true).lit).toBe(false);
  });

  it("finds the slot under a click and nothing outside or past the party", () => {
    const [a, b, c] = hudPartySlots();
    const middle = (box) => [box.x + box.w / 2, box.y + box.h / 2];
    expect(hudPartySlotAt(...middle(a), 3)).toBe(0);
    expect(hudPartySlotAt(...middle(c), 3)).toBe(2);
    expect(hudPartySlotAt(...middle(c), 2)).toBe(-1); // only two members
    expect(hudPartySlotAt(b.x + b.w / 2, b.y + b.h + 2, 3)).toBe(-1); // in the gap
    expect(hudPartySlotAt(10, 10, 3)).toBe(-1);
  });

  it("no longer takes party clicks on the old hotbar boxes", () => {
    const box = hotbarLayout().party[1];
    expect(hotbarActionAt(box.x + 5, box.y + 5)).toBeNull();
  });
});

describe("HUD health bar", () => {
  it("picks the fill: down, low at 30% or under, else health", () => {
    expect(hudHealthFillKind(1, false)).toBe("health");
    expect(hudHealthFillKind(0.31, false)).toBe("health");
    expect(hudHealthFillKind(0.3, false)).toBe("low");
    expect(hudHealthFillKind(0.9, true)).toBe("down");
  });

  it("fills whole pixels, at least one when any health is left, never past the bar", () => {
    expect(hudFillWidth(100, 0.5)).toBe(50);
    expect(hudFillWidth(100, 0.001)).toBe(1);
    expect(hudFillWidth(100, 0)).toBe(0);
    expect(hudFillWidth(100, 2)).toBe(100);
    expect(hudFillWidth(100, -1)).toBe(0);
  });

  it("writes health over the maximum, rounded to a tenth, or Down", () => {
    expect(hudHealthText(12.34, 30, false)).toBe("12.3 / 30");
    expect(hudHealthText(0, 30, true)).toBe("Down");
  });

  it("keeps its sheet pieces inside the 80 x 34 sheet and apart from each other", () => {
    const boxes = [
      ...Object.values(HUD_PARTY_FRAMES).map((f) => ({ x: f.x, y: f.y, w: f.size, h: f.size })),
      ...Object.values(HUD_PARTY_FILLS),
      ...Object.values(HUD_PARTY_BADGES).map((b) => ({ x: b.x, y: b.y, w: b.size, h: b.size }))
    ];
    boxes.forEach((b, i) => {
      expect(b.x + b.w).toBeLessThanOrEqual(80);
      expect(b.y + b.h).toBeLessThanOrEqual(34);
      boxes.slice(i + 1).forEach((o) => expect(b.x < o.x + o.w && o.x < b.x + b.w
        && b.y < o.y + o.h && o.y < b.y + b.h).toBe(false));
    });
  });
});
