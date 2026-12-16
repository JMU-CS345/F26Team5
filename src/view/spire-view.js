// The Chaos Spire's sign in the overworld, and its clock, stars and results in a chamber.
// Drawing only, never changes the model.

// Drawn in world space over the Spire's way in.
function drawSpireLabel(room, progress, player, interactKey) {
  if (!room.isOverworld) {
    return;
  }
  for (const spire of room.spires) {
    const top = room.getEntranceTop(spire);
    let label = "Chaos Spire (sealed: defeat the Archmage)";
    if (progress.mainRunCleared) {
      label = room.isPlayerNearSpire(player) ? "[" + interactKey + "] Chaos Spire" : "Chaos Spire";
    }
    drawPrompt(label, top.x, top.y - 6);
  }
}

// Under the wave counter while a climb is on; the chamber's result goes in the middle.
function drawSpireHud(attempt) {
  if (!attempt) {
    return;
  }
  const seconds = Math.ceil(attempt.timeLeft / 60);
  const clock = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  push();
  noStroke();
  textAlign(CENTER, CENTER);
  fill(...PALETTE.panel, 220);
  rect(CANVAS_WIDTH / 2 - 180, 48, 360, 30, 6);
  fill(PALETTE.white);
  textSize(16);
  text("Floor " + attempt.floor + "  Chamber " + (attempt.chamber + 1) + "/" + SPIRE_CHAMBERS
    + "   " + clock + "   " + attempt.stars + " ★", CANVAS_WIDTH / 2, 63);
  const result = attempt.result;
  if (result) {
    const paid = result.reward.gold > 0 || result.reward.relics > 0;
    fill(...PALETTE.panel, 235);
    rect(CANVAS_WIDTH / 2 - 220, 230, 440, paid ? 150 : 120, 10);
    fill(PALETTE.white);
    textSize(28);
    text(result.stars > 0 ? "Chamber cleared" : "Time's up", CANVAS_WIDTH / 2, 265);
    fill(PALETTE.highlight);
    textSize(40);
    text("★".repeat(result.stars) + "☆".repeat(3 - result.stars), CANVAS_WIDTH / 2, 315);
    if (paid) {
      fill(PALETTE.white);
      textSize(16);
      text("Reward: " + result.reward.gold + " gold, " + result.reward.relics + " relic"
        + (result.reward.relics === 1 ? "" : "s"), CANVAS_WIDTH / 2, 358);
    }
  }
  pop();
}
