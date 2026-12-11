// Draws what room-dressing.js puts in a dungeon room: the floor decoration, barrels and kegs, wall
// torches, traps and shrines. The lighting is in light-view.js.

const SHRINE_COLORS = Object.freeze({
  fury: [255, 90, 60],
  swiftness: [90, 220, 255],
  renewal: [120, 255, 140]
});

// --- Drawn once into the room's picture (room-view.js) ---

// Uneven floor and the area's decoration. Each decal sits where room.decals says, so the picture
// is the same every time it is made again.
function drawFloorDressing(g, room) {
  const ts = room.tileSize;
  g.push();
  g.noStroke();
  for (let row = 0; row < room.rows; row++) {
    for (let col = 0; col < room.cols; col++) {
      const properties = TILE_PROPERTIES[room.getTile(col, row)];
      if (properties.partOfWall || properties.solid || properties.hazard) {
        continue;
      }
      // big soft patches of darker stone, so the floor is not one even tile
      const n = noise(col * 0.22 + room.id * 7.3, row * 0.22);
      if (n > 0.5) {
        g.fill(...room.area.shade, map(n, 0.5, 0.8, 0, 90, true));
        g.rect(col * ts, row * ts, ts, ts);
      }
    }
  }
  for (const decal of room.decals) {
    if (room.getTile(decal.col, decal.row) !== TILE.FLOOR) {
      continue; // a barrel stands on it
    }
    g.push();
    g.translate(decal.col * ts + 4 + decal.dx * 8, decal.row * ts + 4 + decal.dy * 8);
    if (decal.flip) {
      g.scale(-1, 1);
    }
    drawDecal(g, decal.kind);
    g.pop();
  }
  g.pop();
}

// One decal around (0, 0), about 8 pixels across.
function drawDecal(g, kind) {
  g.noStroke();
  if (kind === "moss") {
    g.fill(60, 110, 45, 200);
    g.rect(-3, -1, 4, 3);
    g.rect(0, -3, 3, 3);
    g.fill(85, 140, 60, 200);
    g.rect(-1, 0, 3, 2);
    g.rect(2, 1, 2, 2);
  } else if (kind === "roots") {
    g.stroke(95, 65, 40, 220);
    g.strokeWeight(1);
    g.noFill();
    g.line(-5, -4, -1, 0);
    g.line(-1, 0, 4, 1);
    g.line(-1, 0, 0, 5);
  } else if (kind === "crack") {
    g.stroke(20, 20, 26, 200);
    g.strokeWeight(1);
    g.line(-5, -3, -2, 0);
    g.line(-2, 0, 1, -1);
    g.line(1, -1, 5, 3);
  } else if (kind === "pebbles") {
    g.fill(120, 115, 105);
    g.rect(-3, -2, 2, 2);
    g.rect(1, 0, 2, 2);
    g.rect(-1, 3, 1, 1);
  } else if (kind === "puddle") {
    g.fill(60, 100, 170, 120);
    g.ellipse(0, 0, 12, 6);
    g.fill(170, 210, 255, 110);
    g.rect(-3, -1, 3, 1);
  } else if (kind === "bones") {
    g.fill(215, 210, 190);
    g.rect(-4, 0, 8, 1);
    g.rect(-5, -1, 2, 3);
    g.rect(3, -1, 2, 3);
  } else if (kind === "cobweb") {
    g.stroke(200, 200, 210, 90);
    g.strokeWeight(1);
    g.noFill();
    g.line(-5, -5, 5, 5);
    g.line(-5, 5, 5, -5);
    g.line(0, -6, 0, 6);
    g.circle(0, 0, 6);
  } else if (kind === "scorch") {
    g.fill(15, 10, 10, 130);
    g.ellipse(0, 0, 13, 8);
    g.fill(15, 10, 10, 90);
    g.ellipse(2, 1, 7, 5);
  } else if (kind === "ash") {
    g.fill(150, 140, 135, 160);
    g.rect(-3, -2, 1, 1);
    g.rect(0, 1, 2, 1);
    g.rect(3, -1, 1, 1);
    g.rect(-1, -4, 1, 1);
  }
  // Animated embers are drawn each frame in the floor pass (drawEmbers).
}

// A wooden barrel, or a red powder keg with a black band, filling one tile at (dx, dy).
function drawBarrelTile(g, dx, dy, type) {
  g.push();
  g.noStroke();
  g.fill(0, 0, 0, 80);
  g.ellipse(dx + 8, dy + 14, 13, 4); // shadow
  if (type === TILE.KEG) {
    g.fill(150, 35, 30);
  } else {
    g.fill(125, 80, 45);
  }
  g.rect(dx + 3, dy + 2, 10, 12, 2);
  g.fill(0, 0, 0, 60);
  g.rect(dx + 10, dy + 2, 3, 12); // the shaded side
  if (type === TILE.KEG) {
    g.fill(30, 25, 25);
    g.rect(dx + 3, dy + 7, 10, 2);
    g.fill(255, 210, 90);
    g.rect(dx + 7, dy + 3, 2, 3); // the fuse
  } else {
    g.fill(70, 70, 75);
    g.rect(dx + 3, dy + 4, 10, 1);
    g.rect(dx + 3, dy + 11, 10, 1);
  }
  g.pop();
}

// --- Drawn every frame, in world pixels ---

