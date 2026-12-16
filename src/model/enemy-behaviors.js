// Movement and attack behaviors, looked up by name from enemy-types.js.
// Model code: no p5 drawing calls. To add a behavior, add one entry here and name it in a type's
// row. A behavior uses only the enemy, player and room it is given.

// A move runs once per frame while the enemy is alive and not frozen by a hit. It is an object:
//   run(enemy, player, room)  the behavior itself
//   direct      true for a move that goes straight at the player and ignores walls and sight: a
//               wall just stops the step. Every other move walks whole tiles around walls. Walkers
//               notice the player anywhere in detection range, but shooting and sight speed need
//               a clear line of sight.
//   dashState   the state it is in while it dashes. Enemies are not pushed apart then, so a
//               dash keeps its line.
//   stationary  true for a move that never moves (turrets), so the enemy is never pushed apart
//   roams       true for a move that ambles about or walks a route and never goes after the player
//   interrupt(enemy)  what a hit, or running into the player, does to it
// Anything a behavior must remember from one frame to the next goes in enemy.memory, which is
// emptied whenever the enemy's move state is reset. Do not add fields to Enemy for it.
const ENEMY_SPIN_DECELERATION_FRAMES = 60;
const ENEMY_STOMP_STEP_SPEED_MULTIPLIER = 3;

const ENEMY_MOVES = Object.freeze({
  // Ballrog: stalks, winds up, charges off the walls and then stands dizzy (see ballrogStep). A hit
  // to the back launches him at any point; he then bounces until a spike hit slows him to a stop.
  spin: {
    direct: true,
    roams: true, // it never goes after the player
    spinWhileWaking: true,
    run: function (enemy, player, room) {
      if (!player || enemy.isWaking() || enemy.spinVelocity) {
        spinStep(enemy, room, enemy.isWaking());
        if (enemy.spinVelocity) {
          enemy.memory.ballrog = { mode: "dizzy", timer: BALLROG.dizzyFrames };
        }
        return;
      }
      ballrogStep(enemy, player, room);
    }
  },

  // Stands still, for turrets.
  none: {
    stationary: true,
    run: function (enemy, player, room) {}
  },

  // Follows the tiles to the player in straight lines, around walls, once the player is in range.
  chase: {
    run: function (enemy, player, room) {
      enemy.moveAlongTiles(player, room);
    }
  },

  // Takes one short step on each planted-foot frame, then rests between stomps.
  stomp: {
    run: function (enemy, player, room) {
      const period = enemy.type.stompFrames + enemy.type.stompRest;
      const phase = (enemy.age - 1) % period;
      if (phase >= enemy.type.stompFrames * 3 / 4 && phase < enemy.type.stompFrames) {
        enemy.moveAlongTiles(player, room, enemy.getSpeed() * ENEMY_STOMP_STEP_SPEED_MULTIPLIER);
      }
    }
  },

  // Guardener: moves in short, readable steps and rests between steps.
  guardener: {
    run: function (enemy, player, room) {
      if (enemy.state === "windup" || enemy.state === "recover") {
        return;
      }
      const period = enemy.type.guardenerStepFrames + enemy.type.guardenerRestFrames;
      if ((enemy.age - 1) % period < enemy.type.guardenerStepFrames) {
        enemy.moveAlongTiles(player, room);
      }
    }
  },

  // Ambles along a straight line in a random direction until the player is noticed, then follows
  // the tiles to them. Seeing the player starts a charge: it speeds up (by type.sightAccel a frame)
  // to type.sightSpeed and holds that speed all the way to the spot where it last saw them, even if
  // they step away or out of sight, and only then goes back to ambling.
  // With type.vision "line" it only notices the player along the row or column it faces.
  wanderChase: {
    run: function (enemy, player, room) {
      const charge = chargeMemory(enemy);
      if (enemy.getTarget(player, room)) {
        enemy.setState("run", 0); // the art runs while it hunts
        if (enemy.canSee(player, room)) {
          charge.active = true; // a sighting starts (or keeps up) a charge
        }
        enemy.moveAlongTiles(player, room, charge.active ? chargeSpeed(enemy, charge) : undefined);
        return;
      }
      charge.active = false; // it got there, or lost the trail
      charge.speed = 0;
      enemy.setState("idle", 0);
      wanderStep(enemy, room, enemy.type.wanderSpeed * enemy.statuses.getSpeedFactor());
    }
  },

  // Ambles along a straight line in a random direction at its speed, and turns when it meets a
  // wall. It never goes after the player. Its attack does the rest. It stands still while it
  // attacks.
  wander: {
    roams: true,
    run: function (enemy, player, room) {
      if (enemy.state === "windup" || enemy.state === "attack" || enemy.state === "recover") {
        return;
      }
      wanderStep(enemy, room, enemy.getSpeed());
    }
  },

  // Walks its patrol: the enemy's own route (patrolPath, which a room template can give it), or
  // else type.patrol. A route is a loop of tile offsets from where it spawned. It follows the
  // tiles, faces the way it walks, and ignores the player. A stop it cannot reach is skipped, so
  // it never gets stuck on one. type.patrol "follow" has no route: it walks with the wall, a pit
  // or an obstacle on its right hand (see followWallsStep).
  patrol: {
    roams: true,
    run: function (enemy, player, room) {
      const path = enemy.patrolPath || enemy.type.patrol;
      if (path === "follow") {
        followWallsStep(enemy, room);
      } else {
        patrolStep(enemy, room);
      }
    }
  },

  // Follows the tiles toward the player until keepRange away and backs off along a straight line
  // when closer. For shooters. (Standing still for a shot is handled by Enemy.update.)
  keepDistance: {
    run: function (enemy, player, room) {
      const target = enemy.getTarget(player, room);
      if (!target) {
        return;
      }
      const distance = target.dist(enemy.getCenter());
      const keepRange = enemy.type.keepRange;
      const inSight = enemy.canSee(player, room);
      if (distance > keepRange + ENEMY_KEEP_SLACK || (!inSight && distance >= 2)) {
        enemy.walkTileRoute(target, room); // out of sight, close in on the last known spot
      } else if (inSight && distance < keepRange - ENEMY_KEEP_SLACK) {
        backAway(enemy, target, room);
      }
    }
  },

  // Zigzags toward the player. enemy.age counts frames, so the wobble is repeatable.
  // A fuse starts when it first spots the player: full speed, then slowing, then still, then
  // detonation. Stuns and shoves hold the fuse where it is.
  fuse: {
    run: function (enemy, player, room) {
      const target = enemy.getTarget(player, room);
      if (!target && enemy.fuse === 0) {
        return;
      }
      const { chaseFrames, slowFrames, stopFrames } = enemy.type;
      enemy.fuse++;
      if (enemy.fuse >= chaseFrames + slowFrames + stopFrames) {
        enemy.selfDestructed = true;
        enemy.loseHealth(enemy.health);
        return;
      }
      const pace = Math.min(1, Math.max(0, (chaseFrames + slowFrames - enemy.fuse) / slowFrames));
      if (!target || pace === 0) {
        return;
      }
      const step = target.sub(enemy.getCenter()).setMag(enemy.getSpeed() * pace);
      step.rotate(Math.sin(enemy.age / ENEMY_WOBBLE_TIME) * ENEMY_WOBBLE_ANGLE);
      moveWithCollision(enemy, step.x, step.y, room);
    }
  },

  erratic: {
    run: function (enemy, player, room) {
      const target = enemy.getTarget(player, room);
      if (!target) {
        return;
      }
      const step = target.sub(enemy.getCenter()).setMag(enemy.getSpeed());
      step.rotate(Math.sin(enemy.age / ENEMY_WOBBLE_TIME) * ENEMY_WOBBLE_ANGLE);
      moveWithCollision(enemy, step.x, step.y, room);
    }
  },

  // The Moss Wyrm, like the Skull Cavern serpent: it flies through walls and off the edge of the
  // map. It steers toward the player with a limited turn rate (so it swings wide and overshoots),
  // then every so often locks onto the player's spot and sweeps straight across the room and out
  // the far side, and has to curve back around. It always knows where the player is.
  // type.serpentTurn is radians turned per frame, serpentChase and serpentPass the frames of each
  // half of the cycle, serpentBoost how much faster a pass is. A phase may override the frames.
  serpent: {
    direct: true,
    run: function (enemy, player, room) {
      if (!player) {
        return;
      }
      const type = enemy.type;
      const phase = enemy.getPhase() || {};
      const toPlayer = enemy.directionTo(player);
      const aim = Math.atan2(toPlayer.y, toPlayer.x); // radians, whatever angle mode p5 is in
      const mem = enemy.memory.serpent || (enemy.memory.serpent = {
        heading: aim, passing: false, timer: type.serpentChase
      });
      mem.timer--;
      if (mem.timer <= 0) {
        mem.passing = !mem.passing;
        mem.timer = mem.passing ? (phase.serpentPass || type.serpentPass) : (phase.serpentChase || type.serpentChase);
        if (mem.passing) {
          mem.heading = aim; // lock on, and fly straight through wherever the player stood
        }
      }
      if (!mem.passing) {
        let diff = aim - mem.heading;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // shortest way round
        const turn = Math.min(Math.abs(diff), type.serpentTurn * enemy.statuses.getSpeedFactor());
        mem.heading += Math.sign(diff) * turn;
        // A gentle weave while it hunts, so it snakes instead of flying a flat curve.
        mem.heading += Math.sin(enemy.age / 12) * 0.02;
      }
      const speed = enemy.getSpeed() * (mem.passing ? type.serpentBoost : 1);
      enemy.facingAngle = mem.heading;
      moveWithCollision(enemy, Math.cos(mem.heading) * speed, Math.sin(mem.heading) * speed, room);
    },
    interrupt: function () {}
  },

  // Radishes pick a direction at random and scurry in it for a short stretch.
  radish: {
    roams: true,
    run: function (enemy, player, room) {
      if (!enemy.radishLanded) {
        return;
      }
      enemy.memory.radishTimer = (enemy.memory.radishTimer || 0) - 1;
      if (!enemy.memory.radishDir || enemy.memory.radishTimer <= 0) {
        enemy.memory.radishDir = p5.Vector.fromAngle(enemy.rng() * Math.PI * 2)
          .setMag(enemy.getSpeed());
        enemy.memory.radishTimer = 30 + Math.floor(enemy.rng() * 31);
      }
      const before = enemy.pos.copy();
      moveWithCollision(enemy, enemy.memory.radishDir.x, enemy.memory.radishDir.y, room);
      if (enemy.pos.dist(before) < 0.01) {
        enemy.memory.radishDir = null;
        enemy.memory.radishTimer = 0;
      }
    }
  },

  // Rests, then dashes in a straight line toward where the player was when the dash began.
  hop: {
    direct: true,
    dashState: "hop",
    run: function (enemy, player, room) {
      hopStep(enemy, player, room, "hop");
    },
    // A hit, or running into the player, ends the dash and starts the rest.
    interrupt: function (enemy) {
      if (enemy.state === "hop") {
        enemy.memory.hopDir = null;
        enemy.setState("idle", enemy.type.hopRest || 0);
      }
    }
  },

  // Bounces after the player the whole time, in the four cardinal directions only, and swings
  // the moment the player is in front of it (inside the swing box, attack.reach from its
  // center). It never rests, and like the hoppers it ignores walls and sight.
  bounce: {
    direct: true,
    run: function (enemy, player, room) {
      const attack = enemy.getAttack();
      if (enemy.state === "windup" && enemy.stateTimer === 0) {
        enemy.setState("attack", ENEMY_SWING_FRAMES); // meleeHit can hurt during this state
        enemy.swingHit = false;
      } else if (enemy.state === "attack" && enemy.stateTimer === 0) {
        enemy.setState("recover", attack.recover);
      } else if (enemy.state === "recover" && enemy.stateTimer === 0) {
        enemy.setState("idle", 0);
      }
      if (enemy.state === "windup" || enemy.state === "attack" || enemy.state === "recover") {
        return; // it stands still for the swing
      }
      if (enemy.attackTimer === 0 && rectsOverlap(enemy.getSwingBox(attack.reach), player.getBounds())) {
        enemy.setState("windup", attack.windup);
        enemy.attackTimer = attack.cooldown;
        return;
      }
      bounceStep(enemy, player, room);
    }
  }
});

