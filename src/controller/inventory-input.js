// Inventory slot layout and drag interactions. Rendering stays in inventory-view.js. The screen
// shows one party member's gear at a time (member), beside the bag the whole party shares.

const INVENTORY_PANEL = MENU_PANEL; // the inventory is a tab of the game menu (ui-manager.js)
const INVENTORY_SLOT_SIZE = 76;
const INVENTORY_SLOT_GAP = 16;
const INVENTORY_BAG_COLUMNS = 4;
const INVENTORY_BAG_ROWS = 4;
const INVENTORY_DRAG_THRESHOLD = 5;
const INVENTORY_CONTEXT_WIDTH = 210;
const INVENTORY_CONTEXT_ROW_HEIGHT = 34;
const GEAR_SLOT_LABELS = Object.freeze({
  weapon: "Weapon",
  trowel: "Trowel",
  brush: "Brush",
  lantern: "Lantern",
  skull: "Skull"
});
const INVENTORY_MEMBER_TAB = Object.freeze({ x: 210, y: 204, w: 112, h: 34, gap: 8 });

function inventoryPointInRect(x, y, rectangle) {
  return x >= rectangle.x
    && x <= rectangle.x + rectangle.w
    && y >= rectangle.y
    && y <= rectangle.y + rectangle.h;
}

function inventoryUiLayout(inventory, member) {
  const equipmentPositions = {
    weapon: { x: 210, y: 270 },
    trowel: { x: 210, y: 382 },
    brush: { x: 302, y: 382 },
    lantern: { x: 394, y: 382 },
    skull: { x: 486, y: 382 }
  };
  const equipmentSlots = GEAR_SLOTS.map((equipmentName) => ({
    kind: "equipment",
    equipmentName,
    label: GEAR_SLOT_LABELS[equipmentName],
    item: member.gear[equipmentName],
    quantity: 1,
    ...equipmentPositions[equipmentName],
    w: INVENTORY_SLOT_SIZE,
    h: INVENTORY_SLOT_SIZE
  }));

  const contents = inventory.contents();
  const bagSlots = [];
  const bagX = 650;
  const bagY = 270;
  const slotStep = INVENTORY_SLOT_SIZE + INVENTORY_SLOT_GAP;
  const slotCount = INVENTORY_BAG_COLUMNS * INVENTORY_BAG_ROWS;
  for (let index = 0; index < slotCount; index++) {
    const entry = contents[index] === undefined ? null : contents[index];
    bagSlots.push({
      kind: "bag",
      index,
      entry,
      item: entry === null ? null : entry.item,
      quantity: entry === null ? 0 : entry.quantity,
      x: bagX + (index % INVENTORY_BAG_COLUMNS) * slotStep,
      y: bagY + Math.floor(index / INVENTORY_BAG_COLUMNS) * slotStep,
      w: INVENTORY_SLOT_SIZE,
      h: INVENTORY_SLOT_SIZE
    });
  }
  return { equipmentSlots, bagSlots };
}

// The tabs that pick whose gear shows, one per party member.
function inventoryMemberTabs(party) {
  const { x, y, w, h, gap } = INVENTORY_MEMBER_TAB;
  return party.members.map((member, index) => ({ member, index, x: x + index * (w + gap), y, w, h }));
}

// The index of the member whose tab is at (x, y), or -1.
function inventoryMemberTabAt(party, x, y) {
  const tab = inventoryMemberTabs(party).find((one) => inventoryPointInRect(x, y, one));
  return tab === undefined ? -1 : tab.index;
}

function inventorySlotAt(inventory, member, x, y) {
  const layout = inventoryUiLayout(inventory, member);
  return [...layout.equipmentSlots, ...layout.bagSlots]
    .find((slot) => inventoryPointInRect(x, y, slot)) || null;
}

function beginInventoryDrag(inventory, member, x, y) {
  const slot = inventorySlotAt(inventory, member, x, y);
  if (slot === null || slot.item === null) {
    return null;
  }
  return {
    sourceKind: slot.kind,
    equipmentName: slot.equipmentName || null,
    item: slot.item,
    quantity: slot.quantity || 1,
    startX: x,
    startY: y
  };
}

