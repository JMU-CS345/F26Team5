// The inventory tab of the game menu (menu-overlay-view.js). Reads inventory and drag state without
// changing them.

function drawInventorySlot(slot, drag, selection = null) {
  const isDragged = drag !== null
    && drag.item === slot.item
    && drag.sourceKind === slot.kind
    && (slot.kind !== "equipment" || drag.equipmentName === slot.equipmentName);
  const isSelected = selection !== null
    && selection.item === slot.item
    && selection.sourceKind === slot.kind
    && (slot.kind !== "equipment" || selection.equipmentName === slot.equipmentName);

  push();
  stroke(255);
  strokeWeight(isSelected ? 3 : 1);
  fill(0);
  rect(slot.x, slot.y, slot.w, slot.h);
  if (slot.item === null || isDragged) {
    pop();
    return;
  }

  drawItemSprite(slot.item, slot.x + 10, slot.y + 8, slot.w - 20);
  if (slot.quantity > 1) {
    noStroke();
    fill(255);
    textAlign(RIGHT, BOTTOM);
    textSize(16);
    text(slot.quantity, slot.x + slot.w - 5, slot.y + slot.h - 3);
  }
  pop();
}

function drawDraggedInventoryItem(drag, pointerX, pointerY) {
  if (drag === null) {
    return;
  }
  drawItemSprite(
    drag.item,
    pointerX - INVENTORY_SLOT_SIZE / 2,
    pointerY - INVENTORY_SLOT_SIZE / 2,
    INVENTORY_SLOT_SIZE
  );
}

function drawInventoryContextMenu(inventory, player, selection, member) {
  const menu = inventoryContextMenuLayout(inventory, player, selection, member);
  if (menu === null) {
    return;
  }
  push();
  fill(0);
  stroke(255);
  strokeWeight(1);
  rect(menu.x, menu.y, menu.w, menu.h);
  for (const action of menu.actions) {
    if (action.y > menu.y) {
      line(action.x, action.y, action.x + action.w, action.y);
    }
    noStroke();
    fill(action.enabled ? 255 : 110);
    textAlign(LEFT, CENTER);
    textSize(16);
    text(action.label, action.x + 12, action.y + action.h / 2);
    stroke(255);
  }
  pop();
}

function drawInventoryInformation(infoLines) {
  if (infoLines.length === 0) {
    return;
  }
  const box = { x: 210, y: 470, w: 380, h: 200 };
  push();
  fill(0);
  stroke(255);
  strokeWeight(1);
  rect(box.x, box.y, box.w, box.h);
  noStroke();
  fill(255);
  textAlign(LEFT, TOP);
  textSize(15);
  for (let index = 0; index < infoLines.length; index++) {
    text(infoLines[index], box.x + 12, box.y + 10 + index * 20, box.w - 24);
  }
  pop();
}

// The tabs for whose gear shows, and that member's stats under them.
function drawInventoryMembers(player, member) {
  push();
  for (const tab of inventoryMemberTabs(player.party)) {
    const shown = tab.member === member;
    fill(shown ? 40 : 0);
    stroke(...getElementColor(tab.member.element));
    strokeWeight(shown ? 3 : 1);
    rect(tab.x, tab.y, tab.w, tab.h, 4);
    noStroke();
    fill(tab.member.isDown() ? 110 : 255);
    textAlign(CENTER, CENTER);
    textSize(18);
    text(tab.member.name, tab.x + tab.w / 2, tab.y + tab.h / 2);
  }
  const stats = member.stats;
  const worn = getSetBonus(member.loadout);
  noStroke();
  fill(255);
  textAlign(LEFT, TOP);
  textSize(18);
  text("HP " + formatStat(member.health) + "/" + formatStat(stats.hp) + "   ATK " + formatStat(stats.atk)
    + "   DEF " + formatStat(stats.def), 300, 272);
  fill(...PALETTE.lightGrey);
  textSize(15);
  text(member.element + ", " + (member.weaponType === "melee" ? "melee weapons" : "staffs"), 300, 298);
  let set = "Relic set " + worn.pieces + "/4";
  if (worn.pieces >= 2) {
    set += ": ATK +" + worn.atkPercent + "%";
  }
  if (worn.ancestralEcho) {
    set += ", Ancestral Echo";
  }
  text(set, 300, 320);
  pop();
}

// The tooltip beside the slot under the mouse.
function drawInventoryTooltip(slot, player, member) {
  if (!slot || slot.item === null) {
    return;
  }
  const lines = inventoryTooltipLines(slot.item, player, member);
  const box = tooltipRect(slot, lines.length);
  push();
  drawWoodBox(box, false);
  noStroke();
  textAlign(LEFT, TOP);
  textSize(15);
  lines.forEach((line, i) => {
    fill(...(i === 0 ? PALETTE.highlight : PALETTE.parchment));
    text(line, box.x + TOOLTIP.padding, box.y + TOOLTIP.padding + i * TOOLTIP.line);
  });
  pop();
}

// view is { ui, drag, selection, infoLines, pointerX, pointerY }.
function drawInventoryTab(inventory, player, view) {
  const { ui, drag, selection, infoLines, pointerX, pointerY } = view;
  const member = player.party.members[ui.member];
  const right = MENU_PANEL.x + MENU_PANEL.w - 40;
  push();
  noStroke();
  fill(...PALETTE.parchment);
  textAlign(LEFT, TOP);
  textSize(16);
  text("Arrows/WASD: move   Enter: equip or use   X: drop   U: level relic   1-3: member",
    MENU_PANEL.x + 40, 122);
  textAlign(RIGHT, TOP);
  textSize(22);
  text(`Gold: ${inventory.gold}`, right, 150);
  textAlign(LEFT, TOP);
  textSize(26);
  text("Party", 210, 168);
  pop();
  drawInventoryMembers(player, member);

  const layout = inventoryUiLayout(inventory, member);
  const visibleDrag = inventoryDragMoved(drag, pointerX, pointerY) ? drag : null;
  push();
  noStroke();
  textSize(14);
  textAlign(CENTER, BOTTOM);
  for (const slot of layout.equipmentSlots) {
    noStroke();
    fill(...PALETTE.parchment);
    text(slot.label, slot.x + slot.w / 2, slot.y - 6);
    drawInventorySlot(slot, visibleDrag, selection);
  }
  noStroke();
  fill(...PALETTE.parchment);
  textAlign(LEFT, TOP);
  textSize(26);
  text("Bag", 650, 196);
  textSize(16);
  text("Drag to equip, or click for options", 650, 234);
  for (const slot of layout.bagSlots) {
    drawInventorySlot(slot, visibleDrag, selection);
  }
  const cursorSlot = inventoryCursorSlot(inventory, member, ui.cursor);
  noFill();
  stroke(...PALETTE.highlight);
  strokeWeight(3);
  rect(cursorSlot.x - 4, cursorSlot.y - 4, cursorSlot.w + 8, cursorSlot.h + 8);
  pop();
  drawInventoryInformation(infoLines);
  if (selection === null && visibleDrag === null && ui.hovered !== -1) {
    drawInventoryTooltip(inventoryCursorSlot(inventory, member, ui.hovered), player, member);
  }
  drawInventoryContextMenu(inventory, player, selection, member);
  drawDraggedInventoryItem(visibleDrag, pointerX, pointerY);
}
