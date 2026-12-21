// The party: a team of three picked from the characters the player owns (profile.ownedCharacters;
// Pyra, Frost, Volt and Marin from the start, the rest of CHARACTER_DEFS once something unlocks
// them). Each has their own health, weapon, artifacts, aura, energy and Ancestral Echo stacks; one
// of the team at a time is out, and the Player (player.js) is their body. The owned ones off the
// team wait on the bench, keeping what they wear.
// Model code: no p5 drawing calls. Load after items.js, weapons.js, artifact-system.js,
// elemental-system.js and player-stats.js.

const SWAP_COOLDOWN = 60; // frames between swaps
const ENERGY_BENCH_SHARE = 0.6; // the share of energy those waiting get when the one out gets some

// weaponType is "melee" or "staff": a character only holds that kind. color tints their shirt.
// unlock is "starter" (owned from the start, and listed in DEFAULT_OWNED_CHARACTERS) or "gacha"
// (locked until granted). lore is a line or two for the roster screen.
// maxEnergy is what their burst needs. weapon (a WEAPON_DEFS name) is what they start with.
const CHARACTER_DEFS = Object.freeze([
  Object.freeze({
    id: "pyra", name: "Pyra", element: "Fire", weaponType: "staff", weapon: "Fireballer",
    color: "#ff8c28", maxEnergy: 60, unlock: "starter",
    base: Object.freeze({ hp: 8, atk: 11, def: 4, speed: BASE_SPEED })
  }),
  Object.freeze({
    id: "frost", name: "Frost", element: "Ice", weaponType: "melee", weapon: "DefaultSword",
    color: "#78d2ff", maxEnergy: 60, unlock: "starter",
    base: Object.freeze({ hp: 10, atk: 10, def: 6, speed: BASE_SPEED })
  }),
  Object.freeze({
    id: "volt", name: "Volt", element: "Electric", weaponType: "staff", weapon: "Dreamcatcher",
    color: "#be82ff", maxEnergy: 80, unlock: "starter",
    base: Object.freeze({ hp: 8, atk: 10, def: 5, speed: BASE_SPEED })
  }),
  Object.freeze({
    id: "marin", name: "Marin", element: "Water", weaponType: "staff", weapon: "Tidecaller",
    color: "#2858e8", maxEnergy: 70, unlock: "starter",
    base: Object.freeze({ hp: 9, atk: 10, def: 5, speed: BASE_SPEED })
  }),
  // ---- Batch 1 of the wider roster: locked until something grants them (the gacha, later) ----
  Object.freeze({
    id: "zephra", name: "Zephra", element: "Wind", weaponType: "staff", weapon: "Dreamcatcher",
    color: "#7fe6c0", maxEnergy: 70, unlock: "gacha",
    lore: "A ridge courier who learned the high passes by listening. Her scarf is never still.",
    base: Object.freeze({ hp: 8, atk: 10, def: 4, speed: BASE_SPEED })
  }),
  Object.freeze({
    id: "aerin", name: "Aerin", element: "Wind", weaponType: "melee", weapon: "DefaultSword",
    color: "#b8f4dc", maxEnergy: 60, unlock: "gacha",
    lore: "A kite-rider's apprentice who cuts the air before she cuts anything else.",
    base: Object.freeze({ hp: 9, atk: 10, def: 5, speed: BASE_SPEED })
  }),
  Object.freeze({
    id: "terrak", name: "Terrak", element: "Earth", weaponType: "melee", weapon: "DefaultSword",
    color: "#d9a441", maxEnergy: 60, unlock: "gacha",
    lore: "A quarry foreman with a stone-cutter's patience and a shield-maker's stubbornness.",
    base: Object.freeze({ hp: 11, atk: 9, def: 7, speed: BASE_SPEED })
  }),
  Object.freeze({
    id: "onyxa", name: "Onyxa", element: "Earth", weaponType: "staff", weapon: "Fireballer",
    color: "#a8782c", maxEnergy: 70, unlock: "gacha",
    lore: "A gem-reader who hears where the ground is hollow and where it will hold.",
    base: Object.freeze({ hp: 9, atk: 10, def: 6, speed: BASE_SPEED })
  }),
  Object.freeze({
    id: "ashka", name: "Ashka", element: "Fire", weaponType: "melee", weapon: "DefaultSword",
    color: "#ff6a3c", maxEnergy: 60, unlock: "gacha",
    lore: "A forge-yard runner who treats every fight as a quench that has not happened yet.",
    base: Object.freeze({ hp: 9, atk: 11, def: 4, speed: BASE_SPEED })
  }),
  Object.freeze({
    id: "nivara", name: "Nivara", element: "Ice", weaponType: "staff", weapon: "Freezer",
    color: "#9fdcff", maxEnergy: 70, unlock: "gacha",
    lore: "A hermit of the glacier chapels who sings in a key that frost can follow.",
    base: Object.freeze({ hp: 8, atk: 10, def: 5, speed: BASE_SPEED })
  }),
  Object.freeze({
    id: "brontel", name: "Brontel", element: "Electric", weaponType: "melee", weapon: "DefaultSword",
    color: "#c9a0ff", maxEnergy: 80, unlock: "gacha",
    lore: "A lightning-rod keeper who has been struck so often he considers it small talk.",
    base: Object.freeze({ hp: 10, atk: 10, def: 5, speed: BASE_SPEED })
  }),
  Object.freeze({
    id: "merrow", name: "Merrow", element: "Water", weaponType: "staff", weapon: "Tidecaller",
    color: "#4a8cf0", maxEnergy: 70, unlock: "gacha",
    lore: "A canal-boat singer whose songs are mostly about the weather and partly about debts.",
    base: Object.freeze({ hp: 9, atk: 10, def: 5, speed: BASE_SPEED })
  })
]);

