// Drawing the World Map screen and the landmarks standing in the overworld. Reads the screen
// (model/world-map-menu.js) and never changes it.

const MAP_PIXEL = 4; // screen pixels per tile on the world map

function drawTextLines(lines, x, y, size, step, align = LEFT, color = PALETTE.white) {
  push();
  noStroke();
  fill(...color);
  textAlign(align, TOP);
  textSize(size);
  lines.forEach((line, i) => text(line, x, y + i * step));
  pop();
}

// The colour of a tile on the map.
function mapTileColor(type) {
  if (type === TILE.WALL) return [24, 44, 34];
  if (type === TILE.INTERIOR_WALL) return [48, 96, 58];
  if (type === TILE.HOUSE || type === TILE.HOUSE_DOOR) return [150, 100, 60];
  if (type === TILE.DUNGEON_ENTRANCE) return [90, 70, 110];
  if (type === TILE.WAYPOINT) return [240, 240, 255];
  return [112, 172, 92];
}

// One pixel per tile, only where the fog is lifted. Redrawn when the area seen changes.
let worldMapGraphic = null;
let worldMapKey = "";

function getWorldMapGraphic(view) {
  const key = view.region + ":" + view.revealed.length;
  if (worldMapGraphic !== null && worldMapKey === key) {
    return worldMapGraphic;
  }
  if (worldMapGraphic === null) {
    worldMapGraphic = createGraphics(100, 100);
    worldMapGraphic.pixelDensity(1);
  }
  const g = worldMapGraphic;
  const template = parseOverworldTemplate(OVERWORLD_TEMPLATES[view.region]);
  const across = fogColumns(view.cols);
  const seen = new Set(view.revealed);
  g.clear();
  g.noStroke();
  for (let row = 0; row < view.rows; row++) {
    for (let col = 0; col < view.cols; col++) {
      if (!seen.has(Math.floor(row / view.chunk) * across + Math.floor(col / view.chunk))) {
        continue;
      }
      g.fill(...mapTileColor(template.grid[row][col]));
      g.rect(col, row, 1, 1);
    }
  }
  worldMapKey = key;
  return g;
}

const MAP_LANDMARK_COLORS = Object.freeze({
  shrine: [120, 230, 255], tower: [255, 230, 90], chest: [255, 160, 30]
});

function drawWorldMapScreen(screen) {
  drawScreenHeading("World Map", 44);
  const view = screen.view;
  const size = view.cols * MAP_PIXEL;
  const left = 70;
  const top = 210;
  push();
  noStroke();
  fill(...PALETTE.night);
  rect(left - 4, top - 4, size + 8, size + 8);
  noSmooth();
  image(getWorldMapGraphic(view), left, top, size, size);
  smooth();
  for (const l of view.landmarks) {
    const x = left + (l.col + 0.5) * MAP_PIXEL;
    const y = top + (l.row + 0.5) * MAP_PIXEL;
    fill(...MAP_LANDMARK_COLORS[l.kind], l.found ? 255 : 130);
    if (l.kind === "tower") {
      triangle(x, y - 6, x - 5, y + 4, x + 5, y + 4);
    } else if (l.kind === "shrine") {
      quad(x, y - 6, x + 5, y, x, y + 6, x - 5, y);
    } else {
      rect(x - 4, y - 4, 8, 8);
    }
  }
  if (view.player !== null) {
    fill(...PALETTE.red);
    stroke(...PALETTE.white);
    strokeWeight(1);
    circle(left + (view.player.col + 0.5) * MAP_PIXEL, top + (view.player.row + 0.5) * MAP_PIXEL, 9);
  }
  pop();
  drawTextLines([
    screen.regionName,
    "Explored: " + view.percent + "%",
    "Landmarks found: " + view.found + " / " + view.total,
    "",
    "Shrine = fast travel point",
    "Tower = lifts the fog",
    "Chests show once opened"
  ], 560, 210, 20, 28, LEFT, PALETTE.parchment);
  drawMenu(screen.menu, 860, 470);
  if (screen.message !== "") {
    drawTextLines([screen.message], 860, 440, 18, 22, CENTER, PALETTE.hurtRed);
  }
  drawScreenHint("Up/Down: choose   Left/Right: region   Enter: confirm   Esc: back");
}

// The landmarks standing in the overworld, in world space: shrines (a glowing stone), towers (a
// tall stone with a lamp) and hidden chests, which only show when the player is close. The prompt
// shows over the one in reach.
function drawLandmarks(run, interactKey) {
  if (!run.inOverworld()) {
    return;
  }
  const state = run.exploration;
  const center = run.player.getCenter();
  const near = run.landmarkAtPlayer();
  const pulse = 0.5 + 0.5 * sin(frameCount * 0.08);
  push();
  noStroke();
  for (const l of getLandmarks(run.stage)) {
    const spot = landmarkSpot(l);
    const x = run.overworld.x + spot.x;
    const y = run.overworld.y + spot.y;
    const found = state.found.includes(l.id);
    if (l.kind === "chest") {
      if (found || Math.hypot(center.x - x, center.y - y) > CHEST_SIGHT_TILES * TILE_SIZE) {
        continue;
      }
      fill(...MAP_LANDMARK_COLORS.chest, 60 + 80 * pulse);
      circle(x, y, 22);
      fill(...PALETTE.woodLight);
      rect(x - 6, y - 4, 12, 9, 2);
      fill(...PALETTE.gold);
      rect(x - 6, y - 1, 12, 2);
      continue;
    }
    const color = MAP_LANDMARK_COLORS[l.kind];
    fill(...color, (found ? 40 : 90) + 60 * pulse);
    circle(x, y, l.kind === "tower" ? 34 : 26);
    fill(...PALETTE.stone);
    if (l.kind === "tower") {
      rect(x - 5, y - 18, 10, 26, 2);
      fill(...color);
      rect(x - 3, y - 22, 6, 6);
    } else {
      rect(x - 5, y - 8, 10, 14, 2);
      fill(...(found ? color : PALETTE.grey));
      quad(x, y - 14, x + 4, y - 9, x, y - 4, x - 4, y - 9);
    }
  }
  pop();
  if (near !== null) {
    const spot = landmarkSpot(near);
    const verb = near.kind === "chest" ? "Open" : near.kind === "tower" ? "Climb" : "Touch";
    drawPrompt("[" + interactKey + "] " + verb + " " + near.name,
      run.overworld.x + spot.x, run.overworld.y + spot.y - 26);
  }
}
