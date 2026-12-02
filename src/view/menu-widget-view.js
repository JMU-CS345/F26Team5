// Drawing code for a Menu. Reads the model, never changes it.

const MENU_ROW_HEIGHT = 40;

// Draws the items in a column centered on x, with the first row centered on y.
function drawMenu(menu, x, y) {
  push();
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(28);
  for (let i = 0; i < menu.items.length; i++) {
    const item = menu.items[i];
    let label = item.label;
    fill(PALETTE.white);
    if (item.disabled) {
      fill(PALETTE.grey);
    } else if (i === menu.selected) {
      fill(PALETTE.highlight);
      label = "> " + label + " <";
    }
    text(label, x, y + i * MENU_ROW_HEIGHT);
  }
  pop();
}
