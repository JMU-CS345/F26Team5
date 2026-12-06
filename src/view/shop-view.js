// Drawing code for the shop screen. Reads ShopMenu and the buyer's inventory, never changes them.
// Load after item-view.js (drawItemSprite) and inventory-input.js (inventoryItemInformation).

const SHOP_PANEL = Object.freeze({ x: 220, y: 90, w: 840, h: 540 });
const SHOP_ROW_HEIGHT = 58;
const SHOP_VISIBLE_ROWS = 5;

function drawShopMenu(menu, buyerInventory, player = null) {
  if (!menu || !menu.isActive()) {
    return;
  }
  const { x, y, w, h } = SHOP_PANEL;
  const rows = menu.getRows(buyerInventory);
  const selling = menu.isSelling();
  const gold = buyerInventory.gold;

  push();
  noStroke();
  fill(0, 0, 0, 190);
  rect(0, 0, width, height);

  fill(0);
  stroke(255);
  strokeWeight(1);
  rect(x, y, w, h);
  noStroke();

  fill(250, 220, 70);
  textStyle(BOLD);
  textAlign(LEFT, TOP);
  textSize(34);
  text(menu.getSpeakerName() + "'s Shop", x + 30, y + 22);
  textStyle(NORMAL);

  fill(255);
  textAlign(RIGHT, TOP);
  textSize(24);
  text("Gold: " + gold, x + w - 30, y + 28);

  drawShopTabs(selling, x + 30, y + 66);
  stroke(100, 110, 140, 180);
  strokeWeight(1);
  line(x + 30, y + 98, x + w - 30, y + 98);
  noStroke();

  if (rows.length === 0) {
    fill(200);
    textAlign(CENTER, CENTER);
    textSize(24);
    text(selling ? "You have nothing I want." : "Sold out! Come back another time.", x + w / 2, y + h / 2 - 20);
  } else {
    drawShopRows(rows, menu.index, gold, selling, x + 30, y + 112);
    drawShopDetails(rows[Math.min(menu.index, rows.length - 1)], selling, x + 510, y + 112, player);
  }

  fill(menu.message === "" ? 0 : 255, 235, 120);
  textAlign(LEFT, CENTER);
  textSize(20);
  text(menu.message, x + 30, y + h - 66);

  fill(180, 200, 230);
  textAlign(LEFT, CENTER);
  textSize(16);
  text(selling ? "[W/S] Choose     [Space] Sell     [A/D] Buy     [Esc] Leave" : "[W/S] Choose     [Space] Buy     [A/D] Sell     [Esc] Leave", x + 30, y + h - 28);
  pop();
}

// The list of things for sale, scrolled so the highlighted row is always showing.
function drawShopRows(rows, highlighted, gold, selling, x, y) {
  const first = Math.max(0, Math.min(highlighted - Math.floor(SHOP_VISIBLE_ROWS / 2), rows.length - SHOP_VISIBLE_ROWS));
  const listWidth = 450;
  for (let i = 0; i < SHOP_VISIBLE_ROWS && first + i < rows.length; i++) {
    const row = rows[first + i];
    const rowY = y + i * SHOP_ROW_HEIGHT;
    const selected = first + i === highlighted;
    if (selected) {
      fill(40, 44, 70);
      stroke(250, 220, 70);
      strokeWeight(2);
      rect(x, rowY, listWidth, SHOP_ROW_HEIGHT - 6, 4);
      noStroke();
    }
    drawItemSprite(row.item, x + 10, rowY + 5, 40);
    fill(255);
    textAlign(LEFT, CENTER);
    textSize(20);
    text(row.item.name, x + 64, rowY + (SHOP_ROW_HEIGHT - 6) / 2 - 8);
    fill(160);
    textSize(14);
    text((selling ? "You have: " : "In stock: ") + row.quantity, x + 64, rowY + (SHOP_ROW_HEIGHT - 6) / 2 + 12);
    if (selling || gold >= row.price) {
      fill(245, 195, 45);
    } else {
      fill(220, 90, 90); // too dear for the player's gold
    }
    textAlign(RIGHT, CENTER);
    textSize(20);
    text(row.price + " g", x + listWidth - 14, rowY + (SHOP_ROW_HEIGHT - 6) / 2);
  }
  if (rows.length > SHOP_VISIBLE_ROWS) {
    fill(160);
    textAlign(LEFT, TOP);
    textSize(14);
    text((highlighted + 1) + " / " + rows.length, x, y + SHOP_VISIBLE_ROWS * SHOP_ROW_HEIGHT + 4);
  }
}

// The highlighted item, larger, with the same facts the inventory screen gives.
// The Buy and Sell tabs, with the one in use lit up.
function drawShopTabs(selling, x, y) {
  textSize(20);
  textAlign(LEFT, CENTER);
  fill(selling ? 140 : 250, selling ? 140 : 220, selling ? 140 : 70);
  text("Buy", x, y);
  fill(selling ? 250 : 140, selling ? 220 : 140, selling ? 70 : 140);
  text("Sell", x + 70, y);
}

function drawShopDetails(row, selling, x, y, player = null) {
  drawItemSprite(row.item, x, y, 72);
  const lines = inventoryItemInformation(row.item, player);
  fill(255);
  textAlign(LEFT, TOP);
  textStyle(BOLD);
  textSize(22);
  text(lines[0], x + 88, y + 4);
  textStyle(NORMAL);
  fill(200);
  textSize(16);
  text((selling ? "Sells for: " : "Price: ") + row.price + " gold", x + 88, y + 38);
  fill(235);
  textSize(17);
  text(lines.slice(1).join("\n"), x, y + 96, 290, 220);
}
