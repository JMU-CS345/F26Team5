// The wave counter of a room fought in waves, and the name over the Skull Domain's way in.
// Drawing only, never changes the model.

// At the top middle of the screen, while there are waves left.
function drawWaveHud(room) {
  if (!room.waves || room.waves.isDone()) {
    return;
  }
  push();
  noStroke();
  fill(...PALETTE.panel, 220);
  rect(CANVAS_WIDTH / 2 - 70, 12, 140, 32, 6);
  fill(PALETTE.white);
  textAlign(CENTER, CENTER);
  textSize(18);
  const number = Math.max(1, room.waves.number);
  text("Wave " + number + "/" + room.waves.total, CANVAS_WIDTH / 2, 28);
  pop();
}

// Drawn in world space over each domain entrance.
function drawDomainLabels(room) {
  if (!room.isOverworld) {
    return;
  }
  for (const domain of room.domains) {
    const top = room.getEntranceTop(domain);
    drawPrompt("Skull Domain", top.x, top.y - 6);
  }
}
