// Turns held keys into a direction, using the active key bindings (key-bindings.js). The sketch
// passes in p5's keyIsDown. With no bindings given, the default preset is used.

function isAnyKeyDown(isDown, codes = []) {
  return codes.some((code) => isDown(code));
}

function getMoveDirection(isDown, bindings = new KeyBindings()) {
  let x = 0;
  let y = 0;
  if (isAnyKeyDown(isDown, bindings.keys.moveLeft)) {
    x -= 1;
  }
  if (isAnyKeyDown(isDown, bindings.keys.moveRight)) {
    x += 1;
  }
  if (isAnyKeyDown(isDown, bindings.keys.moveUp)) {
    y -= 1;
  }
  if (isAnyKeyDown(isDown, bindings.keys.moveDown)) {
    y += 1;
  }
  return new p5.Vector(x, y);
}

// The way to attack. A preset with one fire key (Classic) attacks the way the player faces.
function getFireDirection(isDown, bindings = new KeyBindings(), facing = new p5.Vector(0, 1)) {
  if (isAnyKeyDown(isDown, bindings.keys.fire)) {
    return facing.copy();
  }
  if (isAnyKeyDown(isDown, bindings.keys.fireUp)) {
    return new p5.Vector(0, -1);
  }
  if (isAnyKeyDown(isDown, bindings.keys.fireDown)) {
    return new p5.Vector(0, 1);
  }
  if (isAnyKeyDown(isDown, bindings.keys.fireLeft)) {
    return new p5.Vector(-1, 0);
  }
  if (isAnyKeyDown(isDown, bindings.keys.fireRight)) {
    return new p5.Vector(1, 0);
  }
  return new p5.Vector(0, 0);
}

// True while a movement, attack or casting key is held.
function isGameplayInputHeld(isDown, bindings = new KeyBindings()) {
  const actions = [
    "moveUp", "moveDown", "moveLeft", "moveRight",
    "melee", "fire", "fireUp", "fireDown", "fireLeft", "fireRight",
    "elementalSkill", "elementalBurst"
  ];
  return actions.some((action) => isAnyKeyDown(isDown, bindings.keys[action]));
}
