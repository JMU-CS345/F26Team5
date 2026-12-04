// Stocks a freshly made dungeon with locked chests and the keys that open them. No p5 drawing
// calls, so Jasmine can test it without a canvas. Load after chest.js, locks.js, item-drop.js and
// dungeon-generator.js, and before dungeon-definitions.js (which calls it).
//
// Every locked chest and every key has a room of its own. A dungeon definition
// (dungeon-definitions.js) lists the colors of the locked chests it gets in lockedChests: each one
// goes in a vault, an ordinary room set aside for it (room.lockRole is "vault"), and so does any
// locked chest drawn into a room template with 1, 2 or 3. Then every locked chest gets a key of its
// color, left lying on the floor of a key room, a different ordinary room set aside for it
// (room.lockRole is "key"). Vault and key rooms are made from the same templates as any ordinary
// room, enemies, walls and pits included, and the rooms are picked with enemies in them where
// possible. Nothing else goes in them: a vault never holds a key, a key room never holds a chest,
// a room that has an ordinary chest is never made one, and no other room holds a locked chest or a
// key. The boss room never holds a key (the player leaves the dungeon
// through it), and neither does a start room unless there is no other room to use.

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

// Sets aside the rooms that already hold a locked chest (drawn into their template) as vaults, and
// the ones that already hold a key as key rooms, so stocking a dungeon twice changes nothing.
function markLockRooms(dungeon) {
  for (const room of dungeon.rooms) {
    if (room.role !== "normal" || room.lockRole !== null) {
      continue;
    }
    if (room.chests.some((c) => c.lockColor !== null)) {
      room.lockRole = "vault";
    } else if (room.items.some((drop) => drop.item instanceof Key)) {
      room.lockRole = "key";
    }
  }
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
// in a key room of its own, an ordinary room that is still free. Where there are not enough of those,
// it goes in a key room that is there already, then in any other room but the boss room and the
// chest's own. A chest that already has a key lying somewhere in the dungeon is left alone, so doing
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

// Does all of it: marks the rooms that are set aside already, adds the definition's locked chests,
// then a key for every locked chest in the dungeon. The same seed (the dungeon's own, unless one is
// given) always stocks it the same way, without changing the layout the generator made.
function stockDungeonLocks(dungeon, colors = [], seed = dungeon.seed) {
  const rng = createRng((seed ^ 0x6b657973) >>> 0); // 0x6b657973 spells "keys"
  markLockRooms(dungeon);
  addLockedChests(dungeon, colors, rng);
  placeKeys(dungeon, rng);
  return dungeon;
}
