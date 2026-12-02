describe("Menu", function () {
  let fired;
  let menu;

  beforeEach(function () {
    fired = [];
    menu = new Menu([
      { label: "One", action: () => fired.push("one") },
      { label: "Two", disabled: true, action: () => fired.push("two") },
      { label: "Three", action: () => fired.push("three"), adjust: (step) => fired.push(step) }
    ], () => fired.push("back"));
  });

  it("wraps around in both directions", function () {
    menu.move(-1);
    expect(menu.selected).toBe(2);
    menu.move(1);
    expect(menu.selected).toBe(0);
  });

  it("skips disabled items", function () {
    menu.move(1);
    expect(menu.selected).toBe(2);
    menu.move(-1);
    expect(menu.selected).toBe(0);
  });

  it("starts on the first item that is not disabled", function () {
    expect(new Menu([{ label: "No", disabled: true }, { label: "Yes" }]).selected).toBe(1);
  });

  it("runs the item action, adjust and back callbacks", function () {
    menu.confirm();
    menu.adjust(1);
    menu.move(1);
    menu.confirm();
    menu.adjust(-1);
    menu.back();
    expect(fired).toEqual(["one", "three", -1, "back"]);
  });

  it("does nothing when empty or fully disabled", function () {
    for (const items of [[], [{ label: "No", disabled: true }]]) {
      const empty = new Menu(items);
      empty.move(1);
      empty.move(-1);
      empty.confirm();
      empty.adjust(1);
      empty.back();
      expect(empty.selected).toBe(-1);
      expect(empty.getSelected()).toBeNull();
    }
  });
});
