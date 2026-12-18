// Where each piece of the round corner buttons and strip slots sits on assets/ui/hud-buttons.png, and
// the little sums their drawing uses. This file draws nothing, so Jasmine can load it. The sheet is
// drawn by tools/make-hud-buttons-art.mjs: change a position there and here together. Load it
// before hotbar-view.js.

const HUD_BUTTONS_SHEET = "assets/ui/hud-buttons.png";

const HUD_BUTTON_STATES = Object.freeze(["normal", "ready", "cooling"]);

// The round buttons: one row each, the three states side by side. size is the width in art pixels.
const HUD_BUTTON_PIECES = Object.freeze({
  burst: Object.freeze({ x: 0, y: 0, size: 42 }),
  skill: Object.freeze({ x: 0, y: 42, size: 32 }),
  dodge: Object.freeze({ x: 0, y: 74, size: 28 })
});

// 9-slice frames, like HUD_FRAMES in ui-art.js: { x, y, size (square), corner }.
const HUD_STRIP_FRAMES = Object.freeze({
  slot: Object.freeze({ x: 0, y: 104, size: 12, corner: 4 }),
  slotLit: Object.freeze({ x: 12, y: 104, size: 12, corner: 4 }),
  keycap: Object.freeze({ x: 24, y: 104, size: 8, corner: 3 })
});

// Where a button's picture is on the sheet: { sx, sy, s } for "burst", "skill" or "dodge" in a state
// ("normal", "ready" or "cooling"), or null for a name or state that is not on the sheet.
function hudButtonPiece(name, state) {
  const piece = HUD_BUTTON_PIECES[name];
  const i = HUD_BUTTON_STATES.indexOf(state);
  return piece && i >= 0 ? { sx: piece.x + i * piece.size, sy: piece.y, s: piece.size } : null;
}

// The state a button is drawn in: "ready" when it can be used now, else "cooling".
function hudButtonState(ready) {
  return ready ? "ready" : "cooling";
}

// How much of a cooldown is left, 0 (done) to 1 (just started). A total of 0 counts as done.
function cooldownFraction(left, total) {
  return total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
}

// How full the burst's energy is, 0 to 1.
function energyFraction(energy, cost) {
  return cost > 0 ? Math.max(0, Math.min(1, energy / cost)) : 1;
}

// The angles (radians, 0 at the right, clockwise on the screen) of the arc that is still left of a
// sweep, which starts at the top: [from, to]. The dark wedge covers the time left.
function sweepAngles(fraction) {
  const top = -Math.PI / 2;
  return [top, top + 2 * Math.PI * Math.max(0, Math.min(1, fraction))];
}
