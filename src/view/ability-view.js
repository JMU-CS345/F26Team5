// Drawing code for the party's skills and bursts (model/character-abilities.js), one look for each.
// Everything follows the age of what it draws, so it holds still while the game does.
// Reads the model, never changes it.

// A number from 0 to 1 that depends only on n: scatter that does not flicker from frame to frame.
function scatter(n) {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

// A flame: a pointed tongue from (x, y) toward angle, orange with a yellow heart.
// tick (the age of what it belongs to) makes the tongue flicker through its frames.
function drawFlame(x, y, angle, length, width, alpha, tick = 0) {
  const mid = length / 2;
  if (drawParticle("flame", Math.floor(tick / 4) + Math.floor(x * 0.37 + y * 0.53),
    x + Math.cos(angle) * mid, y + Math.sin(angle) * mid, angle, length, width * 1.3, alpha)) {
    return;
  }
  push();
  translate(x, y);
  rotate(angle);
  noStroke();
  fill(216, 40, 0, alpha);
  triangle(0, -width / 2, length, 0, 0, width / 2);
  fill(252, 116, 0, alpha);
  triangle(0, -width / 3, length * 0.7, 0, 0, width / 3);
  fill(252, 224, 100, alpha);
  triangle(0, -width / 6, length * 0.4, 0, 0, width / 6);
  pop();
}

// A shard of ice from (x, y) toward angle.
function drawShard(x, y, angle, length, width, alpha) {
  const mid = length * 0.375; // the sprite reaches from a quarter of the length behind the point
  if (drawParticle("shard", Math.floor(length + width), x + Math.cos(angle) * mid,
    y + Math.sin(angle) * mid, angle, length * 1.25, width * 1.3, alpha)) {
    return;
  }
  push();
  translate(x, y);
  rotate(angle);
  stroke(255, 255, 255, alpha);
  strokeWeight(1);
  fill(120, 210, 255, alpha * 0.85);
  quad(0, -width / 2, length, 0, 0, width / 2, -length / 4, 0);
  pop();
}

// A jagged line of lightning from one spot to another. seed picks its kinks.
function drawBolt(x1, y1, x2, y2, seed, alpha) {
  // a glow at each end, under the line
  drawParticle("glow", 0, x1, y1, 0, 22, 22, alpha * 0.55);
  drawParticle("glow", 0, x2, y2, 0, 22, 22, alpha * 0.55);
  const steps = 6;
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const kink = i === 0 || i === steps ? 0 : (scatter(seed + i) - 0.5) * 18;
    points.push([x1 + (x2 - x1) * t + kink, y1 + (y2 - y1) * t]);
  }
  push();
  noFill();
  for (const [color, weight] of [[[104, 68, 252], 5], [[248, 216, 0], 2.5], [[255, 255, 255], 1]]) {
    stroke(...color, alpha);
    strokeWeight(weight);
    beginShape();
    for (const [x, y] of points) {
      vertex(x, y);
    }
    endShape();
  }
  pop();
}

// ---------- the four bursts and Pyra's ring, on the floor ----------

// Pyra's skill: a ring of flames that bursts outward.
function drawFlameRing(area) {
  const reach = area.radius * Math.min(1, 0.3 + area.age / 10);
  const alpha = 255 * Math.min(1, 2 * (1 - area.age / area.frames));
  noStroke();
  fill(252, 116, 0, alpha * 0.25);
  circle(area.x, area.y, reach * 2);
  const tongues = 16;
  for (let i = 0; i < tongues; i++) {
    const angle = (i / tongues) * TWO_PI + area.age * 0.05;
    const length = 10 + 8 * scatter(i + Math.floor(area.age / 3) * 31);
    drawFlame(area.x + Math.cos(angle) * (reach - 8), area.y + Math.sin(angle) * (reach - 8),
      angle, length, 11, alpha, area.age);
  }
}

