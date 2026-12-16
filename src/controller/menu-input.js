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

// A key that changes the game menu's tab: Q and E on any tab. Away from the inventory, whose
// arrows move the cursor and number keys pick a member, Left, Right, A, D and 1 to 4 do too.
// Returns { type: "step", step: -1 or 1 }, { type: "tab", id }, or null.
function getMenuTabAction(keyCode, tab) {
  if (keyCode === 81) {
    return { type: "step", step: -1 };
  }
  if (keyCode === 69) {
    return { type: "step", step: 1 };
  }
  if (tab === "inventory") {
    return null;
  }
  if (keyCode === 37 || keyCode === 65) {
    return { type: "step", step: -1 };
  }
  if (keyCode === 39 || keyCode === 68) {
    return { type: "step", step: 1 };
  }
  const picked = MENU_TABS[keyCode - 49];
  return picked === undefined ? null : { type: "tab", id: picked.id };
}
