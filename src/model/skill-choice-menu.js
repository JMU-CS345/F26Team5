// The state of the skill choice screen: whether it is open, which skills a locked chest offers and
// which one is highlighted. Like TrainingMenu, but for a chest. No p5 drawing calls, so Jasmine can
// test it without a canvas. Load after chest.js and skills.js. The sketch opens it the moment the
// player opens a locked chest that offers skills (Chest.isOfferingSkills).
//
// There is no way out of it but to pick: the key is already spent, and every skill is worth having.

const SKILL_NOTICE_FRAMES = 150; // how long "Learned ..." stays on screen after a pick

class SkillChoiceMenu {
  constructor() {
    this.active = false;
    this.chest = null;
    this.profile = null; // whose profile learns the skill
    this.options = []; // the skill ids on offer, left to right
    this.index = 0; // which one is highlighted
    this.noticeText = ""; // what to say after a pick, drawn for noticeFrames frames
    this.noticeFrames = 0;
  }

  isActive() {
    return this.active;
  }

  // Opens the screen for a chest that is offering skills. Returns false for any other chest.
  open(chest, profile) {
    if (!(chest instanceof Chest) || !chest.isOfferingSkills()) {
      return false;
    }
    this.active = true;
    this.chest = chest;
    this.profile = profile;
    this.options = chest.skillChoices.slice();
    this.index = 0;
    this.noticeText = "";
    this.noticeFrames = 0;
    return true;
  }

  // Shuts the screen and forgets everything, the notice too.
  close() {
    this.active = false;
    this.chest = null;
    this.profile = null;
    this.options = [];
    this.index = 0;
    this.noticeText = "";
    this.noticeFrames = 0;
  }

  // What the screen shows for each skill on offer: [{ id, name, description, cooldown }].
  getRows() {
    return this.options.map((id) => ({
      id,
      name: SKILL_DEFS[id].name,
      description: SKILL_DEFS[id].description,
      cooldown: SKILL_DEFS[id].cooldown
    }));
  }

  getHighlightedId() {
    return this.active ? this.options[this.index] : null;
  }

  // Moves the highlight by step (-1 left, 1 right), wrapping round at the ends.
  moveCursor(step) {
    const count = this.options.length;
    if (!this.active || count === 0) {
      return false;
    }
    this.index = (((this.index + step) % count) + count) % count;
    return true;
  }

  // Learns the highlighted skill and shuts the screen. Returns its id, or null when nothing was
  // learned. keyNames are the names of the skill and switch-skill keys, for the notice.
  confirmHighlighted(keyNames = { skill: "E", switchSkill: "Shift" }) {
    if (!this.active) {
      return null;
    }
    const id = this.getHighlightedId();
    if (!this.chest.chooseSkill(this.profile, id)) {
      return null;
    }
    const isEquipped = this.profile.equippedSkill === id;
    const text = "Learned " + SKILL_DEFS[id].name + "! "
      + (isEquipped ? "Press " + keyNames.skill + " to use it." : "Press " + keyNames.switchSkill + " to switch to it.");
    this.close();
    this.noticeText = text;
    this.noticeFrames = SKILL_NOTICE_FRAMES;
    return id;
  }

  // Counts the notice down. Called once a frame while the game runs.
  update() {
    if (this.noticeFrames > 0) {
      this.noticeFrames--;
    }
  }
}