// Pyra's burst on the floor: a mark that closes in while the meteor falls, then a burning crater.
function drawMeteorGround(area) {
  if (area.age < area.delay) {
    const fall = area.age / area.delay;
    noStroke();
    fill(216, 40, 0, 30 + 60 * fall);
    circle(area.x, area.y, area.radius * 2);
    noFill();
    stroke(252, 160, 40, 230);
    strokeWeight(2);
    circle(area.x, area.y, area.radius * 2);
    circle(area.x, area.y, area.radius * 2 * (1 - fall));
    const [near, far] = [area.radius - 10, area.radius + 6];
    for (let i = 0; i < 4; i++) {
      const [dx, dy] = [Math.cos((i / 4) * TWO_PI), Math.sin((i / 4) * TWO_PI)];
      line(area.x + dx * near, area.y + dy * near, area.x + dx * far, area.y + dy * far);
    }
    return;
  }
  const t = (area.age - area.delay) / (area.frames - area.delay);
  const alpha = 255 * (1 - t * t);
  noStroke();
  fill(60, 20, 0, alpha * 0.7);
  ellipse(area.x, area.y, area.radius * 1.7, area.radius * 1.5);
  stroke(252, 116, 0, alpha);
  strokeWeight(3);
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * TWO_PI + scatter(i);
    const mid = area.radius * 0.4;
    const bent = angle + (scatter(i + 9) - 0.5) * 0.7;
    const end = area.radius * (0.65 + 0.3 * scatter(i + 18));
    line(area.x, area.y, area.x + Math.cos(angle) * mid, area.y + Math.sin(angle) * mid);
    line(area.x + Math.cos(angle) * mid, area.y + Math.sin(angle) * mid,
      area.x + Math.cos(bent) * end, area.y + Math.sin(bent) * end);
  }
  noFill();
  stroke(255, 220, 120, alpha);
  strokeWeight(5 * (1 - t) + 1);
  circle(area.x, area.y, area.radius * 2 * (0.4 + 0.8 * Math.min(1, t * 2)));
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * TWO_PI;
    const far = area.radius * (0.35 + 0.55 * scatter(i + 40));
    drawFlame(area.x + Math.cos(angle) * far, area.y + Math.sin(angle) * far, -HALF_PI,
      (14 + 10 * scatter(i + Math.floor(area.age / 3) * 17)) * (1 - t * 0.6), 10, alpha, area.age);
  }
}

// Frost's burst: a great snowflake on the floor, ringed with ice spikes.
function drawFrozenDomain(area) {
  const fade = Math.min(1, (1 - area.age / area.frames) * 5);
  const grow = Math.min(1, area.age / 15);
  const reach = area.radius * grow;
  // brightens on each pulse
  const flash = Math.max(0, 1 - (area.age % area.interval) / 14);
  fill(150, 220, 255, (35 + 50 * flash) * fade);
  stroke(200, 240, 255, 200 * fade);
  strokeWeight(2);
  beginShape();
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * TWO_PI + PI / 6;
    vertex(area.x + Math.cos(angle) * reach, area.y + Math.sin(angle) * reach);
  }
  endShape(CLOSE);
  stroke(255, 255, 255, (150 + 100 * flash) * fade);
  strokeWeight(2);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * TWO_PI + area.age * 0.004;
    const tip = reach * 0.75;
    line(area.x, area.y, area.x + Math.cos(angle) * tip, area.y + Math.sin(angle) * tip);
    for (const part of [0.45, 0.75]) {
      const bx = area.x + Math.cos(angle) * tip * part;
      const by = area.y + Math.sin(angle) * tip * part;
      for (const side of [-0.8, 0.8]) {
        line(bx, by, bx + Math.cos(angle + side) * 14, by + Math.sin(angle + side) * 14);
      }
    }
  }
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * TWO_PI;
    drawShard(area.x + Math.cos(angle) * reach * 0.93, area.y + Math.sin(angle) * reach * 0.93,
      -HALF_PI, (14 + 10 * scatter(i)) * grow, 9, 255 * fade);
  }
}

// Volt's burst on the floor: a charged disk with sparks running round its edge.
function drawStormGround(area) {
  const fade = Math.min(1, (1 - area.age / area.frames) * 5);
  const flash = Math.max(0, 1 - (area.age % area.interval) / 12);
  noStroke();
  fill(40, 20, 90, 110 * fade);
  circle(area.x, area.y, area.radius * 2);
  fill(190, 130, 255, 90 * flash * fade);
  circle(area.x, area.y, area.radius * 2);
  const step = Math.floor(area.age / 5);
  for (let i = 0; i < 8; i++) {
    const from = ((i + scatter(step + i)) / 8) * TWO_PI;
    const to = from + 0.45;
    drawBolt(area.x + Math.cos(from) * area.radius, area.y + Math.sin(from) * area.radius,
      area.x + Math.cos(to) * area.radius, area.y + Math.sin(to) * area.radius,
      step * 13 + i * 7, 200 * fade);
  }
}

