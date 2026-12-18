// Specs for where the new HUD's pieces sit (HUD in model/ui-manager.js): all on the 1280x720 canvas,
// none over another.
describe("HUD layout contract", function () {
  const W = 1280;
  const H = 720;

  // Every piece as a box { name, x, y, w, h }.
  function boxes() {
    const out = [];
    const circle = (name, c) => out.push({ name, x: c.cx - c.r, y: c.cy - c.r, w: 2 * c.r, h: 2 * c.r });
    circle("minimap", HUD.minimap);
    hudTopIcons().forEach((icon) => circle("icon " + icon.id, icon));
    hudPartySlots().forEach((slot, i) => out.push({ name: "party " + i, ...slot }));
    out.push({ name: "health", ...HUD.healthBar });
    const strip = hudStripBoxes();
    out.push({ name: "weapon", ...strip.weapon });
    strip.quick.forEach((box, i) => out.push({ name: "quick " + i, ...box }));
    circle("burst", HUD.corner.burst);
    circle("skill", HUD.corner.skill);
    circle("dodge", HUD.corner.dodge);
    return out;
  }

  it("keeps every piece on the canvas", function () {
    for (const b of boxes()) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(W);
      expect(b.y + b.h).toBeLessThanOrEqual(H);
    }
  });

  it("keeps the pieces apart", function () {
    const all = boxes();
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i];
        const b = all[j];
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(apart).withContext(a.name + " and " + b.name).toBe(true);
      }
    }
  });

  it("puts the icons in a row at the top right, in order, ending at the right margin", function () {
    const icons = hudTopIcons();
    expect(icons.map((i) => i.id)).toEqual(["inventory", "party", "map", "system"]);
    for (let i = 1; i < icons.length; i++) expect(icons[i].cx).toBeGreaterThan(icons[i - 1].cx);
    const last = icons[icons.length - 1];
    expect(last.cx + last.r).toBe(HUD.topIcons.right);
    expect(new Set(icons.map((i) => i.cy)).size).toBe(1);
  });

  it("lists the party slots top to bottom", function () {
    const slots = hudPartySlots();
    expect(slots.length).toBe(3);
    expect(slots[1].y - slots[0].y).toBe(HUD.partyList.h + HUD.partyList.gap);
  });

  it("centers the weapon and quick slots over the health bar", function () {
    const strip = hudStripBoxes();
    const last = strip.quick[strip.quick.length - 1];
    const left = strip.weapon.x;
    const right = last.x + last.w;
    const barMiddle = HUD.healthBar.x + HUD.healthBar.w / 2;
    expect(Math.abs((left + right) / 2 - barMiddle)).toBeLessThanOrEqual(HUD.strip.gap);
    expect(strip.quick.length).toBe(QUICK_SLOT_COUNT);
  });

  it("tells whether a point is inside a round thing", function () {
    const c = { cx: 100, cy: 100, r: 10 };
    expect(isInHudCircle(100, 100, c)).toBe(true);
    expect(isInHudCircle(107, 107, c)).toBe(true);
    expect(isInHudCircle(109, 109, c)).toBe(false);
  });
});