function inventoryDragMoved(drag, x, y) {
  if (drag === null) {
    return false;
  }
  return Math.hypot(x - drag.startX, y - drag.startY) >= INVENTORY_DRAG_THRESHOLD;
}

function finishInventoryDrag(inventory, member, drag, x, y) {
  if (drag === null) {
    return false;
  }
  const target = inventorySlotAt(inventory, member, x, y);
  if (target === null) {
    return false;
  }

  if (drag.sourceKind === "bag" && target.kind === "equipment") {
    if (!member.canEquip(drag.item) || member.slotFor(drag.item) !== target.equipmentName) {
      return false;
    }
    inventory.equip(drag.item, member);
    return true;
  }

  if (drag.sourceKind === "equipment" && target.kind === "bag") {
    return inventory.unequip(drag.equipmentName, member) !== null;
  }
  return false;
}

function inventorySelectionAt(inventory, member, x, y) {
  const slot = inventorySlotAt(inventory, member, x, y);
  if (slot === null || slot.item === null) {
    return null;
  }
  return Object.freeze({
    sourceKind: slot.kind,
    equipmentName: slot.equipmentName || null,
    item: slot.item,
    quantity: slot.quantity || 1,
    x: slot.x,
    y: slot.y,
    w: slot.w,
    h: slot.h
  });
}

// Why a member cannot equip a weapon, naming who can.
function weaponUsersLabel(player, item) {
  const names = player.party.owned().filter((m) => m.canEquip(item)).map((m) => m.name);
  return "Equip (" + names.join("/") + " only)";
}

function inventoryContextActions(inventory, player, selection, member = player.party.active()) {
  if (selection === null) {
    return Object.freeze([]);
  }
  const item = selection.item;
  const actions = [];
  if (item instanceof Weapon || item instanceof ArtifactItem) {
    if (selection.sourceKind === "equipment") {
      if (item instanceof ArtifactItem) {
        actions.push({ id: "unequip", label: "Unequip", enabled: inventory.canAdd(item) });
      }
    } else {
      const fits = member.canEquip(item);
      actions.push({
        id: "equip",
        label: fits ? "Equip" : weaponUsersLabel(player, item),
        enabled: fits && inventory.quantityOf(item) > 0
      });
    }
    if (item instanceof ArtifactItem) {
      const cost = getArtifactLevelCost(item.artifact);
      actions.push({
        id: "level",
        label: cost === null ? "Max level" : "Level up (" + cost + " gold)",
        enabled: cost !== null && inventory.gold >= cost
      });
    }
    actions.push({
      id: "view",
      label: item instanceof Weapon ? "View attack data" : "View relic stats",
      enabled: true
    });
  } else if (item instanceof Consumable) {
    const wait = Math.ceil((player.potionCooldown || 0) / 60);
    actions.push({ id: "consume", label: wait > 0 ? "Consume (" + wait + "s)" : "Consume",
      enabled: wait === 0 && item.canUse(player) });
    actions.push({ id: "view", label: "View description", enabled: true });
  } else {
    actions.push({ id: "view", label: "View item info", enabled: true });
  }
  return Object.freeze(actions.map((action) => Object.freeze(action)));
}

// "ATK +1" or "DEF% +12".
function artifactStatText(stat, value) {
  return ARTIFACT_STAT_LABELS[stat] + " +" + formatStat(value);
}

// The index of the slot at (x, y), counting as the keyboard cursor does, or -1.
function inventorySlotIndexAt(inventory, member, x, y) {
  const layout = inventoryUiLayout(inventory, member);
  return [...layout.equipmentSlots, ...layout.bagSlots]
    .findIndex((slot) => inventoryPointInRect(x, y, slot));
}

// The lines of the tooltip over an item: its description, and for a relic what the set gives.
function inventoryTooltipLines(item, player, member) {
  const lines = [...inventoryItemInformation(item, player, member)];
  if (item instanceof ArtifactItem) {
    lines.push("2: ATK +" + SET_TWO_ATK_PERCENT + "%   4: Ancestral Echo");
  }
  return lines;
}

