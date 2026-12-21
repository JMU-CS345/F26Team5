// What keys do during a cutscene, with both control presets.

describe("getCutsceneAction", function () {
  for (const preset of ["classic", "twinStick"]) {
    describe(preset + " preset", function () {
      const bindings = new KeyBindings(preset);
      const act = (code, mouse = null) => getCutsceneAction(bindings.getAction(code), code, mouse);

      it("advances on the interact key, Space and Enter", function () {
        expect(act(bindings.keys.interact[0])).toBe("advance");
        expect(act(32)).toBe("advance");
        expect(act(13)).toBe("advance");
      });

      it("advances on a left click", function () {
        expect(getCutsceneAction(null, 0, "left")).toBe("advance");
      });

      it("skips on Esc", function () {
        expect(act(27)).toBe("skip");
      });

      it("moves the choice with W/S and Up/Down", function () {
        expect(act(87)).toBe("choiceUp");
        expect(act(38)).toBe("choiceUp");
        expect(act(83)).toBe("choiceDown");
        expect(act(40)).toBe("choiceDown");
      });

      it("leaves Tab and other keys alone", function () {
        expect(act(9)).toBeNull();
        expect(act(192)).toBeNull();
        expect(act(65)).toBeNull();
      });
    });
  }
});
