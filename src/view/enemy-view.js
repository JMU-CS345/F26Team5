// Drawing code for enemies and their projectiles. Reads the model, never changes it.

const ENEMY_DEATH_FRAMES = 24;
const enemySheets = {}; // sheet path -> loaded image
const dyingEnemies = []; // { enemy, age } ghosts that keep fading after the model dropped them

// Call once in setup(), with await.
async function loadEnemySheets() {
  await loadBrassWidowArt();
  for (const name of Object.keys(ENEMY_ART)) {
    for (const frame of allArtFrames(ENEMY_ART[name])) {
      if (!enemySheets[frame.sheet]) {
        enemySheets[frame.sheet] = await loadImageFile(frame.sheet);
      }
    }
  }
}

function drawEnemySprite(enemy, sprite, alpha = 255) {
  const frame = enemySpriteFrame(enemy, sprite, worldFrame);
  const w = frame.w || ENEMY_SPRITE_SIZE;
  const h = frame.h || ENEMY_SPRITE_SIZE;
  const ax = frame.ax || w / 2; // the art x that sits at the center of the hitbox
  const ay = frame.ay || h; // the art y that sits at the bottom of the hitbox
  const pixelSize = sprite.scale || enemy.length / ENEMY_SPRITE_SIZE;
  push();
  translate(enemy.pos.x + enemy.length / 2, enemy.pos.y + enemy.width);
  if (enemy.state === "windup") {
    translate(sin(worldFrame * 2) * 1.5, 0); // a small shake telegraphs the swing
  }
  // Plain sprites face right and flip. Art that picks its own direction must not flip.
  if (enemy.facingLeft && !sprite.directions && !sprite.aimFrames && !sprite.walk && !sprite.noFlip) {
    scale(-1, 1);
  }
  if (enemy.hurtTimer > 0) {
    tint(255, 110, 110, alpha);
  } else if (enemy.blockTimer > 0) {
    tint(170, 210, 255, alpha); // the shield took the hit
  } else if (enemy.state === "windup") {
    tint(255, 200, 120, alpha);
  } else {
    const [r, g, b] = getElementColor(enemy.statuses.getTintElement()) || [255, 255, 255];
    tint(r, g, b, alpha); // an enemy with an effect running takes its element's color
  }
  image(
    enemySheets[frame.sheet],
    -ax * pixelSize, -ay * pixelSize, w * pixelSize, h * pixelSize,
    frame.x, frame.y, w, h
  );
  pop();
}

function drawEnemySquare(enemy, alpha = 255) {
  const c = getElementColor(enemy.statuses.getTintElement()) || enemy.type.color;
  noStroke();
  fill(c[0], c[1], c[2], alpha);
  rect(enemy.pos.x, enemy.pos.y, enemy.length, enemy.width);
  if (enemy.type.revives) {
    // Bandage wraps across the body, and two dark eyes in the gap.
    stroke(110, 95, 65, alpha);
    strokeWeight(1);
    for (let i = 1; i <= 3; i++) {
      const y = enemy.pos.y + (enemy.width * i) / 4;
      line(enemy.pos.x, y, enemy.pos.x + enemy.length, y + (i % 2 === 0 ? 2 : -2));
    }
    noStroke();
    fill(40, 30, 20, alpha);
    rect(enemy.pos.x + enemy.length * 0.25, enemy.pos.y + enemy.width * 0.3, 2, 2);
    rect(enemy.pos.x + enemy.length * 0.65, enemy.pos.y + enemy.width * 0.3, 2, 2);
  }
}

// How long before it gets up a downed enemy starts to twitch, to warn the player.
const DOWNED_WARNING_FRAMES = 60;

