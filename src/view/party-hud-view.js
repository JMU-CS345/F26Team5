// The party HUD, down the left: a card for each member with their portrait, element, health and
// weapon, the one out lit up, and a sweep over the others while the swap key cannot be used yet.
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

// A small picture for an element, about size pixels across: a flame, a snow crystal, a bolt or two
// waves.
function drawElementIcon(element, x, y, size) {
  if (drawElementSprite(element, x, y, size)) { // ui-sprite-view.js
    return;
  }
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
  } else if (element === "Water") {
    noFill();
    for (const dy of [-r * 0.4, r * 0.4]) {
      arc(x - r * 0.5, y + dy, r, r * 0.8, PI, TWO_PI);
      arc(x + r * 0.5, y + dy, r, r * 0.8, 0, PI);
    }
  } else {
    triangle(x + r * 0.6, y - r, x - r * 0.6, y + r * 0.15, x + r * 0.1, y + r * 0.15);
    triangle(x - r * 0.6, y + r, x + r * 0.6, y - r * 0.15, x - r * 0.1, y - r * 0.15);
  }
  pop();
}

// The shared sprite standing, in the member's colour: head and shoulders in a square.
function drawMemberPortrait(player, member, px, py, size) {
  noStroke();
  fill(...PALETTE.night);
  rect(px, py, size, size, 4);
  const model = PLAYER_ART[player.modelName];
  if (!playerSheets[player.modelName]) {
    return;
  }
  // the member's own sprite, cropped to the head and shoulders and drawn big (ui-art.js)
  const crop = portraitCrop(model);
  const scale = size / crop.sw;
  const sw = model.spriteW * scale;
  const sh = model.spriteH * scale;
  const look = getCharacterAppearance(player.appearance, member.color);
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(px, py, size, size);
  drawingContext.clip();
  drawPlayerSprite(player.modelName, look, 0, 0, px - crop.sx * scale, py - crop.sy * scale, sw, sh,
    member.isDown() ? 70 : 255, member.id);
  drawingContext.restore();
}

function drawPartyCard(player, index) {
  const party = player.party;
  const member = party.members[index];
  const { x, y, w, h } = partyCardBounds(index);
  const out = index === party.activeIndex;
  const down = member.isDown();
  const size = PARTY_HUD.portrait;
  push();
  const framed = uiImages.hud !== undefined;
  fill(0, 0, 0, out ? 215 : 150);
  if (framed) {
    noStroke();
    rect(x + 3, y + 3, w - 6, h - 6, 3);
    drawFrameSprite(out ? "cardLit" : "card", { x, y, w, h }, out ? getElementColor(member.element) : null);
  } else {
    stroke(...(out ? getElementColor(member.element) : [90, 90, 110]));
    strokeWeight(out ? 3 : 1);
    rect(x, y, w, h, 6);
  }

  const px = x + 8;
  const py = y + (h - size) / 2;
  drawMemberPortrait(player, member, px, py, size);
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
