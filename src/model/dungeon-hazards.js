// What happens with the things room-dressing.js puts in a room: barrels and powder kegs that
// break, trap strips that fire on a timer, and shrines that give the player a boost. The run calls
// updateHazards once a frame and breakTilesIn wherever a shot or the sword lands.
// No p5 drawing calls, so Jasmine can test it without a canvas.
// Load after tile-types.js and money.js, and before room-dressing.js and run.js.

// A trap tile warns, then fires, then rests. The tiles of a strip go off one after another, so a
// wave runs along it.
const TRAP_CYCLE = 180; // frames for one round of warn, fire and rest
const TRAP_WARN = 45;
const TRAP_ACTIVE = 36;
const TRAP_WAVE = 6; // frames between one tile of a strip and the next
const TRAP_PLAYER_DAMAGE = 1;
const TRAP_ENEMY_DAMAGE = 2;

const KEG_RADIUS = 40; // pixels from the keg's middle that its blast reaches
const KEG_ENEMY_DAMAGE = 5;
const KEG_PLAYER_DAMAGE = 2;
const KEG_CHAIN_DELAY = 10; // frames before a keg caught in a blast goes off itself
const BARREL_GOLD_CHANCE = 0.3;
const BARREL_GOLD = 10;

const SHRINE_REACH = 22; // pixels from the shrine's middle the player can use it from
const SHRINES = Object.freeze({
  fury: Object.freeze({
    label: "Shrine of Fury", buff: "Fury", frames: 900, damage: 1.5, speed: 1
  }),
  swiftness: Object.freeze({
    label: "Shrine of Swiftness", buff: "Swiftness", frames: 900, damage: 1, speed: 1.35
  }),
  renewal: Object.freeze({ label: "Shrine of Renewal", buff: null, frames: 0, damage: 1, speed: 1 })
});
const SHRINE_KINDS = Object.freeze(Object.keys(SHRINES));

function makeTrap(kind, tiles, offset) {
  return { kind, tiles, offset };
}

// Where tile number index of a trap is in its round at frame: "warn", "active" or "idle".
function trapPhase(trap, index, frame) {
  const t = (((frame + trap.offset - index * TRAP_WAVE) % TRAP_CYCLE) + TRAP_CYCLE) % TRAP_CYCLE;
  if (t < TRAP_WARN) {
    return "warn";
  }
  if (t < TRAP_WARN + TRAP_ACTIVE) {
    return "active";
  }
  return "idle";
}

// Which round a trap tile is on, so an enemy is hurt once per round.
function trapRound(trap, index, frame) {
  return Math.floor((frame + trap.offset - index * TRAP_WAVE) / TRAP_CYCLE);
}

function makeShrine(room, col, row, kind) {
  return {
    kind,
    col,
    row,
    x: room.x + (col + 0.5) * room.tileSize,
    y: room.y + (row + 0.5) * room.tileSize,
    used: false
  };
}

// The room's shrine if the player stands close enough to use it, or null.
function shrineNear(player, room) {
  const shrine = room.shrine;
  if (!shrine || shrine.used) {
    return null;
  }
  const c = player.getCenter();
  if (Math.hypot(c.x - shrine.x, c.y - shrine.y) > SHRINE_REACH) {
    return null;
  }
  return shrine;
}

// Uses the shrine next to the player, if there is one. Returns it, or null.
function useShrine(player, room) {
  const shrine = shrineNear(player, room);
  if (!shrine || player.isDead()) {
    return null;
  }
  shrine.used = true;
  const kind = SHRINES[shrine.kind];
  if (kind.buff === null) {
    player.heal(player.maxHealth);
  } else {
    player.shrineBuff = { kind: shrine.kind, frames: kind.frames };
  }
  return shrine;
}

// Breaks every barrel or keg a box touches (a shot that just hit a wall, or the sword's reach).
function breakTilesIn(run, b) {
  const room = run.room;
  const ts = room.tileSize;
  const firstCol = Math.floor((b.x - room.x) / ts);
  const lastCol = Math.floor((b.x + b.w - 1 - room.x) / ts);
  const firstRow = Math.floor((b.y - room.y) / ts);
  const lastRow = Math.floor((b.y + b.h - 1 - room.y) / ts);
  for (let row = firstRow; row <= lastRow; row++) {
    for (let col = firstCol; col <= lastCol; col++) {
      breakTile(run, col, row);
    }
  }
}