// The pile from the enemy's own art: still at first, then a hand reaches out in the last second, and in
// the last third of a second its eye lights up. It shakes while it stirs, and flashes red when hit.
function drawDownedSprite(enemy, piles) {
  const stirring = enemy.downedTimer <= DOWNED_WARNING_FRAMES;
  const frame = enemy.downedTimer <= DOWNED_WARNING_FRAMES / 3 ? piles[2] : stirring ? piles[1] : piles[0];
  const shake = stirring ? sin(worldFrame * 2.5) * 1 : 0;
  push();
  translate(enemy.pos.x + enemy.length / 2 + shake, enemy.pos.y + enemy.width);
  noStroke();
  fill(0, 0, 0, 60);
  ellipse(0, -2, enemy.length * 1.1, 5);
  if (enemy.hurtTimer > 0) {
    tint(255, 110, 110);
  } else {
    noTint();
  }
  image(enemySheets[frame.sheet], -frame.w / 2, -frame.h, frame.w, frame.h, frame.x, frame.y, frame.w, frame.h);
  pop();
}

// A downed enemy: a flat pile of bandages. In the last second it twitches and flashes so you can
// see it is about to get up, which is your cue to finish it or get out.
function drawDownedEnemy(enemy) {
  const art = ENEMY_ART[enemy.typeName];
  const piles = art && art.sprite && art.sprite.downed;
  if (piles) {
    drawDownedSprite(enemy, piles);
    return;
  }
  const c = enemy.type.color;
  const cx = enemy.pos.x + enemy.length / 2;
  const cy = enemy.pos.y + enemy.width * 0.75;
  const warning = enemy.downedTimer <= DOWNED_WARNING_FRAMES;
  const shake = warning ? sin(worldFrame * 2.5) * 1.5 : 0;
  push();
  translate(cx + shake, cy);
  noStroke();
  fill(0, 0, 0, 60);
  ellipse(0, 3, enemy.length * 1.3, enemy.width * 0.5);
  const flash = warning && Math.floor(worldFrame / 5) % 2 === 0;
  const hit = enemy.hurtTimer > 0;
  fill(hit ? 255 : flash ? 245 : c[0], hit ? 110 : flash ? 235 : c[1], hit ? 110 : flash ? 200 : c[2]);
  ellipse(0, 0, enemy.length * 1.2, enemy.width * 0.6);
  stroke(110, 95, 65);
  strokeWeight(1);
  line(-enemy.length * 0.4, -2, enemy.length * 0.2, 2);
  line(-enemy.length * 0.2, 1, enemy.length * 0.4, -2);
  line(-enemy.length * 0.1, -3, enemy.length * 0.1, 3);
  pop();
}

// Boss health bar for the top of the screen, with a tick at each phase threshold.
function bossBarTitle(enemy) {
  const names = { BrassWidow: "Brass Widow", DemonKnight: "Demon Knight" };
  return names[enemy.typeName] || enemy.typeName;
}

function drawBossBar(enemy) {
  const barWidth = 480;
  const barHeight = 16;
  const x = (CANVAS_WIDTH - barWidth) / 2;
  const y = 68; // under the gold and XP counters, so the bar never covers them
  push();
  textAlign(CENTER, BOTTOM);
  textSize(14);
  noStroke();
  fill(255);
  text(bossBarTitle(enemy), CANVAS_WIDTH / 2, y - 4);
  fill(40);
  rect(x, y, barWidth, barHeight);
  fill(220, 50, 50);
  rect(x, y, map(enemy.health, 0, enemy.maxHealth, 0, barWidth), barHeight);
  const segments = enemy.type.segments;
  if (segments) {
    // A faint tick at the end of each segment's share of the bar, tail on the right.
    stroke(0, 0, 0, 120);
    strokeWeight(1);
    const headHealth = enemy.maxHealth - segments.count * segments.health;
    for (let k = 1; k <= segments.count; k++) {
      const tickX = x + (headHealth + k * segments.health) / enemy.maxHealth * barWidth;
      line(tickX, y, tickX, y + barHeight);
    }
  }
  if (enemy.type.phases) {
    stroke(230);
    strokeWeight(1);
    for (const phase of enemy.type.phases) {
      const tickX = x + phase.below * barWidth;
      line(tickX, y, tickX, y + barHeight);
    }
  }
  noFill();
  stroke(200, 190, 180);
  strokeWeight(2);
  if (enemy.justChangedPhase()) {
    const amount = map(enemy.phaseFlashTimer, 0, ENEMY_PHASE_FLASH_FRAMES, 0, 1);
    stroke(lerpColor(color(200, 190, 180), color(255), amount));
    strokeWeight(lerp(2, 5, amount));
  }
  rect(x, y, barWidth, barHeight);
  pop();
}