// The traps, the shrine and the torches of a dressed room.
function drawRoomFeatures(room) {
  if (!room.area && room.traps.length === 0 && !room.shrine) {
    return;
  }
  const ts = room.tileSize;
  const frame = room.hazardFrame || 0;
  push();
  noStroke();
  for (const trap of room.traps) {
    trap.tiles.forEach(({ col, row }, i) => {
      const phase = trapPhase(trap, i, frame);
      drawTrapTile(trap.kind, phase, room.x + col * ts, room.y + row * ts, frame + i * 3);
    });
  }
  if (room.shrine) {
    drawShrine(room.shrine, frameCount);
  }
  if (room.area) {
    for (const torch of room.torches) {
      const flicker = frameCount + torch.col * 13;
      drawTorch(room.x + torch.col * ts, room.y + torch.row * ts, room.area.light, flicker);
    }
  }
  pop();
}

function drawTrapTile(kind, phase, x, y, t) {
  fill(55, 50, 50);
  rect(x + 1, y + 1, 14, 14);
  fill(25, 20, 20);
  for (const [hx, hy] of [[4, 4], [10, 4], [4, 10], [10, 10]]) {
    rect(x + hx, y + hy, 2, 2);
  }
  if (phase === "warn") {
    const pulse = 120 + 100 * sin(t * 0.4);
    if (kind === "fire") {
      fill(255, 120, 40, pulse);
    } else {
      fill(230, 230, 240, pulse);
    }
    for (const [hx, hy] of [[4, 4], [10, 4], [4, 10], [10, 10]]) {
      rect(x + hx, y + hy, 2, 2);
    }
  } else if (phase === "active" && kind === "fire") {
    const lick = noise(t * 0.3, x) * 6;
    fill(255, 110, 30, 220);
    rect(x + 2, y + 3 - lick, 12, 12 + lick);
    fill(255, 210, 80, 230);
    rect(x + 5, y + 7 - lick, 6, 7 + lick);
  } else if (phase === "active") {
    fill(215, 215, 225);
    for (const [hx, hy] of [[4, 4], [10, 4], [4, 10], [10, 10]]) {
      triangle(x + hx - 1, y + hy + 2, x + hx + 3, y + hy + 2, x + hx + 1, y + hy - 4);
    }
  }
}

function drawShrine(shrine, t) {
  const color = SHRINE_COLORS[shrine.kind];
  fill(0, 0, 0, 80);
  ellipse(shrine.x, shrine.y + 6, 16, 5);
  fill(90, 88, 95);
  rect(shrine.x - 6, shrine.y - 2, 12, 8);
  fill(120, 118, 125);
  rect(shrine.x - 7, shrine.y - 3, 14, 2);
  let bob = 0;
  if (!shrine.used) {
    bob = 2 * sin(t * 0.06);
  }
  if (shrine.used) {
    fill(80, 80, 85);
  } else {
    fill(...color);
  }
  const top = shrine.y - 12 + bob;
  quad(shrine.x, top - 5, shrine.x + 4, top, shrine.x, top + 5, shrine.x - 4, top);
}

function drawTorch(x, y, light, t) {
  fill(70, 45, 25);
  rect(x + 7, y + 9, 2, 6);
  rect(x + 5, y + 8, 6, 2);
  const flicker = noise(t * 0.08) * 3;
  fill(...light, 230);
  ellipse(x + 8, y + 6 - flicker / 2, 5, 7 + flicker);
  fill(255, 245, 200);
  ellipse(x + 8, y + 7, 2, 3);
}

// An exploding keg: a flash, then a ring of fire spreading out and fading.
function drawBlast(x, y, t) {
  push();
  noStroke();
  fill(255, 230, 150, 255 * (1 - t * 3));
  circle(x, y, KEG_RADIUS * 1.2 * t + 10);
  noFill();
  stroke(255, 130, 40, 230 * (1 - t));
  strokeWeight(4 * (1 - t) + 1);
  circle(x, y, KEG_RADIUS * 2 * t);
  pop();
}

// The prompt over the shrine when the player can use it.
function drawShrinePrompt(room, player, keyName) {
  const shrine = shrineNear(player, room);
  if (shrine) {
    drawPrompt("[" + keyName + "] " + SHRINES[shrine.kind].label, shrine.x, shrine.y - 20);
  }
}

// Ember decals glow through the darkness.
function drawEmbers(room) {
  if (!settings.particles) {
    return;
  }
  const ts = room.tileSize;
  push();
  noStroke();
  for (const decal of room.decals) {
    if (decal.kind !== "ember" || room.getTile(decal.col, decal.row) !== TILE.FLOOR) {
      continue;
    }
    const x = room.x + decal.col * ts + 4 + decal.dx * 8;
    const y = room.y + decal.row * ts + 4 + decal.dy * 8;
    const glow = noise(frameCount * 0.04 + decal.col, decal.row);
    fill(255, 110 + 90 * glow, 40, 140 + 100 * glow);
    rect(x - 1, y, 2, 2);
    rect(x + 2, y + 2, 1, 1);
    rect(x - 3, y + 3, 1, 1);
  }
  pop();
}

// While a shrine's boost lasts: its name and the seconds left, under the class label (which is
// under the health bar).
function drawShrineBuff(player) {
  if (player.shrineBuff === null) {
    return;
  }
  const kind = SHRINES[player.shrineBuff.kind];
  push();
  noStroke();
  fill(...SHRINE_COLORS[player.shrineBuff.kind]);
  textSize(20);
  textAlign(LEFT, CENTER);
  text(kind.buff + " " + Math.ceil(player.shrineBuff.frames / 60) + "s", 20, 96);
  pop();
}
