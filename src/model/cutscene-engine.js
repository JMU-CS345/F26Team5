// The cutscene engine: plays a short script (see cutscene-data.js) in the live room. Pure model
// code with no p5 calls, so Jasmine can test it without a canvas. The view (view/cutscene-view.js)
// draws the snapshot view() returns, and the sketch feeds the player keys and the frame clock.
// Load after dialogue.js and story.js.
//
// A script is { id, act, trigger, repeatable?, next?, steps }. Steps run in order:
//   presentation  cameraPan, moveActor, setPose, dialogue, emote, flash, shake, tint, wait, sfx, title
//   effects       setFlag, grantItem (gold, shards, item or legendary), enterDomain, teleport
//   control       branch  { ifFlag | ifNotFlag, then: [steps], else?: [steps] }
// cameraPan, moveActor, wait, title and dialogue hold the script until they are done; the rest
// carry on at once. Places are tiles: { col, row } of the room the scene plays in.
//
// Effects are only collected while the scene plays. commitCutscene applies them all together, with
// the seen marker, when the scene ends or is skipped, so a skip never loses story progress and a
// reload part-way through never hands out an item twice.

const CUTSCENE_STEP_TYPES = Object.freeze([
  "cameraPan", "moveActor", "setPose", "dialogue", "emote", "flash", "shake", "tint", "wait", "sfx",
  "title", "setFlag", "grantItem", "enterDomain", "teleport", "credits", "branch"
]);
const CUTSCENE_EFFECT_TYPES = Object.freeze(["setFlag", "grantItem", "enterDomain", "teleport", "credits"]);
const CUTSCENE_BAR_FRAMES = 20; // the bars slide in and out over this many frames
const CUTSCENE_SKIP_WINDOW = 120; // frames the second Esc has to come in
const CUTSCENE_PAGE_LIMIT = 170; // the same budget as the story's dialogue (story-lines.js)
const CUTSCENE_LABEL_LIMIT = 26;
const CUTSCENE_FALLBACK_TILE = 16;

