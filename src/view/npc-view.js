// Drawing code for NPCs. Reads the model, never changes it. Art comes from NPC_ART (npc-art.js).

const NPC_COLOR = [240, 220, 60]; // yellow, friendly and distinct from enemies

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

// The width of one frame: the sheet's width split by the frames its art entry names.
function npcFrameWidth(name, sprite) {
  const entry = NPC_ART[name];
  const frames = entry && entry.frames > 1 ? Math.floor(entry.frames) : 1;
  return sprite.width / frames;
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
    const frameW = npcFrameWidth(npc.name, sprite);
    const x = npc.pos.x + (npc.length - frameW) / 2;
    const sx = getNpcFrame(npc.name, frameCount) * frameW;
    image(sprite, Math.round(x), Math.round(npcDrawTop(npc)), frameW, sprite.height,
      sx, 0, frameW, sprite.height);
  } else {
    noStroke();
    fill(NPC_COLOR[0], NPC_COLOR[1], NPC_COLOR[2]);
    rect(npc.pos.x, npc.pos.y, npc.length, npc.width);
  }
  pop();
}

// The name above the NPC, and the prompt when the player is near and no dialogue is open.
// Drawn after everything else in the world, so nothing covers it.
function drawNpcLabel(npc, player = null, isDialogueActive = false, prompt = "") {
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

// True when the NPC stands further up the screen than the player, so it is drawn behind them.
function isNpcBehindPlayer(npc, player) {
  return npc.pos.y + npc.width <= player.pos.y + player.width;
}
