// Keys on the playermodel and class screens: A and D or Left and Right move the highlight, Enter or
// Space picks the highlighted choice, and Escape goes back. No mouse and no number keys.
// Returns { type: "move", step: -1 or 1 }, { type: "confirm" }, { type: "back" }, or null for any
// other key.
function getMenuAction(key) {
  const k = String(key).toLowerCase();
  if (k === "a" || k === "arrowleft") {
    return { type: "move", step: -1 };
  }
  if (k === "d" || k === "arrowright") {
    return { type: "move", step: 1 };
  }
  if (k === "enter" || k === " ") {
    return { type: "confirm" };
  }
  if (k === "escape") {
    return { type: "back" };
  }
  return null;
}
