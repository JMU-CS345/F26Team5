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

  it("keeps the boss health bar and its name clear of the minimap, the counters and the menu icons", () => {
    const player = new Player(0, 0);
    drawGoldHud(player.inventory);
    drawXpHud(player);
    const counters = texts.splice(0);
    rects.length = 0;

    drawBossBar(new Enemy(0, 0, "DemonKnight"));
    const bar = rects[0];
    const title = texts[0];
    const { cx, cy, r } = HUD.minimap;
    const minimap = { x: cx - r, y: cy - r, w: 2 * r, h: 2 * r };
    const boxes = [minimap, ...hudTopIcons().map((i) => ({ x: i.cx - i.r, y: i.cy - i.r, w: 2 * i.r, h: 2 * i.r })),
      ...counters.map((t) => ({ x: t.x, y: t.top, w: 120, h: t.size }))];
    const titleBox = { x: CANVAS_WIDTH / 2 - 120, y: title.top, w: 240, h: title.size };
    boxes.forEach((box) => {
      expect(overlaps(bar, box)).toBe(false);
      expect(overlaps(titleBox, box)).toBe(false);
    });
  });

  it("puts the gold and XP counters under the minimap's name, one under the other", () => {
    const player = new Player(0, 0);
    drawGoldHud(player.inventory);
    drawXpHud(player);
    const { cy, r } = HUD.minimap;
    const [gold, xp] = texts.filter((t, i) => i % 2 === 1); // each is drawn twice, a shadow first
    expect(texts.length).toBe(4);
    expect(gold.top).toBeGreaterThanOrEqual(cy + r + 16); // under the area name
    expect(xp.top).toBeGreaterThanOrEqual(gold.bottom);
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

  it("keeps the hotbar clear of the party HUD and the compare card", () => {
    const { panel } = hotbarLayout();
    const compareCard = { x: 980, y: 200, w: 280, h: 362 };
    [0, 1, 2].forEach((i) => expect(overlaps(panel, partyCardBounds(i))).toBe(false));
    expect(overlaps(panel, compareCard)).toBe(false);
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
});