// The body of a segmented enemy, tail first so each segment overlaps the one behind it. Each one
// is turned to look at the one in front, the first at the head.
function drawEnemySegments(enemy) {
  const art = ENEMY_ART[enemy.typeName];
  const segments = enemy.segments;
  if (!art || !art.body) {
    return;
  }
  const head = enemy.getCenter();
  const frameIndex = Math.floor(worldFrame / art.body.frameTime);
  for (let i = segments.length - 1; i >= 0; i--) {
    const segment = segments[i];
    const ahead = i === 0 ? head : segments[i - 1];
    const frames = i === segments.length - 1 ? art.body.tail : art.body.segment;
    const frame = frames[(frameIndex + i) % frames.length];
    const size = segment.size * 1.15; // the art is a little smaller than its cell
    push();
    translate(segment.x, segment.y);
    rotate(Math.atan2(ahead.y - segment.y, ahead.x - segment.x));
    if (segment.hurtTimer > 0) {
      tint(255, 110, 110);
    } else {
      const [r, g, b] = getElementColor(enemy.statuses.getTintElement()) || [255, 255, 255];
      tint(r, g, b);
    }
    image(enemySheets[frame.sheet], -size / 2, -size / 2, size, size, frame.x, frame.y, frame.w, frame.h);
    pop();
  }
}

// The puffs where segments came off: a ring that grows and fades, with green flecks flying out.
function drawSegmentPops(enemy) {
  for (const puff of enemy.segmentPops) {
    const t = puff.age / SEGMENT_POP_FRAMES;
    push();
    noTint();
    noFill();
    stroke(217, 236, 4, 220 * (1 - t));
    strokeWeight(2);
    ellipse(puff.x, puff.y, puff.size * (0.8 + 1.4 * t));
    noStroke();
    fill(107, 142, 50, 255 * (1 - t));
    for (let k = 0; k < 6; k++) {
      const angle = k * (Math.PI / 3) + 0.4;
      const reach = puff.size * 0.4 + puff.size * 0.9 * t;
      rect(puff.x + Math.cos(angle) * reach - 2, puff.y + Math.sin(angle) * reach - 2, 4, 4);
    }
    pop();
  }
}

function drawBrassWidowTransition(enemy) {
  const s=enemy.rig.viewState();
  if(!(s.ai.armorBreakFlash>0)||enemy.isDead())return;
  const c=enemy.getCenter();
  push();textAlign(CENTER,BOTTOM);textSize(13);stroke(20,12,8);strokeWeight(3);
  fill(255,180,74,Math.min(255,s.ai.armorBreakFlash*400));
  text("ARMOR BROKEN",c.x,c.y-43);
  pop();
}

// Sprite or colored square, whichever the type has.
function drawEnemyBody(enemy, alpha = 255) {
  if (enemy.rig) { drawBrassWidow(enemy, alpha); return; }
  const art = ENEMY_ART[enemy.typeName];
  if (art && art.sprite) {
    drawEnemySprite(enemy, art.sprite, alpha);
  } else {
    drawEnemySquare(enemy, alpha);
  }
}

