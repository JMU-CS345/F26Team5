// The shadow a body casts on the ground while it is off it (see model/height.js). Drawn where the
// body stands, before the body, so the picture sits above it. x is the middle of the body and y the
// ground under its feet, in room coordinates; width is how wide the body is.
function drawShadow(x, y, width, z) {
  const shrink = constrain(1 - z / 60, 0.4, 1); // higher up, smaller and fainter
  push();
  noStroke();
  fill(0, 0, 0, 90 * shrink);
  ellipse(x, y - 1, width * shrink, width * 0.35 * shrink);
  pop();
}
