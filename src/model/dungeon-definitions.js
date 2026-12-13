// The three dungeons of the game: which rooms each one is built from, how many rooms it has, how
// tough its enemies are and how its tiles are tinted. The rooms themselves are in
// room-templates.js, and a dungeon is made fresh (and randomly) every run; the overworld
// entrances lead to these in order (the first overworld to the first dungeon, and so on).
// No p5 drawing calls, so Jasmine can test it without a canvas.
// Load after dungeon-generator.js (and so after room-templates.js).
//
// Fields:
//   name         shown nowhere yet, but handy in specs and logs
//   roomCount    how many rooms, counting the start and boss rooms
//   enemyDensity fraction of each room's enemies that spawn (0 to 1; boss-type enemies always do)
//   healthScale  enemies spawn with this many times their normal health
//   theme        the area theme (area-themes.js): darkness, decoration, barrels, traps, shrines
//   tileTint     [r, g, b] the room pictures are tinted with, or null for the art as it is. A
//                stand-in for a tileset of its own: to give a dungeon its own sheets, load them in
//                room-view.js and have drawTile use them for rooms of that dungeon.
//   rooms        the names of the room templates the dungeon is built from. It needs at least one
//                start room, one boss room and one normal room.
//   bossPool     the bosses the dungeon can end in: a list of { type, rooms }, where type is a boss in
//                ENEMY_TYPES and rooms are the boss rooms (in rooms, with the '>' door, holding exactly one
//                of that boss) it can be fought in. Each run picks one entry and then one of its rooms; the
//                last room of the dungeon is always that one. Every dungeon needs one.
//   lockedChests optional: the colors (red, blue, green) of the locked chests of the dungeon, one
//                each. The dungeon is built with a chest room (role "chest") for every color and a
//                key room (role "key") for every color too, counted in its roomCount, and a key of
//                each color is left in one of the key rooms (see dungeon-locks.js). So its length is
//                how many chests the dungeon has: one, two and three for the three dungeons.
//   caveChance   0 to 1: the chance each ordinary room is a cave instead (cave-generator.js), a
//                room made fresh every run that is bigger than the screen
//   maxCaves     the most caves the dungeon gets
//   caveEnemies  the enemy letters (see ENEMY_CHARS) caves are filled with; only the small ones in
//                CAVE_ENEMY_LETTERS can be used
// validateDungeonDefinitions() checks all of this, and the specs run it.

// Each dungeon's rooms are the previous dungeon's plus a few harder ones, so they are built up in
// layers instead of being listed three times. The layers hold no boss rooms: every dungeon lists its
// own boss rooms next to its bossPool, so the boss room it ends in is always one of that pool's.
const STAGE_1_ROOMS = Object.freeze([
      "start-hall", "start-cross", "open-field", "pillars", "pit-moat", "split", "zombie-den",
      "bat-cave", "skeleton-hall", "bouncer-court", "pit-bridge", "pit-checker", "pit-ring",
      "island-hop", "zigzag", "alcoves", "cross-blocks", "choke-point", "ruins", "corridor-wide",
      "corridor-tall", "dead-end-west", "dead-end-east", "dead-end-north", "dead-end-south",
  "key-hall", "key-pillars", "key-pit-ledge", "chest-vault", "splash-pool", "big-jelly-bounce"
]);
const STAGE_2_ROOMS = Object.freeze([
  ...STAGE_1_ROOMS, "gauntlet", "turret-room", "shield-patrol", "wizard-gang", "bouncer-hall",
  "spark-grove", "knight-and-bark", "pit-lanes", "chest-pillars", "hypno-hall", "hypno-cellar", "wizard-fort",
  "chest-chamber", "splash-zone", "crypt-wake", "bandage-pits"
]);
const STAGE_3_ROOMS = Object.freeze([
  ...STAGE_2_ROOMS, "metal-yard", "spark-crossfire", "bastion", "turret-gallery", "killing-floor", "shield-maze",
  "chest-moat", "metal-peeper", "embalming-hall", "tomb-crossfire"
]);

