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

describe("TabbedMenu", function () {
  function make() {
    const a = new Menu([{ label: "a1" }, { label: "a2" }]);
    const b = new Menu([{ label: "b1" }]);
    return new TabbedMenu([
      { name: "A", menu: a },
      { name: "B", menu: b }
    ]);
  }

  it("starts on the first tab and answers for the shown menu", function () {
    const menu = make();
    expect(menu.tab).toBe(0);
    expect(menu.items.map((i) => i.label)).toEqual(["a1", "a2"]);
    menu.move(1);
    expect(menu.selected).toBe(1);
    expect(menu.getSelected().label).toBe("a2");
  });

  it("switches tabs both ways and wraps", function () {
    const menu = make();
    menu.switchTab(-1);
    expect(menu.tab).toBe(1);
    expect(menu.items[0].label).toBe("b1");
    menu.switchTab(1);
    expect(menu.tab).toBe(0);
    menu.switchTab(1);
    menu.switchTab(1);
    expect(menu.tab).toBe(0);
  });

  it("keeps each tab's highlight when switching away and back", function () {
    const menu = make();
    menu.move(1);
    menu.switchTab(1);
    menu.switchTab(1);
    expect(menu.selected).toBe(1);
  });

  it("refuses a tab index that is out of range or not a whole number", function () {
    const menu = make();
    for (const bad of [-1, 2, 1.5, NaN, undefined, "1"]) {
      expect(menu.setTab(bad)).toBe(false);
      expect(menu.tab).toBe(0);
    }
    expect(menu.setTab(1)).toBe(true);
    expect(menu.tab).toBe(1);
  });

  it("runs confirm, adjust and back on the shown tab only", function () {
    const log = [];
    const a = new Menu([{ label: "a", action: () => log.push("a") }], () => log.push("backA"));
    const b = new Menu([{ label: "b", action: () => log.push("b") }], () => log.push("backB"));
    const menu = new TabbedMenu([
      { name: "A", menu: a },
      { name: "B", menu: b }
    ]);
    menu.switchTab(1);
    menu.confirm();
    menu.adjust(1);
    menu.back();
    expect(log).toEqual(["b", "backB"]);
  });
});