const TEAM_SIZE = 3;
const DEFAULT_TEAM = Object.freeze(["pyra", "frost", "volt"]);

const GEAR_SLOTS = Object.freeze(["weapon", ...ARTIFACT_SLOTS]);

class Character {
  constructor(def, profile) {
    this.id = def.id;
    this.name = def.name;
    this.element = def.element;
    this.weaponType = def.weaponType;
    this.color = def.color;
    this.base = def.base;
    this.profile = profile; // the stat levels bought count for every member
    // The items worn: a Weapon, and an ArtifactItem in each artifact slot, or null.
    this.gear = Object.fromEntries(GEAR_SLOTS.map((slot) => [slot, null]));
    this.gear.weapon = createWeapon(def.weapon);
    this.aura = new ElementalAura();
    this.stacks = createEchoStacks();
    this.maxEnergy = def.maxEnergy;
    this.energy = 0;
    this.skillCooldown = 0; // frames before their elemental skill can be cast again
    this._health = this.maxHealth;
  }

  get weapon() {
    return this.gear.weapon;
  }

  // The artifacts worn, as artifact-system.js takes them.
  get loadout() {
    return Object.fromEntries(ARTIFACT_SLOTS.map(
      (slot) => [slot, this.gear[slot] === null ? null : this.gear[slot].artifact]));
  }

  // { hp, atk, def, speed }: the character's own, plus levels bought, artifacts and stacks.
  get stats() {
    const leveled = applyStatLevels(this.base, this.profile.statLevels);
    return computeStats(leveled, this.loadout, this.stacks);
  }

  get maxHealth() {
    return this.stats.hp;
  }

  // Health never shows above max health: taking off an HP artifact trims it down.
  get health() {
    if (this._health > this.maxHealth) {
      this._health = this.maxHealth;
    }
    return this._health;
  }

  set health(value) {
    this._health = value;
  }

  isDown() {
    return this.health <= 0;
  }

  // What elemental and Physical damage is multiplied by: the set's Ancestral Echo.
  getDamageMultiplier() {
    return getDamageMultiplier(this.loadout, this.stacks);
  }

  // The gear slot an item goes in, or null for something nobody wears.
  slotFor(item) {
    if (item instanceof Weapon) {
      return "weapon";
    }
    return item instanceof ArtifactItem ? item.artifact.slot : null;
  }

  canEquip(item) {
    if (item instanceof Weapon) {
      return item instanceof (this.weaponType === "melee" ? MeleeWeapon : ProjectileWeapon);
    }
    return item instanceof ArtifactItem;
  }

  // Puts an item on and hands back what was in its slot (or null). The bag is not involved; see
  // PlayerInventory.equip for that. Throws for something this character cannot wear.
  equip(item) {
    if (!this.canEquip(item)) {
      throw new TypeError(this.name + " cannot equip " + (item ? item.name : item));
    }
    const slot = this.slotFor(item);
    const previous = this.gear[slot];
    this.gear[slot] = item;
    return previous;
  }

  // Takes an artifact off and returns it, or null. A weapon only comes off for another one, so
  // nobody is ever unarmed.
  unequip(slot) {
    if (!ARTIFACT_SLOTS.includes(slot)) {
      return null;
    }
    const item = this.gear[slot];
    this.gear[slot] = null;
    return item;
  }

  // The dead stay dead.
  heal(amount) {
    if (!this.isDown() && amount > 0) {
      this.health = Math.min(this.maxHealth, this.health + amount);
    }
  }

  gainEnergy(amount) {
    this.energy = Math.min(this.maxEnergy, this.energy + Math.max(0, amount));
  }

  // Takes energy for a burst. Returns false, and takes nothing, when there is not enough.
  spendEnergy(cost) {
    if (cost > this.energy) {
      return false;
    }
    this.energy -= cost;
    return true;
  }
}

