// Specs for the round corner buttons and strip slots: where their art sits (view/hud-buttons-art.js),
// the cooldown and energy fractions, and what a click on them hits (model/ui-manager.js).
describe("HUD corner buttons and strip", function () {
  it("finds each button's picture in every state, inside the sheet", function () {
    for (const name of Object.keys(HUD_BUTTON_PIECES)) {
      for (const state of HUD_BUTTON_STATES) {
        const piece = hudButtonPiece(name, state);
        expect(piece).not.toBeNull();
        expect(piece.s).toBe(HUD_BUTTON_PIECES[name].size);
        expect(piece.sx + piece.s).toBeLessThanOrEqual(126);
        expect(piece.sy + piece.s).toBeLessThanOrEqual(116);
      }
    }
    expect(hudButtonPiece("burst", "ready")).toEqual({ sx: 42, sy: 0, s: 42 });
    expect(hudButtonPiece("nope", "ready")).toBeNull();
    expect(hudButtonPiece("burst", "nope")).toBeNull();
  });

  it("draws each button at twice its art size, matching the contract", function () {
    for (const name of Object.keys(HUD_BUTTON_PIECES)) {
      expect(HUD_BUTTON_PIECES[name].size).toBe(HUD.corner[name].r);
    }
  });

  it("picks the ready art only when the button can be used", function () {
    expect(hudButtonState(true)).toBe("ready");
    expect(hudButtonState(false)).toBe("cooling");
  });

  it("keeps the strip frames inside the sheet", function () {
    for (const frame of Object.values(HUD_STRIP_FRAMES)) {
      expect(frame.x + frame.size).toBeLessThanOrEqual(126);
      expect(frame.y + frame.size).toBeLessThanOrEqual(116);
      expect(frame.corner * 2).toBeLessThan(frame.size);
    }
  });

  it("works out how much cooldown and energy is left, from 0 to 1", function () {
    expect(cooldownFraction(30, 60)).toBe(0.5);
    expect(cooldownFraction(0, 60)).toBe(0);
    expect(cooldownFraction(90, 60)).toBe(1);
    expect(cooldownFraction(-5, 60)).toBe(0);
    expect(cooldownFraction(10, 0)).toBe(0);
    expect(energyFraction(20, 80)).toBe(0.25);
    expect(energyFraction(200, 80)).toBe(1);
    expect(energyFraction(0, 80)).toBe(0);
  });

  it("sweeps from the top, a full turn for a full cooldown", function () {
    expect(sweepAngles(0)[0]).toBeCloseTo(-Math.PI / 2);
    expect(sweepAngles(0)[1]).toBeCloseTo(-Math.PI / 2);
    expect(sweepAngles(1)[1] - sweepAngles(1)[0]).toBeCloseTo(2 * Math.PI);
    expect(sweepAngles(0.25)[1] - sweepAngles(0.25)[0]).toBeCloseTo(Math.PI / 2);
  });

  it("says which round button a point is on", function () {
    const { burst, skill, dodge } = HUD.corner;
    expect(hudCornerButtonAt(burst.cx, burst.cy)).toBe("burst");
    expect(hudCornerButtonAt(skill.cx, skill.cy)).toBe("skill");
    expect(hudCornerButtonAt(dodge.cx, dodge.cy)).toBe("dodge");
    expect(hudCornerButtonAt(burst.cx + burst.r - 1, burst.cy)).toBe("burst");
    expect(hudCornerButtonAt(burst.cx + burst.r + 1, burst.cy)).toBeNull();
    // the corner of a button's box is outside its circle
    expect(hudCornerButtonAt(burst.cx + burst.r - 2, burst.cy + burst.r - 2)).toBeNull();
    expect(hudCornerButtonAt(0, 0)).toBeNull();
  });

  it("does not treat a click on a corner button as a strip click", function () {
    const { burst } = HUD.corner;
    expect(hotbarActionAt(burst.cx, burst.cy)).toBeNull();
  });

  it("answers a click on each quick slot, and not the gaps or the weapon", function () {
    const strip = hudStripBoxes();
    strip.quick.forEach((box, i) => {
      expect(hotbarActionAt(box.x + 1, box.y + 1)).toEqual({ type: "quick", index: i });
      expect(hotbarActionAt(box.x + box.w - 1, box.y + box.h - 1)).toEqual({ type: "quick", index: i });
    });
    const first = strip.quick[0];
    expect(hotbarActionAt(first.x - 1, first.y + 5)).toBeNull(); // between the weapon and slot
    expect(hotbarActionAt(first.x + 5, first.y - 1)).toBeNull(); // above the strip
  });
});
