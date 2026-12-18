// Where each piece of the HUD and effect art sits on its sheets. This file draws nothing, so Jasmine
// can load it. The sheets are drawn by tools/make-ui-art.mjs: change a position there and here
// together. Load it before the views that use it.

const UI_SHEETS = Object.freeze({
  elements: "assets/ui/elements.png", // the four icons, 16 px in the top row and 8 px under it
  hud: "assets/ui/hud.png", // 9-slice frames
  particles: "assets/effects/particles.png" // 16 px frames, drawn pointing along +x
});

const UI_ELEMENT_ORDER = Object.freeze(["Fire", "Ice", "Electric", "Water"]);

// The pieces of hud.png: { x, y, size (square), corner (the slice width) } in art pixels.
const HUD_FRAMES = Object.freeze({
  card: Object.freeze({ x: 0, y: 0, size: 16, corner: 6 }),
  cardLit: Object.freeze({ x: 16, y: 0, size: 16, corner: 6 }), // white, so it can be tinted
  slot: Object.freeze({ x: 32, y: 0, size: 12, corner: 4 }),
  slotLit: Object.freeze({ x: 44, y: 0, size: 12, corner: 4 })
});

// The frames are drawn at twice their size, so one art pixel is a 2x2 block like the sprites.
const HUD_FRAME_SCALE = 2;

// Where an element's icon is on elements.png and how big to draw it for a space about `size` pixels
// across: the 16 px icon from 12 px up, else the 8 px one, a whole number of times. Returns
// { sx, sy, s (art size), size (drawn size) }, or null for an element with no icon.
function elementIconPiece(element, size) {
  const i = UI_ELEMENT_ORDER.indexOf(element);
  if (i < 0) {
    return null;
  }
  const s = size >= 12 ? 16 : 8;
  const times = Math.max(1, Math.floor(size / s + 0.35));
  return { sx: i * s, sy: s === 16 ? 0 : 16, s, size: s * times };
}

// The nine pieces to draw a frame at dest { x, y, w, h }: each is [sx, sy, sw, sh, dx, dy, dw, dh].
// The corners keep their size times `scale`; the edges and the middle stretch. Returns null if the
// box is too small to hold the two corners.
function nineSlicePieces(frame, dest, scale) {
  const { x, y, size, corner } = frame;
  const c = corner * scale;
  if (dest.w < 2 * c || dest.h < 2 * c) {
    return null;
  }
  const mid = size - 2 * corner;
  const xs = [[0, corner, 0, c], [corner, mid, c, dest.w - 2 * c], [size - corner, corner, dest.w - c, c]];
  const ys = [[0, corner, 0, c], [corner, mid, c, dest.h - 2 * c], [size - corner, corner, dest.h - c, c]];
  const pieces = [];
  for (const [sy, sh, dy, dh] of ys) {
    for (const [sx, sw, dx, dw] of xs) {
      pieces.push([x + sx, y + sy, sw, sh, dest.x + dx, dest.y + dy, dw, dh]);
    }
  }
  return pieces;
}

// The particle frames on particles.png: the [column, row] of the first one and how many there are.
const PARTICLE_FRAMES = Object.freeze({
  flame: Object.freeze({ col: 0, row: 0, count: 4 }), // a tongue that flickers from frame to frame
  shard: Object.freeze({ col: 0, row: 1, count: 3 }),
  spark: Object.freeze({ col: 0, row: 2, count: 4 }),
  glow: Object.freeze({ col: 4, row: 2, count: 2 }), // big, then small
  drop: Object.freeze({ col: 0, row: 3, count: 3 }),
  foam: Object.freeze({ col: 3, row: 3, count: 1 })
});

const PARTICLE_CELL = 16;

// The [column, row] of frame n of a kind; n wraps round, and a negative one counts from the end.
function particleCell(kind, n) {
  const frames = PARTICLE_FRAMES[kind];
  const i = ((Math.floor(n) % frames.count) + frames.count) % frames.count;
  return [frames.col + i, frames.row];
}

// How to crop a party member's sprite for their portrait: head and shoulders from the top of the
// standing frame (column 0 of row 0), as a square { sx, sy, sw, sh } in sprite pixels, so that it
// scales up by a whole number into the 48 and 64 pixel boxes. The tall model's head is 10 pixels
// wide in a 16 pixel frame, so its top 16 rows will do; the short model is all head, so its whole
// frame is used.
function portraitCrop(model) {
  return { sx: 0, sy: 0, sw: model.spriteW, sh: model.spriteW };
}
