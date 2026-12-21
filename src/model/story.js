// The Barrow story: which act the player is in, which story flags are held, and which dialogue
// pages an NPC should say. Pure model code with no p5 calls, so Jasmine can test it.
// STORY_LINES (src/model/story-lines.js, added later) holds the text; everything here works
// without it.

// Acts 2 to 4 follow the main run. They are not stored: each is read off the flags the cutscenes
// set (act1-done, raid-done, arrested, keep-escaped, finale-done), the furthest one winning.
const STORY_STAGES = Object.freeze([
  "contract", "two-lives", "loose-ends", "finale", "monastery", "reckoning", "exile", "curtain", "legend"
]);

// Where the story moves on to a later act, the Chaos Spire stars the player needs first (open
// question 1 of the plan; change them here). Used by the triggers of acts 2 to 4.
const STORY_SPIRE_GATE = Object.freeze({
  monastery: Object.freeze({ floor: 1, stars: 1 }),
  reckoning: Object.freeze({ floor: 2, stars: 1 }),
  curtain: Object.freeze({ floor: 3, stars: 1 })
});
const STORY_FLAG_PATTERN = /^[A-Za-z0-9:-]{1,40}$/;
const STORY_FLAG_LIMIT = 192; // acts 2 to 4 add many more "met:" and choice flags than act 1 did
const SEEN_CUTSCENE_LIMIT = 64;

// The act, from the dungeon bosses beaten. Order does not matter; the furthest boss wins.
function storyStageOf(storyProgress) {
  const beaten = (storyProgress && Array.isArray(storyProgress.bossesBeaten))
    ? storyProgress.bossesBeaten : [];
  const held = storyProgress && Array.isArray(storyProgress.flags) ? storyProgress.flags : [];
  if (held.includes("finale-done")) return "legend";
  if (held.includes("keep-escaped")) return "curtain";
  if (held.includes("arrested")) return "exile";
  if (held.includes("raid-done")) return "reckoning";
  // Act 2 needs the main run really won, so a stray flag cannot skip the first act.
  if (held.includes("act1-done") && beaten.includes(2) && storyProgress.mainRunCleared) return "monastery";
  if (beaten.includes(2)) return "finale";
  if (beaten.includes(1)) return "loose-ends";
  if (beaten.includes(0)) return "two-lives";
  return "contract";
}

// A Set of the stored flags, plus "cleared" once the main run has been won. A save with no flags
// field counts as no flags.
function storyFlagsOf(storyProgress) {
  const flags = new Set();
  if (!storyProgress) return flags;
  if (Array.isArray(storyProgress.flags)) {
    for (const flag of storyProgress.flags) flags.add(flag);
  }
  if (storyProgress.mainRunCleared) flags.add("cleared");
  return flags;
}

function isValidStoryFlags(value) {
  if (!Array.isArray(value) || value.length > STORY_FLAG_LIMIT) return false;
  const seen = new Set();
  for (const flag of value) {
    if (typeof flag !== "string" || !STORY_FLAG_PATTERN.test(flag) || seen.has(flag)) return false;
    seen.add(flag);
  }
  return true;
}

// Stores a flag once. Returns false if the flag is invalid or the list is full, true otherwise
// (including when it was already held).
function addStoryFlag(storyProgress, flag) {
  if (!storyProgress || typeof flag !== "string" || !STORY_FLAG_PATTERN.test(flag)) return false;
  if (!Array.isArray(storyProgress.flags)) storyProgress.flags = [];
  if (storyProgress.flags.includes(flag)) return true;
  if (storyProgress.flags.length >= STORY_FLAG_LIMIT) return false;
  storyProgress.flags.push(flag);
  return true;
}

// Picks the pages for one NPC and stage. An entry is
//   { first, repeat?, variants?: [{ flag, first?, repeat? }], cleared?: pages }
// Order: "cleared" beats everything; then the first variant whose flag is held replaces the
// base first/repeat; then repeat if met:<name>:<stage> is held, else first. Returns null when
// there is nothing to say.
function pickStoryDialogue(entry, flags, stage, name) {
  if (!entry || !stage) return null;
  const held = flags || new Set();
  if (held.has("cleared") && entry.cleared) return entry.cleared;
  let first = entry.first;
  let repeat = entry.repeat;
  for (const variant of entry.variants || []) {
    if (held.has(variant.flag)) {
      if (variant.first) first = variant.first;
      if (variant.repeat) repeat = variant.repeat;
      break;
    }
  }
  const met = held.has("met:" + name + ":" + stage);
  const pages = met && repeat ? repeat : first;
  return pages || null;
}

