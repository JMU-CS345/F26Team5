// True if the entity's box now covers a pit tile it did not cover before. Only matters for an
// entity with avoidsPits. It may stay on a pit tile it already overlaps, so one that ended a shove
// half over a pit edge can still walk off it, but it cannot step further in.
function wouldEnterPit(entity, room, oldBounds) {
  if (!entity.avoidsPits) {
    return false;
  }
  const now = room.pitTilesUnder(entity.getBounds());
  if (now.length === 0) {
    return false;
  }
  const before = room.pitTilesUnder(oldBounds);
  return now.some((tile) => !before.includes(tile));
}

// True for an entity that is drilling underground, which the walls inside a room do not stop.
function isDrillingThroughWalls(entity) {
  return typeof entity.isDrilling === "function" && entity.isDrilling();
}

// The first NPC of the room the entity's box now overlaps but did not overlap at oldBounds, or
// null. Only matters for an entity with blockedByNpcs. An NPC already overlapped (one placed on
// top of the player) is ignored, so the player can always walk out of it.
function findBlockingNpc(entity, room, oldBounds) {
  if (!entity.blockedByNpcs || !room.npcs) {
    return null;
  }
  const bounds = entity.getBounds();
  for (const npc of room.npcs) {
    const npcBounds = npc.getBounds();
    if (rectsOverlap(bounds, npcBounds) && !rectsOverlap(oldBounds, npcBounds)) {
      return npc;
    }
  }
  return null;
}

function keepEnemyInsideRoom(entity, room) {
  if (!entity.typeName) {
    return;
  }
  const inset = room.tileSize;
  const maxX = room.x + room.width - inset - entity.length;
  const maxY = room.y + room.height - inset - entity.width;
  if (maxX >= room.x + inset) {
    entity.pos.x = Math.max(room.x + inset, Math.min(maxX, entity.pos.x));
  }
  if (maxY >= room.y + inset) {
    entity.pos.y = Math.max(room.y + inset, Math.min(maxY, entity.pos.y));
  }
}

function moveWithCollision(entity, dx, dy, room) {
  // A type with passesWalls (the Moss Wyrm) flies through walls and pits and may leave the room.
  if (entity.type && entity.type.passesWalls) {
    entity.pos.x += dx;
    entity.pos.y += dy;
    return;
  }
  const ts = room.tileSize;
  const drilling = isDrillingThroughWalls(entity);

  // X axis
  const startX = entity.pos.x;
  const startBounds = entity.getBounds();
  entity.pos.x += dx;
  if (room.collidesWithWall(entity.getBounds(), drilling)) {
    const b = entity.getBounds();
    if (dx > 0) {
      // Moving right: put the right edge against the left side of the wall tile.
      const col = Math.floor((b.x + b.w - 1 - room.x) / ts);
      entity.pos.x = room.x + col * ts - b.w;
    } else if (dx < 0) {
      // Moving left: put the left edge against the right side of the wall tile.
      const col = Math.floor((b.x - room.x) / ts);
      entity.pos.x = room.x + (col + 1) * ts;
    }
  }

  if (wouldEnterPit(entity, room, startBounds)) {
    entity.pos.x = startX;
  }

  // Stop flush against an NPC, like a wall.
  const npcX = findBlockingNpc(entity, room, startBounds);
  if (npcX) {
    const n = npcX.getBounds();
    entity.pos.x = dx > 0 ? n.x - entity.getBounds().w : n.x + n.w;
  }

  // Y axis
  const startY = entity.pos.y;
  const midBounds = entity.getBounds();
  entity.pos.y += dy;
  if (room.collidesWithWall(entity.getBounds(), drilling)) {
    const b = entity.getBounds();
    if (dy > 0) {
      const row = Math.floor((b.y + b.h - 1 - room.y) / ts);
      entity.pos.y = room.y + row * ts - b.h;
    } else if (dy < 0) {
      const row = Math.floor((b.y - room.y) / ts);
      entity.pos.y = room.y + (row + 1) * ts;
    }
  }
  if (wouldEnterPit(entity, room, midBounds)) {
    entity.pos.y = startY;
  }

  const npcY = findBlockingNpc(entity, room, midBounds);
  if (npcY) {
    const n = npcY.getBounds();
    entity.pos.y = dy > 0 ? n.y - entity.getBounds().h : n.y + n.h;
  }

  keepEnemyInsideRoom(entity, room);
}
