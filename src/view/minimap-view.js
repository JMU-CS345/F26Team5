// The round minimap at the top left of the HUD (HUD.minimap in model/ui-manager.js), the row of
// round menu icons at the top right, and the area name under the minimap. The top of the file is
// pure (what the map shows, what an icon does) so Jasmine can test it; the drawing never changes
// the model. Load after hud-icons-art.js, image-loader.js and the model files.

const MINIMAP_TILE_PX = 3; // screen pixels of the map for each tile
const MINIMAP_RIM = 8; // the ring's thickness in screen pixels; the map shows inside it

// The color of a room on the map as [r, g, b]. The room you are in is white. A boss room may give
// its template a mapColor, so a boss room that is not the usual one stands out, like the green of
// the Moss Wyrm's. Otherwise the color comes from the room's role.
function minimapRoomColor(room, currentRoom) {
  if (room === currentRoom) return [255, 255, 255];
  if (room.role === "boss") {
    return (room.template && room.template.mapColor) || [200, 60, 60];
  }
  if (room.role === "start") return [80, 180, 90];
  if (room.role === "key") return [170, 110, 200];
  if (room.role === "chest") return [80, 150, 220];
  if (room.isCave) return [140, 110, 80];
  return [110, 110, 140];
}

// "autumn-hollow" reads "Autumn Hollow"; a name that already has capitals is left alone.
function minimapPrettyName(name) {
  if (typeof name !== "string") return "";
  return name.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}

// The name shown under the minimap: the overworld's, else the dungeon's, else the room's own
// (a house, the final arena, a Play Test room), else "".
function minimapAreaName(room, dungeon) {
  if (!room) return "";
  if (room.isOverworld) return room.getDisplayName();
  if (dungeon && typeof dungeon.name === "string" && dungeon.name !== "" && dungeon.rooms.includes(room)) {
    return dungeon.name;
  }
  return minimapPrettyName(room.name);
}

// What the map marks in one room, all as tile positions inside the room (a tile's middle is
// .5): { enemies, npcs, chests, doors, waypoint (or null) }. Dead enemies and opened chests are
// left out. doors are the ways through the wall: doors, the way out, the way on, cave mouths.
function minimapThings(room) {
  const size = room.tileSize || TILE_SIZE;
  const at = (x, y) => ({ col: (x - room.x) / size, row: (y - room.y) / size });
  const middle = (e) => at(e.pos.x + (e.length || 0) / 2, e.pos.y + (e.width || 0) / 2);
  const tileMiddles = (tiles) => tiles.map((t) => ({ col: t.col + 0.5, row: t.row + 0.5 }));
  const doors = [];
  for (const exit of room.exits || []) doors.push(...tileMiddles(exit.tiles));
  for (const door of [room.overworldExit, room.onwardDoor]) if (door) doors.push(...tileMiddles(door.tiles));
  for (const list of [room.entrances, room.domains, room.spires]) {
    for (const entrance of list || []) doors.push(...tileMiddles(entrance.tiles));
  }
  const waypoint = room.template && room.template.waypoint;
  return {
    enemies: (room.enemies || []).filter((e) => !e.isDead()).map(middle),
    npcs: (room.npcs || []).map(middle),
    chests: (room.chests || []).filter((c) => !c.opened).map((c) => at(c.x + c.size / 2, c.y + c.size / 2)),
    doors,
    waypoint: waypoint ? { col: waypoint.col + 0.5, row: waypoint.row + 0.5 } : null
  };
}

// What a click on a menu icon does, given whether the menu is open and on which tab: "open" (the
// menu is shut), "switch" (open on another tab) or "close" (open on this very tab).
function hudIconAction(id, menuOpen, openTab) {
  if (!menuOpen) return "open";
  return openTab === id ? "close" : "switch";
}

// ---------- drawing ----------

// A key stays unset if the sheet could not be loaded: shapes are drawn instead.
const hudIconImages = {};

async function loadHudIconImages() {
  try {
    hudIconImages.sheet = await loadImageFile(HUD_ICON_SHEET);
  } catch (err) {
    console.warn(err.message);
  }
}

const MINIMAP_TILE_COLORS = Object.freeze({
  floor: [52, 52, 72],
  grass: [58, 104, 56],
  wall: [148, 140, 156],
  solid: [120, 96, 80], // a house, an interior wall or a barrel
  pit: [10, 10, 16],
  door: [230, 190, 70]
});

// The color of one tile on the map, or null for the plain floor behind it.
function minimapTileColor(room, type) {
  const props = TILE_PROPERTIES[type];
  if (!props) return null;
  if (type === TILE.PIT) return MINIMAP_TILE_COLORS.pit;
  if (type === TILE.DOOR_OPEN || type === TILE.DOOR_CLOSED || type === TILE.OVERWORLD_EXIT) {
    return MINIMAP_TILE_COLORS.door;
  }
  if (type === TILE.WALL) return MINIMAP_TILE_COLORS.wall;
  if (props.solid) return MINIMAP_TILE_COLORS.solid;
  return null;
}

