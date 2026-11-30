// Skills: abilities the player learns and uses with the E key (Shift picks which one E uses).
// What the player has learned lives in the Profile, so it carries over between runs; the cooldown
// and anything in progress live on the Player (see Player.useSkill and updateSkill).
// No p5 drawing calls, so Jasmine can test it without a canvas.
// Load after player.js and enemy.js.
//
// To add a skill, add a row to SKILL_DEFS:
//   name, description   what the player is told
//   cooldown            frames before it can be used again, counted from when it was used
//   duration            frames it lasts once used, or 0 for something that happens at once
//   canUse(player)      optional: false stops it being used right now
//   start(player, room) what happens when it is used
//   end(player, room)   optional: what happens when its duration runs out. Return false to hold it
//                       a little longer because it cannot end yet.

const FLASH_EFFECT_FRAMES = 20; // how long the ring of light is drawn

// How long a skill's ring or burst stays on screen is the view's business; the numbers that change
// how the game plays are here.
const SKILL_DEFS = Object.freeze({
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
      player.skillEffectTimer = FLASH_EFFECT_FRAMES;
      player.skillEffectRadius = this.radius;
      return stunned;
    }
  }),
  drill: Object.freeze({
    name: "Drill",
    description: "Dig underground and move through the walls inside a room. Nothing can hit you, "
      + "but you cannot attack either, and you come back up wherever you are when it ends.",
    cooldown: 600,
    duration: 120,
    canUse: (player) => !player.isAirborne(),
    start() {},
    end(player, room) {
      // Coming up inside a wall is not allowed: move to the nearest open floor first.
      if (!room.collidesWithWall(player.getBounds())) {
        return true;
      }
      const spot = findOpenSpot(room, player);
      if (spot === null) {
        return false;
      }
      player.pos.set(spot.x, spot.y);
      return true;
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
