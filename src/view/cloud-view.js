// Drawing code for cloud saves: the line under the title menu and the chooser between the
// browser's progress and the cloud's. Reads the model, never changes it. Load after
// screen-view.js.

function drawCloudStatusLine(line) {
  if (line === "") {
    return;
  }
  push();
  noStroke();
  fill(PALETTE.hint);
  textAlign(CENTER, CENTER);
  textSize(18);
  text(line, width / 2, 630);
  pop();
}

// One side of the choice: a heading and what getCloudSideLines says about it.
function drawCloudSide(heading, side, x) {
  push();
  drawWoodBox({ x, y: 222, w: 400, h: 196 }, false, PALETTE.wood);
  noStroke();
  textAlign(CENTER, TOP);
  fill(...PALETTE.highlight);
  textSize(24);
  text(heading, x + 200, 236);
  fill(...PALETTE.parchment);
  textSize(18);
  getCloudSideLines(side).forEach((line, i) => text(line, x + 200, 278 + i * 26));
  pop();
}

function drawCloudChooser(prompt) {
  const { question, menu } = prompt;
  drawScreenHeading("Which progress?", 48);
  push();
  noStroke();
  fill(PALETTE.white);
  textAlign(CENTER, CENTER);
  textSize(18);
  text(getCloudQuestionText(question.reason), width / 2, 196);
  pop();
  drawCloudSide("This browser", question.local, 220);
  drawCloudSide("Your account", question.cloud, 660);
  drawMenu(menu, width / 2, 460);
  drawScreenHint("Up/Down: choose   Enter: confirm   Esc: decide later");
}