// The short range lightning of a zap attack, while the bolt is out. The art faces down and starts
// at the edge of the hitbox, and is turned to the side the enemy faces. Facing up, drawEnemy draws
// it before the body, so the bolt comes out from behind the enemy.
function drawEnemyZap(enemy) {
  const art = ENEMY_ART[enemy.typeName];
  if (!art || !art.zap || enemy.state !== "attack") {
    return;
  }
  const frames = art.zap.frames;
  const frame = frames[Math.floor(worldFrame / art.zap.frameTime) % frames.length];
  const turns = { down: 0, left: HALF_PI, up: PI, right: -HALF_PI };
  const center = enemy.getCenter();
  // Pointing left or right, the bolt comes out of the hands, which sit sideRaise pixels above the
  // middle (the same lift the damage box has). Across the turned art, that is sideways.
  const attack = enemy.getAttack() || {};
  const raise = attack.sideRaise || 0;
  const lift = enemy.facingDir === "right" ? raise : enemy.facingDir === "left" ? -raise : 0;
  // Pointing up or down, verticalRaise moves the whole bolt up the screen, like the damage box.
  const vertical = enemy.facingDir === "up" || enemy.facingDir === "down" ? attack.verticalRaise || 0 : 0;
  push();
  translate(center.x, center.y - vertical);
  rotate(turns[enemy.facingDir]);
  noTint();
  image(enemySheets[frame.sheet], -frame.w / 2 + lift, enemy.width / 2, frame.w, frame.h, frame.x, frame.y, frame.w, frame.h);
  pop();
}

function drawEnemy(enemy) {
  if (enemy.isDead()) {
    return;
  }
  if (enemy.isSpawning()) {
    drawEnemyBody(enemy, map(enemy.spawnTimer, ENEMY_SPAWN_FRAMES, 0, 40, 255));
    return;
  }
  if (enemy.rig) { drawBrassWidow(enemy); return; }
  if (enemy.isDowned()) {
    drawDownedEnemy(enemy);
    return;
  }
  // The shadow stays on the ground while the enemy hops, bounces or slams from above.
  if (enemy.type.hopHeight || enemy.type.move === "radish" || enemy.z > 0) {
    drawShadow(enemy.pos.x + enemy.length / 2, enemy.pos.y + enemy.width, enemy.length, enemy.z);
  }
  push();
  translate(0, -enemy.z);
  const slowing = enemy.type.explodes && enemy.fuse > enemy.type.chaseFrames;
  const blink = slowing && enemy.fuse > enemy.type.chaseFrames + enemy.type.slowFrames ? 4 : 9;
  if (slowing && Math.floor(enemy.fuse / blink) % 2 === 0) {
    noStroke();
    fill(255, 220, 80, 170);
    circle(enemy.pos.x + enemy.length / 2, enemy.pos.y + enemy.width / 2, enemy.length * 1.5);
  }
  // Facing up we see his back, so the bolt goes under the sprite. Every other side, it is on top.
  drawEnemySegments(enemy); // behind the head
  if (enemy.facingDir === "up") {
    drawEnemyZap(enemy);
    drawEnemyBody(enemy);
  } else {
    drawEnemyBody(enemy);
    drawEnemyZap(enemy);
  }
  drawSegmentPops(enemy);
  if (enemy.statuses.isIced()) {
    drawIceShell(enemy);
  } else if (enemy.isStunned()) {
    drawStunStars(enemy);
  }
  pop();
}

// An animated shot. With sprite.rotate the art faces down (or down and to the left for the
// diagonal frames) and is turned to the way the shot is flying, around the center of the hitbox.
function drawShotSprite(p, sprite) {
  let frames = sprite.frames;
  let turn = 0;
  if (sprite.rotate) {
    const eighths = Math.round(Math.atan2(p.vel.y, p.vel.x) / (Math.PI / 4));
    const diagonal = Math.abs(eighths) % 2 === 1;
    frames = diagonal ? sprite.diagonalFrames : sprite.frames;
    // The straight picture points down and the diagonal one down and left, unless the sprite says.
    const base = diagonal
      ? (sprite.diagonalBase === undefined ? (3 * Math.PI) / 4 : sprite.diagonalBase)
      : (sprite.straightBase === undefined ? Math.PI / 2 : sprite.straightBase);
    turn = eighths * (Math.PI / 4) - base;
  }
  const index = typeof p.frameIndex === "function"
    ? p.frameIndex()
    : Math.floor(p.age / sprite.frameTime) % frames.length;
  let frame = frames[index];
  if (sprite.symbolNames && p.symbol !== undefined && sprite.symbolNames.includes(p.symbol)) {
    frame = frames[sprite.symbolNames.indexOf(p.symbol)]; // one picture for each symbol
  }
  const w = frame.w || ENEMY_SPRITE_SIZE;
  const h = frame.h || ENEMY_SPRITE_SIZE;
  push();
  translate(p.pos.x + p.length / 2, p.pos.y + p.width / 2);
  rotate(turn);
  noTint();
  image(enemySheets[frame.sheet], -w / 2, -h / 2, w, h, frame.x, frame.y, w, h);
  pop();
}

