// The Barrow story: which act the player is in, which story flags are held, and which dialogue
// pages an NPC should say. Pure model code with no p5 calls, so Jasmine can test it.
// STORY_LINES (src/model/story-lines.js, added later) holds the text; everything here works
// without it.

const STORY_STAGES = Object.freeze(["contract", "two-lives", "loose-ends", "finale"]);
const STORY_FLAG_PATTERN = /^[A-Za-z0-9:-]{1,40}$/;
const STORY_FLAG_LIMIT = 192; // acts 2 to 4 add many more "met:" and choice flags than act 1 did
const SEEN_CUTSCENE_LIMIT = 64;

// The act, from the dungeon bosses beaten. Order does not matter; the furthest boss wins.
function storyStageOf(storyProgress) {
  const beaten = (storyProgress && Array.isArray(storyProgress.bossesBeaten))
    ? storyProgress.bossesBeaten : [];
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
  return pickStoryDialogue(byStage[stage], storyFlagsOf(progress), stage, npc.name);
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
