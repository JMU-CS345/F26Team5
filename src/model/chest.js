// A treasure chest standing in a room (a C in its template). It opens once, throwing out gold and
// a weapon. No p5 drawing calls. Load after money.js, weapon-gen.js and compare.js.

const CHEST_SIZE = 14; // pixels, the size of its art
const CHEST_REACH = 28; // pixels between middles within which the player can open it
// Gold in a chest: this many coins' worth (10 each), times the depth.
const CHEST_MIN_COINS = 4;
const CHEST_MAX_COINS = 10;
// After this many chests in a row with nothing rare or better, the next is at least rare.
const BAD_LUCK_CHESTS = 4;

class Chest {
  // x, y is the top-left corner.
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.size = CHEST_SIZE;
    this.opened = false;
    this.openFrames = 0; // frames since it was opened, for the animation
    this.rarity = null; // of the weapon inside, once opened: the color of the light beam
  }

  getCenter() {
    return new p5.Vector(this.x + this.size / 2, this.y + this.size / 2);
  }

  isPlayerNear(player) {
    return p5.Vector.dist(this.getCenter(), player.getCenter()) <= CHEST_REACH;
  }

  update() {
    if (this.opened) {
      this.openFrames++;
    }
  }

  // Throws the loot into the run's room. Returns false if it was already open.
  open(run, rng = Math.random) {
    if (this.opened) {
      return false;
    }
    this.opened = true;
    const depth = run.stage + 1;
    const weapon = rollChestWeapon(run, rng, depth);
    this.rarity = weapon.rarity;
    const center = this.getCenter();
    const gold = randInt(CHEST_MIN_COINS, CHEST_MAX_COINS, rng) * 10 * depth;
    run.room.items.push(...tossMoney(makeChange(gold), center.x, center.y, rng));
    // The weapon lands just below the chest, or on it when something is in the way there.
    const x = center.x - ITEM_DROP_SIZE / 2;
    let y = this.y + this.size + 2;
    if (!moneyFitsAt(run.room, x, y, ITEM_DROP_SIZE, ITEM_DROP_SIZE)) {
      y = this.y;
    }
    run.room.items.push(makeWeaponDrop(x, y, weapon));
    return true;
  }
}

// A chest's weapon, with bad-luck protection: run.chestsSinceRare counts the chests in a row that
// held nothing rare or better.
function rollChestWeapon(run, rng, depth) {
  let floor = "common";
  if (run.chestsSinceRare >= BAD_LUCK_CHESTS) {
    floor = "rare";
  }
  const weapon = generateWeapon(rng, { depth, source: "chest", floor });
  const rank = (id) => RARITIES.findIndex((r) => r.id === id);
  if (rank(weapon.rarity) >= rank("rare")) {
    run.chestsSinceRare = 0;
  } else {
    run.chestsSinceRare++;
  }
  return weapon;
}
