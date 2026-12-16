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

// message is a line under the menu, such as how the last Save Game went.
function drawPauseScreen(menu, message = "") {
  drawScreenHeading("Paused");
  drawMenu(menu, width / 2, 300);
  if (message !== "") {
    push();
    noStroke();
    fill(PALETTE.hint);
    textAlign(CENTER, CENTER);
    textSize(22);
    text(message, width / 2, 300 + menu.items.length * MENU_ROW_HEIGHT + 24);
    pop();
  }
  drawScreenHint("Up/Down: choose   Enter: confirm   Esc: resume");
}

function drawTravelScreen(menu) {
  drawScreenHeading(menu.heading || "Waypoint"); // the Chaos Spire's floor list shares this screen
  drawMenu(menu, width / 2, 300);
  drawScreenHint(menu.hint || "Up/Down: choose   Enter: travel   Esc: stay");
}

// The tab names across the top, the shown one in the highlight color.
function drawSettingsTabs(menu) {
  push();
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(26);
  menu.tabs.forEach((tab, i) => {
    fill(PALETTE.grey);
    if (i === menu.tab) {
      fill(PALETTE.highlight);
    }
    text(tab.name, width / 2 + (i - (menu.tabs.length - 1) / 2) * 180, 225);
  });
  pop();
}

function drawSettingsScreen(menu) {
  drawScreenHeading("Settings");
  drawSettingsTabs(menu);
  drawMenu(menu, width / 2, 290);
  drawScreenHint("Up/Down: choose   Left/Right: change   Q/E: tab   Esc: back");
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
