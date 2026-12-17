// The completion screen's story and timing. No p5 drawing calls, so Jasmine can test it.
// The screen plays a short intro (flash, title slam, crown drop, typed line, stats counting up),
// then waits for Enter. Times are in frames at 60 fps.

const COMPLETION_TIMING = Object.freeze({
  flash: 0, // white impact flash, fading out
  title: 20, // "VICTORY SECURED" slams in
  titleSlam: 18, // frames the slam takes
  crown: 45, // the crown drops onto the title
  crownDrop: 30,
  line: 80, // the class's line types out
  framesPerChar: 2,
  stats: 150, // the stats count up, one after another
  statGap: 25, // frames between one stat starting and the next
  statCount: 30, // frames one stat takes to count up
  prompt: 270, // "Press Enter" appears
  end: 270 // the intro is done; Enter now returns to the title
});

const COMPLETION_TITLE = "VICTORY SECURED";

// Each class ends the run its own way: its colour, the line under the title, and what drifts
// across the screen (embers rise, snow falls, runes orbit).
const COMPLETION_THEMES = Object.freeze({
  Fire: {
    color: [255, 120, 40],
    line: "The last flame in the dungeon is yours. Long live the Fire King.",
    particles: "embers"
  },
  Ice: {
    color: [120, 200, 255],
    line: "The dungeon freezes over in your honor. Long live the Ice King.",
    particles: "snow"
  },
  Electric: {
    color: [185, 120, 255],
    line: "The whole dungeon crackles at your name. Long live the Electric King.",
    particles: "runes"
  },
  Water: {
    color: [80, 140, 255],
    line: "Every tide in the dungeon turns at your word. Long live the Water King.",
    particles: "snow"
  }
});

const COMPLETION_DEFAULT_THEME = Object.freeze({
  color: [240, 200, 70],
  line: "The dungeon is quiet at last. Long live the King.",
  particles: "embers"
});

function getCompletionTheme(mageClass) {
  return COMPLETION_THEMES[mageClass] || COMPLETION_DEFAULT_THEME;
}

// How far through a stretch of the intro we are: 0 before it starts, 1 once it is over.
function completionProgress(frame, start, duration) {
  if (duration <= 0) {
    return frame >= start ? 1 : 0;
  }
  return Math.min(1, Math.max(0, (frame - start) / duration));
}

// The title's size multiplier: starts huge and slams down to normal size, overshooting a little.
function titleSlamScale(frame) {
  const t = completionProgress(frame, COMPLETION_TIMING.title, COMPLETION_TIMING.titleSlam);
  if (t >= 1) {
    return 1;
  }
  return 1 + 2.5 * Math.pow(1 - t, 3) - 0.08 * Math.sin(t * Math.PI);
}

// How much the screen shakes, in pixels: a jolt when the title lands, dying away.
function completionShake(frame) {
  const landed = COMPLETION_TIMING.title + COMPLETION_TIMING.titleSlam;
  const t = completionProgress(frame, landed, 20);
  return frame < landed ? 0 : 10 * (1 - t);
}

// The crown's height above where it rests: falls from offscreen with one bounce.
function crownDropOffset(frame) {
  const t = completionProgress(frame, COMPLETION_TIMING.crown, COMPLETION_TIMING.crownDrop);
  if (t < 0.7) {
    const fall = t / 0.7;
    return -400 * (1 - fall * fall);
  }
  const bounce = (t - 0.7) / 0.3;
  return -30 * Math.sin(bounce * Math.PI);
}

// The part of the class's line typed so far.
function typedLine(line, frame) {
  const chars = Math.floor((frame - COMPLETION_TIMING.line) / COMPLETION_TIMING.framesPerChar);
  return line.slice(0, Math.max(0, chars));
}

// The value a stat shows while counting up to `target`. The nth stat starts a little after the one
// before it, and the count eases out so it slows near the end.
function countUpValue(target, index, frame) {
  const start = COMPLETION_TIMING.stats + index * COMPLETION_TIMING.statGap;
  const t = completionProgress(frame, start, COMPLETION_TIMING.statCount);
  return Math.round(target * (1 - Math.pow(1 - t, 3)));
}

// True once a stat has started counting (so its label shows).
function isStatShown(index, frame) {
  return frame >= COMPLETION_TIMING.stats + index * COMPLETION_TIMING.statGap;
}

function isCompletionIntroDone(frame) {
  return frame >= COMPLETION_TIMING.end;
}
