// Draws the story's washed-out look (model/atmosphere.js) over the world: one gray rectangle
// blended with the canvas's "saturation" mode, and a few streaks of wind (at most 40 lines). That
// is a couple of draw calls a frame, and no p5 filter().

function drawAtmosphere(atmosphere) {
  if (!atmosphere || (atmosphere.saturation >= 1 && !(atmosphere.wind > 0))) {
    return;
  }
  push();
  resetMatrix();
  if (atmosphere.saturation < 1) {
    const context = drawingContext;
    context.save();
    context.globalCompositeOperation = "saturation";
    context.globalAlpha = 1 - atmosphere.saturation;
    context.fillStyle = "#808080";
    context.fillRect(0, 0, width, height);
    context.restore();
  }
  const streaks = Math.min(40, atmosphere.wind || 0);
  if (streaks > 0) {
    stroke(...PALETTE.frost, 70);
    strokeWeight(2);
    for (let i = 0; i < streaks; i++) {
      const speed = 5 + (i % 4);
      const x = (i * 197 + frameCount * speed) % (width + 80) - 40;
      const y = (i * 113 + Math.sin((frameCount + i * 20) / 40) * 18 + 720 * 5) % height;
      line(x, y, x + 26 + (i % 3) * 8, y + 3);
    }
  }
  pop();
}
