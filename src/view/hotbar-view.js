// The wooden hotbar along the bottom middle: the weapon, skill and burst of the one out, the three
// party keys, the consumable quick slots and the dodge. Also the wood boxes the game menu is built
// from.
// Reads the model, never changes it. Load after ui-manager.js, party-hud-view.js and item-view.js.

// A framed wooden box. lit gives it the highlight frame, for what is picked or ready.
function drawWoodBox(box, lit, fillColor = PALETTE.woodDark) {
  push();
  if (uiImages.hud && box.w >= 16 && box.h >= 16) { // ui-sprite-view.js
    noStroke();
    fill(...fillColor);
    rect(box.x + 3, box.y + 3, box.w - 6, box.h - 6, 3);
    drawFrameSprite(lit ? "slotLit" : "slot", box);
    pop();
    return;
  }
  strokeWeight(3);
  stroke(...(lit ? PALETTE.highlight : PALETTE.woodLight));
  fill(...fillColor);
  rect(box.x, box.y, box.w, box.h, 6);
  pop();
}

// The small tab in a box's corner that says which key it is.
function drawKeycap(box, key) {
  push();
  noStroke();
  textSize(11);
  const w = Math.max(15, textWidth(key) + 6); // "Shift" needs more room than a letter
  fill(...PALETTE.parchment);
  rect(box.x + 2, box.y + 2, w, 15, 3);
  fill(...PALETTE.woodDark);
  textAlign(CENTER, CENTER);
  text(key, box.x + 2 + w / 2, box.y + 10);
  pop();
}

function drawHotbarWeapon(box, member) {
  drawWoodBox(box, false);
  if (member.weapon !== null) {
    drawItemSprite(member.weapon, box.x + 12, box.y + 10, 36);
  }
}

// The skill and burst boxes: the element icon, how ready it is and the ability's name. shade draws
// the cooldown or energy over the wood, under the words.
function drawHotbarAbility(box, member, key, name, label, ready, shade) {
  drawWoodBox(box, ready);
  shade();
  push();
  drawElementIcon(member.element, box.x + box.w / 2, box.y + 14, 18);
  noStroke();
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(14);
  text(label, box.x + box.w / 2, box.y + 32);
  fill(...PALETTE.parchment);
  textSize(11);
  text(name, box.x + box.w / 2, box.y + box.h - 9);
  pop();
  drawKeycap(box, key);
}

// The dark wedge over a box that is still cooling, cut to the box.
function drawCooldownSweep(box, left) {
  if (left <= 0) {
    return;
  }
  push();
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(box.x, box.y, box.w, box.h);
  drawingContext.clip();
  noStroke();
  fill(0, 0, 0, 150);
  arc(box.x + box.w / 2, box.y + box.h / 2, box.w * 2, box.w * 2, -HALF_PI,
    -HALF_PI + TWO_PI * left, PIE);
  drawingContext.restore();
  pop();
}

function drawHotbarSkill(box, member, key) {
  const { skill } = CHARACTER_ABILITIES[member.id];
  const wait = member.skillCooldown;
  drawHotbarAbility(box, member, key, skill.name,
    wait > 0 ? Math.ceil(wait / 60) + "s" : "Ready", wait === 0,
    () => drawCooldownSweep(box, wait / skill.cooldown));
}

function drawHotbarBurst(box, member, key) {
  const { burst } = CHARACTER_ABILITIES[member.id];
  const ready = member.energy >= burst.cost;
  // energy fills the box from the bottom
  const filled = Math.min(1, member.energy / burst.cost);
  drawHotbarAbility(box, member, key, burst.name,
    ready ? "Ready" : Math.floor(member.energy) + "/" + burst.cost, ready, () => {
      push();
      noStroke();
      fill(...getElementColor(member.element), 80);
      rect(box.x + 2, box.y + 2 + (box.h - 4) * (1 - filled), box.w - 4, (box.h - 4) * filled, 4);
      pop();
    });
}

function drawHotbarMember(box, party, index, key) {
  const member = party.members[index];
  const out = index === party.activeIndex;
  drawWoodBox(box, out);
  push();
  drawElementIcon(member.element, box.x + box.w / 2 + 3, box.y + 20, 22);
  noStroke();
  fill(60);
  rect(box.x + 6, box.y + box.h - 12, box.w - 12, 6);
  fill(...PALETTE.red);
  rect(box.x + 6, box.y + box.h - 12,
    (box.w - 12) * Math.max(0, Math.min(1, member.health / member.maxHealth)), 6);
  if (member.isDown()) {
    fill(0, 0, 0, 170);
    rect(box.x, box.y, box.w, box.h, 6);
  }
  pop();
  if (!out && !member.isDown()) {
    drawCooldownSweep(box, party.swapCooldown / SWAP_COOLDOWN);
  }
  drawKeycap(box, key);
}

function drawHotbarDodge(box, player, key) {
  const wait = player.dodgeCooldown;
  drawWoodBox(box, wait === 0);
  drawCooldownSweep(box, wait / BALANCE.dodge.cooldown);
  push();
  noStroke();
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(12);
  text("Dodge", box.x + box.w / 2, box.y + box.h / 2 + 8);
  pop();
  drawKeycap(box, key);
}

// potionWait is the frames until the party can drink again.
function drawHotbarQuickSlot(box, slot, key, potionWait) {
  drawWoodBox(box, false);
  if (slot !== null) {
    drawItemSprite(slot.item, box.x + 9, box.y + 12, 30);
    push();
    noStroke();
    fill(255);
    textAlign(RIGHT, BOTTOM);
    textSize(14);
    text(slot.quantity, box.x + box.w - 4, box.y + box.h - 3);
    pop();
    if (potionWait > 0) {
      drawCooldownSweep(box, potionWait / BALANCE.potionCooldown);
      push();
      noStroke();
      fill(255);
      textAlign(CENTER, CENTER);
      textSize(16);
      text(Math.ceil(potionWait / 60) + "s", box.x + box.w / 2, box.y + box.h / 2);
      pop();
    }
  }
  drawKeycap(box, key);
}

// keys is { members: [..], skill, burst, dodge, quick: [..] }, the names to put on the keycaps.
function drawHotbar(player, keys) {
  const layout = hotbarLayout();
  const member = player.active;
  drawWoodBox(layout.panel, false, PALETTE.wood);
  drawHotbarWeapon(layout.weapon, member);
  drawHotbarSkill(layout.skill, member, keys.skill);
  drawHotbarBurst(layout.burst, member, keys.burst);
  layout.party.forEach((box, i) => drawHotbarMember(box, player.party, i, keys.members[i]));
  const quick = getQuickSlots(player.inventory);
  layout.quick.forEach((box, i) =>
    drawHotbarQuickSlot(box, quick[i], keys.quick[i], player.potionCooldown));
  drawHotbarDodge(layout.dodge, player, keys.dodge);
}