// Draws one frame of a strike's art so that its art pixel (ax, ay) is at (x, y).
function drawStrikeFrame(frame, x, y) {
  const ax = frame.ax === undefined ? frame.w / 2 : frame.ax;
  const ay = frame.ay === undefined ? frame.h / 2 : frame.ay;
  image(enemySheets[frame.sheet], x - ax, y - ay, frame.w, frame.h, frame.x, frame.y, frame.w, frame.h);
}

// Lightning called down by a Shadow Wizard. While it warns, a pulsing ring and a faint spark mark
// the spot. While it strikes, the bolt comes down from the top of the screen onto the spot, with
// a small impact and then a big one.
function drawLightningStrike(p) {
  const art = p.shooter && ENEMY_ART[p.shooter] ? ENEMY_ART[p.shooter].strike : null;
  const x = p.pos.x + p.length / 2;
  const y = p.pos.y + p.width / 2;
  const pulse = 0.5 + 0.5 * sin(p.age * 0.6);
  push();
  noTint();
  if (p.age < p.warn) {
    noFill();
    stroke(255, 255, 160, 90 + pulse * 130);
    strokeWeight(1);
    ellipse(x, y, p.length * 1.4, p.length * 0.8);
    if (art) {
      tint(255, 60 + pulse * 90);
      drawStrikeFrame(art.impact[0], x, y);
    }
  } else if (p.isStriking()) {
    const sinceStrike = p.age - p.warn;
    if (art) {
      const body = art.body[Math.floor(p.age / art.frameTime) % art.body.length];
      const top = typeof camera !== "undefined" ? camera.y : 0;
      const segments = Math.min(24, Math.ceil((y - top) / body.h) + 1);
      for (let i = 0; i < segments; i++) {
        image(enemySheets[body.sheet], x - body.w / 2, y - body.h * (i + 1) + 6, body.w, body.h, body.x, body.y, body.w, body.h);
      }
      drawStrikeFrame(sinceStrike < p.active / 3 ? art.impact[0] : art.impact[1], x, y);
    } else {
      noStroke();
      fill(255, 255, 160);
      rect(x - 3, 0, 6, y);
      rect(p.pos.x, p.pos.y, p.length, p.width);
    }
  }
  pop();
}

// A round orb of light in square art pixels. Cold on the way in, gold once sent back, purple if cursed.
function drawMirrorOrb(p) {
  const px = p.length / 6;
  const c = p.getCenter();
  let rim = [90, 150, 230];
  let core = [200, 235, 255];
  if (p.kind === "cursed") {
    rim = [120, 40, 160];
    core = [255, 90, 140]; // purple and pink whichever way it flies: never one to swing at
  } else if (p.reflected) {
    rim = [255, 190, 60];
    core = [255, 245, 170];
  }
  const pulse = Math.floor(p.age / 8) % 2;
  noStroke();
  fill(rim[0], rim[1], rim[2]);
  rect(c.x - 2 * px, c.y - 3 * px, 4 * px, 6 * px);
  rect(c.x - 3 * px, c.y - 2 * px, 6 * px, 4 * px);
  fill(core[0], core[1], core[2]);
  rect(c.x - px, c.y - 2 * px, 2 * px, 4 * px);
  rect(c.x - 2 * px, c.y - px, 4 * px, 2 * px);
  fill(255);
  rect(c.x - px, c.y - px - pulse * px, px, px);
}