const DUNGEON_DEFINITIONS = Object.freeze([
  {
    name: "Mossy Cellars",
    roomCount: 10,
    healthScale: 1,
    enemyDensity: 0.7,
    theme: "mossy",
    tileTint: null,
    lockedChests: ["red"],
    caveChance: 0.15,
    maxCaves: 1,
    caveEnemies: "JBSZQ",
    // Its boss is the Ballrog, the Guardener or the Moss Wyrm (boss-wyrm, only here), picked at random.
    bossPool: [
      { type: "Ballrog", rooms: ["ballrog-den"] },
      { type: "Guardener", rooms: ["guardener-garden"] },
      { type: "MossWyrm", rooms: ["boss-wyrm"] }
    ],
    rooms: [...STAGE_1_ROOMS, "ballrog-den", "guardener-garden", "boss-wyrm"], // Enemies: Jelly, Bat, Skeleton, Ghoul, Bouncer, Spark Bark (easy rooms only)
  },
  {
    name: "Sunken Crypt",
    roomCount: 13,
    healthScale: 1.25,
    enemyDensity: 0.8,
    theme: "crypt",
    tileTint: [150, 175, 255],
    lockedChests: ["red", "blue"],
    caveChance: 0.2,
    maxCaves: 1,
    caveEnemies: "JBSZTPYH",
    bossPool: [
      { type: "DemonKnight", rooms: ["boss-demon", "boss-pits"] },
      { type: "Ballrog", rooms: ["ballrog-den"] }
    ],
    rooms: [...STAGE_2_ROOMS, "racket-court", "bomb-roost", "dig-site", "dig-crew",
      "boss-demon", "boss-pits", "ballrog-den"], // Enemies: adds Bomb Bat, Rackette, SWMG Members, Mummies, turrets
  },
  {
    name: "Ember Vault",
    bossPool: [
      { type: "DemonKnight", rooms: ["boss-demon", "boss-pits", "boss-court"] },
      { type: "BrassWidow", rooms: ["boss-brass-widow"] },
      { type: "MirrorSprite", rooms: ["mirror-hall"] }
    ],
    roomCount: 16,
    healthScale: 1.5,
    enemyDensity: 0.9,
    theme: "ember",
    tileTint: [255, 150, 130],
    lockedChests: ["red", "blue", "green"],
    caveChance: 0.25,
    maxCaves: 1,
    caveEnemies: "JBSZTPYE",
    rooms: [...STAGE_3_ROOMS, "boss-demon", "boss-pits", "boss-court", "boss-brass-widow", "mirror-hall"], // Enemies: every room, including the turret and killing rooms
  }
]);

// The room templates a dungeon is built from, in room-templates.js order.
function templatesForDungeon(definition, templates = ROOM_TEMPLATES) {
  return templates.filter((t) => definition.rooms.includes(t.name));
}

// Makes the dungeon for stage 0, 1 or 2 (the first, second or third). options are the ones for
// generateDungeon (seed, screenX, screenY and so on); the roomCount, templates, healthScale and
// tileTint come from the dungeon's definition, and so do its locked chests and the keys for them
// (see stockDungeonLocks). options.extraTemplates is a list of rooms to use as well as the
// definition's (the rooms made in the room editor, see custom-rooms.js). The result also says which
// dungeon it is: dungeon.stage (0, 1 or 2) and dungeon.name.
function generateDungeonFor(stage, options = {}) {
  const definition = DUNGEON_DEFINITIONS[stage];
  if (!definition) {
    throw new Error("There is no dungeon number " + (stage + 1) + " (there are " + DUNGEON_DEFINITIONS.length + ")");
  }
  const dungeon = generateDungeon({
    ...options,
    roomCount: definition.roomCount,
    lockedRooms: (definition.lockedChests || []).length,
    templates: [...templatesForDungeon(definition), ...(options.extraTemplates || [])],
    bossPool: options.bossPool || definition.bossPool,
    healthScale: definition.healthScale,
    enemyDensity: definition.enemyDensity,
    tileTint: definition.tileTint,
    caveChance: definition.caveChance,
    maxCaves: definition.maxCaves,
    caveEnemies: definition.caveEnemies
  });
  dungeon.stage = stage;
  dungeon.name = definition.name;
  stockDungeonLocks(dungeon, definition.lockedChests || []);
  // after the locks, so their chests stay clear
  dressDungeon(dungeon, definition.theme, createRng(dungeon.seed + 7919));
  return dungeon;
}

