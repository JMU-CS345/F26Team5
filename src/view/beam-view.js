// Drawing for the Prism Warden's beam attack: the warning line, the beam, the glow on the pillars
// that can be used as cover, and the ring that shows its shell is open. Reads the model only.
// Needs enemy-view.js (drawEnemy calls these) and palette.js.

function dashedLine(x0, y0, x1, y1, dash) {
  const steps = Math.floor(dist(x0, y0, x1, y1) / dash);
  for (let i = 0; i < steps; i += 2) {
    line(lerp(x0, x1, i / steps), lerp(y0, y1, i / steps),
      lerp(x0, x1, (i + 1) / steps), lerp(y0, y1, (i + 1) / steps));
  }
}

// A faint pulsing outline on every pillar that is still standing, so they read as the crystals.
function drawWardenPillars(enemy) {
  const warden = enemy.warden;
  if (!warden) {
    return;
  }
  const size = warden.room.tileSize;
  push();
  noFill();
  stroke(...PALETTE.violet, 70 + 90 * sin(worldFrame * 0.08) * sin(worldFrame * 0.08));
  strokeWeight(1);
  for (const tile of warden.pillars) {
    if (warden.room.getTile(tile.col, tile.row) === TILE.INTERIOR_WALL) {
      rect(tile.x + 1, tile.y + 1, size - 2, size - 2);
    }
  }
  pop();
}

// The warning line while it winds up, brighter and quicker as it nears firing, then the beam.
function drawWardenBeams(enemy) {
  const warden = enemy.warden;
  if (!warden || warden.beams.length === 0) {
    return;
  }
  const attack = enemy.getAttack();
  push();
  noFill();
  for (const beam of warden.beams) {
    if (enemy.state === "windup") {
      const near = 1 - enemy.stateTimer / attack.windup; // 0 at the start, 1 about to fire
      const blink = 0.5 + 0.5 * sin(worldFrame * lerp(0.2, 0.9, near));
      stroke(...PALETTE.amber, 80 + 150 * near * blink);
      strokeWeight(1);
      dashedLine(beam.x0, beam.y0, beam.x, beam.y, 6);
      stroke(...PALETTE.orange, 120 + 120 * near);
      circle(beam.x, beam.y, 4 + 8 * near); // where it will land
    } else if (enemy.state === "attack") {
      const flicker = 0.7 + 0.3 * sin(worldFrame * 2);
      strokeCap(SQUARE);
      stroke(...PALETTE.violet, 140 * flicker);
      strokeWeight(attack.width);
      line(beam.x0, beam.y0, beam.x, beam.y);
      stroke(...PALETTE.pink, 220);
      strokeWeight(attack.width * 0.5);
      line(beam.x0, beam.y0, beam.x, beam.y);
      stroke(...PALETTE.white);
      strokeWeight(2);
      line(beam.x0, beam.y0, beam.x, beam.y);
      if (beam.hit !== null) {
        noStroke();
        fill(...PALETTE.white, 200 * flicker);
        circle(beam.x, beam.y, attack.width * 1.6);
      }
    }
  }
  pop();
}

// A gold ring pulsing at its feet while the shell is open: hit it now.
function drawWardenOpenRing(enemy) {
  const warden = enemy.warden;
  if (!warden || warden.exposeTimer <= 0) {
    return;
  }
  const pulse = 0.5 + 0.5 * sin(worldFrame * 0.25);
  push();
  noFill();
  stroke(...PALETTE.gold, 120 + 120 * pulse);
  strokeWeight(2);
  ellipse(enemy.pos.x + enemy.length / 2, enemy.pos.y + enemy.width - 2, enemy.length + 8 + 4 * pulse,
    (enemy.length + 8 + 4 * pulse) / 2);
  pop();
}
