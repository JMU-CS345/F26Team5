function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
        a.y < b.y + b.h && a.y + a.h > b.y;
}

// Applies an enemy projectile to the player. Returns true on a hit.
function projectileHitsPlayer(projectile, player) {
  if (player.isDead() || player.isFalling() || !projectile.alive) {
    return false;
  }
  if (typeof projectile.canHurt === "function" && !projectile.canHurt()) {
    return false; // a lightning strike that is only warning yet
  }
  if (!rectsOverlap(projectile.getBounds(), player.getBounds())) {
    return false;
  }
  // The shot shoves the player along its path (a strike shoves them away from its middle).
  const shove = typeof projectile.hitDirection === "function" ? projectile.hitDirection(player) : projectile.vel;
  player.takeDamage(projectile.damage, shove);
  if (typeof projectile.onHit === "function") {
    projectile.onHit();
  } else {
    projectile.alive = false;
  }
  return true;
}

// Collects every overlapping drop that fits. Uncollected drops remain in the room.
function pickupItemDrops(player, room) {
  const collected = [];
  const remaining = [];
  for (const drop of room.items) {
    const overlaps = rectsOverlap(player.getBounds(), drop.getBounds());
    if (!overlaps) {
      drop.heldBack = false; // a dropped item can be picked up once the player has stepped off it
    }
    if (drop.collectible === false || drop.heldBack || !overlaps
        || !player.inventory.canAdd(drop.item, drop.quantity)) {
      remaining.push(drop);
      continue;
    }
    try {
      player.inventory.add(drop.item, drop.quantity);
      collected.push(drop);
    } catch (error) {
      remaining.push(drop);
    }
  }
  room.items = remaining;
  return collected;
}
