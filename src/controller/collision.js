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
  if (typeof projectile.hitsPlayer === "function"
      ? !projectile.hitsPlayer(player)
      : !rectsOverlap(projectile.getBounds(), player.getBounds())) {
    return false;
  }
  if (!overlapsInHeight(projectile, player)) {
    return false; // the player is jumping over it
  }
  if (player.isUntouchable()) {
    return false; // the player is underground: the shot flies on over them
  }
  if (projectile.hypnotizes) {
    player.hypnotize(projectile.hypnotizes);
    projectile.alive = false;
    return true;
  }
  // The shot shoves the player along its path (a strike shoves them away from its middle).
  const shove = typeof projectile.hitDirection === "function" ? projectile.hitDirection(player) : projectile.vel;
  player.takeDamage(projectile.damage, shove, { element: projectile.element });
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
    // A jumping player flies over floor pickups, and a drilling player cannot collect them.
    const horizontalOverlap = rectsOverlap(player.getBounds(), drop.getBounds());
    if (!horizontalOverlap) {
      drop.heldBack = false; // a dropped item can be picked up once the player has stepped off it
    }
    const overlaps = !player.isDrilling() && horizontalOverlap && overlapsInHeight(player, drop);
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
