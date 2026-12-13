// Stocks a freshly made dungeon with locked chests and the keys that open them. No p5 drawing
// calls, so Jasmine can test it without a canvas. Load after chest.js, locks.js, item-drop.js and
// dungeon-generator.js, and before dungeon-definitions.js (which calls it).
//
// A locked chest lives in a chest room and its key in a key room: rooms drawn for the purpose (a room
// template with role "chest" and a $ in it, or role "key" and a k, see room-templates.js). A
// dungeon definition (dungeon-definitions.js) lists the colors of its locked chests in lockedChests,
// and the generator builds the dungeon with that many chest rooms and that many key rooms. Here the
// colors are dealt out: each chest room gets a locked chest of a color at its $, and each color's key
// is left at the k of a key room, so every chest has a key somewhere else in the dungeon. Rooms hold
// what they are for and nothing else of this kind: a chest room never holds a key and a key room
// never holds a chest.
//
// Where a dungeon has too few chest rooms or key rooms (a room list that has none of one kind, say),
// it makes do: a locked chest goes in a vault, an ordinary room that is set aside for it (its
// lockRole is "vault"), on a free spot, and a key is left in an ordinary key room (lockRole "key")
// in the same way, then in any other room but the boss room and the chest's own. Vault and key
// rooms of that kind are made from the same templates as any ordinary room, enemies, walls and
// pits included, and the rooms are picked with enemies in them where possible. The boss room never
// holds a key (the player leaves the dungeon through it), and neither does a start room unless there
// is no other room to use.

// The tiles around a chest or a key that must be plain floor, so that nothing blocks it.
const LOCK_SPOT_MARGIN = 1;
// How close (in tiles) to an enemy, the player's start, a door or another chest a spot may be.
const LOCK_SPOT_CLEARANCE = 2;

// Every spot in a room where a chest or a key can go, as { col, row } tiles: floor with plain floor
// all round it, and clear of where enemies appear, where the player starts, the doors and any chest.
function findLockSpots(room) {
  const spots = [];
  const keepClear = [];
  const template = room.template;
  if (template) {
    keepClear.push(...template.spawns);
    if (template.player) {
      keepClear.push(template.player);
    }
  }
  for (const chest of room.chests) {
    keepClear.push({
      col: Math.floor((chest.x + chest.size / 2 - room.x) / room.tileSize),
      row: Math.floor((chest.y + chest.size / 2 - room.y) / room.tileSize)
    });
  }
  for (const exit of room.exits) {
    keepClear.push(...exit.tiles);
  }
  if (room.overworldExit) {
    keepClear.push(...room.overworldExit.tiles);
  }
  if (room.onwardDoor) {
    keepClear.push(...room.onwardDoor.tiles);
  }
  for (let row = LOCK_SPOT_MARGIN; row < room.rows - LOCK_SPOT_MARGIN; row++) {
    for (let col = LOCK_SPOT_MARGIN; col < room.cols - LOCK_SPOT_MARGIN; col++) {
      let clear = true;
      for (let dy = -LOCK_SPOT_MARGIN; dy <= LOCK_SPOT_MARGIN && clear; dy++) {
        for (let dx = -LOCK_SPOT_MARGIN; dx <= LOCK_SPOT_MARGIN; dx++) {
          if (room.getTile(col + dx, row + dy) !== TILE.FLOOR) {
            clear = false;
            break;
          }
        }
      }
      if (clear && !keepClear.some((t) => Math.abs(t.col - col) <= LOCK_SPOT_CLEARANCE
          && Math.abs(t.row - row) <= LOCK_SPOT_CLEARANCE)) {
        spots.push({ col, row });
      }
    }
  }
  return spots;
}

// The middle of a tile of a room, in pixels.
function lockSpotCenter(room, spot) {
  return { x: room.x + (spot.col + 0.5) * room.tileSize, y: room.y + (spot.row + 0.5) * room.tileSize };
}