// The story pages for this NPC right now, or null to use its ordinary lines.
function storyPagesFor(npc, run) {
  if (typeof STORY_LINES === "undefined" || !npc || !run) return null;
  const byStage = STORY_LINES[npc.name];
  if (!byStage) return null;
  const progress = run.storyProgress;
  const stage = storyStageOf(progress);
  if (byStage[stage]) {
    return pickStoryDialogue(byStage[stage], storyFlagsOf(progress), stage, npc.name);
  }
  // No lines for this act: say the latest ones the NPC has from an earlier act (never the contract
  // lines again), without the "cleared" page, which belongs to the moment the run was won.
  for (let i = STORY_STAGES.indexOf(stage) - 1; i >= 0; i--) {
    const earlier = byStage[STORY_STAGES[i]];
    if (earlier) {
      const { cleared, ...rest } = earlier;
      return pickStoryDialogue(rest, storyFlagsOf(progress), stage, npc.name);
    }
  }
  return null;
}

function isStoryNpc(npc) {
  return typeof STORY_LINES !== "undefined" && !!npc && Object.prototype.hasOwnProperty.call(STORY_LINES, npc.name);
}

// Called after a story conversation is read to the end: stores the flags its choices raised and
// that this NPC has been met in this act, then asks for an autosave.
function recordStoryTalk(run, npc, flags) {
  const progress = run.storyProgress;
  for (const flag of flags || []) addStoryFlag(progress, flag);
  addStoryFlag(progress, "met:" + npc.name + ":" + storyStageOf(progress));
  run.autosavePending = true;
}

// Cutscene ids the player has seen, kept in storyProgress.seenCutscenes (a list of the same short
// strings as the flags). A save with no list counts as having seen none.
function isValidSeenCutscenes(value) {
  if (!Array.isArray(value) || value.length > SEEN_CUTSCENE_LIMIT) return false;
  const seen = new Set();
  for (const id of value) {
    if (typeof id !== "string" || !STORY_FLAG_PATTERN.test(id) || seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}

function hasSeenCutscene(storyProgress, id) {
  return !!storyProgress && Array.isArray(storyProgress.seenCutscenes)
    && storyProgress.seenCutscenes.includes(id);
}

// Marks a cutscene as seen, once. Returns false if the id is invalid or the list is full.
function addSeenCutscene(storyProgress, id) {
  if (!storyProgress || typeof id !== "string" || !STORY_FLAG_PATTERN.test(id)) return false;
  if (!Array.isArray(storyProgress.seenCutscenes)) storyProgress.seenCutscenes = [];
  if (storyProgress.seenCutscenes.includes(id)) return true;
  if (storyProgress.seenCutscenes.length >= SEEN_CUTSCENE_LIMIT) return false;
  storyProgress.seenCutscenes.push(id);
  return true;
}

// True when an NPC (or a template) stands in the world during this act: an entry with no `stages`
// list always does.
function isNpcPresent(npc, stage) {
  return !npc || !Array.isArray(npc.stages) || npc.stages.includes(stage);
}

// What the debug menu's "Jump to Act" sets, so a tester can start an act without playing the
// ones before it. Each is the flags the closing cutscene of the act before would have set.
const STORY_JUMPS = Object.freeze({
  monastery: Object.freeze({ label: "Act II: monastery", flags: ["act1-done"] }),
  reckoning: Object.freeze({ label: "Act III: reckoning", flags: ["act1-done", "raid-done"] }),
  exile: Object.freeze({ label: "Act IV: exile", flags: ["act1-done", "raid-done", "arrested"] }),
  curtain: Object.freeze({ label: "Act IV: curtain", flags: ["act1-done", "raid-done", "arrested", "keep-escaped"] }),
  legend: Object.freeze({ label: "Epilogue: legend", flags: ["act1-done", "raid-done", "arrested", "keep-escaped", "finale-done"] })
});

// Puts the story at the start of an act: every boss beaten, the main run cleared, the flags up to
// that act set, and the cutscenes of the acts before it marked seen. Returns the stage reached.
function storyJumpToAct(storyProgress, stage) {
  const jump = STORY_JUMPS[stage];
  if (!storyProgress || !jump) return null;
  storyProgress.bossesBeaten = [0, 1, 2];
  storyProgress.mainRunCleared = true;
  storyProgress.flags = [];
  for (const flag of jump.flags) addStoryFlag(storyProgress, flag);
  storyProgress.seenCutscenes = [];
  if (typeof CUTSCENES !== "undefined") {
    const actOf = { monastery: 2, reckoning: 3, exile: 4, curtain: 4, legend: 5 }[stage];
    for (const script of Object.values(CUTSCENES)) {
      if (script.act < actOf) addSeenCutscene(storyProgress, script.id);
    }
  }
  return storyStageOf(storyProgress);
}