// The lines that describe an item. Give the player to show a weapon's damage as they would deal it,
// and the member to show it for that one.
function inventoryItemInformation(item, player = null, member = null) {
  const lines = [item.name];
  if (item instanceof Weapon) {
    lines.push(...weaponDamageLines(item, player, member));
    if (item instanceof MeleeWeapon) {
      lines.push("Physical damage");
    } else {
      lines.push("Shots carry the user's element");
    }
    lines.push(`Attack: ${item.attackType}`);
  } else if (item instanceof ArtifactItem) {
    const artifact = item.artifact;
    lines.push("Level +" + artifact.level + " of " + ARTIFACT_MAX_LEVEL);
    lines.push("Main: " + artifactStatText(artifact.main, getMainStatValue(artifact)));
    for (const sub of artifact.subs) {
      lines.push("  " + artifactStatText(sub.stat, sub.value));
    }
    if (member !== null) {
      lines.push(member.name + " wears " + getSetBonus(member.loadout).pieces + "/4 of the set");
    }
    const cost = getArtifactLevelCost(artifact);
    lines.push(cost === null ? "Max level" : "Next level: " + cost + " gold (U)");
  } else if (item instanceof Consumable) {
    if (item.description !== "") {
      lines.push(item.description);
    }
    if (item.healthRestore > 0) {
      lines.push(`Restores ${item.healthRestore} health`);
    }
  } else if (item instanceof Key) {
    lines.push(item.description);
  } else {
    if (item.description !== "") {
      lines.push(item.description);
    }
    lines.push(`Value: ${item.value}`);
  }
  return Object.freeze(lines);
}

function performInventoryContextAction(inventory, player, selection, actionId,
  member = player.party.active()) {
  const action = inventoryContextActions(inventory, player, selection, member)
    .find((candidate) => candidate.id === actionId);
  if (action === undefined || !action.enabled) {
    return Object.freeze({ success: false, infoLines: Object.freeze([]) });
  }
  if (actionId === "view") {
    return Object.freeze({
      success: true,
      infoLines: inventoryItemInformation(selection.item, player, member)
    });
  }
  try {
    if (actionId === "level") {
      // the box shows what the level gave
      const levelled = inventory.levelArtifact(selection.item, member);
      return Object.freeze({
        success: levelled !== null,
        infoLines: levelled === null ? Object.freeze([])
          : inventoryItemInformation(levelled, player, member)
      });
    }
    if (actionId === "equip") {
      inventory.equip(selection.item, member);
      return Object.freeze({ success: true, infoLines: Object.freeze([]) });
    }
    if (actionId === "unequip") {
      const item = inventory.unequip(selection.equipmentName, member);
      return Object.freeze({ success: item !== null, infoLines: Object.freeze([]) });
    }
    if (actionId === "consume") {
      return Object.freeze({
        success: inventory.consume(selection.item, player),
        infoLines: Object.freeze([])
      });
    }
  } catch (error) {
    return Object.freeze({ success: false, infoLines: Object.freeze([]) });
  }
  return Object.freeze({ success: false, infoLines: Object.freeze([]) });
}

function inventoryContextMenuLayout(inventory, player, selection, member) {
  const actions = inventoryContextActions(inventory, player, selection, member);
  if (selection === null || actions.length === 0) {
    return null;
  }
  const desiredX = selection.x + selection.w + 4;
  const maxX = INVENTORY_PANEL.x + INVENTORY_PANEL.w - INVENTORY_CONTEXT_WIDTH - 8;
  const x = Math.min(desiredX, maxX);
  const y = Math.min(
    selection.y,
    INVENTORY_PANEL.y + INVENTORY_PANEL.h - actions.length * INVENTORY_CONTEXT_ROW_HEIGHT - 8
  );
  return {
    x,
    y,
    w: INVENTORY_CONTEXT_WIDTH,
    h: actions.length * INVENTORY_CONTEXT_ROW_HEIGHT,
    actions: actions.map((action, index) => ({
      ...action,
      x,
      y: y + index * INVENTORY_CONTEXT_ROW_HEIGHT,
      w: INVENTORY_CONTEXT_WIDTH,
      h: INVENTORY_CONTEXT_ROW_HEIGHT
    }))
  };
}

