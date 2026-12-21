// The look the story gives a place beyond the cutscenes: after the time-skip, the outer wastes
// (the third overworld) are washed out. Pure lookup, no p5 calls; view/atmosphere-view.js draws it.
// saturation is 1 for the normal look and lower for a washed-out one.

const STORY_ATMOSPHERES = Object.freeze({
  curtain: Object.freeze({ region: 2, saturation: 0.35 })
});
const NORMAL_ATMOSPHERE = Object.freeze({ saturation: 1 });

// The atmosphere for an act in a region of the world (0, 1 or 2). Unlisted acts and places look
// as they always did.
function storyAtmosphere(stage, region) {
  const entry = Object.prototype.hasOwnProperty.call(STORY_ATMOSPHERES, stage)
    ? STORY_ATMOSPHERES[stage] : null;
  return entry && entry.region === region ? { saturation: entry.saturation } : NORMAL_ATMOSPHERE;
}
