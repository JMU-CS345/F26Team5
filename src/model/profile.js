// The profile: what the player keeps from one run to the next. Experience points, the levels
// bought in each stat stay through a wipe, winning and Continue, and are wiped by New Run on the
// title screen (reset). Gold, weapons and gear are not here: they belong to the saved game.
// No p5 drawing calls and no direct use of the browser, so Jasmine can test it. Saving takes a
// storage (anything with getItem and setItem, like the browser's localStorage) as an argument.
// Load after player-stats.js, and before game.js runs (the Game makes a Profile).

const PROFILE_STORAGE_KEY = "mage-quest-profile"; // the name it is saved under in the browser
const PROFILE_VERSION = 3; // goes in the saved data, in case its shape ever has to change

// The characters everyone owns from the start (the starter ones in CHARACTER_DEFS, party-manager.js).
// Others are locked until something grants them (the gacha, later).
const DEFAULT_OWNED_CHARACTERS = Object.freeze(["pyra", "frost", "volt", "marin"]);

// A whole number of 0 or more, or 0 for anything else. Used when reading saved data, which could
// have been edited or damaged, so that a bad value never gets into the game.
function wholeNumberOrZero(value) {
  return Number.isInteger(value) && value >= 0 ? value : 0;
}

class Profile {
  constructor() {
    this.xp = 0; // experience points not spent yet
    this.statLevels = {}; // levels bought in each stat, by stat name. Starts at 0 for every stat
    for (const statName of STAT_NAMES) {
      this.statLevels[statName] = 0;
    }
    this.ownedCharacters = [...DEFAULT_OWNED_CHARACTERS]; // ids; always holds the starters
    this.wins = 0; // wins counted before the world was persistent: kept, though nothing adds to it
    this.onChange = null; // a function called after every change, so the sketch can save
  }

  _changed() {
    if (typeof this.onChange === "function") {
      this.onChange(this);
    }
  }

  // Adds experience points, a whole number of them. Returns the new total.
  gainXp(amount) {
    if (!Number.isInteger(amount) || amount < 0) {
      throw new TypeError("experience must be a whole number of 0 or more");
    }
    this.xp += amount;
    this._changed();
    return this.xp;
  }

  // Takes experience points off, when the player has that many. Returns false (and changes
  // nothing) when they do not.
  spendXp(amount) {
    if (!Number.isInteger(amount) || amount < 0) {
      throw new TypeError("experience must be a whole number of 0 or more");
    }
    if (amount > this.xp) {
      return false;
    }
    this.xp -= amount;
    this._changed();
    return true;
  }

  // Raises a stat by one level and returns its new level. This does not charge anything: whoever
  // sells the level takes the experience first (see spendXp).
  raiseStat(statName) {
    if (!Object.prototype.hasOwnProperty.call(this.statLevels, statName)) {
      throw new RangeError("unknown stat: " + statName);
    }
    this.statLevels[statName]++;
    this._changed();
    return this.statLevels[statName];
  }

  owns(id) {
    return this.ownedCharacters.includes(id);
  }

  // Unlocks a character by id. Returns false when they were already owned or the id is no text.
  // Whether the id is a real character is for PartyManager to say, so this stays free of it.
  grantCharacter(id) {
    if (typeof id !== "string" || id === "" || this.owns(id)) {
      return false;
    }
    this.ownedCharacters.push(id);
    this._changed();
    return true;
  }

  // The player's overall level: every level bought in every stat, added up.
  get totalLevels() {
    return Object.values(this.statLevels).reduce((sum, level) => sum + level, 0);
  }

  // Back to a new player's experience and levels (New Run). Only the count of wins is kept.
  reset() {
    const fresh = new Profile();
    this.xp = fresh.xp;
    this.statLevels = fresh.statLevels;
    this.ownedCharacters = fresh.ownedCharacters; // a new run starts with the starters again
    this._changed();
  }

  // Plain data to save: no functions, just numbers, strings and lists.
  toJSON() {
    return {
      version: PROFILE_VERSION,
      xp: this.xp,
      statLevels: { ...this.statLevels },
      ownedCharacters: [...this.ownedCharacters],
      wins: this.wins
    };
  }

  // Makes a profile from saved data. Anything missing or wrong falls back to the starting value,
  // so a damaged save gives a plain profile or a partly kept one, never an error.
  static fromJSON(data) {
    const profile = new Profile();
    if (data === null || typeof data !== "object" || Array.isArray(data)) {
      return profile;
    }
    profile.xp = wholeNumberOrZero(data.xp);
    profile.wins = wholeNumberOrZero(data.wins);
    const levels = data.statLevels !== null && typeof data.statLevels === "object" ? data.statLevels : {};
    for (const statName of Object.keys(profile.statLevels)) {
      profile.statLevels[statName] = wholeNumberOrZero(levels[statName]);
    }
    profile.ownedCharacters = ownedCharactersOrDefault(data.ownedCharacters);
    return profile;
  }
}

// The saved list of owned character ids, read leniently: anything that is not a list of texts is
// ignored (so an older profile with no list gives the starters), repeats go, and the starters are
// always owned.
function ownedCharactersOrDefault(value) {
  const owned = [...DEFAULT_OWNED_CHARACTERS];
  if (Array.isArray(value)) {
    for (const id of value) {
      if (typeof id === "string" && id !== "" && !owned.includes(id)) {
        owned.push(id);
      }
    }
  }
  return owned;
}

// Reads the saved profile out of a storage. With no storage, nothing saved, or saved data that
// cannot be read, it gives a new profile.
function loadProfile(storage) {
  if (!storage) {
    return new Profile();
  }
  try {
    const text = storage.getItem(PROFILE_STORAGE_KEY);
    return text === null || text === undefined ? new Profile() : Profile.fromJSON(JSON.parse(text));
  } catch (error) {
    return new Profile();
  }
}

// Writes the profile into a storage. Returns false when it could not (no storage, or the browser
// refused, as it does in private windows and when the disk quota is full). The game carries on.
function saveProfile(profile, storage) {
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile.toJSON()));
    return true;
  } catch (error) {
    return false;
  }
}
