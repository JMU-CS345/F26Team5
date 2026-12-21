// What keys do on the wish screen. Logic only (no drawing, see view/wish-view.js), so Jasmine can
// test it. A and D or Left and Right pick the banner, W and S or Up and Down pick one wish or ten,
// Space, Enter or F wishes (and flips to the next card during a reveal), Tab or Shift skips a reveal,
// Escape or X goes back (skip, then close).
// Key codes: Left 37, Up 38, Right 39, Down 40, Tab 9, Enter 13, Shift 16, Escape 27, Space 32.

// What a key does: { type: "banner", step } | { type: "pull", step } | { type: "confirm" } |
// { type: "skip" } | { type: "close" }, or null.
function getWishAction(key, keyCode) {
  const lower = typeof key === "string" ? key.toLowerCase() : "";
  if (keyCode === 37 || lower === "a") {
    return { type: "banner", step: -1 };
  }
  if (keyCode === 39 || lower === "d") {
    return { type: "banner", step: 1 };
  }
  if (keyCode === 38 || lower === "w") {
    return { type: "pull", step: -1 };
  }
  if (keyCode === 40 || lower === "s") {
    return { type: "pull", step: 1 };
  }
  if (keyCode === 13 || keyCode === 32 || lower === "f") {
    return { type: "confirm" };
  }
  if (keyCode === 9 || keyCode === 16) {
    return { type: "skip" };
  }
  if (keyCode === 27 || lower === "x") {
    return { type: "close" };
  }
  return null;
}

// Does what a key does on the open wish screen (a WishMenu). Confirm pulls while browsing and moves
// the reveal on otherwise. Returns true when the key meant something here.
function performWishAction(menu, action) {
  if (action === null) {
    return false;
  }
  if (action.type === "banner") {
    menu.switchBanner(action.step);
  } else if (action.type === "pull") {
    menu.switchPull(action.step);
  } else if (action.type === "confirm") {
    if (menu.isBrowsing()) {
      menu.pull();
    } else {
      menu.advance();
    }
  } else if (action.type === "skip") {
    menu.skip();
  } else {
    menu.back();
  }
  return true;
}