// One frame of ambling: keeps going in one of the four directions for a while, and picks another
// when it meets a wall. Both wandering moves use it. enemy.rng picks the direction.
function wanderStep(enemy, room, speed) {
  const wander = wanderMemory(enemy);
  wander.timer--;
  if (wander.timer <= 0 || !wander.dir) {
    const roll = Math.floor(enemy.rng() * 4); // right, down, left or up
    wander.dir = p5.Vector.fromAngle((roll * Math.PI) / 2);
    wander.dir.set(Math.round(wander.dir.x), Math.round(wander.dir.y));
    wander.timer = ENEMY_WANDER_FRAMES;
  }
  enemy.faceDirection(wander.dir.x, wander.dir.y); // look where it is stumbling
  const before = enemy.pos.copy();
  const dx = wander.dir.x * speed;
  const dy = wander.dir.y * speed;
  moveWithCollision(enemy, dx, dy, room);
  // A wall clips one axis even when it only slides along it, so check both axes.
  const clippedX = Math.abs(enemy.pos.x - before.x - dx) > 0.000001;
  const clippedY = Math.abs(enemy.pos.y - before.y - dy) > 0.000001;
  if (clippedX || clippedY) {
    wander.timer = 0; // hit a wall, pick a new direction next frame
  }
}

