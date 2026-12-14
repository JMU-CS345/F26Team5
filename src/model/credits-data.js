// What the credits screen lists. No p5 drawing calls, so Jasmine can test it without a canvas.

const CREDITS_TEAM = Object.freeze([
  "Enzo Hins",
  "Nicolas Reiser",
  "Vincent Barr",
  "Minhhai Quach",
  "Prabesh Dhakal"
]);

const CREDITS_COURSE = "Built by Team 5, JMU CS345, Fall 2026";

// One row per credit in assets/CREDITS.md. The game cannot read that file when it is opened from
// disk, so keep this list in step with it by hand.
const ASSET_CREDITS = Object.freeze([
  Object.freeze({
    asset: "Tiny Creatures enemy sprites",
    creator: "Clint Bellanger",
    source: "opengameart.org/content/tiny-creatures",
    license: "CC0 1.0"
  }),
  Object.freeze({
    asset: "Hit and hurt sounds",
    creator: "Kenney, Impact Sounds",
    source: "kenney.nl/assets/impact-sounds",
    license: "CC0 1.0"
  }),
  Object.freeze({
    asset: "Swing, pickup and chest sounds",
    creator: "Kenney, RPG Audio",
    source: "kenney.nl/assets/rpg-audio",
    license: "CC0 1.0"
  }),
  Object.freeze({
    asset: "Shot and menu sounds",
    creator: "Kenney, Interface Sounds",
    source: "kenney.nl/assets/interface-sounds",
    license: "CC0 1.0"
  }),
  Object.freeze({
    asset: "Background music",
    creator: "The Mage Quest team",
    source: "Made for this game",
    license: "CC0 1.0"
  }),
  Object.freeze({
    asset: "Enemies, weapons, player sprites, tiles and money",
    creator: "Vincent Barr",
    source: "Drawn for this game",
    license: "Team work"
  })
]);

const CREDITS_VISIBLE_LINES = 12; // lines of the credits on screen at once

// The whole screen as lines of text, top to bottom.
function getCreditsLines() {
  const lines = ["Team", ...CREDITS_TEAM, "", CREDITS_COURSE, "", "Assets"];
  for (const row of ASSET_CREDITS) {
    lines.push("", row.asset, "By " + row.creator, row.source, "License: " + row.license);
  }
  return lines;
}
