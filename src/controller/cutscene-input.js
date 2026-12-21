// What keys and clicks do during a cutscene. Logic only, so Jasmine can test it.
// Returns "advance" (the interact key, Space, Enter or a left click), "skip" (the pause key),
// "choiceUp" (W or Up), "choiceDown" (S or Down), or null for anything else, so Tab and the debug
// key are left to the rest of the game.
// action is the key's action from KeyBindings.getAction (or null); mouse is the button name
// ("left") or null when a key was pressed.

function getCutsceneAction(action, keyCode, mouse = null) {
  if (mouse === "left" || mouse === 0) {
    return "advance";
  }
  if (action === "pause" || keyCode === 27) {
    return "skip";
  }
  if (action === "interact" || keyCode === 32 || keyCode === 13) {
    return "advance";
  }
  if (keyCode === 87 || keyCode === 38) {
    return "choiceUp";
  }
  if (keyCode === 83 || keyCode === 40) {
    return "choiceDown";
  }
  return null;
}