// Does the room have enemies in it, as any ordinary room does? (They appear when the player comes in.)
function hasEnemies(room) {
  return room.template === undefined || room.template.spawns.length > 0;
}

// The rooms of a dungeon that are still ordinary: not a start or boss room, not set aside yet, and
// with no chest of their own (the dead-end rooms have an ordinary one), so a vault or a key room
// holds just what it is for.
function freeRooms(dungeon) {
  return dungeon.rooms.filter((r) => r.role === "normal" && r.lockRole === null && r.chests.length === 0);
}

// One room out of these, picked at random, that has space for a chest or a key: one with enemies if
// there is one. Null when none has.
function pickRoomWithSpace(rooms, rng) {
  for (const group of [rooms.filter(hasEnemies), rooms]) {
    const room = shuffled(group, rng).find((r) => findLockSpots(r).length > 0);
    if (room !== undefined) {
      return room;
    }
  }
  return null;
}

// Sets aside the chest rooms as vaults and the key rooms as key rooms, and any ordinary room that
// already holds a locked chest or a key, so stocking a dungeon twice changes nothing.
function markLockRooms(dungeon) {
  for (const room of dungeon.rooms) {
    if (room.role === "chest") {
      room.lockRole = "vault";
    } else if (room.role === "key") {
      room.lockRole = "key";
    } else if (room.role === "normal" && room.lockRole === null) {
      if (room.chests.some((c) => c.lockColor !== null)) {
        room.lockRole = "vault";
      } else if (room.items.some((drop) => drop.item instanceof Key)) {
        room.lockRole = "key";
      }
    }
  }
}

// Puts a locked chest of this color at the $ of a chest room. Returns the chest, or null for a room
// with no $ (a template that is not a chest room).
function addChestAtSpot(room, color) {
  const spot = room.template && room.template.chestSpot;
  if (!spot) {
    return null;
  }
  const center = lockSpotCenter(room, spot);
  const chest = new Chest(center.x - CHEST_SIZE / 2, center.y - CHEST_SIZE / 2, color);
  room.chests.push(chest);
  return chest;
}

// Leaves a key of this color lying at the k of a key room. Returns the drop, or null for a room with
// no k.
function addKeyAtSpot(room, color) {
  const spot = room.template && room.template.keySpot;
  if (!spot) {
    return null;
  }
  const center = lockSpotCenter(room, spot);
  const drop = new ItemDrop(center.x - ITEM_DROP_SIZE / 2, center.y - ITEM_DROP_SIZE / 2, createKey(color));
  room.items.push(drop);
  return drop;
}

// The chest rooms that have no locked chest yet, in a random order.
function emptyChestRooms(dungeon, rng) {
  return shuffled(dungeon.rooms.filter((r) => r.role === "chest" && r.template && r.template.chestSpot
    && !r.chests.some((c) => c.isLocked())), rng);
}

// The key rooms that have no key yet, in a random order.
function emptyKeyRooms(dungeon, rng) {
  return shuffled(dungeon.rooms.filter((r) => r.role === "key" && r.template && r.template.keySpot
    && !r.items.some((drop) => drop.item instanceof Key)), rng);
}

// Deals the colors out to the chest rooms, one locked chest each, at random. A color the dungeon has
// a locked chest of already is left alone. Returns the chests added and the colors that found no
// chest room (the dungeon has fewer than it needs).
function addRoomChests(dungeon, colors, rng) {
  const have = {};
  for (const room of dungeon.rooms) {
    for (const chest of room.chests) {
      if (chest.isLocked()) {
        have[chest.lockColor] = (have[chest.lockColor] || 0) + 1;
      }
    }
  }
  const rooms = emptyChestRooms(dungeon, rng);
  const added = [];
  const unplaced = [];
  for (const color of colors) {
    if (have[color] > 0) {
      have[color]--;
      continue;
    }
    const room = rooms.shift();
    if (room === undefined) {
      unplaced.push(color);
    } else {
      added.push(addChestAtSpot(room, color));
    }
  }
  return { added, unplaced };
}

