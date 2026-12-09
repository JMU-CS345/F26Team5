// The Prism Warden's beam: a straight, telegraphed line of light, and the way the room's pillars
// open its shell. The aim is locked when the windup starts, so the line is a fair warning. When
// the windup ends the beam fires for attack.active frames, stopping at the first solid tile. A
// beam that stops on a pillar (an interior wall) shatters that tile and cracks the Warden's shell
// open for attack.expose frames (see getShellFactor in enemy.js). A beam that stops on a wall
// does nothing, and one that reaches the player hurts them once. At a phase change the shattered
// pillars grow back (attack.regrow, 0 to 1, is the fraction that does).
// Fields of the attack: cooldown, damage, windup, active, expose (frames), recover (frames),
// beams (angles in degrees from the aim, one beam each) and width (pixels, default 10).
// No p5 drawing calls, so Jasmine can test it. Load before enemy-behaviors.js, which lists it in
// ENEMY_ATTACKS, and after tile-types.js.

const BEAM_STEP = 4; // pixels between the points a beam is checked at, so no wall is stepped over
const BEAM_RANGE = 640; // pixels, longer than any room is wide
const BEAM_WIDTH = 10;

// Follows a line from (x, y) at an angle in radians until it meets a solid tile or runs out of
// range. Returns { x, y, hit, col, row }: where the light ends, the type of tile that stopped it
// (null if none did) and that tile's place in the room's grid.
function traceBeam(room, x, y, angle, range = BEAM_RANGE) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let endX = x;
  let endY = y;
  for (let d = BEAM_STEP; d <= range; d += BEAM_STEP) {
    const px = x + dx * d;
    const py = y + dy * d;
    if (room.isWallAt(px, py)) {
      const col = Math.floor((px - room.x) / room.tileSize);
      const row = Math.floor((py - room.y) / room.tileSize);
      return { x: endX, y: endY, hit: room.getTile(col, row), col, row };
    }
    endX = px;
    endY = py;
  }
  return { x: endX, y: endY, hit: null, col: -1, row: -1 };
}

// True when a beam from (beam.x0, beam.y0) to (beam.x, beam.y) touches the box.
function beamTouchesRect(beam, box, width = BEAM_WIDTH) {
  const half = width / 2;
  const grown = { x: box.x - half, y: box.y - half, w: box.w + width, h: box.h + width };
  const length = Math.hypot(beam.x - beam.x0, beam.y - beam.y0);
  const steps = Math.max(1, Math.ceil(length / BEAM_STEP));
  for (let i = 0; i <= steps; i++) {
    const px = beam.x0 + ((beam.x - beam.x0) * i) / steps;
    const py = beam.y0 + ((beam.y - beam.y0) * i) / steps;
    if (px >= grown.x && px <= grown.x + grown.w && py >= grown.y && py <= grown.y + grown.h) {
      return true;
    }
  }
  return false;
}

// What the Warden remembers about its fight, made the first time its attack runs.
function wardenOf(enemy, room) {
  if (!enemy.warden) {
    enemy.warden = {
      exposeTimer: 0, // frames left with the shell open
      beams: [], // the lines being shown or fired: { x0, y0, x, y, hit, col, row }
      aim: 0, // radians, locked when the windup starts
      room, // for the view, which draws the pillars that are still standing
      pillars: findPillars(room), // every pillar tile the room started with, to grow back
      phase: enemy.getPhase(),
      fired: false // true once this beam has been fired and its pillars checked
    };
  }
  return enemy.warden;
}

function findPillars(room) {
  const tiles = [];
  for (let row = 0; row < room.tileGrid.length; row++) {
    for (let col = 0; col < room.tileGrid[row].length; col++) {
      if (room.getTile(col, row) === TILE.INTERIOR_WALL) {
        tiles.push({ col, row, x: room.x + col * room.tileSize, y: room.y + row * room.tileSize });
      }
    }
  }
  return tiles;
}

