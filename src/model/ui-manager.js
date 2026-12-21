// The game menu (which tab shows, whose gear, the cursor and the slot under the mouse) and the
// HUD strip and corner buttons, with where everything on both of them sits. No p5 drawing calls, so Jasmine can test it.
// Load before game.js. The party, stat and item classes it names are only needed once it is called.

const MENU_TABS = Object.freeze([
  Object.freeze({ id: "inventory", label: "Inventory" }),
  Object.freeze({ id: "party", label: "Party" }),
  Object.freeze({ id: "map", label: "Map" }),
  Object.freeze({ id: "system", label: "System" })
]);

// Screen places, on the fixed 1280x720 canvas.
const MENU_PANEL = Object.freeze({ x: 140, y: 40, w: 1000, h: 640 });
const MENU_TAB_BOX = Object.freeze({ y: 56, w: 200, h: 46, gap: 8 });
const SYSTEM_ROW = Object.freeze({ y: 230, w: 360, h: 48, gap: 12 });
const TOOLTIP = Object.freeze({ w: 290, line: 19, padding: 10 });

// The new in-game HUD (see docs/hud-redesign.md), all on the fixed 1280x720 canvas. Round things
// give their middle (cx, cy) and radius r; the others a top left corner and a size. The pieces
// are: a round minimap top left, a row of round menu icons top right, the party down the right
// edge, one long health bar bottom center with a strip of weapon and quick slots over it, and the
// skill, burst and dodge as round buttons in the bottom right corner.
const HUD = Object.freeze({
  minimap: Object.freeze({ cx: 84, cy: 84, r: 60 }),
  stats: Object.freeze({ x: 22, y: 160 }), // the gold and XP text, under the minimap
  topIcons: Object.freeze({ right: 1252, cy: 38, r: 20, gap: 12, ids: ["inventory", "party", "map", "system"] }),
  partyList: Object.freeze({ x: 1088, y: 236, w: 172, h: 64, gap: 12, count: 3 }),
  healthBar: Object.freeze({ x: 400, y: 682, w: 480, h: 16 }),
  strip: Object.freeze({ y: 624, h: 46, weapon: 56, slot: 46, gap: 8 }), // centered over the health bar
  corner: Object.freeze({
    burst: Object.freeze({ cx: 1216, cy: 646, r: 42 }),
    skill: Object.freeze({ cx: 1128, cy: 672, r: 32 }),
    dodge: Object.freeze({ cx: 1138, cy: 596, r: 28 })
  })
});

// The round icons at the top right, left to right: [{ id, cx, cy, r }].
function hudTopIcons() {
  const { right, cy, r, gap, ids } = HUD.topIcons;
  return ids.map((id, i) => ({ id, cx: right - r - (ids.length - 1 - i) * (2 * r + gap), cy, r }));
}

// The id of the menu icon under a point ("inventory", "party", "map" or "system"), or null.
function hudIconAt(x, y) {
  const icon = hudTopIcons().find((c) => isInHudCircle(x, y, c));
  return icon ? icon.id : null;
}

// The party slots down the right edge, top to bottom: [{ x, y, w, h }].
function hudPartySlots() {
  const { x, y, w, h, gap, count } = HUD.partyList;
  return Array.from({ length: count }, (_, i) => ({ x, y: y + i * (h + gap), w, h }));
}

// The strip over the health bar: the weapon, then the quick slots, centered on the bar.
function hudStripBoxes() {
  const { y, h, weapon, slot, gap } = HUD.strip;
  const total = weapon + QUICK_SLOT_COUNT * (slot + gap);
  const left = HUD.healthBar.x + (HUD.healthBar.w - total + gap) / 2;
  return {
    weapon: { x: left, y, w: weapon, h },
    quick: Array.from({ length: QUICK_SLOT_COUNT }, (_, i) =>
      ({ x: left + weapon + gap + i * (slot + gap), y, w: slot, h }))
  };
}