// True for enemy attacks that lie flat on the floor (a stomp, a ground ring, a lightning strike).
// They are drawn under the enemies. Every other enemy shot is drawn in front of them, so a shot
// leaving a big enemy like the Demon Knight is not hidden behind its sprite.
function isEnemyGroundEffect(p) {
  return p.isStomp === true || p.isGuardenerShockwave === true || p.isStrike === true;
}

function drawEnemyProjectile(p) {
  if (p.isStomp) {
    return; // the landing is shown by the dust the run adds
  }
  if (p.reflected) {
    drawProjectile(p);
    return;
  }
  if (p.isGuardenerShockwave) {
    push();
    noFill();
    stroke(248, 184, 0, 230);
    strokeWeight(5);
    ellipse(p.origin.x, p.origin.y, p.radius * 2, p.radius * 2);
    stroke(255, 220, 90, 130);
    strokeWeight(2);
    ellipse(p.origin.x, p.origin.y, Math.max(0, p.radius * 2 - 8), Math.max(0, p.radius * 2 - 8));
    pop();
    return;
  }
  if (p.isStrike) {
    drawLightningStrike(p);
    return;
  }
  if (p.reflectable) {
    drawMirrorOrb(p);
    return;
  }
  const art = p.shooter ? ENEMY_ART[p.shooter] : null;
  if (art && art.projectile && p.isBoulder) {
    if (!p.fallingIntoPit) {
      drawShadow(p.pos.x + p.length / 2, p.pos.y + p.width / 2, p.width, p.z);
    }
    push();
    translate(0, -p.z); // hopping along the floor
    drawShotSprite(p, art.projectile);
    pop();
    return;
  }
  if (art && art.projectile) {
    drawShotSprite(p, art.projectile);
    return;
  }
  const c = p.color;
  noStroke();
  fill(c[0], c[1], c[2]);
  rect(p.pos.x, p.pos.y, p.length, p.width);
}

function startEnemyDeath(enemy) {
  dyingEnemies.push({ enemy: enemy, age: 0 });
}

function clearDyingEnemies() {
  dyingEnemies.length = 0;
}

// Draws each dead enemy where it fell, fading out and shrinking toward its center.
function drawDyingEnemies(advance = true) {
  for (const ghost of dyingEnemies) {
    const enemy = ghost.enemy;
    const center = enemy.getCenter();
    const alpha = map(ghost.age, 0, ENEMY_DEATH_FRAMES, 255, 0);
    const size = map(ghost.age, 0, ENEMY_DEATH_FRAMES, 1, enemy.fell ? 0 : 0.3); // a fall shrinks to nothing
    push();
    translate(center.x, center.y);
    scale(size);
    translate(-center.x, -center.y);
    drawEnemyBody(enemy, alpha);
    pop();
    if (advance) {
      ghost.age++;
    }
  }
  if (!advance) {
    return;
  }
  // Keep only the ghosts that still have frames left.
  for (let i = dyingEnemies.length - 1; i >= 0; i--) {
    if (dyingEnemies[i].age >= ENEMY_DEATH_FRAMES) {
      dyingEnemies.splice(i, 1);
    }
  }
}

// Hit sparks (short lines bursting outward) and death poofs (puffs drifting apart), see effects.js.
function drawEffects(effects) {
  push();
  for (const effect of effects) {
    const t = effect.age / EFFECT_FRAMES[effect.kind];
    if (effect.kind === "blast") {
      drawBlast(effect.x, effect.y, t); // a keg going off (dressing-view.js)
      continue;
    }
    for (let i = 0; i < 6; i++) {
      const dx = cos((i * TWO_PI) / 6);
      const dy = sin((i * TWO_PI) / 6);
      if (effect.kind === "spark") {
        stroke(255, 240, 150, 255 * (1 - t));
        strokeWeight(2);
        const near = 3 + 8 * t;
        line(effect.x + dx * near, effect.y + dy * near,
          effect.x + dx * (near + 4), effect.y + dy * (near + 4));
      } else {
        noStroke();
        fill(220, 220, 220, 220 * (1 - t));
        circle(effect.x + dx * 14 * t, effect.y + dy * 14 * t, 10 * (1 - t) + 2);
      }
    }
  }
  pop();
}