function cutsceneEase(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

// Where a tile of the room the scene plays in is, in world pixels (its middle).
// { dx, dy } instead of { col, row } means that many tiles from the player, for scenes in rooms
// whose layout changes (a dungeon's boss room).
function cutsceneTilePoint(run, tile) {
  const size = typeof TILE_SIZE !== "undefined" ? TILE_SIZE : CUTSCENE_FALLBACK_TILE;
  if (tile.dx !== undefined || tile.dy !== undefined) {
    const at = run && run.player ? run.player.getCenter() : { x: 0, y: 0 };
    return { x: at.x + (tile.dx || 0) * size, y: at.y + (tile.dy || 0) * size };
  }
  const room = run && run.room ? run.room : {};
  return { x: (room.x || 0) + (tile.col + 0.5) * size, y: (room.y || 0) + (tile.row + 0.5) * size };
}

// The flags the choices of a conversation raise when skipped: from page startIndex on, each page
// with choices takes the choice marked skipDefault (else the first), follows its goto or ends.
function cutsceneSkipFlags(pages, startIndex = 0) {
  const flags = [];
  let index = startIndex;
  let guard = 0;
  while (index >= 0 && index < pages.length && guard++ < 200) {
    const page = pages[index];
    const choices = page && typeof page === "object" && Array.isArray(page.choices) ? page.choices : [];
    if (choices.length === 0) {
      index++;
      continue;
    }
    const choice = choices.find((c) => c.skipDefault) || choices[0];
    if (typeof choice.flag === "string") flags.push(choice.flag);
    if (choice.action && DIALOGUE_ACTIONS.includes(choice.action)) break;
    if (choice.goto !== undefined) {
      const target = pages.findIndex((p) => p && p.id === choice.goto);
      index = target >= 0 ? target : index + 1;
    } else {
      index++;
    }
  }
  return flags;
}

class CutscenePlayer {
  constructor() {
    this.dialogue = new DialogueBox();
    this.reset();
  }

  reset() {
    this.script = null;
    this.run = null;
    this.preview = false;
    this.active = false;
    this.done = false;
    this.closing = false; // the script is over and the bars are sliding away
    this.skipping = false;
    this.skipLeft = 0; // frames the "press again to skip" prompt stays up
    this.stack = [];
    this.hold = null;
    this.frame = 0;
    this.barT = 0; // how far out the bars are, 0 to 1
    this.camera = null; // { x, y } while the scene has taken the camera, else null
    this.cameraMove = null;
    this.actors = new Map();
    this.tint = null; // { color, alpha, target, rate }
    this.flashLeft = 0;
    this.flashTotal = 1;
    this.shakeLeft = 0;
    this.shakePower = 0;
    this.title = null; // { text, left, total }
    this.flags = new Set();
    this.effects = [];
    this.sounds = [];
    this.result = null;
    this.dialogue.close();
  }

  isActive() {
    return this.active;
  }

  isDone() {
    return this.done;
  }

  // Starts a scene in this run. In preview mode nothing is committed afterwards (the debug menu).
  start(script, run, options = {}) {
    if (!script || !Array.isArray(script.steps) || this.active) {
      return false;
    }
    this.reset();
    this.script = script;
    this.run = run;
    this.preview = options.preview === true;
    this.active = true;
    this.flags = storyFlagsOf(run && run.storyProgress);
    this.stack = [{ steps: script.steps, i: 0 }];
    this.hold = { type: "open", left: CUTSCENE_BAR_FRAMES };
    return true;
  }

  // Moves the scene on by a number of frames (one by default).
  update(frames = 1) {
    for (let n = 0; n < frames && this.active; n++) {
      this.tick();
    }
  }

  tick() {
    this.frame++;
    if (this.skipLeft > 0) this.skipLeft--;
    this.tickEffects();
    if (this.closing) {
      this.barT = Math.max(0, this.barT - 1 / CUTSCENE_BAR_FRAMES);
      if (this.barT <= 0) this.finish();
      return;
    }
    this.barT = Math.min(1, this.barT + 1 / CUTSCENE_BAR_FRAMES);
    if (this.hold) this.tickHold();
    if (!this.hold) this.runSteps();
  }

  tickEffects() {
    if (this.tint && this.tint.alpha !== this.tint.target) {
      const gap = this.tint.target - this.tint.alpha;
      this.tint.alpha = Math.abs(gap) <= this.tint.rate ? this.tint.target
        : this.tint.alpha + Math.sign(gap) * this.tint.rate;
    }
    if (this.flashLeft > 0) this.flashLeft--;
    if (this.shakeLeft > 0) this.shakeLeft--;
    for (const actor of this.actors.values()) {
      if (actor.emoteLeft > 0 && --actor.emoteLeft === 0) actor.emote = null;
    }
  }

  tickHold() {
    const hold = this.hold;
    if (hold.type === "dialogue") {
      this.dialogue.update();
      return;
    }
    hold.left--;
    if (hold.type === "cameraPan") {
      const t = cutsceneEase(1 - hold.left / hold.total);
      this.camera = {
        x: hold.from.x + (hold.to.x - hold.from.x) * t,
        y: hold.from.y + (hold.to.y - hold.from.y) * t
      };
    } else if (hold.type === "moveActor") {
      const t = 1 - hold.left / hold.total;
      hold.actor.x = hold.from.x + (hold.to.x - hold.from.x) * t;
      hold.actor.y = hold.from.y + (hold.to.y - hold.from.y) * t;
    } else if (hold.type === "title") {
      const t = 1 - hold.left / hold.total;
      this.title.alpha = Math.min(1, t / 0.2, (1 - t) / 0.2);
    }
    if (hold.left <= 0) this.endHold();
  }

  endHold() {
    const hold = this.hold;
    this.hold = null;
    if (hold.type === "cameraPan" && hold.toPlayer) this.camera = null;
    if (hold.type === "title") this.title = null;
  }

  // Runs steps until one holds the scene, or there are none left.
  runSteps() {
    while (!this.hold) {
      const frame = this.stack[this.stack.length - 1];
      if (!frame) {
        this.beginClosing();
        return;
      }
      if (frame.i >= frame.steps.length) {
        this.stack.pop();
        continue;
      }
      this.exec(frame.steps[frame.i++]);
    }
  }

  beginClosing() {
    this.closing = true;
    this.tint = null;
    this.flashLeft = 0;
    this.shakeLeft = 0;
    this.title = null;
    this.camera = null;
    this.dialogue.close();
    this.result = {
      id: this.script.id,
      effects: this.effects.slice(),
      seen: !this.preview,
      repeatable: this.script.repeatable === true,
      next: this.script.next || null,
      preview: this.preview
    };
  }

  finish() {
    this.active = false;
    this.done = true;
  }

  // The actor of that name: made from the NPC standing in the room when there is one, so the
  // emotes and moves start where it is.
  actorNamed(name) {
    let actor = this.actors.get(name);
    if (!actor) {
      const npc = this.run && this.run.room && Array.isArray(this.run.room.npcs)
        ? this.run.room.npcs.find((n) => n.name === name) : null;
      const x = npc ? npc.pos.x + npc.length / 2 : 0;
      const y = npc ? npc.pos.y + npc.width / 2 : 0;
      actor = { name, x, y, pose: "idle", emote: null, emoteLeft: 0, spawned: !npc };
      this.actors.set(name, actor);
    }
    return actor;
  }

  setHold(hold) {
    if (!this.skipping) this.hold = hold;
  }

  exec(step) {
    switch (step.type) {
      case "wait":
        this.setHold({ type: "wait", left: Math.max(1, step.frames | 0) });
        break;
      case "cameraPan": {
        const toPlayer = step.to === "player" || !step.to;
        const player = this.run && this.run.player ? this.run.player.getCenter() : { x: 0, y: 0 };
        const to = toPlayer ? { x: player.x, y: player.y } : cutsceneTilePoint(this.run, step.to);
        const from = this.camera || { x: player.x, y: player.y };
        if (this.skipping) {
          this.camera = toPlayer ? null : to;
        } else {
          const frames = Math.max(1, step.frames | 0);
          this.camera = from;
          this.hold = { type: "cameraPan", left: frames, total: frames, from, to, toPlayer };
        }
        break;
      }
      case "moveActor": {
        const actor = this.actorNamed(step.actor);
        const to = cutsceneTilePoint(this.run, step.to);
        if (step.from) {
          const from = cutsceneTilePoint(this.run, step.from);
          actor.x = from.x;
          actor.y = from.y;
        }
        actor.spawned = true; // from now on the overlay draws it, and the room's own NPC is hidden
        if (this.skipping) {
          actor.x = to.x;
          actor.y = to.y;
        } else {
          const frames = Math.max(1, step.frames | 0);
          this.hold = { type: "moveActor", left: frames, total: frames, actor,
            from: { x: actor.x, y: actor.y }, to };
        }
        break;
      }
      case "setPose":
        this.actorNamed(step.actor).pose = String(step.pose);
        break;
      case "emote": {
        const actor = this.actorNamed(step.actor);
        actor.emote = String(step.glyph);
        actor.emoteLeft = Math.max(1, step.frames | 0);
        break;
      }
      case "flash":
        this.flashTotal = Math.max(1, step.frames | 0);
        this.flashLeft = this.flashTotal;
        break;
      case "shake":
        this.shakeLeft = Math.max(1, step.frames | 0);
        this.shakePower = step.power || 2;
        break;
      case "tint": {
        const color = step.color || [0, 0, 0];
        const frames = Math.max(1, step.frames | 0);
        const start = this.tint ? this.tint.alpha : 0;
        this.tint = { color, alpha: start, target: step.alpha, rate: Math.abs(step.alpha - start) / frames };
        if (this.skipping) this.tint.alpha = step.alpha;
        break;
      }
      case "sfx":
        this.sounds.push(String(step.name));
        break;
      case "title": {
        const frames = Math.max(1, step.frames | 0);
        this.title = { text: String(step.text), alpha: 0 };
        this.setHold({ type: "title", left: frames, total: frames });
        break;
      }
      case "dialogue":
        this.execDialogue(step);
        break;
      case "setFlag":
        this.effects.push({ type: "setFlag", flag: step.flag });
        this.flags.add(step.flag);
        break;
      case "grantItem":
      case "enterDomain":
      case "teleport":
      case "credits": {
        const { type, ...rest } = step;
        this.effects.push({ type, ...rest });
        break;
      }
      case "branch": {
        const held = (step.ifFlag !== undefined && this.flags.has(step.ifFlag))
          || (step.ifNotFlag !== undefined && !this.flags.has(step.ifNotFlag));
        const arm = held ? step.then : step.else;
        if (Array.isArray(arm) && arm.length > 0) this.stack.push({ steps: arm, i: 0 });
        break;
      }
      default:
        break; // an unknown step is skipped; findCutsceneProblems reports it
    }
  }

  execDialogue(step) {
    if (this.skipping) {
      for (const flag of cutsceneSkipFlags(step.pages)) this.raise(flag);
      return;
    }
    const speaker = { name: step.speaker, markTalked() {} };
    this.dialogue.start(speaker, step.pages);
    this.hold = { type: "dialogue" };
  }

  raise(flag) {
    this.effects.push({ type: "setFlag", flag });
    this.flags.add(flag);
  }

  // The interact key (or a click): shows the whole page, picks the highlighted choice or goes on.
  advance() {
    if (!this.active || !this.hold || this.hold.type !== "dialogue") {
      return false;
    }
    if (this.dialogue.advance()) {
      return true;
    }
    for (const flag of this.dialogue.takeRaisedFlags()) this.raise(flag);
    this.hold = null;
    return true;
  }

  moveChoice(step) {
    if (this.active && this.hold && this.hold.type === "dialogue") {
      this.dialogue.moveChoice(step);
    }
  }

  // Esc. The first press shows "press again to skip"; a second within the window skips.
  requestSkip() {
    if (!this.active || this.closing) {
      return false;
    }
    if (this.skipLeft <= 0) {
      this.skipLeft = CUTSCENE_SKIP_WINDOW;
      return false;
    }
    this.skip();
    return true;
  }

  // Finishes the script at once: what is left of a conversation takes its default choices, every
  // branch is settled by the flags so far, and every effect on the way is collected.
  skip() {
    if (!this.active || this.closing) return;
    this.skipping = true;
    if (this.hold && this.hold.type === "dialogue") {
      for (const flag of this.dialogue.takeRaisedFlags()) this.raise(flag);
      for (const flag of cutsceneSkipFlags(this.dialogue.pages, this.dialogue.pageIndex)) this.raise(flag);
    }
    this.hold = null;
    this.title = null;
    this.runSteps();
    this.skipping = false;
    this.skipLeft = 0;
  }

  // The result of a finished scene (once), or null while it is still going. See commitCutscene.
  takeResult() {
    if (!this.result) return null;
    const result = this.result;
    if (!this.done) return null;
    this.result = null;
    return result;
  }

  takeSounds() {
    const sounds = this.sounds;
    this.sounds = [];
    return sounds;
  }

  // What the view draws this frame. A plain snapshot, so nothing in it can change the scene.
  view() {
    const shaking = this.shakeLeft > 0;
    return {
      letterbox: cutsceneEase(this.barT),
      camera: this.camera ? { x: this.camera.x, y: this.camera.y } : null,
      actors: [...this.actors.values()].map((a) => ({
        name: a.name, x: a.x, y: a.y, pose: a.pose, emote: a.emote, spawned: a.spawned
      })),
      tint: this.tint && this.tint.alpha > 0
        ? { color: this.tint.color.slice(), alpha: this.tint.alpha } : null,
      flash: this.flashLeft > 0 ? this.flashLeft / this.flashTotal : 0,
      shake: shaking ? this.shakePower : 0,
      title: this.title ? { text: this.title.text, alpha: this.title.alpha } : null,
      skipPrompt: this.skipLeft > 0,
      dialogue: this.hold && this.hold.type === "dialogue" ? this.dialogue : null,
      speaker: this.hold && this.hold.type === "dialogue" ? this.dialogue.getSpeakerName() : null
    };
  }
}

// Applies a finished scene's collected effects, in order, then marks it seen and asks for an
// autosave. Does nothing (and returns false) for a preview, a missing result, or a scene already
// seen, so committing twice grants nothing twice.
function commitCutscene(run, result) {
  if (!run || !result || result.preview || !result.seen) return false;
  const progress = run.storyProgress;
  if (!result.repeatable && hasSeenCutscene(progress, result.id)) return false;
  for (const effect of result.effects) {
    if (effect.type === "setFlag") {
      addStoryFlag(progress, effect.flag);
    } else if (effect.type === "grantItem") {
      grantCutsceneItem(run, effect);
    } else if (effect.type === "enterDomain" && typeof run.enterStoryDomain === "function") {
      run.enterStoryDomain(effect.domain);
    } else if (effect.type === "teleport" && typeof run.teleportTo === "function") {
      run.teleportTo(effect);
    } else if (effect.type === "credits") {
      run.creditsPending = true; // the sketch rolls the credits once the scene is over
    }
  }
  if (!result.repeatable) addSeenCutscene(progress, result.id);
  run.autosavePending = true;
  return true;
}

// { gold: n } adds gold; { item: "CatalogId", quantity: n } adds an item to the bag;
// { legendary: "emberbrand" } adds that legendary weapon.
function grantCutsceneItem(run, effect) {
  const inventory = run.player.inventory;
  if (effect.gold > 0) {
    inventory.add(new Gold(), effect.gold);
  }
  if (effect.shards > 0 && run.gacha) {
    grantShards(run.gacha, Math.floor(effect.shards));
  }
  if (typeof effect.legendary === "string") {
    inventory.add(createLegendary(effect.legendary), 1);
  }
  if (typeof effect.item === "string") {
    const item = createCatalogItem(effect.item);
    if (item) inventory.add(item, effect.quantity || 1);
  }
}

// Checks one script and returns a list of problems, empty when it is fine: unknown step types,
// bad numbers, unknown actors, dialogue the box cannot play, over-long pages, bad flags, and
// conversations with several choices where none is marked skipDefault.
function findCutsceneProblems(script) {
  const problems = [];
  if (!script || typeof script !== "object") return ["not a script"];
  if (typeof script.id !== "string" || !STORY_FLAG_PATTERN.test(script.id)) {
    problems.push("bad id " + String(script.id));
  }
  if (!Array.isArray(script.steps) || script.steps.length === 0) {
    problems.push(script.id + ": needs steps");
    return problems;
  }
  checkCutsceneSteps(script.steps, script.id, problems);
  return problems;
}

// Every name a scene uses as an actor or speaker, so a spec can see that each has art.
function cutsceneActorNames(table = CUTSCENES) {
  const names = new Set();
  const walk = (steps) => {
    for (const step of steps || []) {
      if (typeof step.actor === "string") names.add(step.actor);
      if (step.type === "dialogue" && typeof step.speaker === "string") names.add(step.speaker);
      if (step.type === "branch") { walk(step.then); walk(step.else); }
    }
  };
  for (const script of Object.values(table)) walk(script.steps);
  return names;
}

function cutsceneActorKnown(name) {
  if (name === "Barrow") return true;
  return typeof NPC_ART !== "undefined" && Object.prototype.hasOwnProperty.call(NPC_ART, name);
}

function checkCutsceneSteps(steps, id, problems) {
  for (const step of steps) {
    const at = id + ": " + (step && step.type);
    if (!step || !CUTSCENE_STEP_TYPES.includes(step.type)) {
      problems.push(id + ": unknown step type " + String(step && step.type));
      continue;
    }
    if (["wait", "cameraPan", "moveActor", "title", "flash", "shake", "emote", "tint"].includes(step.type)
        && !(step.type === "cameraPan" && step.to === undefined)
        && (!Number.isFinite(step.frames) || step.frames < 1)) {
      problems.push(at + " needs frames of 1 or more");
    }
    if (["moveActor", "setPose", "emote"].includes(step.type) && !cutsceneActorKnown(step.actor)) {
      problems.push(at + " has unknown actor " + String(step.actor));
    }
    if ((step.type === "setFlag") && !isValidDialogueFlag(step.flag)) {
      problems.push(at + " has bad flag " + String(step.flag));
    }
    if (step.type === "grantItem") {
      if (!(step.gold > 0) && !(step.shards > 0) && typeof step.item !== "string" && typeof step.legendary !== "string") {
        problems.push(at + " needs gold, shards or an item");
      } else if (typeof step.legendary === "string" && typeof LEGENDARIES !== "undefined"
          && !LEGENDARIES.some((l) => l.id === step.legendary)) {
        problems.push(at + " has unknown legendary " + step.legendary);
      } else if (typeof step.item === "string" && typeof ITEM_CATALOG !== "undefined"
          && !Object.prototype.hasOwnProperty.call(ITEM_CATALOG, step.item)) {
        problems.push(at + " has unknown item " + step.item);
      }
    }
    if (step.type === "enterDomain" && typeof step.domain !== "string") {
      problems.push(at + " needs a domain");
    }
    if (step.type === "dialogue") checkCutsceneDialogue(step, id, problems);
    if (step.type === "branch") {
      if (step.ifFlag === undefined && step.ifNotFlag === undefined) {
        problems.push(at + " needs ifFlag or ifNotFlag");
      }
      for (const flag of [step.ifFlag, step.ifNotFlag]) {
        if (flag !== undefined && !isValidDialogueFlag(flag)) problems.push(at + " has bad flag " + String(flag));
      }
      checkCutsceneSteps(step.then || [], id, problems);
      checkCutsceneSteps(step.else || [], id, problems);
    }
  }
}

function checkCutsceneDialogue(step, id, problems) {
  if (typeof step.speaker !== "string" || !cutsceneActorKnown(step.speaker)) {
    problems.push(id + ": dialogue has unknown speaker " + String(step.speaker));
  }
  if (!Array.isArray(step.pages) || step.pages.length === 0) {
    problems.push(id + ": dialogue needs pages");
    return;
  }
  for (const problem of findDialogueProblems(step.pages)) problems.push(id + ": " + problem);
  for (const page of step.pages) {
    const text = typeof page === "string" ? page : page && page.text;
    if (typeof text === "string" && text.length > CUTSCENE_PAGE_LIMIT) {
      problems.push(id + ": page over " + CUTSCENE_PAGE_LIMIT + " characters");
    }
    const choices = page && typeof page === "object" && Array.isArray(page.choices) ? page.choices : [];
    for (const choice of choices) {
      if (typeof choice.label === "string" && choice.label.length > CUTSCENE_LABEL_LIMIT) {
        problems.push(id + ": choice label over " + CUTSCENE_LABEL_LIMIT + " characters");
      }
    }
    if (choices.length > 1 && !choices.some((c) => c.skipDefault === true)) {
      problems.push(id + ": a page with several choices needs one marked skipDefault");
    }
  }
}