// Breaks one barrel or keg. A barrel can drop a little gold; a keg blows up.
function breakTile(run, col, row, rng = Math.random) {
  const room = run.room;
  const type = room.getTile(col, row);
  if (!TILE_PROPERTIES[type].breakable) {
    return false;
  }
  room.setTile(col, row, TILE.FLOOR);
  const x = room.x + (col + 0.5) * room.tileSize;
  const y = room.y + (row + 0.5) * room.tileSize;
  run.sounds.push("hit");
  if (type === TILE.KEG) {
    explode(run, x, y);
  } else {
    run.effects.add("poof", x, y);
    if (rng() < BARREL_GOLD_CHANCE) {
      room.items.push(...tossMoney(makeChange(BARREL_GOLD), x, y, rng));
    }
  }
  return true;
}

// A keg's blast: hurts every enemy and the player within reach and sets off nearby kegs.
function explode(run, x, y) {
  const room = run.room;
  run.effects.add("blast", x, y);
  run.feel.shake = Math.max(run.feel.shake, 6);
  for (const e of room.enemies) {
    const c = e.getCenter();
    const away = new p5.Vector(c.x - x, c.y - y);
    if (e.isDead() || e.isSpawning() || away.mag() > KEG_RADIUS) {
      continue;
    }
    const before = e.health;
    e.takeDamage(KEG_ENEMY_DAMAGE, null);
    if (away.magSq() > 0) {
      e.applyKnockback(away);
    }
    run.feel.numbers.push({ x: c.x, y: c.y, amount: before - e.health, age: 0 });
  }
  const p = run.player.getCenter();
  const fromBlast = new p5.Vector(p.x - x, p.y - y);
  if (fromBlast.mag() <= KEG_RADIUS && !run.player.isAirborne()) {
    run.player.takeDamage(KEG_PLAYER_DAMAGE, fromBlast);
  }
  room.pendingBlasts = room.pendingBlasts || [];
  const reach = Math.ceil(KEG_RADIUS / room.tileSize);
  const hereCol = Math.floor((x - room.x) / room.tileSize);
  const hereRow = Math.floor((y - room.y) / room.tileSize);
  for (let row = hereRow - reach; row <= hereRow + reach; row++) {
    for (let col = hereCol - reach; col <= hereCol + reach; col++) {
      const waiting = room.pendingBlasts.some((b) => b.col === col && b.row === row);
      if (room.getTile(col, row) === TILE.KEG && !waiting) {
        room.pendingBlasts.push({ col, row, timer: KEG_CHAIN_DELAY });
      }
    }
  }
}

// One frame of the room's hazards: kegs waiting to go off, and the traps.
function updateHazards(run) {
  const room = run.room;
  // A room with no area theme has no hazards of its own, but one built from a template still has
  // its traps and kegs, as the editor's Play Test room does: it has no area (the dungeon gives
  // those), only what was drawn. So go by what is actually in the room.
  const hasKegsGoingOff = (room.pendingBlasts || []).length > 0;
  if (!room.area && room.traps.length === 0 && !hasKegsGoingOff) {
    return;
  }
  room.hazardFrame = (room.hazardFrame || 0) + 1;
  const frame = room.hazardFrame;
  for (const blast of room.pendingBlasts || []) {
    blast.timer--;
  }
  const due = (room.pendingBlasts || []).filter((b) => b.timer <= 0);
  room.pendingBlasts = (room.pendingBlasts || []).filter((b) => b.timer > 0);
  for (const blast of due) {
    breakTile(run, blast.col, blast.row);
  }

  const player = run.player;
  const ts = room.tileSize;
  const onTile = (box, col, row) => box.x < room.x + (col + 1) * ts
    && box.x + box.w > room.x + col * ts
    && box.y < room.y + (row + 1) * ts && box.y + box.h > room.y + row * ts;
  room.traps.forEach((trap, trapIndex) => {
    trap.tiles.forEach(({ col, row }, i) => {
      if (trapPhase(trap, i, frame) !== "active") {
        return;
      }
      if (!player.isDead() && !player.isAirborne() && onTile(player.getBounds(), col, row)) {
        player.takeDamage(TRAP_PLAYER_DAMAGE);
      }
      const round = trapRound(trap, i, frame);
      for (const e of room.enemies) {
        const c = e.getCenter();
        const box = { x: c.x - 2, y: c.y - 2, w: 4, h: 4 }; // its feet, more or less
        if (e.isDead() || e.isSpawning() || e.type.flies
            || (trap.kind === "fire" && e.type.immuneToFireTraps) || !onTile(box, col, row)
            || (e.trapRounds && e.trapRounds[trapIndex] === round)) {
          continue;
        }
        e.trapRounds = e.trapRounds || {}; // the round each strip last hurt it in
        e.trapRounds[trapIndex] = round;
        const before = e.health;
        e.takeDamage(TRAP_ENEMY_DAMAGE, null, null, {hazard: trap.kind});
        run.feel.numbers.push({ x: c.x, y: c.y, amount: before - e.health, age: 0 });
      }
    });
  });
}
