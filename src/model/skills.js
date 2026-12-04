// Skills: abilities the player uses with the E key (Shift picks which one E uses).
// What the player has learned lives in the Profile, so it carries over between runs; the cooldown
// and anything in progress live on the Player (see Player.useSkill and updateSkill).
// No p5 drawing calls, so Jasmine can test it without a canvas.
// Load after player.js and enemy.js.
//
// To add a skill, add a row to SKILL_DEFS:
//   name, description   what the player is told
//   cooldown            frames before it can be used again, counted from when it was used
//   duration            frames it lasts once used, 0 for something that happens at once, or
//                       Infinity for one that lasts until it is ended (see reuse)
//   canUse(player)      optional: false stops it being used right now
//   interruptsSwing     optional: true lets it be used in the middle of a sword swing
//   start(player, room) what happens when it is used
//   update(player, room) optional: runs every frame while it lasts
//   reuse(player, room) optional: what pressing E again while it lasts does. Return true if that
//                       did something.
//   end(player, room)   optional: what happens when it ends. Return false to hold it a little
//                       longer because it cannot end yet.
//   cooldownFromEnd     optional: true counts the cooldown from when it ends, not when it began
//   speedFactor         optional: how much of their walking speed the player has while it lasts

const FLASH_EFFECT_FRAMES = 20; // how long the ring of light is drawn
const MEND_EFFECT_FRAMES = 40; // how long the green glow of a mend is drawn
const SKILL_CHOICE_COUNT = 3; // how many skills a locked chest offers to pick from (see rollSkillChoices)

// The way the player faces during a frame of the drill's spin: two full turns over the frames.
function drillSpinFacing(frame, totalFrames) {
  const quarterTurns = Math.floor((Math.min(frame, totalFrames) / totalFrames) * 8);
  return SPIN_ORDER[quarterTurns % 4];
}

// How long a skill's ring or burst stays on screen is the view's business; the numbers that change
// how the game plays are here.
const SKILL_DEFS = Object.freeze({
  dash: Object.freeze({
    name: "Dash",
    description: "A quick burst the way you are walking (the way you face when standing still). "
      + "Nothing can hit you while it lasts, and it breaks off a sword swing.",
    cooldown: DASH_COOLDOWN,
    duration: 0,
    interruptsSwing: true,
    start(player) {
      player.dash(player.moveIntent);
    }
  }),
  flash: Object.freeze({
    name: "Flash",
    description: "A burst of light that stuns every enemy close to you.",
    cooldown: 480,
    duration: 0,
    radius: 140, // pixels from the player's middle
    stunFrames: 150,
    start(player, room) {
      const center = player.getCenter();
      let stunned = 0;
      for (const enemy of room.enemies) {
        if (enemy.isDead() || enemy.isSpawning()) {
          continue;
        }
        if (enemy.getCenter().dist(center) <= this.radius) {
          enemy.stun(this.stunFrames);
          stunned++;
        }
      }
      player.skillEffectKind = "flash";
      player.skillEffectTimer = FLASH_EFFECT_FRAMES;
      player.skillEffectRadius = this.radius;
      return stunned;
    }
  }),
  drill: Object.freeze({
    name: "Drill",
    description: "Spin down into the ground and tunnel through the walls inside a room, slower than "
      + "you walk. Nothing can hit you, but you cannot attack either. Press the key again to dig "
      + "back up; you also come up when you enter another room.",
    cooldown: 480, // counted from when the player comes back up
    cooldownFromEnd: true,
    duration: Infinity, // until the player digs up, or leaves the room
    speedFactor: 0.55, // of the walking speed, while underground
    buryFrames: 36, // the spin down into the ground, with no walking
    surfaceFrames: 24, // the spin back up
    reuseLabel: "Unearth", // what the HUD calls pressing it again
    canUse: (player) => !player.isAirborne(),
    start(player) {
      player.drillPhase = "burying";
      player.drillFrames = 0;
    },
    // Pressing it again, once fully buried: come up. Coming up inside a wall is not allowed, so the
    // player is moved to the nearest open floor first. With none in reach they stay down.
    reuse(player, room) {
      if (player.drillPhase !== "under") {
        return false;
      }
      if (room.collidesWithWall(player.getBounds())) {
        const spot = findOpenSpot(room, player);
        if (spot === null) {
          return false;
        }
        player.pos.set(spot.x, spot.y);
      }
      player.drillPhase = "surfacing";
      player.drillFrames = 0;
      return true;
    },
    // The spins: down into the ground, and back up out of it.
    update(player, room) {
      if (player.drillPhase === "under") {
        return;
      }
      player.drillFrames++;
      const total = player.drillPhase === "burying" ? this.buryFrames : this.surfaceFrames;
      player.facing = drillSpinFacing(player.drillFrames, total);
      if (player.drillFrames < total) {
        return;
      }
      if (player.drillPhase === "burying") {
        player.drillPhase = "under";
        player.drillFrames = 0;
      } else {
        player.endSkill(room);
      }
    },
    // Whatever ends the drill (digging up, leaving the room, dying) leaves the player on open floor.
    end(player, room) {
      if (room.collidesWithWall(player.getBounds())) {
        const spot = findOpenSpot(room, player);
        if (spot === null) {
          return false;
        }
        player.pos.set(spot.x, spot.y);
      }
      player.drillPhase = null;
      player.drillFrames = 0;
      return true;
    }
  }),
  mend: Object.freeze({
    name: "Mend",
    description: "Knit your wounds back together and win back a little health. "
      + "It does nothing, and does not need to recharge, while you are not hurt.",
    cooldown: 2400,
    duration: 0,
    healAmount: 1, // health points restored
    canUse: (player) => player.health < player.maxHealth,
    start(player) {
      player.heal(this.healAmount);
      player.skillEffectKind = "mend";
      player.skillEffectTimer = MEND_EFFECT_FRAMES;
      player.skillEffectRadius = 0;
      return this.healAmount;
    }
  }),
  basketball: Object.freeze({
    name: "Basketball",
    description: "Launch a basketball that bounces around the room and hurts enemies until it falls in a pit or you leave.",
    cooldown: 1200,
    duration: Infinity,
    cooldownFromEnd: true,
    start(player) {
      const directions = {
        up: new p5.Vector(0, -1),
        right: new p5.Vector(1, 0),
        down: new p5.Vector(0, 1),
        left: new p5.Vector(-1, 0)
      };
      const center = player.getCenter();
      player.basketballProjectile = new BasketballProjectile(
        center.x,
        center.y,
        directions[player.facing]
      );
    },
    update(player, room) {
      if (player.basketballProjectile === null || !player.basketballProjectile.alive) {
        player.endSkill(room);
      }
    },
    end(player) {
      if (player.basketballProjectile !== null) {
        player.basketballProjectile.alive = false;
        player.basketballProjectile = null;
      }
    }
  })
});

