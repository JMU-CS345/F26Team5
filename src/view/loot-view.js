// Drawing code for chests, the weapon compare card and the shop screen. Reads the model, never
// changes it.

// Where the two chests are on the sheet, in pixels.
const CHEST_CLOSED_CELL = Object.freeze({ x: 1, y: 18 });
const CHEST_OPEN_CELL = Object.freeze({ x: 17, y: 18 });
// The locked chests are on the same sheet, one row each below the ordinary one (shut at x 1, open at
// x 17), and the keys in a row of their own below those.
const LOCKED_CHEST_ROWS = Object.freeze({ red: 34, blue: 50, green: 66 });
const KEY_CELLS = Object.freeze({
  red: Object.freeze({ x: 4, y: 96, w: 8, h: 16 }),
  blue: Object.freeze({ x: 20, y: 96, w: 8, h: 16 }),
  green: Object.freeze({ x: 36, y: 96, w: 8, h: 16 })
});
// The color of the light beam of a locked chest, which holds no weapon with a rarity to color it.
const LOCK_BEAM_COLORS = Object.freeze({ red: [235, 70, 70], blue: [80, 130, 255], green: [80, 210, 110] });
const CHEST_SHAKE_FRAMES = 12; // frames the lid rattles before it is open
const CHEST_BEAM_FRAMES = 150; // frames the light beam lasts
const CHEST_BEAM_HEIGHT = 48;
let chestSheet = null;

// Call once in setup(), with await.
async function loadChestSprite() {
  chestSheet = await loadImageFile("assets/object/Chest & Key.png");
  for (const [color, cell] of Object.entries(KEY_CELLS)) {
    keyIcons[color] = chestSheet.get(cell.x, cell.y, cell.w, cell.h); // item-view.js draws these
  }
}

function getRarityColor(id) {
  return RARITIES.find((rarity) => rarity.id === id).color;
}

// A short prompt above something in the world.
function drawPrompt(label, centerX, y, textColor = PALETTE.prompt) {
  push();
  noStroke();
  fill(textColor);
  textSize(8);
  textAlign(CENTER, BOTTOM);
  text(label, centerX, y);
  pop();
}

// The chest's picture alone: shut, or open once its lid has stopped rattling, in its own color if it
// is a locked one. shake moves it sideways by that many pixels. The room editor draws chests with
// this too.
function drawChestSprite(chest, shake = 0) {
  let cell = { x: CHEST_CLOSED_CELL.x, y: CHEST_CLOSED_CELL.y };
  if (chest.lockColor !== null) {
    cell = { x: CHEST_CLOSED_CELL.x, y: LOCKED_CHEST_ROWS[chest.lockColor] };
  }
  if (chest.opened && chest.openFrames >= CHEST_SHAKE_FRAMES) {
    cell.x = CHEST_OPEN_CELL.x; // the open chest is on the same row, further along the sheet
    cell.y = chest.lockColor === null ? CHEST_OPEN_CELL.y : LOCKED_CHEST_ROWS[chest.lockColor];
  }
  const s = chest.size;
  image(chestSheet, chest.x + shake, chest.y, s, s, cell.x, cell.y, s, s);
}

// The chest, its light beam while it opens, and the prompt when the player can open it.
function drawChest(chest, player, keyName) {
  let shake = 0;
  if (chest.opened && chest.openFrames < CHEST_SHAKE_FRAMES) {
    shake = 1;
    if (chest.openFrames % 4 < 2) {
      shake = -1;
    }
  }
  drawChestSprite(chest, shake);
  const s = chest.size;
  const age = chest.openFrames - CHEST_SHAKE_FRAMES;
  if (chest.opened && age >= 0 && age < CHEST_BEAM_FRAMES) {
    const beamHeight = min(CHEST_BEAM_HEIGHT, age * 4);
    push();
    noStroke();
    const beamColor = chest.rarity === null ? LOCK_BEAM_COLORS[chest.lockColor] : getRarityColor(chest.rarity);
    fill(...beamColor, map(age, 0, CHEST_BEAM_FRAMES, 170, 0));
    rect(chest.x + 3, chest.y + 4 - beamHeight, s - 6, beamHeight);
    pop();
  }
  if (!chest.opened && chest.isPlayerNear(player)) {
    if (chest.canBeOpenedBy(player)) {
      const verb = chest.lockColor === null ? "Open" : "Unlock";
      drawPrompt("[" + keyName + "] " + verb, chest.x + s / 2, chest.y - 2);
    } else {
      drawPrompt("Needs a " + LOCK_TYPES[chest.lockColor].keyName, chest.x + s / 2, chest.y - 2, [235, 140, 130]);
    }
  }
}

// The card for an item the player stands on: its stats, each with an arrow against the equipped
// item (up and green is better, down and red is worse). The damage is what each would do in the
// player's hands, not the weapon's own number.
function drawCompareCard(item, equipped, keyName, player) {
  const x = 980;
  const y = 200;
  const w = 280;
  const isRelic = item instanceof ArtifactItem;
  const rows = isRelic ? compareArtifacts(item, equipped) : compareWeapons(item, equipped, player);
  const wielder = player.party.wielderFor(item);
  let equippedName = "nothing";
  if (equipped !== null) {
    equippedName = equipped.name;
  }
  push();
  stroke(...getRarityColor(item.rarity || "common"));
  strokeWeight(2);
  fill(...PALETTE.panel, 235);
  rect(x, y, w, 362, 6);
  noStroke();
  fill(...getRarityColor(item.rarity || "common"));
  textAlign(LEFT, TOP);
  textSize(18);
  text(item.name, x + 14, y + 12, w - 28, 48);
  fill(PALETTE.lightGrey);
  textSize(13);
  text((item.rarity || "common") + (isRelic ? " relic" : item instanceof MeleeWeapon ? " melee" : " staff"),
    x + 14, y + 62);
  text("for " + wielder.name + ", vs " + equippedName, x + 14, y + 80, w - 28, 18);
  textSize(15);
  rows.forEach((row, i) => {
    const rowY = y + 108 + i * 24;
    fill(PALETTE.white);
    text(row.label, x + 14, rowY);
    text(formatStat(row.value), x + 150, rowY);
    const arrowX = x + w - 30;
    if (row.change > 0) {
      fill(PALETTE.green);
      triangle(arrowX, rowY + 12, arrowX + 6, rowY + 2, arrowX + 12, rowY + 12);
    } else if (row.change < 0) {
      fill(PALETTE.hurtRed);
      triangle(arrowX, rowY + 2, arrowX + 6, rowY + 12, arrowX + 12, rowY + 2);
    }
  });
  fill(PALETTE.peach);
  textSize(13);
  text(item.description, x + 14, y + 284, w - 28, 40);
  fill(PALETTE.prompt);
  text("[" + keyName + "] Put in bag", x + 14, y + 334);
  pop();
}
