// Draws the story's washed-out look (model/atmosphere.js) over the world: one gray rectangle
// blended with the canvas's "saturation" mode, so it costs one fill a frame (no p5 filter()).

function drawAtmosphere(atmosphere) {
  if (!atmosphere || atmosphere.saturation >= 1) {
    return;
  }
  push();
  resetMatrix();
  const context = drawingContext;
  context.save();
  context.globalCompositeOperation = "saturation";
  context.globalAlpha = 1 - atmosphere.saturation;
  context.fillStyle = "#808080";
  context.fillRect(0, 0, width, height);
  context.restore();
  pop();
}
