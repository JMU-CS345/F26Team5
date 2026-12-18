// Where each piece of the round HUD icons and the minimap ring sits on assets/ui/hud-icons.png. This
// file draws nothing, so Jasmine can load it. The sheet is drawn by tools/make-hud-icons-art.mjs:
// change a position there and here together. Load it before the views that use it.

const HUD_ICON_SHEET = "assets/ui/hud-icons.png";
const HUD_ICON_ART = 20; // one icon, art pixels across
const HUD_ICON_ORDER = Object.freeze(["inventory", "party", "map", "system"]); // the columns
const HUD_ICON_STATES = Object.freeze(["normal", "lit", "hover"]); // the rows
const HUD_RING_ART = Object.freeze({ x: 0, y: 60, size: 60 }); // the minimap ring, under the icons

// Where an icon is on the sheet: { sx, sy, s }, or null for an id or state the sheet has none of.
function hudIconPiece(id, state) {
  const col = HUD_ICON_ORDER.indexOf(id);
  const row = HUD_ICON_STATES.indexOf(state);
  if (col < 0 || row < 0) {
    return null;
  }
  return { sx: col * HUD_ICON_ART, sy: row * HUD_ICON_ART, s: HUD_ICON_ART };
}