// The damage of recent hits, floating up from where they landed (see game-feel.js).
function drawDamageNumbers(numbers) {
  push();
  textAlign(CENTER, BOTTOM);
  textSize(12);
  stroke(0);
  strokeWeight(2);
  for (const number of numbers) {
    fill(...(number.blocked ? [172, 210, 255] : number.element ? getElementColor(number.element) : [255, 255, 255]));
    const shown = number.blocked ? "BLOCKED" : number.label || Math.round(number.amount * 10) / 10;
    const lift = number.label ? 20 : 8; // a label sits above the damage number of the same hit
    text(shown, number.x, number.y - lift - number.age * 0.5);
  }
  pop();
}

// Debug overlay (from the debug menu): hitbox, what the enemy sees, type name and health. Most
// enemies see in a circle of detection range (yellow). An enemy that only sees along a line (a
// line vision enemy, or a shooter or zapper that needs the player in its line of fire) gets its strips in
// blue. A line vision enemy has no circle, because it is never aware of a player outside its strip.
// room and player are optional: room stops the strips at walls, player gives the strip width.
function drawEnemyDebug(enemy, room, player) {
  const center = enemy.getCenter();
  push();
  noFill();
  strokeWeight(1);
  stroke(0, 255, 0);
  rect(enemy.pos.x, enemy.pos.y, enemy.length, enemy.width);
  for (const box of enemy.getHurtboxes()) {
    if (box.part !== "head") {
      rect(box.x, box.y, box.w, box.h); // the body segments
    }
  }
  if (!enemy.usesLineVision()) {
    stroke(255, 255, 0, 120);
    circle(center.x, center.y, 2 * enemy.detectionRange);
  }
  fill(0, 170, 255, 45);
  stroke(0, 170, 255, 160);
  for (const lane of enemy.getSightLanes(room, player ? player.getBounds().w : undefined)) {
    beginShape();
    for (const corner of lane) {
      vertex(corner.x, corner.y);
    }
    endShape(CLOSE);
  }
  noStroke();
  fill(255);
  textSize(8);
  textAlign(CENTER, BOTTOM);
  text(enemy.typeName + " " + enemy.health + "/" + enemy.maxHealth, center.x, enemy.pos.y - 2);
  pop();
}

// A block of ice round an enemy caught by the Freeze reaction.
function drawIceShell(enemy) {
  push();
  rectMode(CORNER);
  fill(...getElementColor("Ice"), 100);
  stroke(235, 250, 255, 220);
  strokeWeight(1.5);
  rect(enemy.pos.x - 3, enemy.pos.y - 5, enemy.length + 6, enemy.width + 8, 4);
  line(enemy.pos.x, enemy.pos.y - 1, enemy.pos.x + 5, enemy.pos.y - 3);
  pop();
}

// Stars going round over a stunned enemy's head. Drawn in the same space as the enemy.
function drawStunStars(enemy) {
  const middle = enemy.pos.x + enemy.length / 2;
  const top = enemy.pos.y - 6;
  push();
  noStroke();
  fill(255, 230, 80);
  for (let i = 0; i < 3; i++) {
    const angle = frameCount * 0.12 + (i * Math.PI * 2) / 3;
    const sx = middle + Math.cos(angle) * 12;
    const sy = top + Math.sin(angle) * 4;
    beginShape();
    for (let p = 0; p < 8; p++) {
      const r = p % 2 === 0 ? 4 : 1.6;
      const a = (p * Math.PI) / 4 - Math.PI / 2;
      vertex(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
    }
    endShape(CLOSE);
  }
  pop();
}