// Checks a list of dungeon definitions and returns a list of problems (empty if all is well).
function validateDungeonDefinitions(definitions = DUNGEON_DEFINITIONS, templates = ROOM_TEMPLATES) {
  const problems = [];
  const names = new Set();
  const known = new Map(templates.map((t) => [t.name, t]));

  definitions.forEach((d, i) => {
    const label = d && typeof d.name === "string" && d.name !== "" ? d.name : "dungeon #" + (i + 1);
    const bad = (message) => problems.push(label + ": " + message);
    if (!d || typeof d.name !== "string" || d.name === "") {
      bad("needs a name");
    } else if (names.has(d.name)) {
      bad("the name is used by another dungeon too");
    } else {
      names.add(d.name);
    }
    if (!Number.isInteger(d.roomCount) || d.roomCount < 4) {
      bad("roomCount must be a whole number of at least 4");
    }
    if (typeof d.healthScale !== "number" || !(d.healthScale >= 1)) {
      bad("healthScale must be a number of at least 1");
    }
    if (typeof d.enemyDensity !== "number" || !(d.enemyDensity > 0 && d.enemyDensity <= 1)) {
      bad("enemyDensity must be a number above 0 and at most 1");
    }
    if (d.tileTint !== null && !(Array.isArray(d.tileTint) && d.tileTint.length === 3 &&
        d.tileTint.every((v) => Number.isInteger(v) && v >= 0 && v <= 255))) {
      bad("tileTint must be null or three whole numbers from 0 to 255");
    }
    if (!AREA_THEMES[d.theme]) {
      bad("theme must be one of " + Object.keys(AREA_THEMES).join(", "));
    }
    if (d.lockedChests !== undefined
        && !(Array.isArray(d.lockedChests) && d.lockedChests.every((c) => LOCK_COLORS.includes(c)))) {
      bad("lockedChests must be a list of colors from " + LOCK_COLORS.join(", "));
    } else if (d.lockedChests !== undefined && Number.isInteger(d.roomCount)
        && d.roomCount - 2 < 2 * d.lockedChests.length) {
      bad("roomCount must leave room for a chest room and a key room for each of its " + d.lockedChests.length
        + " locked chests, besides the start and boss rooms");
    }
    if (typeof d.caveChance !== "number" || !(d.caveChance >= 0 && d.caveChance <= 1)) {
      bad("caveChance must be a number from 0 to 1");
    }
    if (!Number.isInteger(d.maxCaves) || d.maxCaves < 0) {
      bad("maxCaves must be a whole number of at least 0");
    }
    if (typeof d.caveEnemies !== "string" || d.caveEnemies === ""
        || [...d.caveEnemies].some((ch) => !CAVE_ENEMY_LETTERS.includes(ch))) {
      bad("caveEnemies must be letters from " + CAVE_ENEMY_LETTERS);
    }
    if (!Array.isArray(d.rooms) || d.rooms.length === 0) {
      bad("rooms must be a list of room template names");
      return;
    }
    const seen = new Set();
    const pool = [];
    for (const name of d.rooms) {
      if (seen.has(name)) {
        bad("the room " + name + " is listed twice");
      }
      seen.add(name);
      if (!known.has(name)) {
        bad("the room " + name + " does not exist in room-templates.js");
      } else {
        pool.push(known.get(name));
      }
    }
    if (d.bossPool === undefined) {
      bad("needs a bossPool: the bosses it can end in");
    } else {
      if (!Array.isArray(d.bossPool) || d.bossPool.length === 0) {
        bad("bossPool must be a non-empty list");
      } else {
        const bossTypes = new Set();
        for (const entry of d.bossPool) {
          if (!entry || !ENEMY_TYPES[entry.type]?.boss || bossTypes.has(entry.type)
              || !Array.isArray(entry.rooms) || entry.rooms.length === 0) {
            bad("bossPool needs distinct boss types with rooms");
            continue;
          }
          bossTypes.add(entry.type);
          for (const name of entry.rooms) {
            const t = pool.find((r) => r.name === name);
            if (!t || t.role !== "boss") {
              bad("bossPool room " + name + " must be in this dungeon's boss rooms");
              continue;
            }
            const bosses = parseRoomTemplate(t).spawns.filter((spawn) => ENEMY_TYPES[spawn.type]?.boss);
            if (bosses.length !== 1 || bosses[0].type !== entry.type) {
              bad("bossPool room " + name + " must contain exactly one " + entry.type);
            }
          }
        }
      }
    }
    if (Array.isArray(d.bossPool)) {
      const poolRooms = new Set(d.bossPool.flatMap((entry) => (entry && Array.isArray(entry.rooms) ? entry.rooms : [])));
      for (const t of pool) {
        if (t.role === "boss" && !poolRooms.has(t.name)) {
          bad("the boss room " + t.name + " is in rooms but in no bossPool entry, so it would never be used");
        }
      }
    }
    const roleCount = (role) => pool.filter((t) => (t.role || "normal") === role).length;
    if (roleCount("start") === 0) bad("needs at least one start room");
    if (roleCount("boss") === 0) bad("needs at least one boss room");
    if (roleCount("normal") === 0) bad("needs at least one normal room");
    const editorOnlyChars = Object.keys(ENEMY_CHARS).filter((ch) => !NATURAL_ENEMY_CHARS.includes(ch));
    if (pool.some((t) => editorOnlyChars.some((ch) => t.rows.join("").includes(ch)))) {
      bad("a room uses an editor-only enemy, which may not appear in a dungeon");
    }
    if (pool.some((t) => t.role === "start" && !t.rows.join("").includes(OVERWORLD_EXIT_CHAR))) {
      bad("every start room needs a = way out to the overworld");
    }
    if (pool.some((t) => t.role === "boss" && !t.rows.join("").includes(ONWARD_DOOR_CHAR))) {
      bad("every boss room needs a > door to the next area");
    }
    if (roleCount("start") + roleCount("boss") + roleCount("normal") === pool.length) {
      problems.push(...validateRoomTemplates(pool).map((p) => label + ": " + p));
    }
  });
  return problems;
}
