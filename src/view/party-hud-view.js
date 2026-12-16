// The party HUD, down the left: a card for each member with their portrait, element, health and
// weapon, the one out lit up, and a sweep over the others while the swap key cannot be used yet.
// Along the bottom, the skill and burst of the one out.
// Reads the model, never changes it. Load after party-manager.js, player-view.js and item-view.js.

const PARTY_HUD = Object.freeze({ x: 16, y: 56, w: 228, h: 68, gap: 8, portrait: 48 });

// Where the card of the member at an index sits.
function partyCardBounds(index) {
  const { x, y, w, h, gap } = PARTY_HUD;
  return { x, y: y + index * (h + gap), w, h };
}

// The bottom of the last card, so things can be laid out under the party.
function partyHudBottom(party) {
  const last = partyCardBounds(party.members.length - 1);
  return last.y + last.h;
}

// A small picture for an element, about size pixels across: a flame, a snow crystal or a bolt.
function drawElementIcon(element, x, y, size) {
  const r = size / 2;
  push();
  stroke(...getElementColor(element));
  strokeWeight(2);
  fill(...getElementColor(element));
  if (element === "Fire") {
    triangle(x, y - r, x + r * 0.8, y + r * 0.3, x - r * 0.8, y + r * 0.3);
    circle(x, y + r * 0.3, r * 1.5);
  } else if (element === "Ice") {
    line(x - r, y, x + r, y);
    line(x - r * 0.5, y - r * 0.87, x + r * 0.5, y + r * 0.87);
    line(x + r * 0.5, y - r * 0.87, x - r * 0.5, y + r * 0.87);
  } else {
    triangle(x + r * 0.6, y - r, x - r * 0.6, y + r * 0.15, x + r * 0.1, y + r * 0.15);
    triangle(x - r * 0.6, y + r, x + r * 0.6, y - r * 0.15, x - r * 0.1, y - r * 0.15);
  }
  pop();
}

function drawPartyCard(player, index) {
  const party = player.party;
  const member = party.members[index];
  const { x, y, w, h } = partyCardBounds(index);
  const out = index === party.activeIndex;
  const down = member.isDown();
  const size = PARTY_HUD.portrait;
  push();
  fill(0, 0, 0, out ? 215 : 150);
  stroke(...(out ? getElementColor(member.element) : [90, 90, 110]));
  strokeWeight(out ? 3 : 1);
  rect(x, y, w, h, 6);

  // the portrait: the shared sprite standing, in the member's colour
  noStroke();
  fill(...PALETTE.night);
  const px = x + 8;
  const py = y + (h - size) / 2;
  rect(px, py, size, size, 4);
  const model = PLAYER_ART[player.modelName];
  if (playerSheets[player.modelName]) {
    // head and shoulders: drawn big and cut off at the frame, so the colour reads at a glance
    const scale = model.spriteH > 16 ? 2 : 3;
    const sw = model.spriteW * scale;
    const sh = model.spriteH * scale;
    const look = getCharacterAppearance(player.appearance, member.color);
    drawingContext.save();
    drawingContext.beginPath();
    drawingContext.rect(px, py, size, size);
    drawingContext.clip();
    drawPlayerSprite(player.modelName, look, 0, 0, px + (size - sw) / 2, py + 2, sw, sh,
      down ? 70 : 255);
    drawingContext.restore();
  }
  // the sweep: how much of the swap cooldown is left, over everyone who could step in
  if (!out && !down && party.swapCooldown > 0) {
    fill(0, 0, 0, 170);
    arc(px + size / 2, py + size / 2, size, size, -HALF_PI,
      -HALF_PI + TWO_PI * (party.swapCooldown / SWAP_COOLDOWN), PIE);
  }

  const left = px + size + 10;
  drawElementIcon(member.element, left + 7, y + 15, 14);
  noStroke();
  fill(down ? 130 : 255);
  textAlign(LEFT, CENTER);
  textSize(17);
  text(member.name, left + 22, y + 16);
  if (member.weapon !== null) {
    drawItemSprite(member.weapon, x + w - 30, y + 5, 22);
  }

  const barWidth = x + w - 10 - left;
  fill(60);
  rect(left, y + 30, barWidth, 13);
  if (!down) {
    fill(220, 50, 50);
    rect(left, y + 30, barWidth * Math.min(1, member.health / member.maxHealth), 13);
  }
  // energy for the burst, outlined once there is enough
  const charged = member.energy >= member.maxEnergy;
  fill(60);
  rect(left, y + 45, barWidth, 5);
  fill(...getElementColor(member.element));
  rect(left, y + 45, barWidth * member.energy / member.maxEnergy, 5);
  if (charged && !down) {
    noFill();
    stroke(255);
    strokeWeight(1);
    rect(left, y + 45, barWidth, 5);
    noStroke();
  }
  fill(down ? 150 : 225);
  textSize(13);
  const health = Math.round(member.health * 10) / 10; // healing and armor leave fractions
  text(down ? "Down" : health + " / " + formatStat(member.maxHealth), left, y + 59);
  if (member.aura.element !== null) {
    drawElementIcon(member.aura.element, x + w - 18, y + 59, 11);
  }
  pop();
}

