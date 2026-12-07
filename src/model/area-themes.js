// The look and the hazards of each dungeon's area, after Diablo's act tilesets: one set of tile
// art, dressed differently. room-dressing.js places what a theme asks for, and dungeon-hazards.js
// runs it.
// No p5 drawing calls, so Jasmine can test it without a canvas.
//
// Fields:
//   darkness     0 (lit) to 255 (black): how dark the room is outside the lights (lighting-view.js)
//   shade        [r, g, b] the color of that darkness
//   light        [r, g, b] the color torches give off
//   decals       the kinds of floor decoration the area has (drawn by dressing-view.js)
//   decalChance  share of floor tiles that get one
//   torches      most torches on a room's north wall
//   barrels      [fewest, most] barrels in a fighting room
//   kegChance    share of the barrels that are powder kegs
//   trap         "spikes", "fire" or null for an area without traps
//   trapChance   chance a fighting room gets traps
//   shrines      how many shrines the dungeon has
const AREA_THEMES = Object.freeze({
  mossy: Object.freeze({
    darkness: 90,
    shade: [6, 12, 8],
    light: [255, 200, 120],
    decals: ["moss", "moss", "roots", "crack", "pebbles"],
    decalChance: 0.07,
    torches: 3,
    barrels: [2, 4],
    kegChance: 0.3,
    trap: null,
    trapChance: 0,
    shrines: 2
  }),
  crypt: Object.freeze({
    darkness: 175,
    shade: [4, 6, 18],
    light: [150, 190, 255],
    decals: ["puddle", "bones", "crack", "cobweb", "bones"],
    decalChance: 0.06,
    torches: 2,
    barrels: [1, 3],
    kegChance: 0.35,
    trap: "spikes",
    trapChance: 0.55,
    shrines: 2
  }),
  ember: Object.freeze({
    darkness: 140,
    shade: [20, 4, 2],
    light: [255, 130, 60],
    decals: ["scorch", "ember", "crack", "ash", "ember"],
    decalChance: 0.07,
    torches: 2,
    barrels: [1, 3],
    kegChance: 0.5,
    trap: "fire",
    trapChance: 0.6,
    shrines: 2
  })
});
