// Drawing code for weapons: shots, the sword's slash effect and the inventory icons.
// Reads the model, never changes it.

const weaponIcons = {}; // art key -> image
const weaponShotSheets = {}; // art key -> image
const weaponChargedSheets = {}; // art key -> image, for weapons with a charged picture
const weaponHeldSheets = {}; // art key -> image, when a held weapon uses a separate picture
const weaponAttackSheets = {}; // art key -> image, for melee attack effects
const weaponTrailSheets = {}; // art key -> image, for special-attack trails
let slashEffectSheet = null;

// Call once in setup(), with await.
async function loadWeaponSprites() {
  for (const key of Object.keys(WEAPON_ART)) {
    const art = WEAPON_ART[key];
    weaponIcons[key] = await loadImageFile(art.icon);
    if (art.projectile) {
      weaponShotSheets[key] = await loadImageFile(art.projectile.sheet);
    }
    if (art.chargedProjectile) {
      weaponChargedSheets[key] = await loadImageFile(art.chargedProjectile.sheet);
    }
    if (art.held) {
      weaponHeldSheets[key] = await loadImageFile(art.held.sheet);
    }
    if (art.attackEffect) {
      weaponAttackSheets[key] = await loadImageFile(art.attackEffect.sheet);
    }
    if (art.trailEffect) {
      weaponTrailSheets[key] = await loadImageFile(art.trailEffect.sheet);
    }
  }
  slashEffectSheet = await loadImageFile(SLASH_EFFECT.sheet);
}

// Draws a weapon's shot. Returns false when the shot has no picture, so the caller draws a square.
function drawWeaponShot(p) {
  const art = p.art ? WEAPON_ART[p.art] : null;
  if (!art || !art.projectile || !weaponShotSheets[p.art]) {
    return false;
  }
  const shot = getShotArt(art, p);
  const sheet = shot === art.chargedProjectile ? weaponChargedSheets[p.art] : weaponShotSheets[p.art];
  const col = getShotFrame(shot, p.age);
  const cx = p.pos.x + p.length / 2;
  const cy = p.pos.y + p.width / 2;
  push();
  translate(cx, cy);
  rotate(getShotAngle(shot, p.vel));
  const scale = getShotDrawScale(art, p);
  const w = shot.frameW * scale;
  const h = shot.frameH * scale;
  image(sheet, -w / 2, -h / 2, w, h, col * shot.frameW, 0, shot.frameW, shot.frameH);
  pop();
  return true;
}

function getMeleeEffectAngle(effect, facing) {
  if (effect.direction === "right") {
    const angles = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
    return angles[facing];
  }
  return FACING_ANGLE[facing] * Math.PI / 180;
}

function drawMeleeAttackEffect(player, art) {
  const effect = art.attackEffect;
  const phase = player.getSlashPhase();
  if (!effect || !weaponAttackSheets[player.getMeleeWeapon().art]
      || (effect.phase && phase !== effect.phase)
      || (!effect.phase && phase !== "active")) {
    return;
  }
  const sword = player.getMeleeWeapon();
  const age = phase === "iceStab"
    ? player.slashFrames - 1
    : player.slashFrames - sword.swing.windup - 1;
  const frame = getWeaponEffectFrame(effect, age);
  const stab = phase === "iceStab"
    ? getIceStabVisual(effect, player.slashFrames, sword.chargeAttack.activeFrames)
    : null;
  const center = player.getCenter();
  const facing = player.facingVector();
  const offset = stab ? stab.offset : effect.offset || 0;
  const x = center.x + facing.x * offset;
  const y = center.y + facing.y * offset;
  push();
  translate(x, y);
  rotate(getMeleeEffectAngle(effect, player.facing));
  if (effect.fade) {
    tint(255, stab ? stab.alpha : 255);
  }
  image(
    weaponAttackSheets[sword.art],
    -effect.frameW / 2,
    -effect.frameH / 2,
    effect.frameW,
    effect.frameH,
    frame * effect.frameW,
    0,
    effect.frameW,
    effect.frameH
  );
  if (effect.fade) {
    noTint();
  }
  pop();
}

function drawBurnBallAttack(player) {
  const art = WEAPON_ART.burnBall;
  const attack = art.attackEffect;
  const elapsed = player.burnBallDashDuration - player.dashFrames;
  const center = player.getCenter();
  const direction = player.dashVel.copy().normalize();
  const frame = getWeaponEffectFrame(attack, elapsed);
  push();
  translate(center.x, center.y);
  rotate(getBurnBallAngle(direction));
  const drawW = attack.drawW || attack.frameW;
  const drawH = attack.drawH || attack.frameH;
  image(
    weaponAttackSheets.burnBall,
    -drawW / 2,
    -drawH / 2,
    drawW,
    drawH,
    frame * attack.frameW,
    0,
    attack.frameW,
    attack.frameH
  );
  pop();
}