// The point (the center of a tile) the patrol stop at index lies on.
function patrolStop(enemy, room, index) {
  const path = enemy.patrolPath || enemy.type.patrol;
  const ts = room ? room.tileSize : TILE_SIZE;
  const stop = path[index % path.length];
  const home = enemy.home;
  return new p5.Vector(home.x + enemy.length / 2 + stop.dx * ts, home.y + enemy.width / 2 + stop.dy * ts);
}

// One frame of a patrol: walk toward the current stop and, once there, aim for the next one.
function patrolStep(enemy, room) {
  const path = enemy.patrolPath || enemy.type.patrol;
  if (!Array.isArray(path) || path.length === 0) {
    return;
  }
  const speed = enemy.getSpeed();
  let target = patrolStop(enemy, room, enemy.patrolIndex);
  // At most one lap of stops per frame, so a route of nothing but stops it is already on cannot spin.
  for (let tries = 0; tries < path.length; tries++) {
    const routeDone =
      enemy.route !== null && enemy.route.length === 0 && room && enemy.routeGoal === enemy.tileKey(target, room);
    const closeEnough = target.dist(enemy.getCenter()) < Math.max(1, speed);
    if (!routeDone && !closeEnough) {
      break;
    }
    enemy.patrolIndex = (enemy.patrolIndex + 1) % path.length;
    enemy.route = null;
    target = patrolStop(enemy, room, enemy.patrolIndex);
  }
  enemy.walkTileRoute(target, room, speed);
}

// The four headings, clockwise from up. Turning right is one step on, turning left one step back.
const FOLLOW_HEADINGS = Object.freeze([
  { dx: 0, dy: -1, name: "up" },
  { dx: 1, dy: 0, name: "right" },
  { dx: 0, dy: 1, name: "down" },
  { dx: -1, dy: 0, name: "left" }
]);

// What a wall follower remembers: its heading (an index into FOLLOW_HEADINGS), whether it has found
// a wall to keep on its right yet, and the middle of the tile it is walking to.
function followMemory(enemy) {
  if (!enemy.memory.follow) {
    const start = FOLLOW_HEADINGS.findIndex((h) => h.name === enemy.facingDir);
    enemy.memory.follow = { heading: start === -1 ? 2 : start, touching: false, target: null };
  }
  return enemy.memory.follow;
}

// True when a one tile enemy can stand on the tile: not a wall, a shut door or a pit.
function followTileFree(room, col, row) {
  const ts = room.tileSize;
  const px = room.x + (col + 0.5) * ts;
  const py = room.y + (row + 0.5) * ts;
  return !room.isWallAt(px, py) && !room.isPitAt(px, py);
}

// One frame of walking with a wall on the right hand, for an enemy one tile big. It goes tile by
// tile and decides at the middle of each tile. Until it has met something it goes straight on and,
// when blocked, turns left (so what blocked it is on its right). After that it turns right whenever
// it can (the edge it was following ended, so it goes round the corner), else straight on, else
// left, else back. Walls, shut doors, pits and obstacles all count, so it goes round the room's edge
// and round anything standing in the room, and never walks a fixed shape.
function followWallsStep(enemy, room) {
  if (!room || typeof room.isWallAt !== "function") {
    return;
  }
  const follow = followMemory(enemy);
  const speed = enemy.getSpeed();
  if (follow.target) {
    const center = enemy.getCenter();
    const dx = follow.target.x - center.x;
    const dy = follow.target.y - center.y;
    const distance = Math.hypot(dx, dy);
    if (distance > speed) {
      const before = enemy.pos.copy();
      moveWithCollision(enemy, (dx / distance) * speed, (dy / distance) * speed, room);
      if (enemy.pos.dist(before) < 0.000001) {
        follow.target = null; // something is in the way: decide again next frame
      }
      return;
    }
    enemy.pos.set(follow.target.x - enemy.length / 2, follow.target.y - enemy.width / 2);
    follow.target = null;
  }
  const ts = room.tileSize;
  const center = enemy.getCenter();
  const col = Math.floor((center.x - room.x) / ts);
  const row = Math.floor((center.y - room.y) / ts);
  const heading = (turns) => FOLLOW_HEADINGS[(follow.heading + turns + 4) % 4];
  const free = (turns) => followTileFree(room, col + heading(turns).dx, row + heading(turns).dy);
  const order = follow.touching ? [1, 0, -1, 2] : [0, -1, 1, 2]; // turns from the current heading
  const turns = order.find(free);
  if (turns === undefined) {
    return; // boxed in
  }
  follow.heading = (follow.heading + turns + 4) % 4;
  if (!follow.touching && !free(1)) {
    follow.touching = true; // there is something on its right: it has a wall to follow
  }
  const next = FOLLOW_HEADINGS[follow.heading];
  follow.target = new p5.Vector(room.x + (col + next.dx + 0.5) * ts, room.y + (row + next.dy + 0.5) * ts);
  enemy.faceDirection(next.dx, next.dy);
}

// What a charging wanderChase enemy remembers: whether it is charging, and how fast it is going.
function chargeMemory(enemy) {
  if (!enemy.memory.charge) {
    enemy.memory.charge = { active: false, speed: 0 };
  }
  return enemy.memory.charge;
}

// One frame of a charge: the speed rises by type.sightAccel (all at once without it) from the
// hunting speed up to the sight speed, and stays there.
function chargeSpeed(enemy, charge) {
  const top = enemy.getSightSpeed();
  const accel = enemy.type.sightAccel || Infinity;
  charge.speed = Math.min(top, Math.max(charge.speed, enemy.getSpeed()) + accel);
  return charge.speed;
}

// What a wandering enemy remembers: the way it is going and how long it keeps going that way.
function wanderMemory(enemy) {
  if (!enemy.memory.wander) {
    enemy.memory.wander = { dir: null, timer: 0 };
  }
  return enemy.memory.wander;
}

const BALLROG = Object.freeze({
  stalkFrames: 100, windupFrames: 45, chargeFrames: 180, dizzyFrames: 90,
  stalkPace: 0.6, chargePace: 3, windupTurn: 6, // times his speed and his spinRate
  bounces: 2, enragedBounces: 3 // walls a charge comes off; more below half health
});