// Marin's burst on the floor: a pool, ringed by ripples where the drops land.
function drawRainPool(area) {
  const fade = Math.min(1, (1 - area.age / area.frames) * 5);
  fill(20, 80, 200, 60 * fade);
  stroke(120, 190, 255, 200 * fade);
  strokeWeight(2);
  circle(area.x, area.y, area.radius * 2);
  noFill();
  // the pulse that wets what stands in it
  const wave = (area.age % area.interval) / area.interval;
  stroke(200, 235, 255, 180 * (1 - wave) * fade);
  strokeWeight(3);
  circle(area.x, area.y, area.radius * 2 * wave);
  strokeWeight(1);
  for (let i = 0; i < 14; i++) {
    const beat = area.age + i * 11;
    const t = (beat % 36) / 36;
    const n = i * 7 + Math.floor(beat / 36) * 101;
    const angle = scatter(n) * TWO_PI;
    const far = Math.sqrt(scatter(n + 1)) * area.radius * 0.85;
    stroke(190, 225, 255, 220 * (1 - t) * fade);
    ellipse(area.x + Math.cos(angle) * far, area.y + Math.sin(angle) * far, 4 + 18 * t, 2 + 8 * t);
  }
}

const AREA_PICTURES = Object.freeze({
  ring: drawFlameRing,
  meteor: drawMeteorGround,
  domain: drawFrozenDomain,
  storm: drawStormGround,
  rain: drawRainPool
});

// A skill's or burst's mark on the floor (see AbilityArea), drawn under everyone.
function drawAbilityArea(area) {
  push();
  AREA_PICTURES[area.kind](area);
  pop();
}

// ---------- what comes from above, drawn over everyone and over the dark ----------

function drawFallingMeteor(area) {
  if (area.age >= area.delay) {
    return;
  }
  const fall = area.age / area.delay;
  const x = area.x + 70 * (1 - fall);
  const y = area.y - 160 * (1 - fall);
  const back = Math.atan2(-160, 70); // the way it came from
  for (const turn of [-0.35, 0, 0.35]) {
    drawFlame(x, y, back + turn, turn === 0 ? 56 : 38, 24, 220, area.age);
  }
  stroke(0);
  strokeWeight(1);
  fill(130, 60, 20);
  circle(x, y, 28);
  noStroke();
  fill(252, 116, 0);
  circle(x - 5, y + 5, 12);
  fill(60, 25, 5);
  circle(x + 6, y - 4, 8);
  fill(252, 224, 100);
  circle(x - 6, y + 6, 5);
}

function drawSnowfall(area) {
  const fade = Math.min(1, (1 - area.age / area.frames) * 5);
  noStroke();
  fill(255, 255, 255, 220 * fade);
  for (let i = 0; i < 22; i++) {
    const t = ((area.age + i * 17) % 80) / 80;
    const x = area.x + (scatter(i) - 0.5) * 1.6 * area.radius + 5 * Math.sin(area.age * 0.05 + i);
    const y = area.y + (scatter(i + 50) - 0.5) * 1.2 * area.radius + (t - 0.7) * 40;
    rect(x, y, 3, 3);
  }
}

function drawCloud(x, y, size, color) {
  noStroke();
  fill(...color);
  ellipse(x, y, size, size * 0.5);
  ellipse(x - size * 0.28, y + size * 0.06, size * 0.6, size * 0.38);
  ellipse(x + size * 0.26, y + size * 0.05, size * 0.66, size * 0.4);
  ellipse(x + size * 0.04, y - size * 0.14, size * 0.55, size * 0.42);
}

// Volt's burst from above: a dark cloud, and bolts striking out of it on every pulse.
function drawThunderstorm(area) {
  const fade = Math.min(1, (1 - area.age / area.frames) * 5);
  const since = area.age % area.interval;
  const sky = area.y - area.radius;
  if (since < 14) {
    const pulse = Math.floor(area.age / area.interval);
    for (let i = 0; i < 4; i++) {
      const n = pulse * 41 + i * 5;
      const x = area.x + (scatter(n) - 0.5) * 1.4 * area.radius;
      const y = area.y + (scatter(n + 1) - 0.5) * area.radius;
      const alpha = 255 * (1 - since / 14) * fade;
      drawBolt(area.x + (i - 1.5) * 16, sky, x, y, n + Math.floor(since / 3) * 7, alpha);
      noStroke();
      fill(255, 240, 160, alpha);
      circle(x, y, 9);
    }
  }
  drawCloud(area.x + 4 * Math.sin(area.age * 0.03), sky, 80,
    since < 6 ? [150, 130, 220, 235 * fade] : [70, 50, 120, 210 * fade]);
}

