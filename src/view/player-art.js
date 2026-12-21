// What each playermodel looks like: sprite sheets, frame sizes and walk cycles, keyed by model
// name (PLAYER_MODEL_NAMES in model/player-models.js). This file draws nothing, so Jasmine can
// load it. Load it after player-models.js.

// Every sheet has the same row order: walking down, up, right, left, then the same
// four with the weapon. Column 0 of each row is the standing frame.
const PLAYER_ART = Object.freeze({
  Tall: {
    sheet: "assets/player/16x32 Player.png",
    // White layers for #23, tinted to the chosen colors and drawn over the body sheet. Each one
    // has exactly the same layout as the body sheet, so frame (col, row) lines up everywhere.
    layerSheets: {
      eyes: "assets/player/customization/16x32 Eyes.png",
      shirt: "assets/player/customization/16x32 Shirt.png",
      pants: "assets/player/customization/16x32 Pants.png"
    },
    // What sets each party member apart, drawn untinted over the shirt and under the eyes. Laid
    // out like the body sheet; written by tools/make-party-art.mjs.
    partySheets: {
      pyra: "assets/player/party/pyra-tall.png",
      frost: "assets/player/party/frost-tall.png",
      volt: "assets/player/party/volt-tall.png",
      marin: "assets/player/party/marin-tall.png",
      zephra: "assets/player/party/zephra-tall.png",
      aerin: "assets/player/party/aerin-tall.png",
      terrak: "assets/player/party/terrak-tall.png",
      onyxa: "assets/player/party/onyxa-tall.png",
      ashka: "assets/player/party/ashka-tall.png",
      nivara: "assets/player/party/nivara-tall.png",
      brontel: "assets/player/party/brontel-tall.png",
      merrow: "assets/player/party/merrow-tall.png"
    },
    spriteW: 16,
    spriteH: 32,
    // Where the hand that holds a weapon is, in pixels from the middle of the player's 16x16
    // hitbox, for each way the player faces. The weapon's grip is drawn here.
    hand: {
      down: { x: 4, y: 5 },
      up: { x: -4, y: -15 },
      right: { x: 11, y: -8 },
      left: { x: -11, y: -8 }
    },
    // Columns of the walk frames in order. Each cycle starts on a step, not the standing frame.
    walkCycles: {
      down: [1, 0, 2, 0],
      up: [1, 0, 2, 0],
      right: [1, 0, 2, 0],
      left: [1, 0, 2, 0]
    },
    // The jumping frames, below the turning row, for each way the player faces: the row, the
    // columns to show in order (sequence), and how many times the whole sequence plays during one
    // jump (cycles). The tall model holds one pose per direction for the whole jump.
    jump: {
      down: { row: 9, sequence: [0], cycles: 1 },
      up: { row: 10, sequence: [0], cycles: 1 },
      right: { row: 11, sequence: [0], cycles: 1 },
      left: { row: 12, sequence: [0], cycles: 1 }
    }
  },
  Short: {
    sheet: "assets/player/16x16 Player.png",
    layerSheets: {
      eyes: "assets/player/customization/16x16 Eyes.png",
      shirt: "assets/player/customization/16x16 Shirt.png",
      pants: "assets/player/customization/16x16 Pants.png"
    },
    partySheets: {
      pyra: "assets/player/party/pyra-short.png",
      frost: "assets/player/party/frost-short.png",
      volt: "assets/player/party/volt-short.png",
      marin: "assets/player/party/marin-short.png",
      zephra: "assets/player/party/zephra-short.png",
      aerin: "assets/player/party/aerin-short.png",
      terrak: "assets/player/party/terrak-short.png",
      onyxa: "assets/player/party/onyxa-short.png",
      ashka: "assets/player/party/ashka-short.png",
      nivara: "assets/player/party/nivara-short.png",
      brontel: "assets/player/party/brontel-short.png",
      merrow: "assets/player/party/merrow-short.png"
    },
    spriteW: 16,
    spriteH: 16,
    hand: {
      down: { x: 5, y: 10 },
      up: { x: -5, y: -10 },
      right: { x: 11, y: 0 },
      left: { x: -11, y: 0 }
    },
    walkCycles: {
      down: [1, 0, 2, 0],
      up: [1, 0, 2, 0],
      right: [1, 0],
      left: [1, 0]
    },
    // The short model tumbles through the air. Forwards is a somersault of 5 pictures: the face,
    // the face tipping, the blank back of the head (held for 4, so it is 8 steps in all), the eyes coming over the
    // top, the face again. Backwards uses the same row, played in reverse. To the right or left
    // it is an 8 picture roll, so all four ways last 8 steps. It all plays twice per jump, so the tumbling is quick.
    jump: {
      down: { row: 9, sequence: [0, 1, 2, 2, 2, 2, 3, 4], cycles: 2 },
      up: { row: 9, sequence: [4, 3, 2, 2, 2, 2, 1, 0], cycles: 2 },
      right: { row: 10, sequence: [0, 1, 2, 3, 4, 5, 6, 7], cycles: 2 },
      left: { row: 11, sequence: [0, 1, 2, 3, 4, 5, 6, 7], cycles: 2 }
    }
  }
});

// The frame of the jumping animation to draw: { row, col }. progress is how far through the jump
// the player is, 0 at takeoff up to (not including) 1 at landing. The sequence plays cycles times
// over it, each step lasting the same time.
function getJumpFrame(modelName, facing, progress) {
  const jump = PLAYER_ART[modelName].jump[facing];
  const throughCycle = (Math.max(0, progress) * jump.cycles) % 1;
  const step = Math.min(jump.sequence.length - 1, Math.floor(throughCycle * jump.sequence.length));
  return { row: jump.row, col: jump.sequence[step] };
}

// The layers drawn over the body sheet, bottom to top. Pants go under the shirt, and the eyes
// go on top of everything. Each one has a sheet in PLAYER_ART[model].layerSheets.
const APPEARANCE_LAYER_ORDER = Object.freeze(["pants", "shirt", "eyes"]);
