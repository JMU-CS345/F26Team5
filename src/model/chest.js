// A treasure chest standing in a room (a C in its template). It opens once, throwing out gold and
// a weapon and a piece of gear. A locked chest (a red, blue or green one: 1, 2 or 3 in a template) opens only for a key
// of its color from the player's bag, uses the key up, and offers a choice of skills to learn
// instead of a weapon. No p5 drawing calls.
// Load after money.js, weapon-gen.js, armor-gen.js, compare.js and locks.js. (It also uses skills.js, but only
// when a chest is opened, so that can load later.)

const CHEST_SIZE = 14; // pixels, the size of its art
const CHEST_REACH = 28; // pixels between middles within which the player can open it
// Gold in a chest: this many coins' worth (10 each), times the depth.
const CHEST_MIN_COINS = 4;
const CHEST_MAX_COINS = 10;
// After this many chests in a row with nothing rare or better, the next is at least rare.
const BAD_LUCK_CHESTS = 4;
// A locked chest opened by a player who already knows every skill pays out in treasure instead:
// a weapon that is at least rare, and this many times the gold of a plain chest.
const LOCKED_CHEST_GOLD_FACTOR = 2;

class Chest {
  // x, y is the top-left corner. lockColor is the color of the key it needs (one of LOCK_COLORS), or
  // null for an ordinary chest, which anyone can open.
  constructor(x, y, lockColor = null) {
    if (lockColor !== null && !LOCK_COLORS.includes(lockColor)) {
      throw new TypeError("lockColor must be null or one of " + LOCK_COLORS.join(", "));
    }
    this.x = x;
    this.y = y;
    this.size = CHEST_SIZE;
    this.lockColor = lockColor;
    this.opened = false;
    this.openFrames = 0; // frames since it was opened, for the animation
    this.rarity = null; // of the weapon inside, once opened: the color of the light beam
    this.skillChoices = []; // a locked chest, once opened: the ids of the skills it offers
    this.learnedSkill = null; // and the one the player picked from them, once they have
  }

  // True for a chest that is still shut and needs a key.
  isLocked() {
    return this.lockColor !== null && !this.opened;
  }

  // True when it is shut and this player can open it now: any player for an ordinary chest, one with
  // a key of its color in their bag for a locked one.
  canBeOpenedBy(player) {
    if (this.opened) {
      return false;
    }
    return this.lockColor === null || hasKey(player.inventory, this.lockColor);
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

  // Opens it. An ordinary chest throws its loot into the run's room. A locked one uses up the
  // player's key and offers skills to pick from (skillChoices; see chooseSkill), or throws treasure
  // out when there is no skill left to learn. Returns false when nothing was opened: it was already
  // open, or it is locked and the player has no key for it (then nothing is used up).
  open(run, rng = Math.random) {
    if (this.opened) {
      return false;
    }
    if (this.lockColor !== null) {
      return this.unlock(run, rng);
    }
    this.opened = true;
    this.dropLoot(run, rng, rollChestWeapon(run, rng, run.stage + 1), 1);
    return true;
  }

  // The locked chest's part of open.
  unlock(run, rng) {
    if (!takeKey(run.player.inventory, this.lockColor)) {
      return false;
    }
    this.opened = true;
    this.skillChoices = rollSkillChoices(run.player.profile, rng);
    if (this.skillChoices.length === 0) {
      const weapon = generateWeapon(rng, { depth: run.stage + 1, source: "chest", floor: "rare" });
      this.dropLoot(run, rng, weapon, LOCKED_CHEST_GOLD_FACTOR);
    }
    return true;
  }

  // The player's pick from skillChoices: teaches the profile the skill. Returns false for a skill
  // the chest did not offer, or when one has been picked already.
  chooseSkill(profile, skillId) {
    if (this.learnedSkill !== null || !this.skillChoices.includes(skillId)
        || !learnSkill(profile, skillId)) {
      return false;
    }
    this.learnedSkill = skillId;
    return true;
  }

  // True from the moment a locked chest is opened until the player has picked a skill from it.
  isOfferingSkills() {
    return this.opened && this.skillChoices.length > 0 && this.learnedSkill === null;
  }

  // Throws gold (this many times a plain chest's) and the weapon out of the chest.
  dropLoot(run, rng, weapon, goldFactor) {
    const depth = run.stage + 1;
    this.rarity = weapon.rarity;
    const center = this.getCenter();
    const gold = randInt(CHEST_MIN_COINS, CHEST_MAX_COINS, rng) * 10 * depth * goldFactor;
    run.room.items.push(...tossMoney(makeChange(gold), center.x, center.y, rng));
    // The weapon lands just below the chest, or on it when something is in the way there.
    const x = center.x - ITEM_DROP_SIZE / 2;
    let y = this.y + this.size + 2;
    if (!moneyFitsAt(run.room, x, y, ITEM_DROP_SIZE, ITEM_DROP_SIZE)) {
      y = this.y;
    }
    run.room.items.push(makeChoiceDrop(x, y, weapon));
    // Gear is rolled with the same odds and lands beside the weapon, or on it if there is no room.
    const gear = generateArmor(rng, { depth, source: "chest" });
    let gearX = x + ITEM_DROP_SIZE + 4;
    if (!moneyFitsAt(run.room, gearX, y, ITEM_DROP_SIZE, ITEM_DROP_SIZE)) {
      gearX = x - ITEM_DROP_SIZE - 4;
      if (!moneyFitsAt(run.room, gearX, y, ITEM_DROP_SIZE, ITEM_DROP_SIZE)) {
        gearX = x;
      }
    }
    run.room.items.push(makeChoiceDrop(gearX, y, gear));
    const rank = (id) => RARITIES.findIndex((r) => r.id === id);
    if (rank(gear.rarity) > rank(this.rarity)) {
      this.rarity = gear.rarity; // the beam shows the best thing inside
    }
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
