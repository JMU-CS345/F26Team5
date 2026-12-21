// When a cutscene is due. A trigger is a condition on the saved story progress and on where the
// player is, never an event: the sketch asks "is anything due?" at a safe moment, so a reload, a
// death on the same frame as a boss or a party swap cannot make a scene fire twice or not at all.
// Pure model code. Load after cutscene-data.js and story.js.

// True when nothing else has the player's attention, so a scene may start. state is
// { playing, dialogue, shop, training, menuOpen, debugOpen, cutscene, dead, wiped, liveEnemies }.
function isCutsceneSafePoint(state) {
  return !!state && state.playing === true
    && !state.dialogue && !state.shop && !state.training && !state.menuOpen
    && !state.debugOpen && !state.cutscene && !state.dead && !state.wiped
    && !(state.liveEnemies > 0);
}

function cutscenePlaceMatches(place, run) {
  if (!place) return true;
  if (place.region !== undefined && run.stage !== place.region) return false;
  switch (place.kind) {
    case "overworld":
      return run.inOverworld();
    case "house":
      return run.inHouse() && (place.house === undefined || String(run.room.template.id) === String(place.house));
    case "dungeon":
      return run.dungeon !== null && !(typeof run.inStoryDomain === "function" && run.inStoryDomain());
    case "domain":
      return typeof run.inStoryDomain === "function" && run.inStoryDomain(place.domain);
    default:
      return false;
  }
}

function cutsceneTriggerHolds(trigger, run) {
  const progress = run.storyProgress;
  if (!trigger) return true;
  if (trigger.stage !== undefined) {
    const stages = Array.isArray(trigger.stage) ? trigger.stage : [trigger.stage];
    if (!stages.includes(storyStageOf(progress))) return false;
  }
  const flags = storyFlagsOf(progress);
  if ((trigger.flagsAll || []).some((flag) => !flags.has(flag))) return false;
  if ((trigger.flagsNone || []).some((flag) => flags.has(flag))) return false;
  if ((trigger.bossesAll || []).some((region) => !progress.bossesBeaten.includes(region))) return false;
  if ((trigger.seenAll || []).some((id) => !hasSeenCutscene(progress, id))) return false;
  if (trigger.spire) {
    const stars = progress.spire ? progress.spire[trigger.spire.floor] : 0;
    if (!(stars >= trigger.spire.stars)) return false;
  }
  return cutscenePlaceMatches(trigger.place, run);
}

// The first script in the table that is due: its trigger holds and it has not been seen (a
// repeatable one is always unseen, so its trigger must rule itself out, for example with flagsNone).
function findDueCutscene(run, state, table = CUTSCENES) {
  if (!run || !isCutsceneSafePoint(state)) return null;
  for (const script of Object.values(table)) {
    if (!script.repeatable && hasSeenCutscene(run.storyProgress, script.id)) continue;
    if (cutsceneTriggerHolds(script.trigger, run)) return script;
  }
  return null;
}
