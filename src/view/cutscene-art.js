// Layout and small pure helpers for the cutscene screen (see cutscene-view.js, which draws).
// No p5 calls, so Jasmine can load it.

// Sizes are for a 1280x720 canvas; letterboxRects scales the bars with the canvas height.
const CUTSCENE_LAYOUT = Object.freeze({
  refHeight: 720,
  barHeight: 72,
  plateSize: 64, // the portrait plate, a square
  plateMargin: 12, // gap between the plate and the dialogue box, and above the bottom bar
  portraitInset: 6, // the face sits this far inside the plate
  skipHint: Object.freeze({ marginX: 20, centerY: 36 }) // right-aligned, centered in the top bar
});

// The two black bars for letterbox amount t (0 none, 1 full) on a w x h canvas:
// { top: {x,y,w,h}, bottom: {x,y,w,h} }. t outside 0..1 is clamped.
function letterboxRects(t, w, h) {
  const amount = Math.min(1, Math.max(0, Number(t) || 0));
  const bar = CUTSCENE_LAYOUT.barHeight * (h / CUTSCENE_LAYOUT.refHeight) * amount;
  return {
    top: { x: 0, y: 0, w, h: bar },
    bottom: { x: 0, y: h - bar, w, h: bar }
  };
}

// The face of an NPC in its sheet: the top 16x16 of the first 16x32 frame, as a source rect
// { sx, sy, sw, sh }. Null when the name has no art.
function cutscenePortraitCrop(name) {
  if (typeof name !== "string" || !Object.prototype.hasOwnProperty.call(NPC_ART, name)) {
    return null;
  }
  return { sx: 0, sy: 0, sw: 16, sh: 16 };
}

const CUTSCENE_PORTRAIT_COLORS = Object.freeze(["sky", "leaf", "peach", "violet", "pink", "gold", "blue", "orange"]);

// What to draw for a speaker without a picture: { color: [r, g, b], initial }. The same name
// always gets the same color.
function cutscenePortraitFallback(name) {
  const text = typeof name === "string" ? name : "";
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) % 9973;
  }
  const colorName = CUTSCENE_PORTRAIT_COLORS[hash % CUTSCENE_PORTRAIT_COLORS.length];
  return { color: PALETTE[colorName], initial: text.trim().charAt(0).toUpperCase() || "?" };
}