// One frame of Ballrog on his own. Each wall a charge hits throws out a ring of fire (the
// ballrogBurst attack). While dizzy he does not turn, so the player can get behind him.
function ballrogStep(enemy, player, room) {
  const memory = enemy.memory.ballrog
    || (enemy.memory.ballrog = { mode: "stalk", timer: BALLROG.stalkFrames });
  const pace = enemy.speed * enemy.statuses.getSpeedFactor();
  const turn = (factor) => {
    enemy.spinAngle = (enemy.spinAngle + enemy.type.spinRate * factor) % (Math.PI * 2);
  };
  const next = (mode, timer) => Object.assign(memory, { mode, timer });
  memory.timer--;
  if (memory.mode === "stalk") {
    turn(1);
    const step = player.getCenter().sub(enemy.getCenter()).setMag(pace * BALLROG.stalkPace);
    moveWithCollision(enemy, step.x, step.y, room);
    if (memory.timer <= 0) {
      next("windup", BALLROG.windupFrames);
    }
  } else if (memory.mode === "windup") {
    turn(BALLROG.windupTurn); // the warning: he revs up on the spot
    if (memory.timer <= 0) {
      memory.dir = player.getCenter().sub(enemy.getCenter()).normalize();
      memory.bounces = enemy.health < enemy.maxHealth / 2 ? BALLROG.enragedBounces : BALLROG.bounces;
      next("charge", BALLROG.chargeFrames);
    }
  } else if (memory.mode === "charge") {
    turn(BALLROG.windupTurn);
    let bounced = false;
    for (const axis of ["x", "y"]) {
      const step = memory.dir[axis] * pace * BALLROG.chargePace;
      const before = enemy.pos[axis];
      moveWithCollision(enemy, axis === "x" ? step : 0, axis === "y" ? step : 0, room);
      if (Math.abs(enemy.pos[axis] - before - step) >= 0.01) {
        memory.dir[axis] *= -1;
        bounced = true;
      }
    }
    if (bounced) {
      enemy.memory.burst = true;
      memory.bounces--;
    }
    if (memory.bounces <= 0 || memory.timer <= 0) {
      next("dizzy", BALLROG.dizzyFrames);
    }
  } else if (memory.timer <= 0) {
    next("stalk", BALLROG.stalkFrames);
  }
}

// One frame of a spinner: turn, travel if launched, and reflect whichever direction is blocked.
function spinStep(enemy, room, stayStill = false) {
  if (enemy.spinDecelerationTimer > 0) {
    enemy.spinDecelerationTimer--;
    enemy.spinMomentum = enemy.spinDecelerationTimer / ENEMY_SPIN_DECELERATION_FRAMES;
    if (enemy.spinDecelerationTimer === 0) {
      enemy.spinMomentum = 0;
      enemy.spinVelocity = null;
      enemy.spinLevel = 0;
    }
  }
  const statusFactor = enemy.statuses.getSpeedFactor();
  const spinLevelFactor = enemy.getSpinFactor();
  const spinFactor = statusFactor * (1 + (spinLevelFactor - 1) * enemy.spinMomentum);
  enemy.spinAngle = (enemy.spinAngle + enemy.type.spinRate * spinFactor) % (Math.PI * 2);
  if (!enemy.spinVelocity || stayStill) {
    return;
  }
  const movementFactor = spinLevelFactor * statusFactor * enemy.spinMomentum;
  const speed = enemy.speed * movementFactor;
  for (const axis of ["x", "y"]) {
    const step = enemy.spinVelocity[axis] * speed;
    const before = enemy.pos[axis];
    moveWithCollision(enemy, axis === "x" ? step : 0, axis === "y" ? step : 0, room);
    if (Math.abs(enemy.pos[axis] - before - step) < 0.01) {
      continue;
    }
    const side = axis === "x" ? (step > 0 ? "E" : "W") : (step > 0 ? "S" : "N");
    if (touchesWallSpikes(enemy, room, side) && enemy.type.damageOnlyFrom === "wallSpikes") {
      enemy.takeDamage(1, null, null, { source: "wallSpikes" });
      enemy.spinDecelerationTimer = ENEMY_SPIN_DECELERATION_FRAMES;
    } else if (enemy.spinDecelerationTimer === 0) {
      enemy.spinLevel = 0;
    }
    enemy.spinVelocity[axis] *= -1;
  }
}

// True when the enemy is up against a spiked stretch of the room's outer wall on this side.
function touchesWallSpikes(enemy, room, side) {
  const ts = room && room.tileSize;
  return ((room && room.wallSpikes) || []).some((spike) => {
    if (spike.side !== side) {
      return false;
    }
    const alongX = side === "N" || side === "S";
    const start = alongX ? room.x + spike.col * ts : room.y + spike.row * ts;
    const from = alongX ? enemy.pos.x : enemy.pos.y;
    const size = alongX ? enemy.length : enemy.width;
    // An interior wall elsewhere does not count; check the distance from the outer wall's inner face.
    const face = side === "N" ? enemy.pos.y - (room.y + (spike.row + 1) * ts)
      : side === "S" ? room.y + spike.row * ts - (enemy.pos.y + enemy.width)
      : side === "W" ? enemy.pos.x - (room.x + (spike.col + 1) * ts)
      : room.x + spike.col * ts - (enemy.pos.x + enemy.length);
    return Math.abs(face) < ts && from < start + ts && from + size > start;
  });
}

// What a bouncer remembers: the axis it is closing in along.
function bounceMemory(enemy) {
  if (!enemy.memory.bounce) {
    enemy.memory.bounce = { axis: null };
  }
  return enemy.memory.bounce;
}

const ENEMY_BOUNCE_SLACK = 12; // pixels the other axis must be ahead before a bouncer switches to it

// Moves a bouncer one step along (stepX, stepY) and makes it face that way. False if it is blocked.
function bounceMove(enemy, stepX, stepY, room) {
  const x = enemy.pos.x;
  const y = enemy.pos.y;
  const speed = enemy.getSpeed();
  const dx = stepX * speed;
  const dy = stepY * speed;
  moveWithCollision(enemy, dx, dy, room);
  if (
    Math.abs(enemy.pos.x - x - dx) > 0.000001 ||
    Math.abs(enemy.pos.y - y - dy) > 0.000001
  ) {
    return false;
  }
  enemy.faceDirection(stepX, stepY); // look where it is bouncing
  return true;
}

// One step of a bouncer toward its target: along one axis, switching axis only when the other
// is clearly further, so it does not zigzag. A blocked step follows the tile route around walls.
function bounceStep(enemy, player, room) {
  const bounce = bounceMemory(enemy);
  const target = enemy.getTarget(player, room);
  if (!target) {
    enemy.setState("idle", 0);
    bounce.axis = null;
    return;
  }
  enemy.setState("bounce", 0); // the sprite bounces while it is in this state
  const speed = enemy.getSpeed();
  if (enemy.route && enemy.route.length > 0) {
    enemy.walkTileRoute(target, room, speed);
    return;
  }
  const center = enemy.getCenter();
  const dx = target.x - center.x;
  const dy = target.y - center.y;
  if (Math.abs(dx) < speed && Math.abs(dy) < speed) {
    return; // on top of the target
  }
  let horizontal = bounce.axis === "x";
  if (
    bounce.axis === null ||
    (horizontal && Math.abs(dy) > Math.abs(dx) + ENEMY_BOUNCE_SLACK) ||
    (!horizontal && Math.abs(dx) > Math.abs(dy) + ENEMY_BOUNCE_SLACK)
  ) {
    horizontal = Math.abs(dx) >= Math.abs(dy);
  }
  if (horizontal && Math.abs(dx) < speed) {
    horizontal = false; // lined up on this axis, so close in along the other
  } else if (!horizontal && Math.abs(dy) < speed) {
    horizontal = true;
  }
  bounce.axis = horizontal ? "x" : "y";
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  if (bounceMove(enemy, horizontal ? sx : 0, horizontal ? 0 : sy, room)) {
    enemy.route = null;
    enemy.routeGoal = null;
    enemy.routeAge = 0;
    return;
  }
  enemy.walkTileRoute(target, room, speed);
}