// Puts a locked chest of each of these colors in a vault of its own: an ordinary room that is still
// free, set aside for it. Where there are not enough free rooms with space, it goes in a vault that
// is there already. Returns the chests added (fewer than asked for only when no room has space).
function addLockedChests(dungeon, colors, rng) {
  const added = [];
  for (const color of colors) {
    const vaults = dungeon.rooms.filter((r) => r.lockRole === "vault");
    const room = pickRoomWithSpace(freeRooms(dungeon), rng) || pickRoomWithSpace(vaults, rng);
    if (room === null) {
      continue;
    }
    const center = lockSpotCenter(room, pick(findLockSpots(room), rng));
    const chest = new Chest(center.x - CHEST_SIZE / 2, center.y - CHEST_SIZE / 2, color);
    room.chests.push(chest);
    room.lockRole = "vault";
    added.push(chest);
  }
  return added;
}

// Leaves a key on the floor for every locked chest in the dungeon that is still shut: of its color,
// at the k of a key room that has no key yet. Where there are not enough of those, in a key room of
// its own made from an ordinary room that is still free, then in a key room that is there already,
// then in any other room but the boss room and the chest's own. A chest that already has a key lying somewhere in the dungeon is left alone, so doing
// this twice adds nothing the second time. Returns the key drops added.
function placeKeys(dungeon, rng) {
  const drops = [];
  const lying = {}; // color -> keys already lying in the dungeon that no chest has claimed yet
  for (const room of dungeon.rooms) {
    for (const drop of room.items) {
      if (drop.item instanceof Key) {
        lying[drop.item.color] = (lying[drop.item.color] || 0) + 1;
      }
    }
  }
  for (const chestRoom of dungeon.rooms) {
    for (const chest of chestRoom.chests) {
      if (!chest.isLocked()) {
        continue;
      }
      if (lying[chest.lockColor] > 0) {
        lying[chest.lockColor]--;
        continue;
      }
      const keyRoom = emptyKeyRooms(dungeon, rng)[0];
      if (keyRoom !== undefined) {
        drops.push(addKeyAtSpot(keyRoom, chest.lockColor));
        continue;
      }
      const usable = dungeon.rooms.filter((r) => r.role !== "boss");
      const others = usable.filter((r) => r !== chestRoom && r.lockRole !== "vault");
      const keyRooms = dungeon.rooms.filter((r) => r.lockRole === "key");
      // The best choice first: a free ordinary room (its enemies guard the key), then a key room
      // that has one already, then any other room, then anywhere at all.
      for (const group of [freeRooms(dungeon), keyRooms, others, usable]) {
        const room = pickRoomWithSpace(group, rng);
        if (room === null) {
          continue;
        }
        const center = lockSpotCenter(room, pick(findLockSpots(room), rng));
        const drop = new ItemDrop(center.x - ITEM_DROP_SIZE / 2, center.y - ITEM_DROP_SIZE / 2,
          createKey(chest.lockColor));
        room.items.push(drop);
        drops.push(drop);
        if (room.role === "normal" && room.lockRole === null) {
          room.lockRole = "key";
        }
        break;
      }
    }
  }
  return drops;
}

// Does all of it: marks the rooms that are set aside already, deals the definition's colors out to
// the chest rooms (the ones that find none get a vault), then a key for every locked chest in the
// dungeon, in the key rooms. The same seed (the dungeon's own, unless one is
// given) always stocks it the same way, without changing the layout the generator made.
function stockDungeonLocks(dungeon, colors = [], seed = dungeon.seed) {
  const rng = createRng((seed ^ 0x6b657973) >>> 0); // 0x6b657973 spells "keys"
  markLockRooms(dungeon);
  const { unplaced } = addRoomChests(dungeon, colors, rng);
  addLockedChests(dungeon, unplaced, rng);
  placeKeys(dungeon, rng);
  return dungeon;
}
