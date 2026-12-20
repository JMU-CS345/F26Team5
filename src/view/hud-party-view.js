// Draws the party list down the right edge and the health bar at the bottom center (the layout is
// HUD in model/ui-manager.js, the art is hud-party-art.js, drawn by tools/make-hud-party-art.mjs).
// Reads the model, never changes it. The sheet loads in setup(); if it fails, plain shapes are drawn.
// Load after hud-party-art.js, ui-manager.js, party-hud-view.js and ui-sprite-view.js.

let hudPartyImage; // stays undefined if hud-party.png could not be loaded

async function loadHudPartyImage() {
  try {
    hudPartyImage = await loadImageFile(HUD_PARTY_SHEET);
  } catch (err) {
    console.warn(err.message); // not fatal: shapes are drawn instead
  }
}

// A 9-slice frame from the sheet over dest { x, y, w, h }, tinted with color ([r, g, b]) if given.
// Returns false (drawing nothing) when the sheet is missing or the box is too small.
function drawHudPartyFrame(name, dest, color = null) {
  const pieces = hudPartyImage
    ? nineSlicePieces(HUD_PARTY_FRAMES[name], dest, HUD_PARTY_SCALE) : null; // ui-art.js
  if (pieces === null) {
    return false;
  }
  if (color !== null) {
    tint(...color);
  }
  for (const [sx, sy, sw, sh, dx, dy, dw, dh] of pieces) {
    image(hudPartyImage, dx, dy, dw, dh, sx, sy, sw, sh);
  }
  if (color !== null) {
    noTint();
  }
  return true;
}

// A bar in the box { x, y, w, h }: the frame, then the share `ratio` filled with a kind of fill
// ("health", "low", "down", "armour", "xp" or "flash").
function drawHudBar(box, ratio, kind) {
  const inset = HUD_PARTY_FRAMES.bar.corner * HUD_PARTY_SCALE;
  const inner = { x: box.x + inset, y: box.y + inset, w: box.w - 2 * inset, h: box.h - 2 * inset };
  const width = hudFillWidth(inner.w, ratio);
  push();
  noStroke();
  if (drawHudPartyFrame("bar", box)) {
    if (width > 0) {
      const f = HUD_PARTY_FILLS[kind];
      image(hudPartyImage, inner.x, inner.y, width, inner.h, f.x, f.y, f.w, f.h);
    }
  } else {
    fill(...PALETTE.charcoal);
    rect(box.x, box.y, box.w, box.h);
    fill(...(kind === "down" ? PALETTE.grey : kind === "low" ? PALETTE.orange : PALETTE.red));
    rect(inner.x, inner.y, width, inner.h);
  }
  pop();
}

// Text with a dark shadow so it reads on any fill.
function drawHudText(words, x, y, size, color, align = LEFT) {
  textSize(size);
  textAlign(align, CENTER);
  fill(...PALETTE.black, 220);
  text(words, x + 1, y + 1);
  fill(...color);
  text(words, x, y);
}