// One frame of the hop cycle. dashState is the state name used while dashing.
function hopStep(enemy, player, room, dashState) {
  const attack = enemy.getAttack();
  if (attack && (enemy.state === "windup" || enemy.state === "recover"
      || (attack.kind === "pound" && enemy.state === "attack"))) {
    return;
  }
  const type = enemy.type;
  if (enemy.state === dashState) {
    if (enemy.stateTimer > 0) {
      hopMove(enemy, room);
    } else {
      enemy.memory.hopDir = null;
      enemy.setState("idle", type.hopRest);
    }
    return;
  }
  // A dash mover that also shoots stands still for its attack, or the dash would overwrite the windup.
  if (enemy.state === "windup" || enemy.state === "attack" || enemy.state === "recover") {
    return;
  }
  const target = enemy.stateTimer > 0 ? null : enemy.getTarget(player, room);
  if (!target) {
    return;
  }
  const toTarget = target.sub(enemy.getCenter());
  if (toTarget.magSq() === 0) {
    return; // no direction to dash in
  }
  enemy.memory.hopDir = toTarget.setMag(1);
  enemy.setState(dashState, type.hopFrames);
  hopMove(enemy, room);
}

function hopMove(enemy, room) {
  const speed = enemy.type.hopSpeed * enemy.statuses.getSpeedFactor();
  const dir = enemy.memory.hopDir;
  moveWithCollision(enemy, dir.x * speed, dir.y * speed, room);
}

const ENEMY_MAX_LEAD_FRAMES = 45; // a shot never leads the player by more than this many frames
const ENEMY_WANDER_FRAMES = 120; // how long a wandering enemy keeps one direction
const ENEMY_KEEP_SLACK = 8; // pixels of give around keepRange so shooters do not jitter
const ENEMY_WOBBLE_TIME = 8; // bigger is a slower zigzag
const ENEMY_WOBBLE_ANGLE = 1.2; // radians, the widest swing to either side of the player

// One frame of backing straight away from a point: along the longer axis, or the other one when
// a wall blocks that.
function backAway(enemy, from, room) {
  const c = enemy.getCenter();
  const sx = Math.sign(c.x - from.x) || 1;
  const sy = Math.sign(c.y - from.y) || 1;
  const speed = enemy.getSpeed();
  const horizontalFirst = Math.abs(c.x - from.x) >= Math.abs(c.y - from.y);
  const tries = horizontalFirst ? [[sx, 0], [0, sy]] : [[0, sy], [sx, 0]];
  for (const [dx, dy] of tries) {
    const x = enemy.pos.x;
    const y = enemy.pos.y;
    moveWithCollision(enemy, dx * speed, dy * speed, room);
    if (enemy.pos.x !== x || enemy.pos.y !== y) {
      return;
    }
  }
}

// The vector from the enemy to where a shot should go.
function shootAim(enemy, player, attack) {
  const center = enemy.getCenter();
  const point = player.getCenter();
  if (attack.lead && player.vel) {
    const flight = Math.min(point.dist(center) / attack.speed, ENEMY_MAX_LEAD_FRAMES);
    point.add(player.vel.copy().mult(flight * attack.lead));
  }
  const aim = point.sub(center);
  if (attack.aimSteps && aim.magSq() > 0) {
    // Snap to the nearest of aimSteps evenly spaced directions (8 gives the cardinals and diagonals).
    const step = (2 * Math.PI) / attack.aimSteps;
    const angle = Math.round(Math.atan2(aim.y, aim.x) / step) * step;
    return new p5.Vector(Math.cos(angle), Math.sin(angle)).mult(aim.mag());
  }
  return aim;
}

const ENEMY_LINE_MARGIN = 2; // pixels a player must be well inside the shot's path, not just brushing it

// True when a shot flown from the enemy along aim would hit the player: the player's middle is
// within the width of the shot and the player of the line the shot flies along. For attack.inLine.
function playerInShotLine(enemy, player, aim) {
  const toPlayer = player.getCenter().sub(enemy.getCenter());
  const dir = aim.copy().normalize();
  const across = Math.abs(toPlayer.x * dir.y - toPlayer.y * dir.x);
  const lane = (player.getBounds().w + PROJECTILE_WIDTH) / 2 - ENEMY_LINE_MARGIN;
  return across <= lane;
}

// The { count, spread } of the next volley. An attack with attack.volleys goes through the list
// in turn and starts over at the end. Any other attack always fires attack.count and spread.
function nextVolley(enemy, attack) {
  if (!attack.volleys) {
    return { count: attack.count || 1, spread: attack.spread || 0 };
  }
  const turn = enemy.memory.volleyTurn || 0;
  enemy.memory.volleyTurn = turn + 1;
  return attack.volleys[turn % attack.volleys.length];
}

// The i-th entry of a volley's list, going round, or the fallback when it has no list.
function volleyEntry(list, i, fallback) {
  if (!list) {
    return fallback;
  }
  return list[i % list.length];
}

// Builds the projectiles for one volley along aim.
function fireShots(enemy, aim, attack) {
  const center = enemy.getCenter();
  const volley = nextVolley(enemy, attack);
  const count = volley.count;
  const step = (volley.spread * Math.PI) / 180;
  const shots = [];
  let symbol = enemy.lastSymbol;
  for (let i = 0; i < count; i++) {
    if (volley.gap && Math.abs(i - (count - 1) / 2) < volley.gap / 2) {
      continue; // the opening in a ring, on the line to the player so there is always a way through
    }
    const dir = aim.copy();
    dir.rotate((i - (count - 1) / 2) * step);
    let shot = null;
    if (attack.reflect) {
      // a volley can give each orb its own speed and kind, so they arrive apart and look apart
      const speed = volleyEntry(volley.speeds, i, attack.speed);
      const kind = volleyEntry(volley.kinds, i, "blue");
      shot = new MirrorOrb(center.x, center.y, dir, attack.damage, speed, enemy, attack.reflect,
        kind);
    } else if (attack.projectile === "boulder") {
      shot = new BoulderProjectile(center.x, center.y, dir, attack.damage, attack.speed);
    } else {
      shot = new Projectile(center.x, center.y, dir, attack.damage, attack.speed);
    }
    shot.color = attack.color.slice(); // a copy, so the table is never shared
    shot.element = attack.element || null;
    shot.shooter = enemy.typeName; // the view looks up this type's shot art, and animates it from shot.age
    if (attack.shotHeight !== undefined) {
      shot.height = attack.shotHeight; // taller than the player can jump, or lower
    }
    if (attack.symbols) {
      // never the one before, so a volley and the next volley are all different
      const n = attack.symbols.length;
      let index = Math.floor(enemy.rng() * n);
      if (n > 1 && attack.symbols[index] === symbol) {
        index = (index + 1) % n;
      }
      symbol = attack.symbols[index];
      shot.symbol = symbol;
    }
    shots.push(shot);
  }
  enemy.lastSymbol = symbol;
  return shots;
}

