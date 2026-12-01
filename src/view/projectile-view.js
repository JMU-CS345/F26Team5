// Drawing code for projectiles.
// Reads the model, never changes it.

function drawProjectile(p) {
  if (drawWeaponShot(p)) {
    return; // a weapon's shot has its own picture
  }
  noStroke();
  const [r, g, b] = getElementColor(p.element) || [255, 220, 80];
  fill(r, g, b);
  rect(p.pos.x, p.pos.y, p.length, p.width);
}
