// Dialogue state model. No p5 drawing calls, so Jasmine can test it without a canvas.
// Tracks whether a conversation is active, which NPC is talking, the current page, how much of
// it the typewriter has shown, and which choice is highlighted.
//
// A page is a string, or an object:
//   { id: "ask", text: "Need anything?", choices: [
//       { label: "Show me your wares", action: "shop" },
//       { label: "Tell me about the dungeon", goto: "lore" },
//       { label: "Goodbye", action: "end" } ] }
// goto jumps to the page with that id. action "end" closes the conversation; action "shop"
// closes it and leaves "shop" for the sketch to pick up with takeAction(). A choice with neither
// goes on to the next page.

const DIALOGUE_CHARS_PER_SECOND = 40;
const DIALOGUE_FRAMES_PER_SECOND = 60; // the sketch runs at a fixed 60 frames a second
const DIALOGUE_CHARS_PER_FRAME = DIALOGUE_CHARS_PER_SECOND / DIALOGUE_FRAMES_PER_SECOND;
const DIALOGUE_ACTIONS = ["end", "shop", "job"]; // "job" sends the player to the story domain the choice names

class DialogueBox {
  constructor() {
    this.active = false;
    this.npc = null;
    this.pages = [];
    this.pageIndex = 0;
    this.revealed = 0; // characters of the current page shown so far, may be fractional
    this.choiceMenu = null;
    this.action = null; // an action a choice left for the sketch, see takeAction()
    this.job = null; // the story domain a "job" choice named, see takeJob()
    this.raisedFlags = []; // story flags picked choices raised, see takeRaisedFlags()
    this.completed = false; // true after the conversation was read to an end (not cancelled)
  }

  isActive() {
    return this.active;
  }

  // Starts conversation with an NPC. pages replaces the NPC's own dialogue when given.
  start(npc, pages = undefined) {
    if (!npc) {
      return false;
    }
    this.active = true;
    this.npc = npc;
    if (pages === undefined || pages === null) {
      pages = typeof npc.getDialoguePages === "function" ? npc.getDialoguePages() : ["..."];
    }
    this.pages = pages;
    if (!Array.isArray(this.pages) || this.pages.length === 0) {
      this.pages = ["..."];
    }
    this.action = null;
    this.job = null;
    this.raisedFlags = [];
    this.completed = false;
    this.showPage(0);
    return true;
  }

  // Moves the typewriter on by a number of frames (one by default).
  update(frames = 1) {
    if (!this.active) {
      return;
    }
    const length = this.getCurrentText().length;
    this.revealed = Math.min(length, this.revealed + frames * DIALOGUE_CHARS_PER_FRAME);
  }

  // The interact key. Finishes a page still being typed, picks the highlighted choice, or goes
  // to the next page, closing after the last one.
  // Returns true if the conversation is still going, false if it closed.
  advance() {
    if (!this.active) {
      return false;
    }
    if (!this.isPageRevealed()) {
      this.revealAll();
      return true;
    }
    if (this.choiceMenu) {
      return this.choose(this.choiceMenu.getSelected());
    }
    return this.nextPage();
  }

  // Moves the choice highlight up (-1) or down (1). Does nothing without choices on screen.
  moveChoice(step) {
    if (this.hasChoices()) {
      this.choiceMenu.move(step);
    }
  }

  // Ends the conversation early (Escape). The NPC still counts as not yet met.
  // Escape forfeits any flag a choice raised, and the conversation does not count as completed.
  cancel() {
    this.close();
    this.raisedFlags = [];
    this.job = null;
    this.completed = false;
  }

  close() {
    this.active = false;
    this.npc = null;
    this.pages = [];
    this.pageIndex = 0;
    this.revealed = 0;
    this.choiceMenu = null;
  }

  // The story flags raised by choices since the conversation started, once. Empty after a cancel.
  takeRaisedFlags() {
    const flags = this.raisedFlags;
    this.raisedFlags = [];
    return flags;
  }

  // The story domain a "job" choice named, once, or null.
  takeJob() {
    const job = this.job;
    this.job = null;
    return job;
  }

  // The action the last choice asked for ("shop"), once, or null.
  takeAction() {
    const action = this.action;
    this.action = null;
    return action;
  }

  // The whole text of the current page, however much is shown.
  getCurrentText() {
    if (!this.active || this.pageIndex >= this.pages.length) {
      return "";
    }
    const page = this.pages[this.pageIndex];
    if (typeof page === "string") {
      return page;
    }
    return page && typeof page.text === "string" ? page.text : "";
  }

  // How many characters of the current page the typewriter has shown.
  getVisibleLength() {
    return Math.min(this.getCurrentText().length, Math.floor(this.revealed));
  }

  // The part of the current page the typewriter has shown.
  getVisibleText() {
    return this.getCurrentText().slice(0, this.getVisibleLength());
  }

  isPageRevealed() {
    return this.getVisibleLength() >= this.getCurrentText().length;
  }

  revealAll() {
    this.revealed = this.getCurrentText().length;
  }

  getSpeakerName() {
    return this.npc && this.npc.name ? this.npc.name : "";
  }