// True when a point is inside a round thing { cx, cy, r }.
function isInHudCircle(px, py, circle) {
  return (px - circle.cx) ** 2 + (py - circle.cy) ** 2 <= circle.r ** 2;
}


const PARTY_COLUMN = Object.freeze({ x: 170, y: 126, w: 300, h: 460, gap: 20 });

const QUICK_SLOT_COUNT = 3;

// The roster picker on the party tab: a grid of the owned characters off the team, in pages, so it
// works for four characters or sixty. Cells are numbered across and then down, page by page.
const ROSTER_PICKER = Object.freeze({ x: 190, y: 150, cols: 6, rows: 3, w: 140, h: 110, gap: 10 });
const ROSTER_PER_PAGE = ROSTER_PICKER.cols * ROSTER_PICKER.rows;

// How many pages a roster of this many characters takes (at least 1).
function rosterPageCount(count) {
  return Math.max(1, Math.ceil(count / ROSTER_PER_PAGE));
}

// The page a character (by its place in the list) is on.
function rosterPageOf(index) {
  return Math.floor(index / ROSTER_PER_PAGE);
}

// Where cell `cell` (0 up to ROSTER_PER_PAGE) of a page sits.
function rosterCellRect(cell) {
  const { x, y, cols, w, h, gap } = ROSTER_PICKER;
  return { x: x + (cell % cols) * (w + gap), y: y + Math.floor(cell / cols) * (h + gap), w, h };
}

// The place in the list of the character whose cell is at (x, y) on a page, or -1. count is how
// many characters the list has.
function rosterIndexAt(x, y, page, count) {
  for (let cell = 0; cell < ROSTER_PER_PAGE; cell++) {
    const index = page * ROSTER_PER_PAGE + cell;
    if (index < count && uiPointInRect(x, y, rosterCellRect(cell))) {
      return index;
    }
  }
  return -1;
}

// The page buttons of the picker: { prev, next }.
function rosterPageButtons() {
  const { x, y, rows, h, gap } = ROSTER_PICKER;
  const top = y + rows * (h + gap) + 4;
  return { prev: { x, y: top, w: 110, h: 34 }, next: { x: x + 6 * 150 - 10 - 110, y: top, w: 110, h: 34 } };
}

class UIManager {
  constructor() {
    this.isOpen = false;
    this.tab = MENU_TABS[0].id;
    this.member = 0; // whose gear the inventory tab shows
    this.cursor = 0; // the inventory slot the keyboard is on
    this.hovered = -1; // the inventory slot under the mouse, or -1
    this.teamSlot = 0; // the team slot the party tab's cursor is on
    this.picker = null; // the roster picker, when open: { slot, cursor }, cursor a place in the bench list
  }

  // Opens the roster picker for a team slot. count is how many can be picked; false when none.
  openPicker(slot, count) {
    if (count <= 0) {
      return false;
    }
    this.picker = { slot, cursor: 0 };
    return true;
  }

  closePicker() {
    this.picker = null;
  }

  // Moves the picker's cursor by columns and rows, staying inside the list (it turns the page when
  // it crosses one). count is the length of the list.
  movePicker(dx, dy, count) {
    if (this.picker === null || count <= 0) {
      return;
    }
    const next = this.picker.cursor + dx + dy * ROSTER_PICKER.cols;
    this.picker.cursor = Math.max(0, Math.min(count - 1, next));
  }

  // Turns the picker a page (1 or -1), keeping the cursor on the same cell where there is one.
  turnPickerPage(step, count) {
    if (this.picker === null) {
      return;
    }
    const pages = rosterPageCount(count);
    const page = Math.max(0, Math.min(pages - 1, rosterPageOf(this.picker.cursor) + step));
    const cell = this.picker.cursor % ROSTER_PER_PAGE;
    this.picker.cursor = Math.min(count - 1, page * ROSTER_PER_PAGE + cell);
  }