// Draws a held weapon and its attack effect on the correct side of the player. The sketch calls this
// twice: once with behind true before drawing the player, and once with it false after.
function drawHeldWeapon(player, behind) {
  if ((getHeldWeaponFacing(player) === "up") !== behind) {
    return;
  }
  const weapon = getHeldWeapon(player);
  if (weapon === null || !weaponIcons[weapon.art]) {
    return;
  }
  const art = WEAPON_ART[weapon.art];
  if (!art.held && art.iconFrame) {
    return;
  }
  const hand = getHandPosition(player);
  const held = art.held || {
    frameW: 16,
    frameH: 16,
    grip: HELD_WEAPON.grip
  };
  const sheet = art.held ? weaponHeldSheets[weapon.art] : weaponIcons[weapon.art];
  const grip = held.grip || HELD_WEAPON.grip;
  const phase = player.getSlashPhase();
  const nudge = weapon.art === "iceSpike" && phase === "iceStab"
    ? getIceStabVisual(
      art.attackEffect,
      player.slashFrames,
      weapon.chargeAttack.activeFrames
    ).nudge
    : 0;
  push();
  translate(hand.x, hand.y);
  rotate(radians(getHeldWeaponAngle(player)));
  if (weapon.art !== "brainstormFist") {
    image(sheet, -grip.x, -grip.y - nudge, held.frameW, held.frameH);
  }
  const progress = getSlashEffectProgress(player);
  const slashEffect = art.slashEffect || (!art.attackEffect ? SLASH_EFFECT : null);
  if (progress !== null && slashEffect && slashEffectSheet !== null) {
    tint(255, 255 - 200 * progress);
    image(
      slashEffectSheet,
      slashEffect.offset.x,
      slashEffect.offset.y,
      slashEffect.size || SLASH_EFFECT.size,
      slashEffect.size || SLASH_EFFECT.size
    );
    noTint();
  }
  pop();
  drawMeleeAttackEffect(player, art);
}

// Draws the player with the weapon in their hand: the weapon first when it belongs behind them (they
// face up), then the player, then the weapon in front of them in every other case. All of it is
// lifted by player.z while jumping.
function drawPlayerWithWeapon(player) {
  push();
  translate(0, -player.z); // a jump lifts the player (and the weapon) off the ground; the shadow stays down
  if (player.burnBallAttack && player.dashFrames > 0) {
    drawBurnBallAttack(player);
  } else {
    drawHeldWeapon(player, true);
    drawPlayer(player);
    drawHeldWeapon(player, false);
  }
  pop();
}

// The two weapons the player holds, bottom left. The one that is out has a bright frame and the
// other is dimmed. Q swaps them.
const WEAPON_HUD = Object.freeze({ x: 20, y: 620, size: 56, gap: 12 });

function drawWeaponHud(player) {
  const { x, y, size, gap } = WEAPON_HUD;
  const slots = getWeaponHudSlots(player);
  push();
  for (let i = 0; i < slots.length; i++) {
    const sx = x + i * (size + gap);
    const { item, active } = slots[i];
    noStroke();
    fill(0, 0, 0, 170);
    rect(sx, y, size, size);
    if (item !== null) {
      if (!active) {
        tint(255, 110);
      }
      drawItemSprite(item, sx + 6, y + 6, size - 12);
      noTint();
    }
    noFill();
    stroke(active ? 255 : 110);
    strokeWeight(active ? 3 : 1);
    rect(sx, y, size, size);
  }
  noStroke();
  fill(255);
  textSize(18);
  textAlign(LEFT, CENTER);
  const out = player.getActiveWeapon();
  // above the slots: under them a long name runs into the skill key's label
  text("[Q] " + (out === null ? "No weapon" : out.name), x, y - 16);
  pop();
}

// A small bar under the player that fills as a shot (or the sword's spin) charges, in the weapon's
// colour. It flashes
// white at full charge. Nothing is drawn when not charging.
function drawChargeBar(player) {
  if (!player.isCharging()) {
    return;
  }
  let weapon = player.getActiveWeapon();
  if (player.swordCharge > 0) {
    weapon = player.getMeleeWeapon(); // the melee key charges the sword with it put away
  }
  if (weapon === null) {
    return; // taken away in the inventory, and the player has not moved since
  }
  const ratio = player.getChargeRatio();
  const [r, g, b] = ELEMENT_COLORS[weapon.element] || SWORD_CHARGE_COLOR;
  const { width, height, gap } = CHARGE_BAR;
  const x = player.pos.x + player.length / 2 - width / 2;
  const y = player.pos.y + player.width + gap;
  push();
  noStroke();
  fill(0, 0, 0, 170);
  rect(x - 1, y - 1, width + 2, height + 2);
  if (ratio >= 1 && Math.floor(worldFrame / 4) % 2 === 0) {
    fill(255);
  } else {
    fill(r, g, b);
  }
  rect(x, y, width * ratio, height);
  pop();
}
