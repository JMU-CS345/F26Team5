// Draws what room-dressing.js puts in a dungeon room: the floor decoration, barrels and kegs, wall
// torches, traps and shrines. The lighting is in light-view.js. The art is on one sheet
// (loadDressingImage in setup(); where each piece sits is in dressing-art.js). A piece whose sheet
// is missing is drawn as a plain flat shape, so a failed load shows up without the game falling over.

// The dressing sheet, loaded once in setup(). Stays null if the file could not be loaded.
let dressingImage = null;

async function loadDressingImage() {
  try {
    dressingImage = await loadImageFile(DRESSING_SHEET);
  } catch (err) {
    console.warn(err.message); // not fatal: flat shapes are drawn instead
  }
}

// One 16x16 cell [column, row] of the sheet onto p5 target `g` (a graphics, or the canvas as
// `window`) at (x, y). Returns false when there is no sheet.
function drawDressingCell(g, cell, x, y) {
  if (!dressingImage) {
    return false;
  }
  g.image(dressingImage, x, y, DRESSING_CELL, DRESSING_CELL,
    cell[0] * DRESSING_CELL, cell[1] * DRESSING_CELL, DRESSING_CELL, DRESSING_CELL);
  return true;
}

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

// One decal around (0, 0), about 8 to 12 pixels across. Embers have a dark bed here and glow in
// drawEmbers.
function drawDecal(g, kind) {
  const rect = dressingDecalRect(kind);
  if (!rect || !dressingImage) {
    return;
  }
  const half = DRESSING_DECAL / 2;
  g.image(dressingImage, -half, -half, rect[2], rect[3], rect[0], rect[1], rect[2], rect[3]);
}

// A wooden barrel, or a red powder keg with a black band, filling one tile at (dx, dy).
function drawBarrelTile(g, dx, dy, type) {
  if (drawDressingCell(g, dressingBarrelCell(type), dx, dy)) {
    return;
  }
  g.push();
  g.noStroke();
  g.fill(type === TILE.KEG ? [150, 35, 30] : [125, 80, 45]);
  g.rect(dx + 3, dy + 2, 10, 12, 2);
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
  const cells = dressingTrapCells(kind, phase, t);
  if (!drawDressingCell(window, cells.base, x, y)) {
    fill(55, 50, 50);
    rect(x + 1, y + 1, 14, 14);
    return;
  }
  if (cells.glow) {
    tint(255, 120 + 100 * sin(t * 0.4)); // the warning pulses
    drawDressingCell(window, cells.glow, x, y);
    noTint();
  }
}

function drawShrine(shrine, t) {
  const bob = shrine.used ? 0 : 2 * sin(t * 0.06);
  const top = shrine.y - 12 + bob;
  fill(0, 0, 0, 80);
  ellipse(shrine.x, shrine.y + 6, 16, 5);
  const pedestal = drawDressingCell(window, DRESSING_PEDESTAL, shrine.x - 8, shrine.y - 9);
  const crystal = drawDressingCell(window, dressingCrystalCell(shrine.kind, shrine.used),
    shrine.x - 8, top - 8);
  if (pedestal && crystal) {
    return;
  }
  // no art: a grey block and a diamond
  fill(90, 88, 95);
  rect(shrine.x - 6, shrine.y - 2, 12, 8);
  fill(...(shrine.used ? [80, 80, 85] : SHRINE_COLORS[shrine.kind]));
  quad(shrine.x, top - 5, shrine.x + 4, top, shrine.x, top + 5, shrine.x - 4, top);
}

function drawTorch(x, y, light, t) {
  if (drawDressingCell(window, dressingTorchCell(light, t), x, y)) {
    return;
  }
  fill(70, 45, 25);
  rect(x + 7, y + 9, 2, 6);
  fill(...light, 230);
  ellipse(x + 8, y + 6, 5, 8);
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

// While a shrine's boost lasts: its name and the seconds left, above the party list on the right.
function drawShrineBuff(player) {
  if (player.shrineBuff === null) {
    return;
  }
  const kind = SHRINES[player.shrineBuff.kind];
  push();
  noStroke();
  fill(...SHRINE_COLORS[player.shrineBuff.kind]);
  textSize(20);
  textAlign(RIGHT, CENTER);
  text(kind.buff + " " + Math.ceil(player.shrineBuff.frames / 60) + "s", HUD.partyList.x + HUD.partyList.w,
    HUD.partyList.y - 18);
  pop();
}