// The ids of every skill, in the order they are listed.
const SKILL_IDS = Object.freeze(Object.keys(SKILL_DEFS));

// The nearest spot to this entity where its box is clear of walls and pits, found by looking in a
// ring around it that grows a little at a time, up to ten tiles out. Returns a p5.Vector, or null
// when there is none. Leaves the entity where it was.
function findOpenSpot(room, entity) {
  const start = entity.pos.copy();
  const reach = room.tileSize * 10;
  for (let radius = 2; radius <= reach; radius += 2) {
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      entity.pos.set(start.x + Math.cos(angle) * radius, start.y + Math.sin(angle) * radius);
      const bounds = entity.getBounds();
      if (!room.collidesWithWall(bounds) && room.pitTilesUnder(bounds).length === 0) {
        const spot = entity.pos.copy();
        entity.pos.set(start.x, start.y);
        return spot;
      }
    }
  }
  entity.pos.set(start.x, start.y);
  return null;
}

// The skills a treasure chest offers the player to pick one from: up to `count` of the ones the
// profile does not know yet, in the order they are listed in SKILL_DEFS. When there are more than
// that to choose from, which ones are offered is random (from rng). Returns a list of ids, empty
// when the player already knows every skill.
function rollSkillChoices(profile, rng = Math.random, count = SKILL_CHOICE_COUNT) {
  const unknown = SKILL_IDS.filter((id) => !profile.hasSkill(id));
  if (unknown.length <= count) {
    return unknown;
  }
  return shuffled(unknown, rng).slice(0, count)
    .sort((a, b) => SKILL_IDS.indexOf(a) - SKILL_IDS.indexOf(b));
}

// Teaches the profile a skill: unlocks it, and puts it on the E key if nothing is there yet.
// Returns false for something that is not a skill, or one the player already knows. (Treasure
// chests use this.)
function learnSkill(profile, skillId) {
  if (!Object.prototype.hasOwnProperty.call(SKILL_DEFS, skillId) || !profile.unlockSkill(skillId)) {
    return false;
  }
  if (profile.equippedSkill === null) {
    profile.equipSkill(skillId);
  }
  return true;
}
