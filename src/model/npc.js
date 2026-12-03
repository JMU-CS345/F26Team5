// NPC model. No p5 drawing calls, so Jasmine can test it without a canvas.
// An NPC is a static or wandering friendly character that stands in the world.
// It cannot take damage or interact with combat.

const NPC_SIZE = 16; // default width and height, matches the tile grid
const NPC_INTERACTION_DISTANCE = 36; // pixels within which player can interact

// Turns a string, page array or nothing into a non-empty array of pages.
function normalizeDialoguePages(pages) {
  if (typeof pages === "string") {
    return pages.length > 0 ? [pages] : ["..."];
  }
  if (Array.isArray(pages) && pages.length > 0) {
    return pages.slice();
  }
  return ["..."];
}

// The NPC in reach of the player whose center is closest to theirs, or null.
function findNearestNpc(npcs, player, distance = NPC_INTERACTION_DISTANCE) {
  let nearest = null;
  let nearestSq = Infinity;
  for (const npc of npcs || []) {
    if (!npc.isPlayerNear(player, distance)) {
      continue;
    }
    const d = player.getCenter().sub(npc.getCenter()).magSq();
    if (d < nearestSq) {
      nearest = npc;
      nearestSq = d;
    }
  }
  return nearest;
}

class Npc {
  constructor(x, y, name, dialogue = []) {
    if (!name || typeof name !== "string") {
      throw new Error("NPC must have a name");
    }
    this.pos = new p5.Vector(x, y);
    this.length = NPC_SIZE;
    this.width = NPC_SIZE;
    this.name = name;

    // Dialogue is a page list, or { first, repeat } for different lines on later visits.
    // A page is a string, or an object like { text, choices } for branching.
    const isSplit = dialogue && !Array.isArray(dialogue) && typeof dialogue === "object";
    this.dialogue = normalizeDialoguePages(isSplit ? dialogue.first : dialogue);
    this.repeatDialogue = isSplit && Array.isArray(dialogue.repeat) && dialogue.repeat.length > 0
      ? dialogue.repeat.slice()
      : null;

    // Whether the player has talked to this NPC yet during the current run.
    this.talked = false;
  }

  // Records that the player has finished meeting this NPC, so later talks use repeat lines.
  markTalked() {
    this.talked = true;
  }

  getBounds() {
    return { x: this.pos.x, y: this.pos.y, w: this.length, h: this.width };
  }

  getCenter() {
    return new p5.Vector(this.pos.x + this.length / 2, this.pos.y + this.width / 2);
  }

  // First meeting uses the first lines; after markTalked() the repeat lines are used if given.
  getDialoguePages() {
    if (this.talked && this.repeatDialogue) {
      return this.repeatDialogue.slice();
    }
    return this.dialogue.slice();
  }

  // Returns true if the player is within interaction distance of this NPC
  isPlayerNear(player, distance = NPC_INTERACTION_DISTANCE) {
    if (!player || typeof player.getCenter !== "function") {
      return false;
    }
    const toPlayer = player.getCenter().sub(this.getCenter());
    return toPlayer.magSq() <= distance * distance;
  }
}
