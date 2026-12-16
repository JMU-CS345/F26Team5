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
    const player = new Player(0, 0, "Fire");
    drawGoldHud(player.inventory);
    drawXpHud(player);
    const counters = texts.splice(0);

    drawBossBar(new Enemy(0, 0, "DemonKnight"));
    const counterBottom = Math.max(...counters.map((t) => t.bottom));

    expect(texts[0].top).toBeGreaterThanOrEqual(counterBottom);
    rects.forEach((bar) => expect(bar.y).toBeGreaterThanOrEqual(counterBottom));
  });

  it("keeps a long weapon name clear of the skill key's label", () => {
    const player = new Player(0, 0, "Electric");
    player.profile.unlockSkill("flash");

    drawWeaponHud(player);
    const weapon = texts.find((t) => t.words.startsWith("[Q]"));
    drawSkillHud(player);
    const skill = texts.filter((t) => t.words.startsWith("[E]") || t.words.startsWith("[Shift]"));

    expect(skill.length).toBe(2);
    skill.forEach((label) => {
      expect(weapon.bottom <= label.top || weapon.top >= label.bottom).toBeTrue();
    });
  });

  it("gives every skill's whole description room on its card", () => {
    const measure = document.createElement("canvas").getContext("2d");
    measure.font = "16px sans-serif"; // p5's default font, at the card's text size
    const lineHeight = 20; // p5's default leading for 16px text

    SKILL_IDS.forEach((id) => {
      texts.length = 0;
      rects.length = 0;
      const def = SKILL_DEFS[id];
      drawSkillCard({ id, name: def.name, description: def.description, cooldown: def.cooldown },
        0, 0, false, [255, 255, 255]);
      const body = texts.find((t) => t.words === def.description);
      const recharge = texts.find((t) => t.words.startsWith("Recharge"));
      const lines = wrapDialogueText(def.description, body.w, (s) => measure.measureText(s).width);

      expect(lines.length * lineHeight).withContext(id).toBeLessThanOrEqual(body.h);
      expect(body.y + body.h).withContext(id).toBeLessThanOrEqual(recharge.y - recharge.size);
      expect(rects[0].h).withContext(id).toBeGreaterThanOrEqual(recharge.y);
    });
  });
});