function randomRoomFloorSpots(room, type) {
  const tileSize = room.tileSize;
  const cols = Math.floor(room.width / tileSize);
  const rows = Math.floor(room.height / tileSize);
  const spots = [];
  for (let row = 1; row < rows - 1; row++) {
    for (let col = 1; col < cols - 1; col++) {
      if (room.getTile(col, row) !== TILE.FLOOR) {
        continue;
      }
      if (room.canStandAt && !room.canStandAt(col, row)) {
        continue;
      }
      spots.push({
        x: room.x + col * tileSize + (tileSize - type.length) / 2,
        y: room.y + row * tileSize + (tileSize - type.width) / 2
      });
    }
  }
  return spots;
}

// Every summon.every-th shot, calls summon.count minions, as long as fewer than summon.max of its
// own are alive. Most fade in around the shooter; special attacks can scatter them across the room.
function summonMinions(enemy, summon, room) {
  if (!room) {
    return;
  }
  enemy.summonTurn = (enemy.summonTurn || 0) + 1;
  if (enemy.summonTurn % summon.every !== 0) {
    return;
  }
  // The cap counts only this kind, so phase 2's bats do not stop phase 3 calling skeletons.
  enemy.minions = (enemy.minions || []).filter((m) => !m.isDead());
  const alive = () => enemy.minions.filter((m) => m.typeName === summon.minion).length;
  const center = enemy.getCenter();
  const type = ENEMY_TYPES[summon.minion];
  const spots = summon.spawnAnywhere ? randomRoomFloorSpots(room, type) : null;
  for (let i = 0; i < summon.count && alive() < summon.max; i++) {
    let x;
    let y;
    if (spots) {
      if (spots.length === 0) {
        break;
      }
      const spot = spots.splice(Math.floor(enemy.rng() * spots.length), 1)[0];
      x = spot.x + type.length / 2;
      y = spot.y + type.width / 2;
    } else {
      const angle = enemy.summonTurn * 1.3 + i * Math.PI; // a different side each time
      x = center.x + Math.cos(angle) * 72;
      y = center.y + Math.sin(angle) * 72;
      const col = Math.floor((x - room.x) / room.tileSize);
      const row = Math.floor((y - room.y) / room.tileSize);
      if (typeof room.getTile === "function" && room.getTile(col, row) !== TILE.FLOOR) {
        continue;
      }
    }
    const minion = createEnemy(
      summon.minion,
      x - type.length / 2,
      y - type.width / 2,
      summon.spawnEffect !== false
    );
    minion.summoned = true;
    if (minion.type.move === "radish") {
      minion.z = summon.dropHeight || 64;
      minion.vz = -1.8;
      minion.radishLanded = false;
    }
    enemy.minions.push(minion);
    room.enemies.push(minion);
  }
}

// Calls strikes.count lightning bolts down with the volley: the first on the spot the player
// stands on, the rest around it. Each only marks its spot for strikes.delay frames.
function callStrikes(enemy, player, strikes, attack) {
  const spot = player.getCenter();
  const bolts = [];
  for (let i = 0; i < strikes.count; i++) {
    const angle = (enemy.summonTurn || 0) * 0.9 + i * 2.1;
    const x = spot.x + (i === 0 ? 0 : Math.cos(angle) * 60);
    const y = spot.y + (i === 0 ? 0 : Math.sin(angle) * 60);
    const bolt = new LightningStrike(x, y, attack.damage, strikes.delay, strikes.active, strikes.size);
    bolt.shooter = enemy.typeName;
    bolts.push(bolt);
  }
  return bolts;
}

// Ends an attack's windup or aftermath: goes to the "recover" state for attack.recover frames
// (the art shows its follow-through then, and the enemy stays put), or straight to idle.
function finishAttack(enemy, attack) {
  if (attack.recover > 0) {
    enemy.setState("recover", attack.recover);
  } else {
    enemy.setState("idle", 0);
  }
}

// Once the "recover" state has run out, goes back to idle. True while it is still going.
function stillRecovering(enemy) {
  if (enemy.state === "recover" && enemy.stateTimer === 0) {
    enemy.setState("idle", 0);
  }
  return enemy.state === "recover";
}

// Turns an enemy that faces the way it walks (type.facing "travel") toward where it is about to
// attack, the nearest of the four sides. Enemies that always face the player need no help.
function faceAttackDirection(enemy, dx, dy) {
  if (enemy.facesTravel() && (dx !== 0 || dy !== 0)) {
    enemy.faceDirection(dx, dy);
  }
}

// A pound is a jump with three parts. The enemy rises and flies to the spot where the player stood
// when it took off (the first air - lock frames), hangs over that spot for a moment, and then
// drops. It never steers toward the player in the air, so the player can walk out from under it.
const POUND_DROP_FRAMES = 8; // the last frames of the jump are the straight drop

function poundHeight(pound, timer) {
  const travel = Math.max(1, pound.air - pound.lock);
  const elapsed = pound.air - timer;
  if (elapsed <= 0 || timer <= 0) {
    return 0;
  }
  if (elapsed < travel) {
    const t = elapsed / travel;
    return pound.peak * (1 - (1 - t) * (1 - t)); // eases up to the peak
  }
  const drop = Math.min(POUND_DROP_FRAMES, pound.lock);
  if (timer > drop) {
    return pound.peak; // hanging over the spot
  }
  const fall = timer / drop;
  return pound.peak * (1 - (1 - fall) * (1 - fall));
}

// Where a pound may land: the spot where the player stood, unless that is over a pit. A pit
// would swallow the enemy, so then it lands on the nearest ground on the way back to where it
// took off from. The jump itself flies over pits.
function poundLandingSpot(enemy, target, room) {
  if (!room || typeof room.isPitAt !== "function" || !room.isPitAt(target.x, target.y)) {
    return target;
  }
  const start = enemy.getCenter();
  const length = start.dist(target);
  for (let walked = 4; walked < length; walked += 4) {
    const spot = p5.Vector.lerp(target, start, walked / length);
    if (!room.isPitAt(spot.x, spot.y) && !room.isWallAt(spot.x, spot.y)) {
      return spot;
    }
  }
  return start;
}

