// Small pictures the party list and health bar share: an element's icon and a member's portrait.
// (The party list itself is in hud-party-view.js.) Load after player-view.js and item-view.js.

// A small picture for an element, about size pixels across: a flame, a snow crystal, a bolt or two
// waves.
function drawElementIcon(element, x, y, size) {
  if (drawElementSprite(element, x, y, size)) { // ui-sprite-view.js
    return;
  }
  const r = size / 2;
  push();
  stroke(...getElementColor(element));
  strokeWeight(2);
  fill(...getElementColor(element));
  if (element === "Fire") {
    triangle(x, y - r, x + r * 0.8, y + r * 0.3, x - r * 0.8, y + r * 0.3);
    circle(x, y + r * 0.3, r * 1.5);
  } else if (element === "Ice") {
    line(x - r, y, x + r, y);
    line(x - r * 0.5, y - r * 0.87, x + r * 0.5, y + r * 0.87);
    line(x + r * 0.5, y - r * 0.87, x - r * 0.5, y + r * 0.87);
  } else if (element === "Wind") {
    noFill();
    arc(x, y - r * 0.3, r * 1.6, r * 1.2, PI, TWO_PI + HALF_PI);
    arc(x, y + r * 0.35, r * 1.0, r * 0.8, 0, PI + HALF_PI);
  } else if (element === "Earth") {
    quad(x, y - r, x + r * 0.8, y, x, y + r, x - r * 0.8, y);
  } else if (element === "Water") {
    noFill();
    for (const dy of [-r * 0.4, r * 0.4]) {
      arc(x - r * 0.5, y + dy, r, r * 0.8, PI, TWO_PI);
      arc(x + r * 0.5, y + dy, r, r * 0.8, 0, PI);
    }
  } else {
    triangle(x + r * 0.6, y - r, x - r * 0.6, y + r * 0.15, x + r * 0.1, y + r * 0.15);
    triangle(x - r * 0.6, y + r, x + r * 0.6, y - r * 0.15, x - r * 0.1, y - r * 0.15);
  }
  pop();
}

// The shared sprite standing, in the member's colour: head and shoulders in a square.
function drawMemberPortrait(player, member, px, py, size) {
  noStroke();
  fill(...PALETTE.night);
  rect(px, py, size, size, 4);
  const model = PLAYER_ART[player.modelName];
  if (!playerSheets[player.modelName]) {
    return;
  }
  // the member's own sprite, cropped to the head and shoulders and drawn big (ui-art.js)
  const crop = portraitCrop(model);
  const scale = size / crop.sw;
  const sw = model.spriteW * scale;
  const sh = model.spriteH * scale;
  const look = getCharacterAppearance(player.appearance, member.color);
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(px, py, size, size);
  drawingContext.clip();
  drawPlayerSprite(player.modelName, look, 0, 0, px - crop.sx * scale, py - crop.sy * scale, sw, sh,
    member.isDown() ? 70 : 255, member.id);
  drawingContext.restore();
}
