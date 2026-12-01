// Drawing code for the title, pause, settings and credits screens. Reads the model, never changes
// it.

// A dark sheet over whatever is behind, with a heading near the top.
function drawScreenHeading(title, size = 56) {
  push();
  noStroke();
  fill(...PALETTE.black, 190);
  rect(0, 0, width, height);
  fill(PALETTE.white);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(size);
  text(title, width / 2, 160);
  pop();
}

function drawScreenHint(hint) {
  push();
  noStroke();
  fill(PALETTE.hint);
  textAlign(CENTER, CENTER);
  textSize(20);
  text(hint, width / 2, 664);
  pop();
}

function drawTitleScreen(menu) {
  drawScreenHeading("MAGE QUEST", 96);
  drawMenu(menu, width / 2, 340);
  drawScreenHint("Up/Down: choose   Enter: confirm");
}

function drawPauseScreen(menu) {
  drawScreenHeading("Paused");
  drawMenu(menu, width / 2, 300);
  drawScreenHint("Up/Down: choose   Enter: confirm   Esc: resume");
}

function drawSettingsScreen(menu) {
  drawScreenHeading("Settings");
  drawMenu(menu, width / 2, 280);
  drawScreenHint("Up/Down: choose   Left/Right: change   Esc: back");
}

// firstLine is the first line of the credits to show.
function drawCreditsScreen(firstLine) {
  drawScreenHeading("Credits");
  const lines = getCreditsLines();
  push();
  noStroke();
  fill(PALETTE.white);
  textAlign(CENTER, CENTER);
  textSize(24);
  lines.slice(firstLine, firstLine + CREDITS_VISIBLE_LINES).forEach((line, i) => {
    text(line, width / 2, 240 + i * 32);
  });
  pop();
  drawScreenHint("Up/Down: scroll   Esc: back");
}