  open(tab = MENU_TABS[0].id, member = 0) {
    this.isOpen = true;
    this.member = member;
    this.setTab(tab);
  }

  close() {
    this.isOpen = false;
    this.picker = null;
    this.hovered = -1;
  }

  // Shows a tab by its id. Returns false for one that does not exist.
  setTab(id) {
    if (!MENU_TABS.some((tab) => tab.id === id)) {
      return false;
    }
    this.tab = id;
    this.hovered = -1;
    this.picker = null;
    return true;
  }

  // The next (1) or previous (-1) tab, wrapping around.
  moveTab(step) {
    const count = MENU_TABS.length;
    const at = MENU_TABS.findIndex((tab) => tab.id === this.tab);
    this.setTab(MENU_TABS[(at + step + count) % count].id);
  }

  moveTeamSlot(step) {
    this.teamSlot = (this.teamSlot + step + TEAM_SIZE) % TEAM_SIZE;
  }

  showMember(index) {
    this.member = index;
    this.hovered = -1;
  }

  hover(index) {
    this.hovered = index;
  }
}

function uiPointInRect(x, y, rectangle) {
  return x >= rectangle.x && x <= rectangle.x + rectangle.w
    && y >= rectangle.y && y <= rectangle.y + rectangle.h;
}

// The tab headers across the top of the menu.
function menuTabRects() {
  const { y, w, h, gap } = MENU_TAB_BOX;
  const total = MENU_TABS.length * w + (MENU_TABS.length - 1) * gap;
  const left = MENU_PANEL.x + (MENU_PANEL.w - total) / 2;
  return MENU_TABS.map((tab, i) => ({ id: tab.id, label: tab.label, x: left + i * (w + gap), y, w, h }));
}

// The id of the tab header at (x, y), or null.
function menuTabAt(x, y) {
  const found = menuTabRects().find((rectangle) => uiPointInRect(x, y, rectangle));
  return found === undefined ? null : found.id;
}

// The card of the team member in a slot on the party tab.
function partyColumnRect(slot) {
  const { x, y, w, h, gap } = PARTY_COLUMN;
  return { x: x + slot * (w + gap), y, w, h };
}

// The button at the bottom of that card which swaps in the one on the bench.
function teamSwapRect(slot) {
  const card = partyColumnRect(slot);
  return { x: card.x + 14, y: card.y + card.h - 52, w: card.w - 28, h: 38 };
}

// The team slot whose swap button is at (x, y), or -1.
function teamSwapAt(x, y) {
  for (let slot = 0; slot < TEAM_SIZE; slot++) {
    if (uiPointInRect(x, y, teamSwapRect(slot))) {
      return slot;
    }
  }
  return -1;
}

// Where row i of the system tab sits.
function systemRowRect(i) {
  const { y, w, h, gap } = SYSTEM_ROW;
  return { x: MENU_PANEL.x + (MENU_PANEL.w - w) / 2, y: y + i * (h + gap), w, h };
}

// The box for a tooltip of so many lines beside a slot, kept inside the menu panel.
function tooltipRect(slot, lines) {
  const h = lines * TOOLTIP.line + 2 * TOOLTIP.padding;
  let x = slot.x + slot.w + 10;
  if (x + TOOLTIP.w > MENU_PANEL.x + MENU_PANEL.w - 8) {
    x = slot.x - TOOLTIP.w - 10;
  }
  const y = Math.min(slot.y, MENU_PANEL.y + MENU_PANEL.h - h - 8);
  return { x, y, w: TOOLTIP.w, h };
}

