// Drawing code for the wish screen. Reads WishMenu, never changes it. Only drawn shapes and text,
// no image files. Load after item-view.js (drawItemSprite).

const WISH_PANEL = Object.freeze({ x: 140, y: 50, w: 1000, h: 620 });
// Card fill, edge and glow colours for each rarity: 3 star blue, 4 star purple, 5 star gold.
const WISH_RARITY_COLORS = Object.freeze({
  3: Object.freeze({ fill: [30, 60, 120], edge: [100, 160, 255] }),
  4: Object.freeze({ fill: [70, 35, 110], edge: [190, 120, 250] }),
  5: Object.freeze({ fill: [120, 80, 20], edge: [255, 205, 70] })
});
const WISH_STAR_COUNT = 90;

// The colours of a rarity (3, 4 or 5).
function wishColorsFor(rarity) {
  return WISH_RARITY_COLORS[rarity] || WISH_RARITY_COLORS[3];
}

// "5 stars" as glyphs: rarity 4 gives four stars.
function wishStarString(rarity) {
  return "\u2605".repeat(rarity);
}

function drawWishScreen(menu) {
  if (!menu || !menu.isActive()) {
    return;
  }
  const { x, y, w, h } = WISH_PANEL;
  push();
  noStroke();
  fill(0, 0, 0, 200);
  rect(0, 0, width, height);
  drawWishBackdrop(x, y, w, h, menu.isBrowsing() ? 0 : menu.getBestRarity());

  drawWishTabs(menu, x + 30, y + 20);
  fill(255);
  textAlign(RIGHT, TOP);
  textSize(24);
  text("\u2605 Stars: " + menu.getStars(), x + w - 30, y + 24);

  if (menu.isBrowsing()) {
    drawWishBrowse(menu, x, y, w, h);
  } else if (menu.isRevealing()) {
    drawWishReveal(menu, x, y, w, h);
  } else {
    drawWishSummary(menu, x, y, w, h);
  }

  fill(menu.message === "" ? 0 : 255, 200, 120);
  textAlign(CENTER, CENTER);
  textSize(20);
  text(menu.message, x + w / 2, y + h - 62);
  fill(180, 200, 230);
  textSize(16);
  let hint = "[A/D] Banner     [W/S] 1 or 10 wishes     [Space] Wish     [Esc] Leave";
  if (menu.isRevealing()) {
    hint = "[Space] Next     [Tab] Skip";
  } else if (menu.isSummary()) {
    hint = "[Space] Done";
  }
  text(hint, x + w / 2, y + h - 28);
  pop();
}

// A deep blue panel with a fixed field of twinkling stars. Brighter and golden after a 5 star.
function drawWishBackdrop(x, y, w, h, bestRarity) {
  fill(bestRarity === 5 ? 40 : 12, bestRarity === 5 ? 28 : 14, bestRarity === 5 ? 20 : 40);
  stroke(bestRarity === 5 ? color(255, 205, 70) : color(120, 130, 200));
  strokeWeight(2);
  rect(x, y, w, h, 8);
  noStroke();
  for (let i = 0; i < WISH_STAR_COUNT; i++) {
    // fixed positions from the index, so the field does not jump about from frame to frame
    const sx = x + 10 + ((i * 7919) % (w - 20));
    const sy = y + 10 + ((i * 104729) % (h - 20));
    const twinkle = 120 + 110 * Math.sin(frameCount * 0.05 + i);
    fill(255, 250, 220, twinkle);
    circle(sx, sy, i % 5 === 0 ? 3 : 2);
  }
}

function drawWishTabs(menu, x, y) {
  textStyle(BOLD);
  textSize(22);
  textAlign(LEFT, TOP);
  let tabX = x;
  for (const tab of menu.getBannerTabs()) {
    fill(tab.selected ? color(255, 220, 90) : color(140));
    text(tab.name, tabX, y);
    if (tab.selected) {
      rect(tabX, y + 30, textWidth(tab.name), 3);
    }
    tabX += textWidth(tab.name) + 36;
  }
  textStyle(NORMAL);
}

// The banner's name and blurb, the pity bar and the pull choice.
function drawWishBrowse(menu, x, y, w, h) {
  const banner = menu.getBanner();
  const pity = menu.getPityInfo();
  fill(255, 225, 120);
  textAlign(CENTER, TOP);
  textStyle(BOLD);
  textSize(40);
  text(banner.name, x + w / 2, y + 120);
  textStyle(NORMAL);
  fill(215);
  textSize(20);
  text(banner.description || "", x + 120, y + 180, w - 240, 90);

  drawWishPityBar(pity, x + 150, y + 330, w - 300);

  const count = menu.getPullCount();
  for (let i = 0; i < WISH_PULL_CHOICES.length; i++) {
    const chosen = WISH_PULL_CHOICES[i] === count;
    const bx = x + w / 2 - 230 + i * 250;
    fill(chosen ? color(70, 60, 130) : color(25, 25, 55));
    stroke(chosen ? color(255, 220, 90) : color(90, 100, 150));
    strokeWeight(chosen ? 3 : 1);
    rect(bx, y + 430, 210, 80, 8);
    noStroke();
    fill(menu.getStars() >= menu.costOf(WISH_PULL_CHOICES[i]) ? 255 : color(220, 90, 90));
    textAlign(CENTER, CENTER);
    textSize(26);
    text("Wish x" + WISH_PULL_CHOICES[i], bx + 105, y + 458);
    textSize(18);
    text("\u2605 " + menu.costOf(WISH_PULL_CHOICES[i]), bx + 105, y + 489);
  }
}

