// Drawing code for the training screen. Reads TrainingMenu and the player, never changes them.
// Load after shop-view.js, whose panel and row sizes it shares.

function drawTrainingMenu(menu, player) {
  if (!menu || !menu.isActive()) {
    return;
  }
  const { x, y, w, h } = SHOP_PANEL;
  const rows = menu.getRows(player);
  const xp = player.xp;

  push();
  noStroke();
  fill(0, 0, 0, 190);
  rect(0, 0, width, height);

  fill(0);
  stroke(255);
  strokeWeight(1);
  rect(x, y, w, h);
  noStroke();

  fill(110, 160, 255);
  textStyle(BOLD);
  textAlign(LEFT, TOP);
  textSize(34);
  text(menu.getSpeakerName() + "'s Lessons", x + 30, y + 22);
  textStyle(NORMAL);

  fill(255);
  textAlign(RIGHT, TOP);
  textSize(24);
  text("XP: " + xp, x + w - 30, y + 28);

  fill(190, 200, 225);
  textAlign(LEFT, TOP);
  textSize(18);
  text("Level " + player.profile.totalLevels + "  (levels count for the whole party)", x + 30, y + 70);

  stroke(100, 110, 140, 180);
  strokeWeight(1);
  line(x + 30, y + 98, x + w - 30, y + 98);
  noStroke();

  const row = rows[menu.index];
  drawTrainingRows(rows, menu.index, xp, x + 30, y + 112);
  drawTrainingDetails(row, xp, x + 510, y + 112);

  fill(255, 235, 120);
  textAlign(LEFT, CENTER);
  textSize(20);
  text(menu.message, x + 30, y + h - 66);

  fill(180, 200, 230);
  textSize(16);
  text("[W/S] Choose     [Space] Train     [Esc] Leave", x + 30, y + h - 28);
  pop();
}

// The stats, with the level of each and what the next level would cost.
function drawTrainingRows(rows, highlighted, xp, x, y) {
  const listWidth = 450;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowY = y + i * SHOP_ROW_HEIGHT;
    if (i === highlighted) {
      fill(40, 44, 70);
      stroke(110, 160, 255);
      strokeWeight(2);
      rect(x, rowY, listWidth, SHOP_ROW_HEIGHT - 6, 4);
      noStroke();
    }
    fill(255);
    textAlign(LEFT, CENTER);
    textSize(22);
    text(row.label, x + 16, rowY + (SHOP_ROW_HEIGHT - 6) / 2 - 8);
    fill(160);
    textSize(14);
    text("Level " + row.level + " / " + row.cap, x + 16, rowY + (SHOP_ROW_HEIGHT - 6) / 2 + 12);
    textAlign(RIGHT, CENTER);
    textSize(20);
    if (row.maxed) {
      fill(150);
      text("MAX", x + listWidth - 14, rowY + (SHOP_ROW_HEIGHT - 6) / 2);
    } else {
      if (xp >= row.cost) {
        fill(120, 220, 140);
      } else {
        fill(220, 90, 90); // too dear for the player's XP
      }
      text(row.cost + " XP", x + listWidth - 14, rowY + (SHOP_ROW_HEIGHT - 6) / 2);
    }
  }
}

// The highlighted stat: what a level does, and what it would change.
function drawTrainingDetails(row, xp, x, y) {
  fill(255);
  textAlign(LEFT, TOP);
  textStyle(BOLD);
  textSize(26);
  text(row.label, x, y + 4);
  textStyle(NORMAL);
  fill(120, 220, 140);
  textSize(20);
  text(row.effect + " per level", x, y + 44);
  fill(235);
  textSize(18);
  const shown = (value) => Math.round(value * 100) / 100;
  text("Now: " + shown(row.current), x, y + 92);
  if (row.maxed) {
    fill(160);
    text("This is as high as it goes.", x, y + 122);
  } else {
    text("After one more level: " + shown(row.next), x, y + 122);
    fill(190, 200, 225);
    text("Costs " + row.cost + " XP. You have " + xp + ".", x, y + 160);
  }
}
