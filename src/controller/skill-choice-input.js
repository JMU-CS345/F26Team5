// What keys do on the skill choice screen. Logic only (no drawing, see view/skill-choice-view.js),
// so Jasmine can test it. A and D, W and S, the arrow keys or Tab move between the skills, and
// Space, Enter or F learns the highlighted one. There is no key to leave: the key is already spent.
// Key codes: Left 37, Up 38, Right 39, Down 40, Tab 9, Enter 13, Space 32.

// What a key does: { type: "move", step } | { type: "pick" }, or null.
function getSkillChoiceAction(key, keyCode) {
  const lower = typeof key === "string" ? key.toLowerCase() : "";
  if (keyCode === 37 || keyCode === 38 || lower === "a" || lower === "w") {
    return { type: "move", step: -1 };
  }
  if (keyCode === 39 || keyCode === 40 || keyCode === 9 || lower === "d" || lower === "s") {
    return { type: "move", step: 1 };
  }
  if (keyCode === 13 || keyCode === 32 || lower === "f") {
    return { type: "pick" };
  }
  return null;
}

// Does what a key does on the open screen. Returns true when the key meant something here.
// keyNames are the names of the skill keys, for the "Learned ..." notice (see the menu).
function performSkillChoiceAction(menu, action, keyNames) {
  if (action === null) {
    return false;
  }
  if (action.type === "move") {
    menu.moveCursor(action.step);
  } else {
    menu.confirmHighlighted(keyNames);
  }
  return true;
}
