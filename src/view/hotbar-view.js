// The bottom of the HUD: the strip over the health bar (the weapon and the consumable quick slots)
// and the round skill, burst and dodge buttons in the bottom right corner. Also the wood boxes the
// game menu is built from. Where everything sits is HUD in ui-manager.js; the art is
// assets/ui/hud-buttons.png (hud-buttons-art.js), with plain shapes if it is missing.
// Reads the model, never changes it. Load after ui-manager.js, party-hud-view.js and item-view.js.

// The sheet of round buttons and strip slots; stays null if it could not be loaded.
let hudButtonImage = null;

async function loadHudButtonImage() {
  try {
    hudButtonImage = await loadImageFile(HUD_BUTTONS_SHEET);
  } catch (err) {
    console.warn(err.message); // not fatal: shapes are drawn instead
  }
}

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
  const tab = { x: box.x + 2, y: box.y + 2, w, h: 15 };
  if (!drawStripFrame("keycap", tab)) {
    fill(...PALETTE.parchment);
    rect(tab.x, tab.y, tab.w, tab.h, 3);
  }
  fill(...PALETTE.woodDark);
  textAlign(CENTER, CENTER);
  text(key, tab.x + w / 2, tab.y + 8);
  pop();
}

// A frame from the strip frames of hud-buttons.png ("slot", "slotLit" or "keycap"), the whole of
// dest. Returns false when the sheet is missing.
function drawStripFrame(name, dest) {
  const frame = HUD_STRIP_FRAMES[name];
  const pieces = hudButtonImage ? nineSlicePieces(frame, dest, HUD_FRAME_SCALE) : null;
  if (pieces === null) {
    return false;
  }
  for (const [sx, sy, sw, sh, dx, dy, dw, dh] of pieces) {
    image(hudButtonImage, dx, dy, dw, dh, sx, sy, sw, sh);
  }
  return true;
}

// A strip slot: the sheet's frame, else the wooden box.
function drawStripSlot(box, lit) {
  if (!hudButtonImage || box.w < 16 || box.h < 16) {
    drawWoodBox(box, lit);
    return;
  }
  drawStripFrame(lit ? "slotLit" : "slot", box);
}

