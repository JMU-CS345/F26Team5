// Draws the HUD and effect art from the sheets in ui-art.js, loaded once in setup() by loadUiImages.
// Every function here returns false when its sheet is missing (a load failed), so the caller can go
// on with its own shape drawing and the game never falls over. Load after ui-art.js and
// image-loader.js, before the views that use it.

// A key stays unset if its file could not be loaded.
const uiImages = {};

async function loadUiImages() {
  for (const [name, path] of Object.entries(UI_SHEETS)) {
    try {
      uiImages[name] = await loadImageFile(path);
    } catch (err) {
      console.warn(err.message); // not fatal: shapes are drawn instead
    }
  }
}

// The element's icon centred on (x, y), in a space about size pixels across. Uses the current tint.
function drawElementSprite(element, x, y, size) {
  const piece = elementIconPiece(element, size);
  if (!uiImages.elements || piece === null) {
    return false;
  }
  image(uiImages.elements, Math.round(x - piece.size / 2), Math.round(y - piece.size / 2),
    piece.size, piece.size, piece.sx, piece.sy, piece.s, piece.s);
  return true;
}

// A framed box from hud.png ("card", "cardLit", "slot" or "slotLit"), the whole of dest { x, y, w, h }.
// color tints it ([r, g, b]); leave it out for the sheet's own colors.
function drawFrameSprite(name, dest, color = null) {
  const frame = HUD_FRAMES[name];
  const pieces = uiImages.hud ? nineSlicePieces(frame, dest, HUD_FRAME_SCALE) : null;
  if (pieces === null) {
    return false;
  }
  if (color !== null) {
    tint(...color);
  }
  for (const [sx, sy, sw, sh, dx, dy, dw, dh] of pieces) {
    image(uiImages.hud, dx, dy, dw, dh, sx, sy, sw, sh);
  }
  if (color !== null) {
    noTint();
  }
  return true;
}

// Frame n of a particle kind, drawn at (x, y) turned by angle: dw long along the way it points,
// dh across, centred on (x, y). alpha is 0 to 255.
function drawParticle(kind, n, x, y, angle, dw, dh, alpha = 255) {
  if (!uiImages.particles) {
    return false;
  }
  const [col, row] = particleCell(kind, n);
  push();
  translate(x, y);
  rotate(angle);
  tint(255, 255, 255, alpha);
  image(uiImages.particles, -dw / 2, -dh / 2, dw, dh,
    col * PARTICLE_CELL, row * PARTICLE_CELL, PARTICLE_CELL, PARTICLE_CELL);
  noTint();
  pop();
  return true;
}
