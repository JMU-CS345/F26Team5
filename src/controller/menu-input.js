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

// A key on the party tab: up and down move between the team's cards, and Enter or Space swaps the
// one on the bench into that slot. Returns "move", "swap" or null for a key that did nothing.
// With several on the bench, Enter opens the roster picker instead ("picker"); in it the arrows (and
// WASD) move over the grid, Q and E (or PageUp and PageDown) turn the page, Enter picks ("swap")
// and Esc or Backspace goes back ("picker").
function handleTeamKey(keyCode, ui, run) {
  const bench = run.player.party.bench();
  if (ui.picker !== null) {
    const arrows = { 37: [-1, 0], 65: [-1, 0], 39: [1, 0], 68: [1, 0], 38: [0, -1], 87: [0, -1],
      40: [0, 1], 83: [0, 1] };
    if (arrows[keyCode]) {
      ui.movePicker(arrows[keyCode][0], arrows[keyCode][1], bench.length);
      return "move";
    }
    if (keyCode === 81 || keyCode === 33 || keyCode === 69 || keyCode === 34) {
      ui.turnPickerPage(keyCode === 81 || keyCode === 33 ? -1 : 1, bench.length);
      return "move";
    }
    if (keyCode === 27 || keyCode === 8) {
      ui.closePicker();
      return "picker";
    }
    if (keyCode === 13 || keyCode === 32) {
      const chosen = bench[ui.picker.cursor];
      const slot = ui.picker.slot;
      ui.closePicker();
      return chosen && run.swapTeamMember(slot, chosen.id) ? "swap" : null;
    }
    return null;
  }
  if (keyCode === 38 || keyCode === 87 || keyCode === 40 || keyCode === 83) {
    ui.moveTeamSlot(keyCode === 38 || keyCode === 87 ? -1 : 1);
    return "move";
  }
  if (keyCode === 13 || keyCode === 32) {
    if (bench.length > 1 && run.inOverworld() && !run.player.isDead()) {
      return ui.openPicker(ui.teamSlot, bench.length) ? "picker" : null;
    }
    return run.swapTeamMember(ui.teamSlot) ? "swap" : null;
  }
  return null;
}
