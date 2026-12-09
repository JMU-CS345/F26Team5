// The profile: what the player keeps from one run to the next. Experience points, the levels
// bought in each stat, skills and skill points stay through dying, restarting and Continue, and are
// wiped by New Run on the title screen (reset) and by winning (resetAfterWin). Gold, weapons and gear are not
// here: they belong to one run.
// No p5 drawing calls and no direct use of the browser, so Jasmine can test it. Saving takes a
// storage (anything with getItem and setItem, like the browser's localStorage) as an argument.
// Load after player-stats.js, and before game.js runs (the Game makes a Profile).

const PROFILE_STORAGE_KEY = "mage-quest-profile"; // the name it is saved under in the browser
const PROFILE_VERSION = 1; // goes in the saved data, in case its shape ever has to change

// A whole number of 0 or more, or 0 for anything else. Used when reading saved data, which could
// have been edited or damaged, so that a bad value never gets into the game.
function wholeNumberOrZero(value) {
  return Number.isInteger(value) && value >= 0 ? value : 0;
}

// Everybody starts with the dash, on the E key. (skills.js has what it does.)
const STARTING_SKILL = "dash";

class Profile {
  constructor() {
    this.xp = 0; // experience points not spent yet
    this.statLevels = {}; // levels bought in each stat, by stat name. Starts at 0 for every stat
    for (const statName of Object.keys(BASE_STATS)) {
      this.statLevels[statName] = 0;
    }
    this.skillPoints = 0; // points not spent yet, from treasure chests
    this.unlockedSkills = [STARTING_SKILL]; // ids of the skills the player has, in the order they got them
    this.equippedSkill = STARTING_SKILL; // the id of the skill the E key uses, or null for none
    this.wins = 0; // how many times the game has been won. Survives the reset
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

  // The player's overall level: every level bought in every stat, added up.
  get totalLevels() {
    return Object.values(this.statLevels).reduce((sum, level) => sum + level, 0);
  }

  addSkillPoints(amount) {
    if (!Number.isInteger(amount) || amount < 0) {
      throw new TypeError("skill points must be a whole number of 0 or more");
    }
    this.skillPoints += amount;
    this._changed();
    return this.skillPoints;
  }

  // Spends one skill point. Returns false when there is none.
  spendSkillPoint() {
    if (this.skillPoints < 1) {
      return false;
    }
    this.skillPoints--;
    this._changed();
    return true;
  }

  hasSkill(skillId) {
    return this.unlockedSkills.includes(skillId);
  }

  // Adds a skill. Returns false for something that is not a skill id, or one already owned.
  unlockSkill(skillId) {
    if (typeof skillId !== "string" || skillId === "" || this.hasSkill(skillId)) {
      return false;
    }
    this.unlockedSkills.push(skillId);
    this._changed();
    return true;
  }

  // Puts a skill the player owns on the E key, or takes it off with null. Returns false for one
  // they do not have.
  equipSkill(skillId) {
    if (skillId !== null && !this.hasSkill(skillId)) {
      return false;
    }
    this.equippedSkill = skillId;
    this._changed();
    return true;
  }

  // The game was won: count it and start again from nothing.
  resetAfterWin() {
    this.wins++;
    this.reset();
  }

  // Back to a new player's experience, levels and skills (New Run). Only the count of wins is kept.
  reset() {
    const fresh = new Profile();
    this.xp = fresh.xp;
    this.statLevels = fresh.statLevels;
    this.skillPoints = fresh.skillPoints;
    this.unlockedSkills = fresh.unlockedSkills;
    this.equippedSkill = fresh.equippedSkill;
    this._changed();
  }

  // Plain data to save: no functions, just numbers, strings and lists.
  toJSON() {
    return {
      version: PROFILE_VERSION,
      xp: this.xp,
      statLevels: { ...this.statLevels },
      skillPoints: this.skillPoints,
      unlockedSkills: [...this.unlockedSkills],
      equippedSkill: this.equippedSkill,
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
    profile.skillPoints = wholeNumberOrZero(data.skillPoints);
    profile.wins = wholeNumberOrZero(data.wins);
    const levels = data.statLevels !== null && typeof data.statLevels === "object" ? data.statLevels : {};
    for (const statName of Object.keys(profile.statLevels)) {
      profile.statLevels[statName] = wholeNumberOrZero(levels[statName]);
    }
    if (Array.isArray(data.unlockedSkills)) {
      for (const skillId of data.unlockedSkills) {
        if (typeof skillId === "string" && skillId !== "" && !profile.hasSkill(skillId)) {
          profile.unlockedSkills.push(skillId);
        }
      }
    }
    if (!profile.hasSkill(STARTING_SKILL)) {
      profile.unlockedSkills.unshift(STARTING_SKILL); // saves from before the dash was a skill
    }
    profile.equippedSkill = profile.hasSkill(data.equippedSkill) ? data.equippedSkill : STARTING_SKILL;
    return profile;
  }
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
