// Drawing code for cutscenes. Reads the snapshot from CutscenePlayer.view(), never changes it.
// drawCutsceneWorldFx goes inside the zoomed world after the lighting; drawCutsceneOverlay goes
// on the screen after everything else. The dialogue box itself is drawn by drawDialogueBox.

// Tint and flash, over the whole canvas whatever the zoom is.
function drawCutsceneWorldFx(view) {
  if (!view || (!view.tint && !(view.flash > 0))) {
    return;
  }
  push();
  resetMatrix();
  noStroke();
  if (view.tint && view.tint.alpha > 0) {
    fill(...view.tint.color, Math.min(1, view.tint.alpha) * 255);
    rect(0, 0, width, height);
  }
  if (view.flash > 0) {
    fill(...PALETTE.white, Math.min(1, view.flash) * 255);
    rect(0, 0, width, height);
  }
  pop();
}

// The speaker's face on a plate with the box { x, y, w, h }.
function drawCutscenePortrait(name, box) {
  const crop = cutscenePortraitCrop(name);
  const sprite = typeof npcSprites !== "undefined" ? npcSprites[name] : undefined;
  const inset = CUTSCENE_LAYOUT.portraitInset;
  const face = { x: box.x + inset, y: box.y + inset, w: box.w - 2 * inset, h: box.h - 2 * inset };
  push();
  noStroke();
  fill(...PALETTE.night, 235);
  if (!drawHudPartyFrame("slotLit", box, PALETTE.nameYellow)) {
    stroke(...PALETTE.mist);
    strokeWeight(2);
    rect(box.x, box.y, box.w, box.h, 6);
    noStroke();
  }
  if (crop && sprite) {
    noSmooth();
    image(sprite, face.x, face.y, face.w, face.h, crop.sx, crop.sy, crop.sw, crop.sh);
    smooth();
  } else {
    const fallback = cutscenePortraitFallback(name);
    fill(...fallback.color);
    rect(face.x, face.y, face.w, face.h, 4);
    fill(...PALETTE.panel);
    textSize(face.h * 0.6);
    textStyle(BOLD);
    textAlign(CENTER, CENTER);
    text(fallback.initial, face.x + face.w / 2, face.y + face.h / 2 + 2);
  }
  pop();
}

// Bars, title card, portrait plate and skip hint. keyNames is { skip } (default "Esc"), the name
// of the skip key from the bindings.
function drawCutsceneOverlay(view, keyNames = {}) {
  if (!view) {
    return;
  }
  const L = CUTSCENE_LAYOUT;
  const bars = letterboxRects(view.letterbox, width, height);
  push();
  noStroke();
  fill(...PALETTE.black);
  rect(bars.top.x, bars.top.y, bars.top.w, bars.top.h);
  rect(bars.bottom.x, bars.bottom.y, bars.bottom.w, bars.bottom.h);

  if (view.title && view.title.alpha > 0) {
    fill(...PALETTE.offWhite, Math.min(1, view.title.alpha) * 255);
    textSize(36);
    textStyle(BOLD);
    textAlign(CENTER, CENTER);
    text(view.title.text, width / 2, height / 2);
  }

  if (view.speaker && view.dialogue && view.dialogue.isActive()) {
    const boxWidth = Math.min(DIALOGUE_BOX.maxWidth, Math.max(0, width - 2 * DIALOGUE_BOX.sideMargin));
    const plate = {
      x: Math.max(8, (width - boxWidth) / 2 - L.plateSize - L.plateMargin),
      y: height - bars.bottom.h - L.plateSize - L.plateMargin,
      w: L.plateSize,
      h: L.plateSize
    };
    drawCutscenePortrait(view.speaker, plate);
  }

  if (view.letterbox > 0.5) {
    const key = keyNames.skip || "Esc";
    fill(...PALETTE.frost, 220);
    textSize(11);
    textStyle(NORMAL);
    textAlign(RIGHT, CENTER);
    text(view.skipPrompt ? key + " again to skip" : "[" + key + "] Skip",
      width - L.skipHint.marginX, L.skipHint.centerY * (height / L.refHeight));
  }
  pop();
}
