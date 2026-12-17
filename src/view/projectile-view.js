// Drawing code for projectiles.
// Reads the model, never changes it.

// How each element's trail moves: sway is how far in pixels it waves from side to side, rise how
// far the oldest bit floats up, spin how fast the pieces turn.
const TRAIL_STYLES = Object.freeze({
  Fire: Object.freeze({ sway: 1.5, rise: 6, spin: 0 }), // flames lick upward
  Ice: Object.freeze({ sway: 0.5, rise: -2, spin: 0.2 }), // shards tumble and settle
  Electric: Object.freeze({ sway: 4, rise: 0, spin: 0.1 }), // a wave
  Water: Object.freeze({ sway: 2, rise: -3, spin: 0 }) // drops falling behind
});

// A fading, shrinking tail behind a shot, and a pulsing glow around it. Everything follows the
// shot's age, so it holds still while the game does.
function drawTrail(p) {
  if (!settings.particles) {
    return;
  }
  const [r, g, b] = getElementColor(p.element) || [255, 220, 80];
  const style = TRAIL_STYLES[p.element] || { sway: 1, rise: 0, spin: 0 };
  push();
  noStroke();
  rectMode(CENTER);
  p.trail.forEach((point, i) => {
    const strength = (i + 1) / p.trail.length; // near 0 for the oldest, 1 for the newest
    const wave = sin((p.age - p.trail.length + i) * 0.7);
    const side = createVector(-p.vel.y, p.vel.x).setMag(wave * style.sway);
    const size = p.width * (0.25 + 0.75 * strength);
    push();
    translate(point.x + side.x, point.y + side.y - (1 - strength) * style.rise);
    rotate(p.age * style.spin + i);
    fill(r, g, b, 180 * strength);
    rect(0, 0, size, size);
    fill(255, 255, 255, 120 * strength * strength); // a hot core near the shot
    rect(0, 0, size / 2, size / 2);
    pop();
  });
  fill(r, g, b, 60);
  circle(p.pos.x + p.length / 2, p.pos.y + p.width / 2, p.width * (2 + 0.4 * sin(p.age * 0.4)));
  pop();
}

function drawProjectile(p) {
  if (p.isIceWave) {
    drawIceWave(p);
    return;
  }
  drawTrail(p);
  if (p.element === "Water") {
    drawWaterShot(p); // the staff it borrows its art from shoots ice
    return;
  }
  if (drawWeaponShot(p)) {
    return; // a weapon's shot has its own picture
  }
  noStroke();
  const [r, g, b] = getElementColor(p.element) || [255, 220, 80];
  fill(r, g, b);
  rect(p.pos.x, p.pos.y, p.length, p.width);
}

function drawWaterShot(p) {
  const x = p.pos.x + p.length / 2;
  const y = p.pos.y + p.width / 2;
  const size = Math.max(p.length, p.width) * 1.6;
  push();
  noStroke();
  fill(...getElementColor("Water"));
  circle(x, y, size);
  fill(220, 240, 255);
  circle(x - size * 0.15, y - size * 0.15, size * 0.35);
  pop();
}

// The Frost and Water waves: a crescent as wide as what it hits, in its element's colour.
function drawIceWave(p) {
  const x = p.pos.x + p.length / 2;
  const y = p.pos.y + p.width / 2;
  const across = Math.max(p.length, p.width);
  push();
  translate(x, y);
  rotate(Math.atan2(p.vel.y, p.vel.x));
  noFill();
  stroke(...getElementColor(p.element), 220);
  strokeWeight(6);
  arc(-across / 4, 0, across / 2 + 10, across, -HALF_PI, HALF_PI);
  stroke(255, 255, 255, 230);
  strokeWeight(2);
  arc(-across / 4, 0, across / 2 + 10, across, -HALF_PI, HALF_PI);
  pop();
}

// A skill's or burst's circle on the floor (see AbilityArea).
function drawAbilityArea(area) {
  const [r, g, b] = getElementColor(area.element);
  const left = 1 - area.age / area.frames;
  const across = area.radius * 2;
  push();
  if (area.kind === "ring") {
    noFill();
    stroke(r, g, b, 255 * left);
    strokeWeight(6);
    circle(area.x, area.y, across * Math.min(1, 0.3 + area.age / 10));
  } else if (area.kind === "meteor") {
    const fall = Math.min(1, area.age / area.delay);
    fill(r, g, b, fall < 1 ? 40 + 60 * fall : 150 * left);
    stroke(r, g, b);
    strokeWeight(2);
    circle(area.x, area.y, across);
    if (fall < 1) {
      noStroke();
      fill(r, g, b);
      circle(area.x + 60 * (1 - fall), area.y - 140 * (1 - fall), 26);
      fill(255, 230, 140);
      circle(area.x + 60 * (1 - fall), area.y - 140 * (1 - fall), 12);
    }
  } else if (area.kind === "rain") {
    const fade = Math.min(1, left * 5);
    fill(r, g, b, 40 * fade);
    stroke(r, g, b, 170 * fade);
    strokeWeight(2);
    circle(area.x, area.y, across);
    // drops that fall across the circle, each on its own beat
    for (let i = 0; i < 24; i++) {
      const dx = (((i * 37) % 23) / 22 - 0.5) * 1.6 * area.radius;
      const fall = ((area.age * 3 + i * 29) % 60) / 60;
      const dy = (((i * 17) % 19) / 18 - 0.5) * 1.2 * area.radius + (fall - 0.5) * 30;
      stroke(150, 200, 255, 220 * fade);
      line(area.x + dx, area.y + dy - 6, area.x + dx - 1, area.y + dy);
    }
  } else {
    const fade = Math.min(1, left * 5);
    fill(r, g, b, 45 * fade);
    stroke(r, g, b, 190 * fade);
    strokeWeight(2);
    circle(area.x, area.y, across);
    // shards that turn slowly in the frozen domain, bolts that jump about in the storm
    const storm = area.kind === "storm";
    const turn = storm ? Math.floor(area.age / 6) * 1.7 : area.age * 0.01;
    for (let i = 0; i < 6; i++) {
      const angle = turn + (i / 6) * TWO_PI;
      const reach = area.radius * (storm ? 0.3 + 0.6 * ((i * 5 + Math.floor(area.age / 6)) % 7) / 7 : 0.65);
      drawElementIcon(area.element, area.x + Math.cos(angle) * reach,
        area.y + Math.sin(angle) * reach, 10);
    }
  }
  pop();
}

// An energy orb on its way to the player.
function drawEnergyOrb(orb) {
  const [r, g, b] = getElementColor(orb.element);
  push();
  noStroke();
  fill(r, g, b, 80);
  circle(orb.x, orb.y, 10 + 2 * Math.sin(orb.age * 0.4));
  fill(r, g, b);
  circle(orb.x, orb.y, 6);
  fill(255);
  circle(orb.x, orb.y, 2);
  pop();
}
