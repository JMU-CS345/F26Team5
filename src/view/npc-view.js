// Drawing code for NPCs. Reads the model, never changes it. Art comes from NPC_ART (npc-art.js).

const NPC_COLOR = [240, 220, 60]; // yellow, friendly and distinct from enemies
const SHOPKEEPER_COLOR = [90, 200, 120]; // green, so a shopkeeper stands out from the other NPCs
const TRAINER_COLOR = [110, 160, 255]; // blue, for the NPCs who sell levels

function drawNpc(npc, player = null, isDialogueActive = false, prompt = "[E] Talk") {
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
    text(prompt, npc.pos.x + npc.length / 2, npc.pos.y - 12);
  }
}

const npcSprites = {}; // NPC name -> picture, filled by loadNpcSprites

// Call once in setup(), with await. A picture that fails to load is skipped with a warning, so
// missing art leaves the yellow square and never stops the game from starting.
async function loadNpcSprites() {
  for (const name of Object.keys(NPC_ART)) {
    const path = getNpcSpritePath(name);
    try {
      npcSprites[name] = await loadImageFile(path);
    } catch (error) {
      console.warn("NPC art for " + name + " did not load from " + path);
    }
  }
}

// The y of an NPC's top edge as drawn, so the name and prompt sit above a tall picture.
function npcDrawTop(npc) {
  const sprite = npcSprites[npc.name];
  const height = sprite ? sprite.height : npc.width;
  return npc.pos.y + npc.width - height;
}

// The NPC's picture (or a yellow square), standing on its tile.
function drawNpcBody(npc) {
  const sprite = npcSprites[npc.name];
  push();
  if (sprite) {
    const x = npc.pos.x + (npc.length - sprite.width) / 2;
    image(sprite, Math.round(x), Math.round(npcDrawTop(npc)));
  } else {
    noStroke();
    fill(NPC_COLOR[0], NPC_COLOR[1], NPC_COLOR[2]);
    rect(npc.pos.x, npc.pos.y, npc.length, npc.width);
  }
  pop();
}

// The name above the NPC, and the prompt when the player is near and no dialogue is open.
// Drawn after everything else in the world, so nothing covers it.
function drawNpcLabel(npc, player = null, isDialogueActive = false, prompt = "[E] Talk") {
  const centerX = npc.pos.x + npc.length / 2;
  const top = npcDrawTop(npc);
  push();
  noStroke();
  fill(...PALETTE.white);
  textSize(8);
  textAlign(CENTER, BOTTOM);
  text(npc.name, centerX, top - 2);
  if (player && !isDialogueActive && npc.isPlayerNear(player)) {
    fill(...PALETTE.prompt);
    text(prompt, centerX, top - 12);
  }
  pop();
}

// The whole NPC: body, then name and prompt.
function drawNpc(npc, player = null, isDialogueActive = false, prompt = "[E] Talk") {
  drawNpcBody(npc);
  drawNpcLabel(npc, player, isDialogueActive, prompt);
}

// True when the NPC stands further up the screen than the player, so it is drawn behind them.
function isNpcBehindPlayer(npc, player) {
  return npc.pos.y + npc.width <= player.pos.y + player.width;
}
