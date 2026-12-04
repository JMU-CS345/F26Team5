// What keys do on the shop screen. Logic only (no drawing, see view/shop-view.js), so Jasmine can
// test it. W and S or Up and Down pick an item, A and D or Left and Right or Tab switch between
// buying and selling, Space, Enter or F buys (or sells) it, Escape or X leaves.
// Key codes: Up 38, Down 40, Enter 13, Space 32, Escape 27.

// What a key does: { type: "row", step } | { type: "mode" } | { type: "buy" } | { type: "close" },
// or null.
function getShopAction(key, keyCode) {
  const lower = typeof key === "string" ? key.toLowerCase() : "";
  if (keyCode === 38 || lower === "w") {
    return { type: "row", step: -1 };
  }
  if (keyCode === 40 || lower === "s") {
    return { type: "row", step: 1 };
  }
  if (keyCode === 9 || keyCode === 37 || keyCode === 39 || lower === "a" || lower === "d") {
    return { type: "mode" };
  }
  if (keyCode === 13 || keyCode === 32 || lower === "f") {
    return { type: "buy" };
  }
  if (keyCode === 27 || lower === "x") {
    return { type: "close" };
  }
  return null;
}

// Does what a key does on the open shop screen. buyer is the player's inventory. Returns true when
// the key meant something here.
function performShopAction(menu, buyer, action) {
  if (action === null) {
    return false;
  }
  if (action.type === "row") {
    menu.moveCursor(action.step, buyer);
  } else if (action.type === "mode") {
    menu.toggleMode();
  } else if (action.type === "buy") {
    menu.confirmHighlighted(buyer);
  } else {
    menu.close();
  }
  return true;
}

// Does what a key does on the open training screen. Same keys as the shop (see getShopAction),
// except that there is no buying and selling to switch between. player is who is training. Returns
// true when the key meant something here.
function performTrainingAction(menu, player, action) {
  if (action === null) {
    return false;
  }
  if (action.type === "row") {
    menu.moveCursor(action.step, player);
  } else if (action.type === "buy") {
    menu.trainHighlighted(player);
  } else if (action.type === "close") {
    menu.close();
  }
  return true;
}
