// Nothing on screen may be drawn over something the player needs to read (found on a full run).
// No sketch runs here, so the p5 drawing calls are stand-ins that note what was drawn where.

describe("HUD and menu layout", () => {
  const P5_CALLS = ["push", "pop", "fill", "noFill", "stroke", "noStroke", "strokeWeight", "rect",
    "line", "text", "textSize", "textAlign", "textStyle", "color", "tint", "noTint", "map",
    "drawItemSprite"];
  const P5_NAMES = ["LEFT", "CENTER", "BOTTOM", "TOP", "BOLD", "NORMAL", "CANVAS_WIDTH"];
  let saved;
  let texts;
  let rects;

  beforeEach(() => {
    texts = [];
    rects = [];
    let size = 12;
    let align = "BOTTOM";
    saved = [...P5_CALLS, ...P5_NAMES].map((name) => [name, name in window, window[name]]);
    P5_CALLS.forEach((name) => { window[name] = () => {}; });
    P5_NAMES.forEach((name) => { window[name] = name; });
    window.CANVAS_WIDTH = 1280;
    window.map = (v, a, b, c, d) => c + ((v - a) / (b - a)) * (d - c);
    window.textSize = (s) => { size = s; };
    window.textAlign = (h, v) => { align = v; };
    window.rect = (x, y, w, h) => rects.push({ x, y, w, h });
    window.text = (words, x, y, w, h) => {
      const top = align === "TOP" ? y : align === "CENTER" ? y - size / 2 : y - size;
      texts.push({ words: String(words), x, y, w, h, size, top, bottom: top + size });
    };
  });

  afterEach(() => {
    saved.forEach(([name, existed, value]) => {
      if (existed) {
        window[name] = value;
      } else {
        delete window[name];
      }
    });
  });

  it("keeps the boss health bar and its name clear of the gold and XP counters", () => {
    const player = new Player(0, 0);
    drawGoldHud(player.inventory);
    drawXpHud(player);
    const counters = texts.splice(0);

    drawBossBar(new Enemy(0, 0, "DemonKnight"));
    const counterBottom = Math.max(...counters.map((t) => t.bottom));

    expect(texts[0].top).toBeGreaterThanOrEqual(counterBottom);
    rects.forEach((bar) => expect(bar.y).toBeGreaterThanOrEqual(counterBottom));
  });

  const overlaps = (a, b) =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const inside = (box, frame) => box.x >= frame.x && box.y >= frame.y
    && box.x + box.w <= frame.x + frame.w && box.y + box.h <= frame.y + frame.h;
  const expectApart = (boxes) => boxes.forEach((box, i) =>
    boxes.slice(i + 1).forEach((other) => expect(overlaps(box, other)).toBe(false)));
  const screen = { x: 0, y: 0, w: 1280, h: 720 };

  it("keeps the hotbar on screen and its slots apart", () => {
    const layout = hotbarLayout();
    const slots = [layout.weapon, layout.skill, layout.burst, ...layout.party, ...layout.quick,
      layout.dodge];

    expect(inside(layout.panel, screen)).toBe(true);
    slots.forEach((slot) => expect(inside(slot, layout.panel)).toBe(true));
    expectApart(slots);
  });

  it("keeps the hotbar clear of the party HUD, compare card and menu button", () => {
    const { panel } = hotbarLayout();
    const compareCard = { x: 980, y: 200, w: 280, h: 362 };
    [0, 1, 2].forEach((i) => expect(overlaps(panel, partyCardBounds(i))).toBe(false));
    expect(overlaps(panel, compareCard)).toBe(false);
    expect(overlaps(panel, MENU_BUTTON)).toBe(false);
    expect(overlaps(compareCard, MENU_BUTTON)).toBe(false);
  });

  it("keeps the menu's tabs, rows and slots inside the panel and apart", () => {
    const player = new Player(0, 0);
    const { equipmentSlots, bagSlots } =
      inventoryUiLayout(player.inventory, player.active);
    const tabs = menuTabRects();
    const slots = [...inventoryMemberTabs(player.party), ...equipmentSlots, ...bagSlots];
    const rows = [0, 1, 2, 3].map(systemRowRect);

    [...tabs, ...slots, ...rows].forEach((box) => expect(inside(box, MENU_PANEL)).toBe(true));
    expectApart([...tabs, ...slots]);
    expectApart([...tabs, ...rows]);
    expect(overlaps(MENU_PANEL, MENU_BUTTON)).toBe(false);
  });

  it("keeps a tooltip inside the panel and off the slot it describes", () => {
    const player = new Player(0, 0);
    const { equipmentSlots, bagSlots } =
      inventoryUiLayout(player.inventory, player.active);
    [...equipmentSlots, ...bagSlots].forEach((slot) => {
      const box = tooltipRect(slot, 11);
      expect(inside(box, MENU_PANEL)).toBe(true);
      expect(overlaps(box, slot)).toBe(false);
    });
  });

  it("draws no minimap for a one room dungeon, which would only be a white box", () => {
    const chamber = createSpireChamber(new SpireAttempt(1));
    drawMinimap(chamber, chamber.start);
    expect(rects).toEqual([]);
  });

  it("still draws the minimap of a dungeon with rooms to find", () => {
    const domain = createSkullDomain();
    drawMinimap(domain, domain.start);
    expect(rects.length).toBeGreaterThanOrEqual(domain.rooms.length);
  });
});