// Draws the minimap, centred on the player. dungeon may be null (the overworld, a house, a Play
// Test room): then only the room shows. In a dungeon the other rooms show too, as flat blocks in
// the colors of minimapRoomColor.
function drawMinimap(dungeon, room, player) {
  const { cx, cy, r } = HUD.minimap;
  const inner = r - MINIMAP_RIM;
  const S = MINIMAP_TILE_PX;
  const size = room.tileSize || TILE_SIZE;
  const center = player ? player.getCenter() : { x: room.x + room.width / 2, y: room.y + room.height / 2 };
  // the player's place on the map, in tiles, where each room has its own corner (worldCol, worldRow)
  const px = room.worldCol + (center.x - room.x) / size;
  const py = room.worldRow + (center.y - room.y) / size;
  const sx = (col) => cx + (col - px) * S; // a map tile column or row to the screen
  const sy = (row) => cy + (row - py) * S;

  push();
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.arc(cx, cy, inner, 0, Math.PI * 2);
  drawingContext.clip();
  noStroke();
  fill(...PALETTE.panel);
  rect(cx - inner, cy - inner, inner * 2, inner * 2);

  if (dungeon && dungeon.rooms.length > 1) {
    for (const other of dungeon.rooms) {
      if (other === room) continue;
      fill(...minimapRoomColor(other, room), 150);
      rect(sx(other.worldCol), sy(other.worldRow), other.cols * S - 1, other.rows * S - 1);
      fill(...MINIMAP_TILE_COLORS.door);
      for (const exit of other.exits) {
        for (const tile of exit.tiles) {
          rect(sx(other.worldCol + tile.col), sy(other.worldRow + tile.row), S, S);
        }
      }
    }
  }

  // this room's tiles, only those inside the circle
  const floor = room.isOverworld ? MINIMAP_TILE_COLORS.grass : MINIMAP_TILE_COLORS.floor;
  const left = Math.max(0, Math.floor(px - room.worldCol - inner / S));
  const right = Math.min(room.cols - 1, Math.ceil(px - room.worldCol + inner / S));
  const top = Math.max(0, Math.floor(py - room.worldRow - inner / S));
  const bottom = Math.min(room.rows - 1, Math.ceil(py - room.worldRow + inner / S));
  fill(...floor);
  rect(sx(room.worldCol), sy(room.worldRow), room.cols * S, room.rows * S);
  for (let row = top; row <= bottom; row++) {
    for (let col = left; col <= right; col++) {
      const color = minimapTileColor(room, room.getTile(col, row));
      if (color) {
        fill(...color);
        rect(sx(room.worldCol + col), sy(room.worldRow + row), S, S);
      }
    }
  }

  const things = minimapThings(room);
  const dot = (spot, color, d) => {
    fill(...PALETTE.black, 200);
    rect(Math.round(sx(room.worldCol + spot.col) - d / 2 - 1), Math.round(sy(room.worldRow + spot.row) - d / 2 - 1), d + 2, d + 2);
    fill(...color);
    rect(Math.round(sx(room.worldCol + spot.col) - d / 2), Math.round(sy(room.worldRow + spot.row) - d / 2), d, d);
  };
  fill(...MINIMAP_TILE_COLORS.door);
  for (const spot of things.doors) {
    rect(Math.round(sx(room.worldCol + spot.col) - S / 2), Math.round(sy(room.worldRow + spot.row) - S / 2), S, S);
  }
  if (things.waypoint) dot(things.waypoint, PALETTE.sky, 5);
  things.chests.forEach((spot) => dot(spot, PALETTE.gold, 4));
  things.npcs.forEach((spot) => dot(spot, PALETTE.green, 4));
  things.enemies.forEach((spot) => dot(spot, PALETTE.red, 4));
  dot({ col: px - room.worldCol, row: py - room.worldRow }, PALETTE.white, 5); // the player
  drawingContext.restore();

  // the ring over the edge, or a plain one if the sheet is missing
  const ring = HUD_RING_ART;
  if (hudIconImages.sheet) {
    image(hudIconImages.sheet, cx - r, cy - r, 2 * r, 2 * r, ring.x, ring.y, ring.size, ring.size);
  } else {
    noFill();
    stroke(...PALETTE.woodDark);
    strokeWeight(MINIMAP_RIM);
    ellipse(cx, cy, 2 * r - MINIMAP_RIM, 2 * r - MINIMAP_RIM);
  }
  pop();

  // the name under it
  push();
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(13);
  const name = minimapAreaName(room, dungeon);
  fill(...PALETTE.black, 200);
  text(name, cx + 1, cy + r + 9);
  fill(...PALETTE.parchment);
  text(name, cx, cy + r + 8);
  pop();
}

// The row of round menu icons, top right. activeTab is the menu tab that is open (it lights), or
// null while playing. pointer { x, y } lights the icon under the mouse.
function drawMenuIcons(activeTab, pointer = null) {
  push();
  for (const icon of hudTopIcons()) {
    const hover = pointer !== null && isInHudCircle(pointer.x, pointer.y, icon);
    const state = icon.id === activeTab ? "lit" : hover ? "hover" : "normal";
    const piece = hudIconPiece(icon.id, state);
    if (hudIconImages.sheet && piece) {
      image(hudIconImages.sheet, icon.cx - icon.r, icon.cy - icon.r, 2 * icon.r, 2 * icon.r,
        piece.sx, piece.sy, piece.s, piece.s);
    } else {
      stroke(...PALETTE.woodDark);
      strokeWeight(3);
      fill(...(state === "lit" ? PALETTE.gold : PALETTE.panel));
      ellipse(icon.cx, icon.cy, 2 * icon.r - 3, 2 * icon.r - 3);
      noStroke();
      fill(...PALETTE.parchment);
      textAlign(CENTER, CENTER);
      textSize(14);
      text(icon.id.charAt(0).toUpperCase(), icon.cx, icon.cy);
    }
  }
  pop();
}