// True when a box on the screen, such as where the player stands, is under or close to a bottom HUD
// piece (the strip, the health bar or a corner button), so it can be drawn see-through.
function isUnderHud(box, margin = 24) {
  const strip = hudStripBoxes();
  const last = strip.quick[strip.quick.length - 1];
  const bar = { x: strip.weapon.x, y: HUD.strip.y, w: last.x + last.w - strip.weapon.x, h: 720 - HUD.strip.y };
  const nearRect = box.x < bar.x + bar.w + margin && bar.x - margin < box.x + box.w
    && box.y + box.h > bar.y - margin;
  return nearRect || Object.values(HUD.corner).some((c) => {
    // the closest point of the box to the circle's middle
    const nx = Math.max(box.x, Math.min(c.cx, box.x + box.w));
    const ny = Math.max(box.y, Math.min(c.cy, box.y + box.h));
    return (nx - c.cx) ** 2 + (ny - c.cy) ** 2 <= (c.r + margin) ** 2;
  });
}

// Which round corner button a point is on: "burst", "skill", "dodge" or null.
function hudCornerButtonAt(x, y) {
  return Object.keys(HUD.corner).find((name) => isInHudCircle(x, y, HUD.corner[name])) || null;
}

// Whether the mouse is ignored: the debug, shop and lessons screens are keyboard only, so clicks
// stay off what is behind them. The game menu that switching away opens over a shop is on top of it.
function areClicksBlocked(debugOpen, trading, menuOpen) {
  return debugOpen || (trading && !menuOpen);
}

// What a click at (x, y) on the strip means: { type: "quick", index }, or null. The corner buttons
// only show their cooldowns, so they are not clickable.
function hotbarActionAt(x, y) {
  const index = hudStripBoxes().quick.findIndex((box) => uiPointInRect(x, y, box));
  return index === -1 ? null : { type: "quick", index };
}

// The index of the party slot under (x, y), or -1. count is how many members there are.
function hudPartySlotAt(x, y, count) {
  return hudPartySlots().slice(0, count).findIndex((box) => uiPointInRect(x, y, box));
}

// The consumables in the quick slots, in bag order, stacks of one kind counted together:
// { item, quantity } or null for an empty slot.
function getQuickSlots(inventory) {
  const kinds = [];
  for (const { item, quantity } of inventory.contents()) {
    if (!(item instanceof Consumable)) {
      continue;
    }
    const same = kinds.find((kind) => kind.item.id === item.id);
    if (same) {
      same.quantity += quantity;
    } else {
      kinds.push({ item, quantity });
    }
  }
  return Array.from({ length: QUICK_SLOT_COUNT }, (_, i) => kinds[i] || null);
}

// Uses the consumable in a quick slot on the player. Returns false when the slot is empty or the
// item would do nothing.
function useQuickSlot(inventory, player, index) {
  const slot = getQuickSlots(inventory)[index];
  return Boolean(slot) && inventory.consume(slot.item, player);
}

// HP, ATK and DEF split into where they come from: the character's own, levels bought, relics
// (with the two piece bonus) and what is boosting them right now.
function getStatBreakdown(member) {
  const levelled = applyStatLevels(member.base, member.profile.statLevels);
  const worn = computeStats(levelled, member.loadout);
  const total = member.stats;
  return ["hp", "atk", "def"].map((stat) => ({
    stat,
    base: member.base[stat],
    levels: levelled[stat] - member.base[stat],
    relics: worn[stat] - levelled[stat],
    buffs: total[stat] - worn[stat],
    total: total[stat]
  }));
}

// The boosts running now, one line each.
function getBuffLines(player) {
  const lines = player.party.members
    .filter((member) => member.stacks.count > 0)
    .map((member) => member.name + ": Ancestral Echo x" + member.stacks.count);
  const frames = player.party.buffs.physicalFrames;
  if (frames > 0) {
    lines.push("Superconduct: Physical damage up, " + Math.ceil(frames / 60) + "s");
  }
  if (player.shrineBuff !== null) {
    lines.push(SHRINES[player.shrineBuff.kind].buff + ", "
      + Math.ceil(player.shrineBuff.frames / 60) + "s");
  }
  return lines;
}