// The lines for the locked aim, one per angle in attack.beams.
function castBeams(enemy, attack, room, aim) {
  const from = enemy.getCenter();
  return attack.beams.map((degrees) => {
    const end = traceBeam(room, from.x, from.y, aim + (degrees * Math.PI) / 180);
    return { x0: from.x, y0: from.y, ...end };
  });
}

// Puts back the fraction of the lost pillars the attack says, spread evenly, on free tiles.
function regrowPillars(enemy, warden, room, player, attack) {
  let fraction = 1;
  if (attack.regrow !== undefined) {
    fraction = attack.regrow;
  }
  const blockers = [player.getBounds(), enemy.getBounds()];
  warden.pillars.forEach((tile, i) => {
    if (Math.floor((i + 1) * fraction) <= Math.floor(i * fraction)) {
      return;
    }
    const box = { x: room.x + tile.col * room.tileSize, y: room.y + tile.row * room.tileSize,
      w: room.tileSize, h: room.tileSize };
    const free = !blockers.some((b) => rectsOverlap(box, b));
    if (room.getTile(tile.col, tile.row) === TILE.FLOOR && free) {
      room.setTile(tile.col, tile.row, TILE.INTERIOR_WALL);
    }
  });
}

const BEAM_ATTACK = {
  run: function (enemy, player, room) {
    if (!room) {
      return []; // it needs the room's tiles to trace a beam
    }
    const attack = enemy.getAttack();
    const warden = wardenOf(enemy, room);
    warden.exposeTimer = Math.max(0, warden.exposeTimer - 1);
    const phase = enemy.getPhase();
    if (phase !== warden.phase) {
      warden.phase = phase;
      regrowPillars(enemy, warden, room, player, attack);
    }
    if (enemy.state !== "windup" && enemy.state !== "attack") {
      warden.beams = []; // a stun or a phase change dropped the beam
    }
    if (stillRecovering(enemy)) {
      return [];
    }
    if (enemy.state === "windup") {
      warden.beams = castBeams(enemy, attack, room, warden.aim); // the warning line
      if (enemy.stateTimer > 0) {
        return [];
      }
      enemy.setState("attack", attack.active);
      enemy.swingHit = false;
      warden.fired = false;
    }
    if (enemy.state === "attack") {
      if (!warden.fired) {
        warden.fired = true;
        fireBeams(enemy, warden, attack, room);
      }
      const reached = warden.beams.some((b) => beamTouchesRect(b, player.getBounds(), attack.width));
      if (!enemy.swingHit && reached) {
        enemy.swingHit = true; // one hit per beam
        player.takeDamage(attack.damage, enemy.directionTo(player));
      }
      if (enemy.stateTimer === 0) {
        warden.beams = [];
        finishAttack(enemy, attack);
      }
      return [];
    }
    if (enemy.attackTimer > 0 || !enemy.isAware(player, room)) {
      return []; // it knows where you are even behind a pillar
    }
    const toPlayer = enemy.directionTo(player);
    warden.aim = Math.atan2(toPlayer.y, toPlayer.x);
    enemy.faceDirection(toPlayer.x, toPlayer.y);
    enemy.attackTimer = attack.cooldown;
    enemy.setState("windup", attack.windup);
    warden.beams = castBeams(enemy, attack, room, warden.aim);
    return [];
  },

  // A stun or a hit while winding up drops the beam. The Warden waits half a cooldown.
  interrupt: function (enemy, attack) {
    enemy.setState("idle", 0);
    if (enemy.warden) {
      enemy.warden.beams = [];
    }
    enemy.attackTimer = Math.max(enemy.attackTimer, Math.ceil(attack.cooldown / 2));
  }
};

// Freezes the lines at the moment of firing, then shatters each pillar a beam stopped on and opens
// the shell. The lines are kept as they were, so the shattered pillar still stops this beam.
function fireBeams(enemy, warden, attack, room) {
  warden.beams = castBeams(enemy, attack, room, warden.aim);
  const struck = warden.beams.filter((b) => b.hit === TILE.INTERIOR_WALL);
  for (const beam of struck) {
    room.setTile(beam.col, beam.row, TILE.FLOOR);
  }
  if (struck.length > 0) {
    warden.exposeTimer = attack.expose;
  }
}
