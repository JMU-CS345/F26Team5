// The pseudo-Z-axis. The game is top-down, so there is no real third dimension: a body that can leave
// the ground (the player jumping, a Jelly hopping) keeps a height z, in pixels above the ground, and
// the picture is drawn z pixels higher with a shadow left on the ground. Walls and everything else
// still work on the flat x and y. Everything that can be in the air has:
//   z       pixels above the ground its feet are
//   height  how tall it is, so it fills the space from z up to z + height
// Height only matters where a rule says it does (see overlapsInHeight): a jumping player is not
// caught by a pit, and does not touch an enemy, a shot or a coin that is lower than their feet.
// No p5 drawing calls, so Jasmine can test it without a canvas.
// Load before player.js and enemy.js.

const GRAVITY = 0.2; // pixels per frame, every frame, off the upward speed
const JUMP_VELOCITY = 2.43; // upward speed (pixels per frame) a jump starts with, for a 16 pixel jump

// A jump takes about 26 frames (0.43 seconds at 60 fps). How high it gets is JUMP_PEAK, below.
// An enemy is jumped over when the player is higher than its height (see ENEMY_TYPES height).

// How tall an enemy is when its type does not say. A jump never gets this high, so the default
// enemy cannot be jumped over; only the ones that say they are short can.
const DEFAULT_ENEMY_HEIGHT = 32;

// Moves a body (anything with z and vz) one frame through the air: up or down by its speed, then
// gravity pulls the speed down (GRAVITY, unless a gravity is given). Returns true on the frame it
// lands, when z and vz are zeroed.
function stepHeight(body, gravity = GRAVITY) {
  body.z += body.vz;
  body.vz -= gravity;
  if (body.z <= 0) {
    body.z = 0;
    body.vz = 0;
    return true;
  }
  return false;
}

// How high a jump gets (JUMP_PEAK, 16 pixels) and how long it lasts (JUMP_FRAMES, about 26),
// found by playing one out so they always match the numbers above.
const JUMP_ARC = (function () {
  const body = { z: 0, vz: JUMP_VELOCITY };
  let peak = 0;
  let frames = 0;
  do {
    frames++;
    const landed = stepHeight(body);
    peak = Math.max(peak, body.z);
    if (landed) {
      break;
    }
  } while (frames < 1000);
  return { peak, frames };
})();
const JUMP_PEAK = JUMP_ARC.peak;
const JUMP_FRAMES = JUMP_ARC.frames;

// The height at progress t (0 to 1) through a hop that reaches peak pixels: up and back down along
// a smooth arc, and 0 outside the hop.
function hopArc(t, peak) {
  if (t <= 0 || t >= 1) {
    return 0;
  }
  return peak * 4 * t * (1 - t);
}

// Do two things share some height? Each has z and height, so it fills from z up to z + height, and
// the two overlap when each one starts below the other's top. Touching edges do not count: a
// player whose feet are exactly on an enemy's head has jumped over it.
function overlapsInHeight(a, b) {
  return a.z < b.z + b.height && a.z + a.height > b.z;
}
