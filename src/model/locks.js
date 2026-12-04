// Locks and keys: what a key of each color is called, how a key is made, and how a locked chest
// finds one in the player's bag and uses it up. No p5 drawing calls, so Jasmine can test it
// without a canvas. Load after items.js and player-inventory.js, and before chest.js.
//
// The colors themselves (LOCK_COLORS) and the Key item are in items.js. To add a color, add it
// there and a row to LOCK_TYPES here, then give the chest and the key a picture (view/loot-view.js).

const LOCK_TYPES = Object.freeze({
  red: Object.freeze({ name: "Red", keyName: "Red Key" }),
  blue: Object.freeze({ name: "Blue", keyName: "Blue Key" }),
  green: Object.freeze({ name: "Green", keyName: "Green Key" })
});

// The id a key of this color has (so every red key stacks with every other).
function keyIdFor(color) {
  return color + "-key";
}

// A new key of this color. Throws for a color there is no lock for.
function createKey(color) {
  if (!Object.prototype.hasOwnProperty.call(LOCK_TYPES, color)) {
    throw new RangeError("unknown lock color: " + color);
  }
  return new Key({
    id: keyIdFor(color),
    name: LOCK_TYPES[color].keyName,
    color,
    description: "Opens a " + color + " locked chest. It is used up when it does."
  });
}

// True when the bag holds a key of this color.
function hasKey(inventory, color) {
  return LOCK_COLORS.includes(color) && inventory.quantityOf(keyIdFor(color)) > 0;
}

// Takes one key of this color out of the bag. Returns false (and takes nothing) when there is none.
function takeKey(inventory, color) {
  if (!hasKey(inventory, color)) {
    return false;
  }
  inventory.remove(keyIdFor(color), 1);
  return true;
}