  isLastPage() {
    return this.pageIndex >= this.pages.length - 1;
  }

  // True when the page is fully shown and has choices to pick from.
  hasChoices() {
    return this.choiceMenu !== null && this.isPageRevealed();
  }

  // The labels of the current choices and which is highlighted, for the view.
  getChoices() {
    if (!this.hasChoices()) {
      return [];
    }
    return this.choiceMenu.items.map((item) => item.label);
  }

  // How many choices the current page has, shown yet or not, so the view can size the box once.
  getChoiceCount() {
    return this.choiceMenu ? this.choiceMenu.items.length : 0;
  }

  getSelectedChoice() {
    return this.hasChoices() ? this.choiceMenu.selected : -1;
  }

  showPage(index) {
    this.pageIndex = index;
    this.revealed = 0;
    const page = this.pages[index];
    const choices = page && Array.isArray(page.choices) ? page.choices : [];
    this.choiceMenu = choices.length > 0
      ? new Menu(choices.map((choice) => ({ label: String(choice.label), choice })))
      : null;
  }

  nextPage() {
    if (this.pageIndex < this.pages.length - 1) {
      this.showPage(this.pageIndex + 1);
      return true;
    }
    this.finish(null);
    return false;
  }

  // Follows a picked choice. Returns whether the conversation is still going.
  choose(item) {
    if (!item) {
      return this.nextPage();
    }
    const choice = item.choice;
    if (typeof choice.flag === "string") {
      this.raisedFlags.push(choice.flag);
    }
    if (choice.action === "job" && typeof choice.job === "string") {
      this.job = choice.job;
    }
    if (choice.action && DIALOGUE_ACTIONS.includes(choice.action)) {
      this.finish(choice.action === "end" ? null : choice.action);
      return false;
    }
    if (choice.goto !== undefined) {
      const target = this.pages.findIndex((page) => page && page.id === choice.goto);
      if (target >= 0) {
        this.showPage(target);
        return true;
      }
    }
    return this.nextPage();
  }

  // Closes after the player read to an end, which counts as having met the NPC.
  finish(action) {
    const npc = this.npc;
    this.close();
    this.action = action;
    this.completed = true;
    if (npc && typeof npc.markTalked === "function") {
      npc.markTalked();
    }
  }
}

// A story flag is a string matching STORY_FLAG_PATTERN (story.js loads after this file, so it
// is looked up when called, with a local copy as the fallback).
function isValidDialogueFlag(flag) {
  const pattern = typeof STORY_FLAG_PATTERN !== "undefined" ? STORY_FLAG_PATTERN : /^[A-Za-z0-9:-]{1,40}$/;
  return typeof flag === "string" && pattern.test(flag);
}

// Checks a dialogue (a page list, or { first, repeat }) and returns a list of problems, empty
// when it is fine: unknown actions, choices without labels, and gotos to missing page ids.
function findDialogueProblems(dialogue) {
  const problems = [];
  const lists = Array.isArray(dialogue) ? [dialogue]
    : dialogue && typeof dialogue === "object" ? [dialogue.first, dialogue.repeat] : [];
  for (const pages of lists) {
    if (!Array.isArray(pages)) {
      continue;
    }
    const ids = pages.filter((page) => page && page.id !== undefined).map((page) => page.id);
    for (const page of pages) {
      if (typeof page === "string") {
        continue;
      }
      if (!page || typeof page.text !== "string") {
        problems.push("a page needs text");
        continue;
      }
      for (const choice of page.choices || []) {
        if (!choice || typeof choice.label !== "string" || choice.label.length === 0) {
          problems.push("a choice needs a label");
        } else if (choice.flag !== undefined && !isValidDialogueFlag(choice.flag)) {
          problems.push("bad flag " + String(choice.flag));
        } else if (choice.action !== undefined && !DIALOGUE_ACTIONS.includes(choice.action)) {
          problems.push("unknown action " + choice.action);
        } else if (choice.action === "job" && !(typeof choice.job === "string"
            && (typeof STORY_DOMAINS === "undefined" || Object.hasOwn(STORY_DOMAINS, choice.job)))) {
          problems.push("job needs a known story domain");
        } else if (choice.goto !== undefined && !ids.includes(choice.goto)) {
          problems.push("goto to missing page " + choice.goto);
        }
      }
    }
  }
  return problems;
}

// Cuts wrapped lines down to the first count characters of the text they came from. Each line
// break stands for the one space or newline wrapDialogueText dropped there.
function revealDialogueLines(lines, count) {
  const shown = [];
  let left = Math.max(0, count);
  for (const line of lines) {
    if (left <= 0) {
      break;
    }
    shown.push(line.slice(0, left));
    left -= line.length + 1;
  }
  return shown;
}

// Splits text into lines no wider than maxWidth, measuring with measure(text), so the view can
// lay out the whole page once and the typewriter never makes a word jump to the next line.
// Words wider than a line are left on a line of their own. Newlines in the text are kept.
function wrapDialogueText(text, maxWidth, measure) {
  const lines = [];
  for (const paragraph of String(text).split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const candidate = line.length === 0 ? word : line + " " + word;
      if (line.length > 0 && measure(candidate) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
  }
  return lines;
}