// One slot of the party list: key badge, portrait, name, element, health bar and numbers. The
// member who is out is lit with their element colour, forward and a little bigger; the others are
// dimmed; a downed one is grey. A sweep covers a member who cannot be swapped to yet.
function drawPartySlot(player, index, keyName) {
  const party = player.party;
  const member = party.members[index];
  const look = hudSlotLook(index, party.activeIndex, member.isDown());
  const base = hudPartySlots()[index];
  const box = look.lit ? { x: base.x - 10, y: base.y - 3, w: base.w + 10, h: base.h + 6 } : base;
  const color = getElementColor(member.element);
  push();
  drawingContext.globalAlpha = look.lit ? 1 : look.down ? 0.55 : 0.72;
  noStroke();
  fill(...PALETTE.night, 230);
  if (!drawHudPartyFrame(look.frame, box, look.lit ? color : null)) {
    stroke(...(look.lit ? color : PALETTE.slate));
    strokeWeight(look.lit ? 3 : 1);
    rect(box.x, box.y, box.w, box.h, 6);
    noStroke();
  }

  const size = 40;
  const px = box.x + 12;
  const py = box.y + (box.h - size) / 2;
  drawMemberPortrait(player, member, px, py, size);
  if (!look.lit && !look.down && party.swapCooldown > 0) {
    drawingContext.save();
    drawingContext.beginPath();
    drawingContext.rect(px, py, size, size);
    drawingContext.clip();
    fill(0, 0, 0, 170);
    arc(px + size / 2, py + size / 2, size * 1.5, size * 1.5, -HALF_PI,
      -HALF_PI + TWO_PI * (party.swapCooldown / SWAP_COOLDOWN), PIE);
    drawingContext.restore();
  }

  const left = px + size + 6;
  const right = box.x + box.w - 12;
  drawElementIcon(member.element, right - 7, box.y + 19, 14);
  noStroke();
  textStyle(NORMAL);
  textSize(14);
  let name = member.name;
  while (name.length > 1 && textWidth(name) > right - left - 20) {
    name = name.slice(0, -1);
  }
  drawHudText(name, left, box.y + 19, 14, look.down ? PALETTE.grey : PALETTE.white);
  const ratio = member.maxHealth > 0 ? member.health / member.maxHealth : 0;
  drawHudBar({ x: left, y: box.y + 26, w: right - left, h: 12 }, ratio,
    hudHealthFillKind(ratio, look.down));
  drawHudText(hudHealthText(member.health, member.maxHealth, look.down), left, box.y + 46, 12,
    look.down ? PALETTE.grey : PALETTE.silver);
  if (member.aura.element !== null) {
    drawElementIcon(member.aura.element, right - 6, box.y + 46, 11);
  }

  // the key badge, on the portrait's top left corner
  const badge = HUD_PARTY_BADGES[look.lit ? "lit" : "normal"];
  const bs = badge.size * HUD_PARTY_SCALE;
  if (hudPartyImage) {
    if (look.lit) {
      tint(...color);
    }
    image(hudPartyImage, box.x + 3, box.y + 3, bs, bs, badge.x, badge.y, badge.size, badge.size);
    noTint();
  } else {
    fill(...PALETTE.night);
    rect(box.x + 3, box.y + 3, bs, bs, 3);
  }
  drawHudText(keyName, box.x + 3 + bs / 2, box.y + 3 + bs / 2, keyName.length > 1 ? 9 : 12,
    look.lit ? PALETTE.black : PALETTE.white, CENTER);
  drawingContext.globalAlpha = 1;
  pop();
}

// The whole party list, each slot tagged with the key that brings that member out.
function drawPartyList(player, keyNames) {
  for (let i = 0; i < player.party.members.length; i++) {
    drawPartySlot(player, i, keyNames[i]);
  }
}

// The active member's health bar at the bottom center: their name, health over the maximum, the
// XP total at the right end (the game has XP but no levels) and, if their armour counts for
// anything, DEF. The bar blinks when health is low.
function drawHealthBar(player) {
  const member = player.party.active();
  const box = HUD.healthBar;
  const down = member.isDown();
  const ratio = member.maxHealth > 0 ? member.health / member.maxHealth : 0;
  let kind = hudHealthFillKind(ratio, down);
  const blink = kind === "low" && Math.floor(frameCount / 15) % 2 === 0;
  if (blink) {
    kind = "flash";
  }
  const low = kind === "low" || blink;
  push();
  noStroke();
  if (low) { // a red glow behind the bar
    fill(...PALETTE.red, 70 + 50 * Math.sin(frameCount * 0.25));
    rect(box.x - 6, box.y - 6, box.w + 12, box.h + 12, 8);
  }
  // the frame is drawn around the contract's box, so the fill and the text have all of its height
  const around = HUD_PARTY_FRAMES.bar.corner * HUD_PARTY_SCALE;
  drawHudBar({ x: box.x - around, y: box.y - around, w: box.w + 2 * around, h: box.h + 2 * around },
    ratio, kind);
  const mid = box.y + box.h / 2;
  textStyle(BOLD);
  drawHudText(member.name, box.x + 12, mid, 12, PALETTE.white);
  const def = player.getDefense();
  if (def > 0) {
    textSize(12);
    drawHudText("DEF " + Math.round(def * 10) / 10, box.x + 24 + textWidth(member.name), mid, 11,
      PALETTE.sky);
  }
  drawHudText(hudHealthText(member.health, member.maxHealth, down), box.x + box.w / 2, mid, 12,
    PALETTE.white, CENTER);
  drawHudText("XP " + player.xp, box.x + box.w - 12, mid, 12, PALETTE.gold, RIGHT);
  pop();
}