// Marin's burst from above: rain out of a pale cloud.
function drawDownpour(area) {
  const fade = Math.min(1, (1 - area.age / area.frames) * 5);
  const sky = area.y - area.radius;
  stroke(150, 205, 255, 230 * fade);
  strokeWeight(2);
  for (let i = 0; i < 30; i++) {
    const t = ((area.age * 4 + i * 37) % 90) / 90;
    const x = area.x + (scatter(i) - 0.5) * 1.7 * area.radius;
    const floor = area.y + (scatter(i + 60) - 0.5) * 1.2 * area.radius;
    const y = sky + (floor - sky) * t;
    if (!drawParticle("drop", 2, x - 1, y + 4, -HALF_PI, 13, 13, 230 * fade)) {
      line(x, y, x - 2, y + 9);
    }
  }
  drawCloud(area.x - 4 * Math.sin(area.age * 0.03), sky, 84, [185, 205, 235, 225 * fade]);
}

const OVERHEAD_PICTURES = Object.freeze({
  meteor: drawFallingMeteor,
  domain: drawSnowfall,
  storm: drawThunderstorm,
  rain: drawDownpour
});

function drawAbilityOverhead(area) {
  if (OVERHEAD_PICTURES[area.kind]) {
    push();
    OVERHEAD_PICTURES[area.kind](area);
    pop();
  }
}

// ---------- the two waves and the sparks ----------

// Frost's and Marin's skills, as wide as what they hit. Ice is a row of spikes; water is a
// rolling crest with foam on it.
function drawAbilityWave(p) {
  const across = Math.max(p.length, p.width);
  push();
  translate(p.pos.x + p.length / 2, p.pos.y + p.width / 2);
  rotate(Math.atan2(p.vel.y, p.vel.x));
  if (p.element === "Water") {
    drawWaterCrest(p, across);
  } else {
    drawIceSpikes(p, across);
  }
  pop();
}

// Both are drawn pointing along +x.
function drawIceSpikes(p, across) {
  const spikes = 7;
  // smaller shards left behind on the floor
  for (let i = 1; i <= 8; i++) {
    const back = i * 9;
    if (back < p.travelled) {
      const side = (scatter(i + Math.floor(p.travelled / 9)) - 0.5) * across;
      drawShard(-back, side, (scatter(i) - 0.5) * 1.2, 9, 6, 220 - i * 22);
    }
  }
  for (let i = 0; i < spikes; i++) {
    const side = (i / (spikes - 1) - 0.5) * across;
    const middle = 1 - Math.abs(side) / across;
    drawShard(-6 + 8 * middle, side, (side / across) * 0.7, 10 + 14 * middle, 9, 255);
  }
}

function drawWaterCrest(p, across) {
  const half = across / 2;
  noStroke();
  for (const [color, reach] of [[[24, 70, 200, 170], 22], [[60, 140, 255, 210], 15],
    [[150, 215, 255, 230], 8]]) {
    fill(...color);
    beginShape();
    for (let i = -6; i <= 6; i++) {
      const side = (i / 6) * half;
      const ripple = 2 * Math.sin(p.age * 0.6 + i);
      vertex(reach * Math.cos((i / 6) * HALF_PI) - 6 + ripple, side);
    }
    for (let i = 6; i >= -6; i--) {
      vertex(-10 * Math.cos((i / 6) * HALF_PI) - 8, (i / 6) * half);
    }
    endShape(CLOSE);
  }
  fill(255);
  for (let i = -5; i <= 5; i++) {
    const side = (i / 6) * half;
    const foamX = 22 * Math.cos((i / 6) * HALF_PI) - 6 + 2 * Math.sin(p.age * 0.6 + i);
    const foam = 4 + 3 * scatter(i + Math.floor(p.age / 4) * 13);
    if (!drawParticle("foam", 0, foamX, side, 0, foam * 2.2, foam * 2.2)) {
      circle(foamX, side, foam);
    }
  }
  fill(150, 205, 255, 190);
  for (let i = 0; i < 10; i++) {
    const back = 14 + ((p.age * 2 + i * 13) % 40);
    if (back < p.travelled + 14) {
      circle(-back, (scatter(i + 7) - 0.5) * across, 3);
    }
  }
}

// One of Volt's homing sparks: a crackling ball that leaves lightning behind it.
function drawSpark(p) {
  const x = p.pos.x + p.length / 2;
  const y = p.pos.y + p.width / 2;
  const step = Math.floor(p.age / 3);
  push();
  if (settings.particles && p.trail.length > 1) {
    const tail = p.trail[0];
    drawBolt(tail.x, tail.y, x, y, step * 19, 200);
  }
  if (drawParticle("spark", step, x, y, scatter(step) * TWO_PI, 22, 22)) {
    pop();
    return;
  }
  stroke(248, 216, 0);
  strokeWeight(2);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * TWO_PI + scatter(step + i) * 1.2;
    const reach = 7 + 5 * scatter(step * 3 + i);
    line(x, y, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  noStroke();
  fill(120, 80, 252);
  circle(x, y, 9);
  fill(255);
  circle(x, y, 4);
  pop();
}