function drawHotbarWeapon(box, member) {
  drawStripSlot(box, false);
  if (member.weapon !== null) {
    drawItemSprite(member.weapon, box.x + box.w / 2 - 18, box.y + box.h / 2 - 18, 36);
  }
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

// The dark wedge over a round button that is still cooling, cut to the circle.
function drawCooldownDisc(c, left) {
  if (left <= 0) {
    return;
  }
  const [from, to] = sweepAngles(left);
  push();
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.arc(c.cx, c.cy, c.r - 3, 0, TWO_PI);
  drawingContext.clip();
  noStroke();
  fill(0, 0, 0, 150);
  arc(c.cx, c.cy, c.r * 2, c.r * 2, from, to, PIE);
  drawingContext.restore();
  pop();
}

// A round button's frame in its state, with a soft glow around it while it is ready. Plain circles
// when the sheet is missing.
function drawRoundButton(name, c, ready) {
  const piece = hudButtonPiece(name, hudButtonState(ready));
  push();
  if (ready) {
    noStroke();
    fill(...PALETTE.highlight, 40 + 25 * Math.sin(frameCount / 14));
    circle(c.cx, c.cy, c.r * 2 + 12);
  }
  if (hudButtonImage && piece !== null) {
    image(hudButtonImage, c.cx - c.r, c.cy - c.r, c.r * 2, c.r * 2, piece.sx, piece.sy, piece.s, piece.s);
  } else {
    strokeWeight(3);
    stroke(...(ready ? PALETTE.highlight : PALETTE.woodLight));
    fill(...PALETTE.night);
    circle(c.cx, c.cy, c.r * 2 - 3);
  }
  pop();
}

// A key tab centred under a round button, overlapping its rim.
function drawButtonKey(c, key) {
  push();
  textSize(11);
  const w = Math.max(15, textWidth(key) + 6);
  pop();
  drawKeycap({ x: c.cx - w / 2 - 2, y: c.cy + c.r - 14 }, key);
}

// A short dash symbol for the dodge: three chevrons pointing right.
function drawDodgeIcon(c, color) {
  push();
  noFill();
  stroke(...color);
  strokeWeight(3);
  strokeCap(SQUARE);
  for (let i = -1; i <= 1; i++) {
    const x = c.cx + i * 7;
    line(x - 3, c.cy - 7, x + 3, c.cy);
    line(x + 3, c.cy, x - 3, c.cy + 7);
  }
  pop();
}

function drawCornerSkill(c, member, key) {
  const { skill } = CHARACTER_ABILITIES[member.id];
  const wait = member.skillCooldown;
  drawRoundButton("skill", c, wait === 0);
  push();
  if (wait > 0) {
    drawingContext.globalAlpha = 0.45; // the icon steps back while the number shows
  }
  drawElementIcon(member.element, c.cx, c.cy - 1, 32);
  pop();
  drawCooldownDisc(c, cooldownFraction(wait, skill.cooldown));
  if (wait > 0) {
    drawButtonText(c, Math.ceil(wait / 60) + "s", 16);
  }
  drawButtonKey(c, key);
}

function drawCornerBurst(c, member, key) {
  const { burst } = CHARACTER_ABILITIES[member.id];
  const ready = member.energy >= burst.cost;
  const filled = energyFraction(member.energy, burst.cost);
  drawRoundButton("burst", c, ready);
  // the energy as a ring round the button, filling clockwise from the top
  push();
  noFill();
  strokeCap(SQUARE);
  stroke(...PALETTE.black, 160);
  strokeWeight(5);
  circle(c.cx, c.cy, c.r * 2 + 8);
  if (filled > 0) {
    stroke(...getElementColor(member.element));
    strokeWeight(3);
    arc(c.cx, c.cy, c.r * 2 + 8, c.r * 2 + 8, -HALF_PI, -HALF_PI + TWO_PI * filled);
  }
  pop();
  push();
  if (!ready) {
    drawingContext.globalAlpha = 0.45;
  }
  drawElementIcon(member.element, c.cx, c.cy - 2, 48);
  pop();
  if (!ready) {
    drawButtonText(c, Math.floor(filled * 100) + "%", 14, 18);
  }
  drawButtonKey(c, key);
}

function drawCornerDodge(c, player, key) {
  const wait = player.dodgeCooldown;
  drawRoundButton("dodge", c, wait === 0);
  drawDodgeIcon(c, wait === 0 ? PALETTE.white : PALETTE.grey);
  drawCooldownDisc(c, cooldownFraction(wait, BALANCE.dodge.cooldown));
  if (wait > 0) {
    drawButtonText(c, Math.ceil(wait / 60) + "s", 14);
  }
  drawButtonKey(c, key);
}

// Words in a button's middle, or a little under it when dy is given.
function drawButtonText(c, words, size, dy = 0) {
  push();
  noStroke();
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(size);
  text(words, c.cx, c.cy + dy);
  pop();
}

// potionWait is the frames until the party can drink again.
function drawHotbarQuickSlot(box, slot, key, potionWait) {
  drawStripSlot(box, false);
  if (slot !== null) {
    drawItemSprite(slot.item, box.x + box.w / 2 - 15, box.y + box.h / 2 - 13, 30);
    push();
    noStroke();
    fill(255);
    textAlign(RIGHT, BOTTOM);
    textSize(14);
    text(slot.quantity, box.x + box.w - 5, box.y + box.h - 4);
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

// keys is { skill, burst, dodge, quick: [..] }, the names to put on the keycaps.
function drawHotbar(player, keys) {
  const strip = hudStripBoxes();
  const member = player.active;
  drawHotbarWeapon(strip.weapon, member);
  const quick = getQuickSlots(player.inventory);
  strip.quick.forEach((box, i) =>
    drawHotbarQuickSlot(box, quick[i], keys.quick[i], player.potionCooldown));
  drawCornerDodge(HUD.corner.dodge, player, keys.dodge);
  drawCornerSkill(HUD.corner.skill, member, keys.skill);
  drawCornerBurst(HUD.corner.burst, member, keys.burst);
}
