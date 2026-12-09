// Drawing code for the completion screen. The timing and themes are in model/completion.js.

const CROWN_PIXEL = 7; // size of one crown pixel
// The crown, one string per row: G gold, J a jewel in the class colour, . empty.
const CROWN_ROWS = [
  "J.....J.....J",
  "GG...GGG...GG",
  "GGG.GGGGG.GGG",
  "GGGGGGGGGGGGG",
  "GJGGGJGJGGGJG",
  "GGGGGGGGGGGGG"
];
const GOLD = [255, 205, 70];

let completionParticles = [];

// Call when the completion screen starts, so the last run's particles do not carry over.
function resetCompletionParticles() {
  completionParticles = [];
}

function glow(color, blur) {
  drawingContext.shadowBlur = blur;
  drawingContext.shadowColor = `rgba(${color[0]}, ${color[1]}, ${color[2]}, 0.9)`;
}

function noGlow() {
  drawingContext.shadowBlur = 0;
}

function spawnParticle(kind) {
  if (kind === "embers") {
    return { kind, x: random(width), y: height + 10, vx: 0, vy: random(-3.2, -1.2),
      size: random(2, 6), life: 1, fade: random(0.004, 0.009), wobble: random(TWO_PI) };
  }
  if (kind === "snow") {
    return { kind, x: random(width), y: -10, vx: random(-0.4, 0.4), vy: random(0.8, 2.4),
      size: random(3, 8), life: 1, fade: 0.002, wobble: random(TWO_PI), spin: random(-0.05, 0.05) };
  }
  // runes: orbit the title, drifting outward
  return { kind, angle: random(TWO_PI), radius: random(170, 230), speed: random(0.004, 0.01),
    size: random(6, 12), life: 1, fade: random(0.004, 0.007), spin: random(TWO_PI) };
}

function updateAndDrawParticles(theme, centerX, centerY) {
  if (!settings.particles) {
    return;
  }
  // Runes linger, so fewer of them; snow is a little lighter than embers.
  const everyFrames = { embers: 1, snow: 1, runes: 6 }[theme.particles];
  const perFrame = { embers: 3, snow: 2, runes: 1 }[theme.particles];
  if (frameCount % everyFrames === 0) {
    for (let i = 0; i < perFrame; i++) {
      completionParticles.push(spawnParticle(theme.particles));
    }
  }
  const [r, g, b] = theme.color;
  noStroke();
  for (const p of completionParticles) {
    p.life -= p.fade;
    if (p.kind === "embers") {
      p.wobble += 0.08;
      p.x += Math.sin(p.wobble) * 0.8;
      p.y += p.vy;
      glow(theme.color, 14);
      fill(255, lerp(80, 200, p.life), lerp(20, 90, p.life), 255 * p.life);
      circle(p.x, p.y, p.size);
    } else if (p.kind === "snow") {
      p.wobble += 0.03;
      p.x += p.vx + Math.sin(p.wobble) * 0.5;
      p.y += p.vy;
      p.spin += 0.04;
      glow(theme.color, 8);
      fill(220, 240, 255, 230 * p.life);
      push();
      translate(p.x, p.y);
      rotate(p.spin);
      quad(0, -p.size, p.size / 3, 0, 0, p.size, -p.size / 3, 0); // an ice shard
      pop();
    } else {
      p.angle += p.speed;
      p.radius += 0.6;
      p.spin += 0.03;
      const x = centerX + Math.cos(p.angle) * p.radius * 1.8;
      const y = centerY + Math.sin(p.angle) * p.radius;
      glow(theme.color, 16);
      noFill();
      stroke(r, g, b, 170 * p.life);
      strokeWeight(2);
      push();
      translate(x, y);
      rotate(p.spin);
      triangle(0, -p.size, p.size, p.size * 0.7, -p.size, p.size * 0.7); // a rune
      line(0, -p.size, 0, p.size * 0.7);
      pop();
      noStroke();
    }
  }
  noGlow();
  completionParticles = completionParticles.filter(
    (p) => p.life > 0 && (p.y === undefined || (p.y > -40 && p.y < height + 40))
  );
}

