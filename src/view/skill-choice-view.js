// Drawing code for the skill choice screen (a locked chest's skills, side by side) and the notice
// that follows a pick. Reads SkillChoiceMenu, never changes it. Load after training-view.js (whose
// panel it shares through SHOP_PANEL) and loot-view.js (LOCK_BEAM_COLORS).

// tall enough for the longest description (the drill's, which says how to come back up)
const SKILL_CARD = Object.freeze({ w: 240, h: 370, gap: 30 });

function drawSkillChoiceMenu(menu) {
  if (!menu) {
    return;
  }
  if (!menu.isActive()) {
    drawSkillNotice(menu);
    return;
  }
  const { x, y, w, h } = SHOP_PANEL;
  const rows = menu.getRows();
  const accent = LOCK_BEAM_COLORS[menu.chest.lockColor] || [250, 220, 70];

  push();
  noStroke();
  fill(0, 0, 0, 190);
  rect(0, 0, width, height);

  fill(0);
  stroke(255);
  strokeWeight(1);
  rect(x, y, w, h);
  noStroke();

  fill(...accent);
  textStyle(BOLD);
  textAlign(CENTER, TOP);
  textSize(34);
  text("Choose a Skill", x + w / 2, y + 24);
  textStyle(NORMAL);
  fill(190, 200, 225);
  textSize(18);
  text("The key is used up. Pick one skill to learn for good.", x + w / 2, y + 70);

  const total = rows.length * SKILL_CARD.w + (rows.length - 1) * SKILL_CARD.gap;
  const left = x + (w - total) / 2;
  for (let i = 0; i < rows.length; i++) {
    drawSkillCard(rows[i], left + i * (SKILL_CARD.w + SKILL_CARD.gap), y + 120, i === menu.index, accent);
  }

  fill(180, 200, 230);
  textAlign(CENTER, CENTER);
  textSize(16);
  text("[A/D] Choose     [Space] Learn", x + w / 2, y + h - 28);
  pop();
}

// One skill: its letter in a box like the HUD's skill slot, its name, what it does and how long it
// takes to recharge.
function drawSkillCard(row, x, y, highlighted, accent) {
  const { w, h } = SKILL_CARD;
  if (highlighted) {
    fill(40, 44, 70);
    stroke(...accent);
    strokeWeight(3);
  } else {
    fill(20, 22, 34);
    stroke(90, 95, 120);
    strokeWeight(1);
  }
  rect(x, y, w, h, 6);
  noStroke();

  fill(20, 22, 34);
  stroke(highlighted ? color(250, 220, 70) : color(90, 95, 120));
  strokeWeight(3);
  rect(x + w / 2 - 28, y + 20, 56, 56, 6);
  noStroke();
  fill(240);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(30);
  text(row.name.charAt(0), x + w / 2, y + 47);

  textSize(26);
  text(row.name, x + w / 2, y + 100);
  textStyle(NORMAL);

  fill(205, 212, 232);
  textAlign(LEFT, TOP);
  textSize(16);
  text(row.description, x + 16, y + 130, w - 32, h - 170);

  fill(160);
  textAlign(CENTER, BOTTOM);
  textSize(15);
  text("Recharge: " + Math.round(row.cooldown / 60) + " s", x + w / 2, y + h - 12);
}

// "Learned Mend! Press E to use it." (with the real key) near the top of the screen for a moment after a pick, fading.
function drawSkillNotice(menu) {
  if (menu.noticeFrames <= 0) {
    return;
  }
  const fade = Math.min(1, menu.noticeFrames / 30);
  push();
  textAlign(CENTER, CENTER);
  textSize(24);
  textStyle(BOLD);
  noStroke();
  fill(0, 0, 0, 170 * fade);
  rect(width / 2 - 300, 70, 600, 44, 6);
  fill(255, 235, 120, 255 * fade);
  text(menu.noticeText, width / 2, 92);
  pop();
}
