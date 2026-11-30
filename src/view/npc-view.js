// Drawing code for NPCs. Reads the model, never changes it.

const NPC_COLOR = [240, 220, 60]; // yellow, friendly and distinct from enemies
const SHOPKEEPER_COLOR = [90, 200, 120]; // green, so a shopkeeper stands out from the other NPCs
const TRAINER_COLOR = [110, 160, 255]; // blue, for the NPCs who sell levels

function drawNpc(npc, player = null, isDialogueActive = false) {
  // Body: a yellow rectangle.
  noStroke();
  const isShopkeeper = npc instanceof Shopkeeper;
  const isTrainer = npc instanceof Trainer;
  const color = isShopkeeper ? SHOPKEEPER_COLOR : isTrainer ? TRAINER_COLOR : NPC_COLOR;
  fill(color[0], color[1], color[2]);
  rect(npc.pos.x, npc.pos.y, npc.length, npc.width);

  // Name label above the NPC.
  fill(255);
  noStroke();
  textSize(8);
  textAlign(CENTER, BOTTOM);
  text(npc.name, npc.pos.x + npc.length / 2, npc.pos.y - 2);

  // Interaction prompt when player is nearby and dialogue is not already open
  if (player && !isDialogueActive && npc.isPlayerNear(player)) {
    fill(255, 235, 120);
    textSize(8);
    textAlign(CENTER, BOTTOM);
    text(isShopkeeper ? "[Space] Shop" : isTrainer ? "[Space] Train" : "[Space] Talk", npc.pos.x + npc.length / 2, npc.pos.y - 12);
  }
}