// Slowly turning beams of light behind the crown and title.
function drawLightRays(color, frame, x, y) {
  const landed = COMPLETION_TIMING.title + COMPLETION_TIMING.titleSlam;
  const fadeIn = completionProgress(frame, landed, 40);
  noStroke();
  fill(color[0], color[1], color[2], 22 * fadeIn);
  const turn = frame * 0.004;
  for (let i = 0; i < 12; i++) {
    const a = turn + (i * TWO_PI) / 12;
    triangle(x, y, x + Math.cos(a - 0.08) * 900, y + Math.sin(a - 0.08) * 900,
      x + Math.cos(a + 0.08) * 900, y + Math.sin(a + 0.08) * 900);
  }
}

function drawCrown(x, y, jewelColor) {
  const w = CROWN_ROWS[0].length * CROWN_PIXEL;
  noStroke();
  glow(GOLD, 25);
  CROWN_ROWS.forEach((row, ry) => {
    [...row].forEach((cell, cx) => {
      if (cell === ".") {
        return;
      }
      fill(...(cell === "J" ? jewelColor : GOLD));
      rect(x - w / 2 + cx * CROWN_PIXEL, y + ry * CROWN_PIXEL, CROWN_PIXEL, CROWN_PIXEL);
    });
  });
  noGlow();
}

// The whole completion screen, `frame` frames after the run was won.
function drawCompletionScreen(frame, stats, mageClass, gold) {
  const theme = getCompletionTheme(mageClass);
  const color = theme.color;
  const cx = width / 2;
  const titleY = height / 2 - 120;

  // The final room darkens behind everything.
  noStroke();
  fill(5, 5, 15, 225 * completionProgress(frame, 0, 30));
  rect(0, 0, width, height);

  push();
  const shake = completionShake(frame);
  translate(random(-shake, shake), random(-shake, shake));

  if (frame >= COMPLETION_TIMING.title) {
    drawLightRays(color, frame, cx, titleY);
  }
  updateAndDrawParticles(theme, cx, titleY);

  // Crown, falling onto the title.
  if (frame >= COMPLETION_TIMING.crown) {
    drawCrown(cx, titleY - 120 + crownDropOffset(frame), color);
  }

  // Title, slamming in with a glow in the class colour.
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  if (frame >= COMPLETION_TIMING.title) {
    const scale = titleSlamScale(frame);
    const alpha = 255 * completionProgress(frame, COMPLETION_TIMING.title, 6);
    textSize(84 * scale);
    glow(color, 40);
    fill(color[0], color[1], color[2], alpha);
    text(COMPLETION_TITLE, cx, titleY);
    glow(color, 12);
    fill(255, 250, 235, alpha);
    text(COMPLETION_TITLE, cx, titleY);
    noGlow();
  }
  textStyle(NORMAL);

  // The class's line, typed out.
  const typed = typedLine(theme.line, frame);
  if (typed.length > 0) {
    textSize(24);
    fill(235);
    const cursor = typed.length < theme.line.length && frame % 20 < 10 ? "_" : " ";
    text(typed + cursor, cx, titleY + 75);
  }

  // Stats, counting up one after another.
  let best = "none";
  if (stats.bestItem !== null) {
    best = stats.bestItem.name;
  }
  const rows = [
    ["ROOMS CLEARED", countUpValue(stats.roomsCleared, 0, frame)],
    ["ENEMIES SLAIN", countUpValue(stats.kills, 1, frame)],
    ["GOLD", countUpValue(gold, 2, frame)],
    ["BEST ITEM", best]
  ];
  rows.forEach(([label, value], i) => {
    if (!isStatShown(i, frame)) {
      return;
    }
    const y = titleY + 150 + i * 44;
    textSize(22);
    textAlign(LEFT, CENTER);
    fill(170);
    text(label, cx - 220, y);
    textAlign(RIGHT, CENTER);
    textStyle(BOLD);
    glow(color, 10);
    fill(color[0], color[1], color[2]);
    text(String(value), cx + 220, y);
    noGlow();
    textStyle(NORMAL);
  });
  pop();

  // "Press Enter", pulsing, once the intro is done.
  if (isCompletionIntroDone(frame)) {
    textAlign(CENTER, CENTER);
    textSize(22);
    fill(255, 255, 255, 150 + 100 * Math.sin(frame * 0.08));
    text("Press Enter to return to the title", cx, height - 60);
  }

  // White impact flash on top of everything at the start.
  fill(255, 255, 255, 255 * (1 - completionProgress(frame, COMPLETION_TIMING.flash, 25)));
  rect(0, 0, width, height);
}