function inventoryContextActionAt(inventory, player, selection, x, y, member) {
  const menu = inventoryContextMenuLayout(inventory, player, selection, member);
  if (menu === null) {
    return null;
  }
  return menu.actions.find((action) => inventoryPointInRect(x, y, action)) || null;
}

// A key while the inventory is open: movement keys or arrows move the cursor, Enter uses the item,
// X drops it, U levels a relic up, 1 to 3 show that member and Tab or Escape closes. Returns
// { type: "move", dx, dy }, { type: "member", index }, { type: "use" | "drop" | "level" | "close" },
// or null.
function getInventoryKeyAction(keyCode, bindings) {
  const action = bindings.getAction(keyCode);
  if (keyCode === 38 || action === "moveUp") {
    return { type: "move", dx: 0, dy: -1 };
  }
  if (keyCode === 40 || action === "moveDown") {
    return { type: "move", dx: 0, dy: 1 };
  }
  if (keyCode === 37 || action === "moveLeft") {
    return { type: "move", dx: -1, dy: 0 };
  }
  if (keyCode === 39 || action === "moveRight") {
    return { type: "move", dx: 1, dy: 0 };
  }
  if (keyCode === 13) {
    return { type: "use" };
  }
  if (keyCode === 88) {
    return { type: "drop" };
  }
  if (keyCode === 85) {
    return { type: "level" };
  }
  if (MEMBER_ACTIONS.includes(action)) {
    return { type: "member", index: MEMBER_ACTIONS.indexOf(action) };
  }
  if (action === "pause" || action === "menu") {
    return { type: "close" };
  }
  return null;
}

// The slot under the keyboard cursor. The cursor counts the equipment slots first, then the bag.
function inventoryCursorSlot(inventory, member, cursor) {
  const layout = inventoryUiLayout(inventory, member);
  return [...layout.equipmentSlots, ...layout.bagSlots][cursor];
}

// The cursor after one step in the direction (dx, dy): the nearest slot that way, favouring the
// ones in line with it. At an edge it stays where it is.
function moveInventoryCursor(inventory, member, cursor, dx, dy) {
  const layout = inventoryUiLayout(inventory, member);
  const slots = [...layout.equipmentSlots, ...layout.bagSlots];
  const from = slots[cursor];
  let best = cursor;
  let bestScore = Infinity;
  slots.forEach((slot, index) => {
    const ahead = (slot.x - from.x) * dx + (slot.y - from.y) * dy;
    const aside = Math.abs((slot.x - from.x) * dy) + Math.abs((slot.y - from.y) * dx);
    if (ahead > 0 && ahead + 2 * aside < bestScore) {
      best = index;
      bestScore = ahead + 2 * aside;
    }
  });
  return best;
}

// Enter on a slot: equips or consumes a bag item, unequips a worn one. Returns whether it did.
function useInventorySlot(inventory, player, slot, member = player.party.active()) {
  const selection = inventorySelectionAt(inventory, member, slot.x, slot.y);
  const action = inventoryContextActions(inventory, player, selection, member)
    .find((candidate) => candidate.id !== "view");
  if (action === undefined) {
    return false;
  }
  return performInventoryContextAction(inventory, player, selection, action.id, member).success;
}

// Takes the slot's whole stack out of the inventory and puts it on the floor at the player's
// feet. Returns the new ItemDrop, or null for an empty slot.
function dropInventorySlot(inventory, player, room, slot, member = player.party.active()) {
  const { item, quantity } = slot;
  if (item === null) {
    return null;
  }
  if (slot.kind === "equipment") {
    if (member.unequip(slot.equipmentName) === null) {
      return null; // a weapon stays in hand
    }
  } else {
    inventory.remove(item, quantity);
  }
  const drop = new ItemDrop(
    player.pos.x + (player.length - ITEM_DROP_SIZE) / 2,
    player.pos.y + player.width - ITEM_DROP_SIZE,
    item,
    quantity
  );
  drop.heldBack = true; // or it would be picked straight back up
  drop.discarded = true; // a save does not take thrown away gear back (see Run.unclaimedLoot)
  if (item.rarity !== undefined) {
    drop.collectible = false; // generated weapons and relics are picked up by choice (see compare.js)
  }
  room.items.push(drop);
  return drop;
}
