// Drawing code for skills: the slot on the HUD, the burst of the flash, the dirt where the player
// drilled in, and the stars over a stunned enemy. Reads the player and enemies, never changes them.

const SKILL_SLOT = Object.freeze({ x: 170, y: 622, size: 56 });

// The equipped skill, as a slot beside the weapons: its first letter, a dark cover that sinks
// away as it recharges, and a bright edge when it is ready. Nothing is drawn until the player knows
// a skill.
function drawSkillHud(player, keyNames = { skill: "E", switchSkill: "Shift" }) {
  const id = player.getEquippedSkill();
  if (id === null) {
    return;
  }
  const def = SKILL_DEFS[id];
  const { x, y, size } = SKILL_SLOT;
  const active = player.activeSkill === id;
  const ready = player.canUseSkill();

  push();
  fill(20, 22, 34);
  stroke(active ? color(120, 230, 150) : ready ? color(250, 220, 70) : color(90, 95, 120));
  strokeWeight(3);
  rect(x, y, size, size, 6);

  noStroke();
  fill(240);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(30);
  text(def.name.charAt(0), x + size / 2, y + size / 2 - 1);

  const cooldown = player.getSkillCooldown(id);
  if (cooldown > 0) {
    const covered = size * (cooldown / def.cooldown);
    fill(0, 0, 0, 170);
    rect(x + 2, y + 2, size - 4, Math.max(0, covered - 4));
  }

  textStyle(NORMAL);
  textSize(15);
  fill(220);
  textAlign(LEFT, TOP);
  const label = active && def.reuseLabel !== undefined ? def.reuseLabel : def.name; // the drill: "Unearth"
  text("[" + keyNames.skill + "] " + label, x - 6, y + size + 6);
  const known = player.profile.unlockedSkills.filter((skillId) => SKILL_DEFS[skillId] !== undefined);
  if (known.length > 1) {
    fill(160);
    text("[" + keyNames.switchSkill + "] switch", x - 6, y + size + 24);
  }
  pop();
}

// What the skills leave in the room, drawn where the player is (room coordinates).
function drawSkillEffects(player) {
  if (player.skillEffectTimer > 0 && player.skillEffectKind === "mend") {
    // The mend: a green glow round the player, with a few sparks rising and fading.
    const progress = 1 - player.skillEffectTimer / MEND_EFFECT_FRAMES;
    const center = player.getCenter();
    push();
    noStroke();
    fill(110, 235, 150, 110 * (1 - progress));
    circle(center.x, center.y, 30 + 18 * progress);
    fill(200, 255, 215, 255 * (1 - progress));
    for (let i = 0; i < 5; i++) {
      const sx = center.x + (i - 2) * 6;
      const sy = center.y + 8 - progress * 26 - (i % 2) * 5;
      rect(sx - 1, sy - 3, 2, 6); // a small plus sign
      rect(sx - 3, sy - 1, 6, 2);
    }
    pop();
  }
  if (player.skillEffectTimer > 0 && player.skillEffectKind === "flash") {
    // The flash: a ring of light spreading out from the player, fading as it goes.
    const progress = 1 - player.skillEffectTimer / FLASH_EFFECT_FRAMES;
    const center = player.getCenter();
    push();
    noFill();
    stroke(255, 245, 170, 255 * (1 - progress));
    strokeWeight(6 * (1 - progress) + 2);
    circle(center.x, center.y, 2 * player.skillEffectRadius * progress);
    noStroke();
    fill(255, 250, 200, 90 * (1 - progress));
    circle(center.x, center.y, 2 * player.skillEffectRadius * progress);
    pop();
  }
  if (player.isDrilling()) {
    drawDrillDirt(player);
  }
}

// The drill: churned dirt where the player went in, which grows as they spin down and shrinks as
// they come back up, and once they are fully buried, a small arrow over it marking where they are.
function drawDrillDirt(player) {
  const depth = player.getDrillDepth();
  const feet = player.pos.y + player.width;
  const middle = player.pos.x + player.length / 2;
  const size = 0.5 + 0.5 * depth;
  push();
  noStroke();
  fill(110, 78, 48, 230);
  ellipse(middle, feet - 3, player.length * 1.5 * size, player.width * 0.7 * size);
  fill(80, 56, 34, 230);
  ellipse(middle, feet - 4, player.length * 0.9 * size, player.width * 0.4 * size);
  // Dirt flying up while they spin; a few grains settling when they are buried.
  const flying = player.drillPhase === "under" ? 2 : 6;
  for (let i = 0; i < flying; i++) {
    const angle = frameCount * 0.3 + i * (6.28 / flying);
    fill(140, 104, 70, 220);
    circle(middle + Math.cos(angle) * 11, feet - 8 - Math.abs(Math.sin(angle * 1.3)) * 8, 3);
  }
  if (player.isUnderground()) {
    // The arrow: pointing down at the spot, bobbing a little so it catches the eye.
    const bob = Math.sin(frameCount * 0.15) * 2;
    const tip = feet - 12 + bob;
    stroke(40, 28, 16);
    strokeWeight(1.5);
    fill(250, 220, 70);
    triangle(middle - 5, tip - 7, middle + 5, tip - 7, middle, tip);
    rect(middle - 2, tip - 14, 4, 7);
  }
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
