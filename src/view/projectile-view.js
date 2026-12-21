// Drawing code for projectiles.
// Reads the model, never changes it.

// How each element's trail moves: sway is how far in pixels it waves from side to side, rise how
// far the oldest bit floats up, spin how fast the pieces turn.
const TRAIL_STYLES = Object.freeze({
  Fire: Object.freeze({ sway: 1.5, rise: 6, spin: 0 }), // flames lick upward
  Ice: Object.freeze({ sway: 0.5, rise: -2, spin: 0.2 }), // shards tumble and settle
  Electric: Object.freeze({ sway: 4, rise: 0, spin: 0.1 }), // a wave
  Water: Object.freeze({ sway: 2, rise: -3, spin: 0 }), // drops falling behind
  Wind: Object.freeze({ sway: 3, rise: 1, spin: 0.3 }), // gusts that curl
  Earth: Object.freeze({ sway: 0.5, rise: -1, spin: 0.15 }) // grit that tumbles down
});

// The particle frame for each element's trail, and the way it points: Fire's tongues trail back
// along the shot, Ice and Electric turn with the trail's spin, and Water's drops fall tip up.
const TRAIL_PARTICLES = Object.freeze({ Fire: "flame", Ice: "shard", Electric: "spark", Water: "drop" });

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
    const kind = TRAIL_PARTICLES[p.element];
    if (kind) {
      const turn = p.element === "Fire" ? Math.atan2(p.vel.y, p.vel.x) + Math.PI
        : p.element === "Water" ? -HALF_PI : p.age * style.spin + i;
      if (drawParticle(kind, i + Math.floor(p.age / 4),
        point.x + side.x, point.y + side.y - (1 - strength) * style.rise, turn,
        size * 2, size * 2, 200 * strength)) {
        return;
      }
    }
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
    drawAbilityWave(p); // ability-view.js
    return;
  }
  if (p.isSpark) {
    drawSpark(p);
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
  if (drawParticle("drop", 0, x, y, Math.atan2(p.vel.y, p.vel.x), size * 1.5, size * 1.5)) {
    return;
  }
  push();
  noStroke();
  fill(...getElementColor("Water"));
  circle(x, y, size);
  fill(220, 240, 255);
  circle(x - size * 0.15, y - size * 0.15, size * 0.35);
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
