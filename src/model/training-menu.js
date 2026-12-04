// The state of the training screen: whether it is open, whose it is, which stat is highlighted and
// what the trainer last said. Like ShopMenu, for a Trainer. No p5 drawing calls, so Jasmine can
// test it without a canvas. Load after trainer.js. The sketch opens it when a conversation with a
// trainer ends.

// What the trainer says after the player tries to buy a level, from the result of Trainer.train.
function trainingResultMessage(result) {
  const label = STAT_LABELS[result.stat] || "That";
  if (result.success) {
    return label + " is now level " + result.level + ".";
  }
  if (result.reason === "xp") {
    return "Not enough XP. The next level costs " + result.cost + ".";
  }
  if (result.reason === "maxed") {
    return label + " cannot go any higher.";
  }
  return "I cannot teach that.";
}

class TrainingMenu {
  constructor() {
    this.active = false;
    this.trainer = null;
    this.index = 0; // which stat is highlighted
    this.message = "";
  }

  isActive() {
    return this.active;
  }

  // Opens the training screen of a trainer. Returns false for anyone else.
  open(trainer) {
    if (!(trainer instanceof Trainer)) {
      return false;
    }
    this.active = true;
    this.trainer = trainer;
    this.index = 0;
    this.message = "";
    return true;
  }

  close() {
    this.active = false;
    this.trainer = null;
    this.index = 0;
    this.message = "";
  }

  getSpeakerName() {
    return this.active ? this.trainer.name : "";
  }

  // The rows on show: see Trainer.getRows.
  getRows(player) {
    return this.active ? this.trainer.getRows(player) : [];
  }

  getHighlightedRow(player) {
    const rows = this.getRows(player);
    return rows.length === 0 ? null : rows[this.index];
  }

  // Moves the highlight by step (-1 up, 1 down), wrapping round at the ends.
  moveCursor(step, player) {
    const count = this.getRows(player).length;
    if (count === 0) {
      return false;
    }
    this.index = (((this.index + step) % count) + count) % count;
    this.message = "";
    return true;
  }

  // Buys a level in the highlighted stat. Returns the result of Trainer.train, and keeps its
  // message to show.
  trainHighlighted(player) {
    const row = this.getHighlightedRow(player);
    if (row === null) {
      return { success: false, reason: "unknown", stat: "", cost: 0, level: 0 };
    }
    const result = this.trainer.train(player, row.stat);
    this.message = trainingResultMessage(result);
    return result;
  }
}
