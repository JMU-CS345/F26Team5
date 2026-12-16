// A small map in the top-right corner. Drawing only, never changes the model.

const MINIMAP_MAX = 150; // the map is scaled to fit in this many pixels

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

// One room on its own (a Spire chamber, Play Test) is nothing to find the way in: its map would be
// a plain white box.
function drawMinimap(dungeon, currentRoom) {
  const rooms = dungeon.rooms;
  if (rooms.length < 2) return;
  const minCol = Math.min(...rooms.map((r) => r.worldCol));
  const minRow = Math.min(...rooms.map((r) => r.worldRow));
  const width = Math.max(...rooms.map((r) => r.worldCol + r.cols)) - minCol;
  const height = Math.max(...rooms.map((r) => r.worldRow + r.rows)) - minRow;
  const scale = Math.min(2, MINIMAP_MAX / Math.max(width, height)); // pixels per tile
  const left = CANVAS_WIDTH - 20 - width * scale;
  const top = 20;

  push();
  noStroke();
  for (const room of rooms) {
    const x = left + (room.worldCol - minCol) * scale;
    const y = top + (room.worldRow - minRow) * scale;
    fill(...minimapRoomColor(room, currentRoom));
    rect(x, y, room.cols * scale - 1, room.rows * scale - 1);

    // A gold mark on every open door.
    fill(230, 190, 70);
    for (const exit of room.exits) {
      for (const tile of exit.tiles) {
        rect(x + tile.col * scale, y + tile.row * scale, Math.max(scale, 2), Math.max(scale, 2));
      }
    }
  }
  pop();
}