class PartyManager {
  constructor(profile = new Profile()) {
    this.profile = profile;
    this.roster = CHARACTER_DEFS.map((def) => new Character(def, profile)); // everyone, owned or not
    this.members = DEFAULT_TEAM.map((id) => this.member(id)); // the team, in swap key order
    this.activeIndex = 0;
    this.swapCooldown = 0; // frames before the next swap
    this.buffs = new PartyBuffs(); // Superconduct's, shared by everyone
  }

  active() {
    return this.members[this.activeIndex];
  }

  // Anyone by id, on the team or not.
  member(id) {
    return this.roster.find((m) => m.id === id) || null;
  }

  // True when the player has unlocked this character.
  owns(id) {
    return this.member(id) !== null && this.profile.owns(id);
  }

  // Everyone the player owns, in roster order.
  owned() {
    return this.roster.filter((m) => this.profile.owns(m.id));
  }

  // The owned characters not on the team.
  bench() {
    return this.owned().filter((m) => !this.members.includes(m));
  }

  // Makes these the team, in order. The one out stays out if they are still on it, or else whoever
  // takes their slot does. Returns false, changing nothing, unless the ids are TEAM_SIZE different
  // characters the player owns.
  setTeam(ids) {
    if (!Array.isArray(ids) || ids.length !== TEAM_SIZE || new Set(ids).size !== TEAM_SIZE
        || ids.some((id) => !this.owns(id))) {
      return false;
    }
    const out = this.active();
    this.members = ids.map((id) => this.member(id));
    if (this.members.includes(out)) {
      this.activeIndex = this.members.indexOf(out);
    }
    return true;
  }

  // Puts a benched character in a team slot. Whoever leaves loses what only lasts a fight.
  replace(slot, id) {
    const leaving = this.members[slot];
    const ids = this.members.map((m) => m.id);
    if (!leaving || ids.includes(id)) {
      return false;
    }
    ids[slot] = id;
    if (!this.setTeam(ids)) {
      return false;
    }
    leaving.aura.clear();
    leaving.stacks = createEchoStacks();
    return true;
  }

  // Who holds (or would hold) an item: the one out when they can, or else the first on the team who
  // can, or else someone on the bench (a sword when Frost is not on the team).
  wielderFor(item) {
    if (this.active().canEquip(item)) {
      return this.active();
    }
    return this.members.find((m) => m.canEquip(item))
      || this.owned().find((m) => m.canEquip(item)) || null;
  }

  // The next member after the one out who is still standing, or -1.
  nextLivingIndex() {
    const count = this.members.length;
    for (let step = 1; step < count; step++) {
      const index = (this.activeIndex + step) % count;
      if (!this.members[index].isDown()) {
        return index;
      }
    }
    return -1;
  }

  // Brings out the member at index. Returns false during the cooldown, or when there is no such
  // member, they are down or they are already out.
  swapTo(index) {
    const member = this.members[index];
    if (this.swapCooldown > 0 || !member || member.isDown() || index === this.activeIndex) {
      return false;
    }
    this.activeIndex = index;
    this.swapCooldown = SWAP_COOLDOWN;
    return true;
  }

  // When the one out has been downed, brings out the next living member, cooldown or not. Returns
  // the member who fell, or null when nobody changed.
  leaveDowned() {
    const fallen = this.active();
    const next = this.nextLivingIndex();
    if (!fallen.isDown() || next === -1) {
      return null;
    }
    fallen.aura.clear();
    fallen.stacks = createEchoStacks();
    this.activeIndex = next;
    this.swapCooldown = SWAP_COOLDOWN;
    return fallen;
  }

  // True once everyone is down.
  isWiped() {
    return this.members.every((m) => m.isDown());
  }

  totalHealth() {
    return this.members.reduce((sum, m) => sum + m.health, 0);
  }

  // Everyone on their feet at full health, the bench too.
  restore() {
    for (const member of this.roster) {
      member.health = member.maxHealth;
    }
  }

  // Drops what only lasts a fight.
  clearEffects() {
    for (const member of this.roster) {
      member.aura.clear();
      member.stacks = createEchoStacks();
      member.skillCooldown = 0;
    }
    this.buffs = new PartyBuffs();
    this.swapCooldown = 0;
  }

  // Energy for the one out, and a share of it for each of the others.
  gainEnergy(amount, benchShare = ENERGY_BENCH_SHARE) {
    this.members.forEach((member, index) => {
      member.gainEnergy(index === this.activeIndex ? amount : amount * benchShare);
    });
  }

  // A reaction or kill by the one out (see addEchoStack in artifact-system.js).
  addEchoStack() {
    const member = this.active();
    member.stacks = addEchoStack(member.stacks, member.loadout);
  }

  // Call once per frame.
  update() {
    if (this.swapCooldown > 0) {
      this.swapCooldown--;
    }
    this.buffs.update();
    for (const member of this.roster) {
      member.aura.update();
      member.stacks = tickEchoStacks(member.stacks);
      member.skillCooldown = Math.max(0, member.skillCooldown - 1); // waiting members recover too
    }
  }
}