// An attack is an object:
//   run(enemy, player, room)  runs once per frame and returns an array of new projectiles, often empty
//   interrupt(enemy, attack)  what a hit does to the enemy while it is winding the attack up
const ENEMY_ATTACKS = Object.freeze({
  pound: {
    run: function (enemy, player, room, attackOverride) {
      const attack = attackOverride || enemy.getAttack();
      const memory = enemy.memory;
      if (stillRecovering(enemy)) {
        return [];
      }
      if (enemy.state === "attack") {
        if (enemy.stateTimer > attack.lock) {
          // Flying to the spot picked at takeoff: the target never follows the player.
          const step = memory.poundTarget.copy().sub(enemy.getCenter()).div(enemy.stateTimer - attack.lock);
          if (room) {
            moveWithCollision(enemy, step.x, step.y, room);
          } else {
            enemy.pos.add(step);
          }
          return [];
        }
        if (enemy.stateTimer > 0) {
          return []; // hanging over the spot, then dropping
        }
        const center = enemy.getCenter();
        const zone = new StompZone(center.x, center.y, attack.damage, attack.size);
        zone.shooter = enemy.typeName;
        enemy.setState("recover", attack.recover);
        return [zone];
      }
      if (enemy.state === "windup") {
        if (enemy.stateTimer > 0) {
          return [];
        }
        memory.poundTarget = poundLandingSpot(enemy, player.getCenter(), room);
        enemy.setState("attack", attack.air);
        return [];
      }
      if (enemy.state !== "idle" || enemy.attackTimer > 0 || !enemy.canSee(player, room)) {
        return [];
      }
      if (enemy.getCenter().dist(player.getCenter()) > attack.range) {
        return [];
      }
      enemy.attackTimer = attack.cooldown;
      enemy.setState("windup", attack.windup);
      return [];
    },

    interrupt: function () {}
  },

  hypnosis: {
    run: function (enemy, player, room) {
      const attack = enemy.getAttack();
      const memory = enemy.memory;
      const sendRing = () => {
        const toPlayer = player.getCenter().x - enemy.getCenter().x;
        memory.hypnoSide = Math.abs(toPlayer) >= 1 ? Math.sign(toPlayer) : (memory.hypnoSide || 1);
        const center = enemy.getCenter();
        const ring = new HypnoRingProjectile(center.x + memory.hypnoSide * enemy.length / 2, center.y,
          memory.hypnoSide, attack.speed, attack.duration);
        ring.shooter = enemy.typeName;
        return ring;
      };
      if (stillRecovering(enemy)) {
        const elapsed = attack.recover - enemy.stateTimer;
        if (enemy.stateTimer > HYPNO_REVERSE_FRAMES && elapsed > 0 && elapsed % attack.interval === 0) {
          return [sendRing()];
        }
        return [];
      }
      if (enemy.state === "windup") {
        if (enemy.stateTimer > 0) {
          return [];
        }
        finishAttack(enemy, attack);
        return [sendRing()];
      }
      if (enemy.state !== "idle" || enemy.attackTimer > 0) {
        return [];
      }
      const toPlayer = player.getCenter().sub(enemy.getCenter());
      if (Math.abs(toPlayer.x) < 1 || Math.abs(toPlayer.x) > attack.range
          || Math.abs(toPlayer.y) > attack.reach || !enemy.canSee(player, room)) {
        return [];
      }
      enemy.attackTimer = attack.cooldown;
      memory.hypnoSide = Math.sign(toPlayer.x);
      enemy.setState("windup", attack.windup);
      return [];
    },

    interrupt: function (enemy, attack) {
      enemy.setState("idle", 0);
      enemy.memory.hypnoSide = 0;
      enemy.attackTimer = Math.max(enemy.attackTimer, Math.ceil(attack.cooldown / 2));
    }
  },

  // Guardener: telegraphs a ground slam, then sends out one expanding ground ring and summons radishes.
  guardenerSlam: {
    run: function (enemy, player, room) {
      const attack = enemy.getAttack();
      if (enemy.state === "recover") {
        const waves = enemy.memory.guardenerWaves || [];
        const minions = enemy.memory.guardenerRadishes || [];
        const wavesGone = waves.every((wave) => !wave.alive);
        const radishesLanded = minions.every((radish) => radish.isDead() || radish.radishLanded);
        if (wavesGone && radishesLanded) {
          enemy.setState("idle", 0);
          enemy.memory.guardenerWaves = [];
          enemy.memory.guardenerRadishes = [];
        }
        return [];
      }
      if (enemy.state === "windup") {
        if (enemy.stateTimer > 0) {
          return [];
        }
        finishAttack(enemy, attack);
        const center = enemy.getCenter();
        const wave = new GuardenerShockwave(
          center.x,
          center.y + enemy.width / 2,
          attack.damage,
          2.5
        );
        const waves = [wave];
        waves.forEach((wave) => wave.shooter = enemy.typeName);
        enemy.memory.guardenerWaves = waves;
        if (attack.summon) {
          summonMinions(enemy, attack.summon, room);
        }
        enemy.memory.guardenerRadishes = enemy.minions ? enemy.minions.filter((radish) =>
          radish.typeName === "Radish" && !radish.isDead()
        ) : [];
        return waves;
      }
      if (enemy.attackTimer > 0 || (room && enemy.canSee && !enemy.canSee(player, room))) {
        return [];
      }
      enemy.attackTimer = attack.cooldown;
      enemy.setState("windup", attack.windup);
      return [];
    },
    interrupt: function (enemy, attack) {
      enemy.setState("idle", 0);
      enemy.attackTimer = Math.max(enemy.attackTimer, Math.ceil(attack.cooldown / 2));
    }
  },

  // A ring of shots each time Ballrog's charge hits a wall.
  ballrogBurst: {
    run: function (enemy, player, room) {
      if (!enemy.memory.burst) {
        return [];
      }
      enemy.memory.burst = false;
      const aim = player.getCenter().sub(enemy.getCenter());
      return fireShots(enemy, aim, enemy.getAttack());
    },
    interrupt: function () {} // hits do not stop it
  },

  // Fires count projectiles at the player, spread degrees apart, once the cooldown is over.
  // Needs a clear line of sight. Optional attack.windup frames telegraph the shot (the enemy
  // shakes and the aim is locked when the windup starts), attack.lead from 0 to 1 aims ahead of
  // a walking player, attack.aimSteps snaps the aim to that many directions, and attack.stare
  // makes it wait until the player has stayed in sight that long.
  shoot: {
    run: function (enemy, player, room) {
      const attack = enemy.getAttack();
      const memory = enemy.memory;
      if (attack.slam && memory.activeAttack === "slam") {
        if (stillRecovering(enemy)) {
          return []; // landed, and getting up
        }
        if (enemy.state === "idle") {
          // The pound is over (it started on an earlier frame, so idle means it finished). It must
          // end here whatever attackTimer says: a pound can outlast its own cooldown, and a ready
          // timer would start another pound, and another, without ever shooting again. Letting
          // pound.run see the end of the recovery itself would start the next pound at once.
          memory.activeAttack = null;
          enemy.attackTimer = Math.max(enemy.attackTimer, Math.ceil(attack.slam.cooldown / 2));
        } else {
          return ENEMY_ATTACKS.pound.run(enemy, player, room, attack.slam);
        }
      }
      if (attack.slam && enemy.state === "idle" && enemy.attackTimer === 0
          && memory.nextAttack === "slam" && enemy.canSee(player, room)
          && enemy.getCenter().dist(player.getCenter()) <= attack.slam.range) {
        memory.activeAttack = "slam";
        memory.nextAttack = "shoot";
        memory.shotsSinceSlam = 0;
        return ENEMY_ATTACKS.pound.run(enemy, player, room, attack.slam);
      }
      if (enemy.state === "windup" && !(attack.windup > 0)) {
        enemy.setState("idle", 0); // a phase swapped to an attack with no windup
      }
      if (stillRecovering(enemy)) {
        return []; // the follow-through after a shot
      }
      if (enemy.state === "windup") {
        if (enemy.stateTimer > 0) {
          return [];
        }
        const locked = memory.aimDir;
        memory.aimDir = null;
        finishAttack(enemy, attack);
        if (attack.summon) {
          summonMinions(enemy, attack.summon, room);
        }
        if (!(locked && locked.magSq() > 0)) {
          return [];
        }
        const volley = fireShots(enemy, locked, attack);
        if (attack.strikes) {
          volley.push(...callStrikes(enemy, player, attack.strikes, attack));
        }
        return volley;
      }
      // A dash mover that also shoots never starts a shot in the middle of a dash.
      const dash = ENEMY_MOVES[enemy.getMoveName()].dashState;
      if (dash && enemy.state === dash) {
        return [];
      }
      const sees = enemy.canSee(player, room);
      if (attack.stare) {
        memory.stareFrames = sees ? (memory.stareFrames || 0) + 1 : 0; // starts over when sight is lost
      }
      if (enemy.attackTimer > 0 || !sees) {
        return [];
      }
      if (attack.stare && (memory.stareFrames || 0) < attack.stare) {
        return [];
      }
      const aim = shootAim(enemy, player, attack);
      if (aim.magSq() === 0) {
        return []; // no direction to aim, and a zero vector would give NaN
      }
      if (attack.inLine && !playerInShotLine(enemy, player, aim)) {
        return []; // not lined up yet: wait, and shoot the moment the player steps into the line
      }
      enemy.attackTimer = attack.cooldown;
      if (attack.slam) {
        // The pound comes up only after slam.every shots (default 1: after every shot), so it is
        // rarer than the shooting. If the player is out of range when it is due, it stays due.
        memory.shotsSinceSlam = (memory.shotsSinceSlam || 0) + 1;
        if (memory.shotsSinceSlam >= (attack.slam.every || 1)) {
          memory.nextAttack = "slam";
        }
      }
      memory.stareFrames = 0;
      faceAttackDirection(enemy, aim.x, aim.y);
      if (attack.windup > 0) {
        memory.aimDir = aim;
        enemy.setState("windup", attack.windup);
        return [];
      }
      const shots = fireShots(enemy, aim, attack);
      finishAttack(enemy, attack);
      if (attack.summon) {
        summonMinions(enemy, attack.summon, room);
      }
      return shots;
    },

    // A hit breaks the telegraphed shot, and the shooter waits a while before the next.
    interrupt: function (enemy, attack) {
      if (enemy.memory.activeAttack === "slam" && attack.slam) {
        ENEMY_ATTACKS.pound.interrupt(enemy, attack.slam);
        return;
      }
      enemy.setState("idle", 0);
      enemy.memory.aimDir = null;
      enemy.attackTimer = Math.max(enemy.attackTimer, Math.ceil(attack.cooldown / 2));
    }
  },

  // Melee does not fire anything. Enemy.meleeHit hurts the player during the attack state.
  melee: {
    run: function (enemy, player) {
      return [];
    },

    // A broken swing leaves the enemy open.
    interrupt: function (enemy, attack) {
      enemy.setState("recover", attack.recover);
    }
  },

  // Short range lightning. Once the player is in sight (and close, which the type's
  // detectionRange decides) it turns to the nearest of the four sides toward them, winds up, then
  // for attack.active frames (default ENEMY_SWING_FRAMES) there is a bolt attack.reach long in
  // front of it that hurts a player standing in it (Enemy.meleeHit does that part). It fires
  // nothing, like melee. The state goes windup, attack, recover, idle. With attack.inLine it only
  // starts when the player is already inside the bolt box on the side it would turn to, so it never
  // zaps at nothing.
  zap: {
    run: function (enemy, player, room) {
      const attack = enemy.getAttack();
      if (enemy.state === "windup" && enemy.stateTimer === 0) {
        enemy.setState("attack", attack.active || ENEMY_SWING_FRAMES);
        enemy.swingHit = false;
      } else if (enemy.state === "attack" && enemy.stateTimer === 0) {
        enemy.setState("recover", attack.recover);
      }
      if (stillRecovering(enemy) || enemy.state === "windup" || enemy.state === "attack") {
        return [];
      }
      if (enemy.attackTimer > 0 || !enemy.canSee(player, room)) {
        return [];
      }
      if (attack.inLine && !enemy.playerInZapLine(player, attack)) {
        return []; // not in any of the four bolts yet: wait, and zap the moment the player steps in
      }
      const toPlayer = enemy.directionTo(player);
      enemy.faceDirection(toPlayer.x, toPlayer.y); // the nearest of the four sides
      enemy.attackTimer = attack.cooldown;
      enemy.setState("windup", attack.windup);
      return [];
    },

    // A hit while it is winding up breaks the bolt.
    interrupt: function (enemy, attack) {
      enemy.setState("idle", 0);
      enemy.attackTimer = Math.max(enemy.attackTimer, Math.ceil(attack.cooldown / 2));
    }
  },

  // Calls lightning down from the sky. When the windup is over, a LightningStrike appears on the
  // spot where the player is standing. It only marks the spot for attack.delay frames, then
  // hurts whoever is there for attack.active frames. It is a projectile, so the run keeps it in
  // enemyProjectiles with the shots.
  strike: {
    run: function (enemy, player, room) {
      const attack = enemy.getAttack();
      if (stillRecovering(enemy)) {
        return [];
      }
      if (enemy.state === "windup") {
        if (enemy.stateTimer > 0) {
          return [];
        }
        finishAttack(enemy, attack);
        const spot = player.getCenter();
        const bolt = new LightningStrike(spot.x, spot.y, attack.damage, attack.delay, attack.active, attack.size);
        bolt.shooter = enemy.typeName; // the view looks up this type's lightning art
        return [bolt];
      }
      if (enemy.attackTimer > 0 || !enemy.canSee(player, room)) {
        return [];
      }
      const toPlayer = enemy.directionTo(player);
      enemy.faceDirection(toPlayer.x, toPlayer.y); // the calling pose faces the player
      enemy.attackTimer = attack.cooldown;
      enemy.setState("windup", attack.windup);
      return [];
    },

    // A hit while it is calling the lightning breaks the spell.
    interrupt: function (enemy, attack) {
      enemy.setState("idle", 0);
      enemy.attackTimer = Math.max(enemy.attackTimer, Math.ceil(attack.cooldown / 2));
    }
  }
});