// The whole party, each card tagged with the key that brings that member out.
function drawPartyHud(player, keyNames) {
  for (let i = 0; i < player.party.members.length; i++) {
    drawPartyCard(player, i);
    const card = partyCardBounds(i);
    push();
    noStroke();
    fill(0, 0, 0, 220);
    rect(card.x + 4, card.y + 3, 14, 15, 3);
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(11);
    text(keyNames[i], card.x + 11, card.y + 11);
    pop();
  }
  push();
  noStroke();
  fill(225);
  textAlign(LEFT, CENTER);
  textSize(14);
  text("[" + keyNames.join(" ") + "] Swap", PARTY_HUD.x, partyHudBottom(player.party) + 14);
  pop();
}

// The two boxes at the bottom middle: the skill, then the burst.
// gap leaves room for the two names under the boxes, which are wider than the boxes are
const ABILITY_HUD = Object.freeze({ size: 56, gap: 72, bottom: 26 });

function abilityBoxBounds(index) {
  const { size, gap, bottom } = ABILITY_HUD;
  const left = CANVAS_WIDTH / 2 - size - gap / 2;
  return { x: left + index * (size + gap), y: CANVAS_HEIGHT - bottom - size, w: size, h: size };
}

// One box: filled (0 to 1) is how ready it is, label what is written in it.
function drawAbilityBox(bounds, element, filled, label, key, name) {
  const { x, y, w, h } = bounds;
  const ready = filled >= 1;
  push();
  fill(0, 0, 0, 200);
  stroke(...(ready ? getElementColor(element) : [90, 90, 110]));
  strokeWeight(ready ? 3 : 1);
  rect(x, y, w, h, 8);
  noStroke();
  fill(...getElementColor(element), ready ? 120 : 60);
  rect(x + 2, y + 2 + (h - 4) * (1 - filled), w - 4, (h - 4) * filled, 6);
  drawElementIcon(element, x + w / 2, y + h / 2 - 8, 20);
  noStroke();
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(label, x + w / 2, y + h - 12);
  textSize(12);
  text("[" + key + "] " + name, x + w / 2, y + h + 12);
  pop();
}

// The skill (dimmed, counting down while it cools) and the burst (filling with energy) of the
// member who is out.
function drawAbilityHud(player, skillKeyName, burstKeyName) {
  const member = player.active;
  const { skill, burst } = CHARACTER_ABILITIES[member.id];
  const wait = member.skillCooldown;
  drawAbilityBox(abilityBoxBounds(0), member.element, 1 - wait / skill.cooldown,
    wait > 0 ? Math.ceil(wait / 60) + "s" : "Ready", skillKeyName, skill.name);
  drawAbilityBox(abilityBoxBounds(1), member.element, Math.min(1, member.energy / burst.cost),
    member.energy >= burst.cost ? "Ready" : Math.floor(member.energy) + "/" + burst.cost,
    burstKeyName, burst.name);
}