// "Pity 37/90" over a bar that fills toward the 5 star, with the guarantee note and 4 star pity.
function drawWishPityBar(pity, x, y, barWidth) {
  fill(255);
  textAlign(LEFT, BOTTOM);
  textSize(20);
  text(pity.text, x, y - 6);
  textAlign(RIGHT, BOTTOM);
  fill(pity.guaranteed ? color(255, 220, 90) : color(190));
  text(pity.guaranteedText, x + barWidth, y - 6);
  fill(20, 20, 45);
  stroke(100, 110, 170);
  strokeWeight(1);
  rect(x, y, barWidth, 22, 4);
  noStroke();
  const fraction = Math.min(1, pity.pity5 / Math.max(1, pity.hardPity));
  fill(fraction > 0.8 ? color(255, 190, 50) : color(120, 150, 255));
  rect(x + 2, y + 2, (barWidth - 4) * fraction, 18, 3);
  fill(170);
  textAlign(LEFT, TOP);
  textSize(16);
  text(pity.pity4Text, x, y + 30);
}

// One big card, flipped over for the wish being revealed.
function drawWishReveal(menu, x, y, w, h) {
  const result = menu.getCurrentResult();
  if (result === null) {
    return;
  }
  const cx = x + w / 2;
  const cy = y + h / 2 - 20;
  drawWishCard(result, cx - 110, cy - 160, 220, 320, true);
  fill(190);
  textAlign(CENTER, TOP);
  textSize(18);
  text((menu.revealed + 1) + " / " + menu.results.length, cx, y + h - 100);
}

// Every card of the pull in a row (or two rows of five for ten).
function drawWishSummary(menu, x, y, w, h) {
  const cards = menu.results;
  const perRow = Math.min(5, cards.length);
  const cardW = cards.length === 1 ? 220 : 150;
  const cardH = cards.length === 1 ? 320 : 220;
  const gap = 16;
  const rows = Math.ceil(cards.length / perRow);
  const startX = x + (w - (perRow * cardW + (perRow - 1) * gap)) / 2;
  const startY = y + 80 + (h - 200 - (rows * cardH + (rows - 1) * gap)) / 2;
  for (let i = 0; i < cards.length; i++) {
    drawWishCard(cards[i], startX + (i % perRow) * (cardW + gap),
      startY + Math.floor(i / perRow) * (cardH + gap), cardW, cardH, false);
  }
}

// A card tinted by rarity. A 5 star gets a pulsing glow and a shine sweeping across it.
function drawWishCard(result, x, y, w, h, large) {
  const colors = wishColorsFor(result.rarity);
  if (result.rarity >= 4) {
    const pulse = 0.5 + 0.5 * Math.sin(frameCount * 0.12);
    const layers = result.rarity === 5 ? 6 : 3;
    noStroke();
    for (let i = layers; i > 0; i--) {
      fill(colors.edge[0], colors.edge[1], colors.edge[2], (20 + 25 * pulse) * (1 - i / (layers + 1)));
      rect(x - i * 5, y - i * 5, w + i * 10, h + i * 10, 10 + i * 3);
    }
  }
  fill(...colors.fill);
  stroke(...colors.edge);
  strokeWeight(result.rarity === 5 ? 4 : 2);
  rect(x, y, w, h, 10);
  noStroke();
  if (result.rarity === 5) {
    const sweep = ((frameCount * 4) % (w * 2.5)) - w * 0.5;
    drawingContext.save();
    drawingContext.beginPath();
    drawingContext.rect(x, y, w, h);
    drawingContext.clip();
    fill(255, 255, 255, 60);
    quad(x + sweep, y, x + sweep + w * 0.25, y, x + sweep + w * 0.05, y + h, x + sweep - w * 0.2, y + h);
    drawingContext.restore();
  }
  const reward = result.reward;
  if (reward) {
    drawItemSprite(reward, x + w / 2 - (large ? 56 : 32), y + h * 0.2, large ? 112 : 64);
  }
  fill(...colors.edge);
  textAlign(CENTER, TOP);
  textSize(large ? 26 : 18);
  text(wishStarString(result.rarity), x + w / 2, y + h * 0.55);
  fill(255);
  textSize(large ? 22 : 15);
  text(reward ? reward.name : "", x + 8, y + h * 0.68, w - 16, h * 0.3);
  if (result.featured) {
    fill(255, 230, 120);
    textSize(large ? 16 : 12);
    text("Featured", x + w / 2, y + h - (large ? 28 : 20));
  }
}
