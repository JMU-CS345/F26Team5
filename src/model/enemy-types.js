// What each kind of enemy is: stats and which behaviors it uses. What it looks like is in
// src/view/enemy-art.js.
// Model code: no p5 drawing calls. To add an enemy, add a row to ENEMY_TYPES. A new row is
// checked by validateEnemyTypes() and by spec/enemy-contract.spec.js with no new specs.
//
// Fields:
//   length, width  hitbox in pixels. The art is drawn to fit it.
//   speed          pixels per frame at 60 fps (0 for a turret)
//   maxHealth      health when spawned
//   detectionRange pixels. It only acts when the player is this close.
//   contactDamage  damage when it touches the player
//   move           a key of ENEMY_MOVES (enemy-behaviors.js). Hopping and bouncing moves go
//                  straight at the player through anything. The others follow the tiles around
//                  walls. Every other enemy needs a clear line of sight to shoot or to use
//                  sightSpeed. "fuse" needs chaseFrames, slowFrames, stopFrames and explodes: true.
//   noKnockback    optional, true for an enemy that is never shoved by a hit or by contact. Bosses
//                  and the Spark Bark have it.
//   deflects       optional, true for an enemy that knocks projectiles back instead of taking damage.
//   swingFrames    how long a deflecting enemy stays still after turning to a projectile.
//   damageOnlyFrom optional, the only source allowed to damage this enemy ("wallSpikes").
//   explodes       optional, true if it explodes when it dies.
//   facing         optional. "travel" means the enemy faces the way it walks instead of turning to
//                  the player, and only turns to the player to attack. Needed by anything whose
//                  front matters (a shield) or that walks about without chasing.
//   blocksFront    optional, true for an enemy that shrugs off any hit coming at its front (a hit
//                  that lands on its back or its sides still hurts). It needs facing "travel".
//   patrol         only for move "patrol": either "follow" or a list of { dx, dy } tile offsets
//                  from where the enemy spawned. "follow" walks with the wall, a pit or an obstacle
//                  on its right hand: straight on until something is in the way, then round the
//                  edge of it, forever. A list is a route: it walks to each stop in turn, along the
//                  tiles, and loops forever (a leg it cannot reach is skipped). An enemy can have
//                  its own route (enemy.patrolPath), and a room template can give one to each
//                  patroller it draws (see "patrols" in room-templates.js). A route wins over type.patrol.
//   flies          optional, true for an enemy that crosses pits and never falls into one.
//                  Other enemies keep out of pits, and die if a shove carries them over one
//                  (bosses are too big to fall).
//   vision         optional. "line" means it only sees the player along the row or column of
//                  tiles it faces, up to detectionRange away. It faces the way it walks, and
//                  runs to the spot where it last saw the player. Left out, it senses a circle.
//   sightSpeed     optional, wanderChase only: the speed of a charge, which starts the moment the
//                  player is in sight and lasts until it reaches the spot where it last saw them
//                  (even if they have since moved or slipped out of sight). Must be at least
//                  speed, which is the speed of hunting a spot it did not charge to.
//   sightAccel     optional, with sightSpeed: pixels per frame the speed rises by each frame of a
//                  charge, from the hunting speed up to sightSpeed. Left out, it is instant.
//   attack         null, or { kind, cooldown, damage, ... }. kind is a key of ENEMY_ATTACKS.
//                  shoot also needs speed and color, and may have count and spread (degrees),
//                  windup (frames of shaking before the shot, aim locked at the start),
//                  lead (0 to 1, how far ahead of a walking player to aim), aimSteps (the aim
//                  snaps to this many evenly spaced directions, 8 for the four cardinals and
//                  four diagonals), inLine (true: with aimSteps, only shoot when the player is
//                  standing in the path the snapped shot would fly along, so it never misses
//                  by shooting along a side while the player is off at an angle) and stare
//                  (frames the player must stay in sight before the enemy shoots; losing sight
//                  starts the count again).
//                  A shoot may have symbols: a list of names, one of which each shot is given (shot.symbol,
//                  picked with enemy.rng, never the same twice in a row), so the art can draw a
//                  different picture for each shot (see projectile.symbolNames in enemy-art.js).
//                  Every shoot may also have recover (frames standing still after the shot, for
//                  the art) and volleys: a list of { count, spread } that it fires in turn, over
//                  and over, instead of count and spread.
//                  melee needs reach (pixels from the enemy's center), windup and recover
//                  (frames) and no speed or color.
//                  zap is a short range lightning bolt in front of the enemy. It needs reach
//                  (pixels from the enemy's center), windup and recover (frames) and may have
//                  thickness (pixels, default reach) and active (frames the bolt can hurt, default
//                  10). It turns to the nearest of the four sides toward the player and hurts
//                  whoever is in the bolt. The detectionRange is how close the player must be.
//                  inLine (true) makes it start only when the player is already inside the bolt
//                  on the side it would turn to, so it never zaps and misses.
//                  sideRaise (pixels, default 0) lifts the bolt, its picture and the box that
//                  hurts, when it points left or right, so it leaves the hands of a tall sprite.
//                  verticalRaise (pixels, default 0) does the same when it points up or down.
//                  strike calls lightning down on the spot where the player stands once windup
//                  frames are over. The bolt only marks the spot for delay frames, then hurts
//                  anyone there for active frames. It may have size (pixels, default 16) and
//                  recover.
//                  hypnosis needs range and reach, ring speed, duration (control reversal frames),
//                  and interval (frames between rings during recovery). It does no damage.
//                  pound is a jumping ground slam: windup is the hunch, air is the jump duration,
//                  lock is how long it hangs over the spot and then drops (the last frames of
//                  air); it flies to where the player stood at takeoff and never steers after
//                  that. peak is jump height, range is when it starts, and size is the landing
//                  square. As attack.slam on a shoot attack it may also have every, the number of
//                  shots between pounds (default 1: a pound after every shot).
//                  cooldown is the least time between the starts of two shots or swings.
//                  Both kinds need a clear line of sight to the player, except for a bouncing
//                  enemy, which ignores walls.
//   (a shoot may also have strikes: { count, delay, active, size }, lightning called down with each
//                  volley (see strike), and a volley may have gap: about that many shots left out of
//                  the middle of a ring, on the line to the player. It may also have summon: { minion, count, max, every }: every "every"th shot it calls
//                  count enemies of type minion in around itself, never more than max alive.
//                  Summoned enemies drop nothing and do not count as kills.)
//   weakTo         optional list of elements (see ELEMENTS) that hurt it ELEMENT_WEAK_MULTIPLIER
//                  times as much. resists is the same for elements that hurt it
//                  ELEMENT_RESIST_MULTIPLIER times as much. Neutral hits (the sword) and other
//                  elements do normal damage. An element cannot be in both lists.
//   reflect        (inside a shoot attack) { damage, speed, heal }: its shots are orbs that a sword
//                  swing sends back. A blue orb sent back flies home at that speed and hurts the
//                  shooter for that damage. A cursed one heals it by heal instead. A volley may
//                  list kinds ("blue" or "cursed") and speeds, one for each orb in turn.
//   reflectOnly    optional, true for an enemy that nothing hurts except its own orbs sent back
//   boss           true shows a health bar at the top of the screen
//   phases         optional list like [{ below: 0.5, speed: 1.6, move: "chase", attack: {...} }].
//                  While health / maxHealth is below `below`, the phase's speed, move and
//                  attack replace the base ones. Every key except below is optional. List
//                  them from the highest below to the lowest. The lowest matching one wins.
//   lootTable      optional name of a loot pool in LOOT_TABLES (money.js). Every enemy drops gold
//                  by its power, and a pool scales that ("boss" pays three times as much) and
//                  adds a weapon ("elite" or "boss")
//   color          [r, g, b] square drawn when the type has no sprite in enemy-art.js
//   wanderSpeed    only for move "wanderChase"
//   keepRange      only for move "keepDistance"
//   hopRest, hopFrames, hopSpeed  only for the move "hop": frames resting,
//                  frames dashing, and pixels per frame while dashing
//   bounce         the move "bounce" needs a melee attack and a speed above 0. It never rests.
//   stompFrames, stompRest  only for the move "stomp": frames in each footstep animation, then resting
//   height         pixels tall, for the jump: a player higher than this does not touch it. Leave it out
//                  for DEFAULT_ENEMY_HEIGHT, which no jump clears.
//   hopHeight      pixels a "hop" or "bounce" lifts the enemy off the ground, drawn with a shadow.
//   bouncePeriod   frames between the bounces of a "bounce" move (default 30).
//   segments       optional { count, size, tailSize, spacing, health, headArmor, speedup }: a body of count
//                  segments that trails the head, like a snake. size and tailSize are the hitbox
//                  sides in pixels of the segment behind the head and of the tail, spacing the
//                  pixels between segment centers along the path the head took, health what each
//                  segment has, and speedup the share of speed gained for each segment lost. A hit
//                  on a segment hurts that segment, and when it is out of health it pops and the
//                  rest close up. While any segment is left the head takes only headArmor (0 to 1) of
//                  each hit it takes, and the wyrm dies if the head runs out. maxHealth is
//                  the whole body: it must be more than count * health, and the rest is the head's.
//                  Touching any segment hurts the player.
//   revives        optional { frames, health }: when its health runs out it does not die. It collapses
//                  into a pile and gets back up after frames, with health (a share of maxHealth, above
//                  0 up to 1). While it is down nothing hurts it but a melee hit (the sword), and that
//                  kills it for good. Shots pass over it, burning and blasts leave it be, it does not
//                  move or hurt the player, and the room is not clear until it is really dead.
//   splitOnDeath   optional { minion, count }: spawn that many enemies when this one dies.
//   damageResist   optional 0 to 0.9: the share of damage from every hit it shrugs off after
//                  elemental multipliers. Burning damage ignores it.
//   freezes        true: an Ice hit freezes it for a while. A frozen enemy does nothing and cannot hurt
//                  the player, the player can push it to slide, and any hit (or hitting a wall while
//                  sliding) shatters it. Needs shatter.
//   shatter        { damage, speed }: the eight icicles (cardinals and diagonals) a shattering throws.
//   editorOnly     optional, true for an enemy that only a person can place in the room editor. It
//                  is never in a dungeon's rooms, caves, boss pools or summons. Every random pool
//                  must take its types from naturalEnemyTypeNames(), never from ENEMY_TYPE_NAMES.

const ENEMY_TYPES = Object.freeze({
  Jelly: {
    length: 16,
    width: 16,
    speed: 1,
    maxHealth: 6,
    detectionRange: 200,
    contactDamage: 1,
    move: "hop",
    hopRest: 40,
    hopFrames: 14,
    hopSpeed: 2.2,
    hopHeight: 10, // how high the hop lifts it, so it really hops (see height.js)
    height: 12, // short: a jumping player higher than this goes over it
    attack: null,
    boss: false,
    weakTo: ["Ice"],
    resists: ["Fire"],
    color: [220, 80, 80]
  },
  // Hops like a Jelly, then repeatedly sends slow rings that reverse controls for a while.
  HypnoJelly: {
    length: 16,
    width: 16,
    speed: 1,
    maxHealth: 6,
    detectionRange: 200,
    contactDamage: 1,
    move: "hop",
    hopRest: 40,
    hopFrames: 14,
    hopSpeed: 2.2,
    hopHeight: 10,
    height: 12,
    attack: {
      kind: "hypnosis",
      cooldown: 240,
      speed: 0.7,
      windup: 32,
      recover: 136,
      range: 84,
      reach: 22,
      duration: 240,
      interval: 40
    },
    boss: false,
    weakTo: ["Ice"],
    resists: ["Electric"],
    color: [230, 150, 200]
  },
  // A slow, armored Jelly that jumps high and pounds the ground near the player.
  MetalJelly: {
    length: 16,
    width: 16,
    speed: 0.6,
    maxHealth: 10,
    detectionRange: 200,
    contactDamage: 1,
    move: "hop",
    hopRest: 70,
    hopFrames: 20,
    hopSpeed: 1.1,
    hopHeight: 6,
    height: 12,
    damageResist: 0.4,
    noKnockback: true,
    attack: {
      kind: "pound",
      cooldown: 200,
      damage: 2,
      windup: 40,
      air: 46,
      lock: 12,
      peak: 60,
      recover: 44,
      range: 100,
      size: 36
    },
    boss: false,
    weakTo: [],
    resists: [],
    color: [160, 160, 170]
  },
  // The Splash Jelly: an Ice hit freezes it solid. Hit it frozen, or push it into a wall, and it
  // shatters into eight icicles.
  SplashJelly: {
    length: 16,
    width: 16,
    speed: 1,
    maxHealth: 8,
    detectionRange: 200,
    contactDamage: 1,
    move: "hop",
    hopRest: 40,
    hopFrames: 14,
    hopSpeed: 2.2,
    hopHeight: 10,
    height: 12,
    attack: null,
    freezes: true,
    shatter: { damage: 1, speed: 2.4 },
    boss: false,
    weakTo: ["Fire"],
    resists: ["Water"],
    color: [60, 110, 230]
  },
  BigJelly: {
    length: 32,
    width: 32,
    speed: 0.7,
    maxHealth: 18,
    detectionRange: 200,
    contactDamage: 1,
    move: "hop",
    hopRest: 55,
    hopFrames: 16,
    hopSpeed: 1.4,
    hopHeight: 10,
    attack: null,
    splitOnDeath: { minion: "Jelly", count: 2 },
    boss: false,
    weakTo: ["Ice"],
    resists: ["Fire"],
    color: [220, 80, 80]
  },
  Ghoul: {
    length: 16,
    width: 16, // the art is 16x32, but he is tall rather than wide, so the hitbox stays 16x16
    speed: 0.75,
    maxHealth: 10,
    detectionRange: 160,
    contactDamage: 1,
    move: "wanderChase",
    wanderSpeed: 0.25,
    sightSpeed: 2.4, // faster than the player (2): once he has seen you, run or jump, don't stand and fight
    sightAccel: 0.5, // from 0.75 to a full charge in about four frames
    vision: "line",
    attack: null,
    boss: false,
    weakTo: ["Fire"],
    resists: ["Electric"],
    color: [90, 140, 90]
  },
  Skeleton: {
    length: 16,
    width: 16,
    speed: 0.6,
    maxHealth: 6,
    detectionRange: 260,
    contactDamage: 1,
    move: "keepDistance",
    keepRange: 110,
    attack: { kind: "shoot", cooldown: 110, damage: 1, speed: 2.5, windup: 18, lead: 0.5,
      color: [235, 235, 220] },
    boss: false,
    weakTo: ["Electric"],
    resists: ["Ice"],
    color: [235, 235, 220]
  },
  Bat: {
    length: 16,
    width: 16,
    speed: 1.4,
    maxHealth: 4,
    detectionRange: 220,
    contactDamage: 1,
    move: "erratic",
    flies: true,
    attack: null,
    boss: false,
    weakTo: ["Fire"],
    color: [140, 90, 60]
  },
  // Guardener's summoned radishes scurry aimlessly, without chasing the player.
  Radish: {
    length: 16,
    width: 16,
    speed: 1.7,
    maxHealth: 4,
    detectionRange: 240,
    contactDamage: 1,
    move: "radish",
    flies: true,
    attack: null,
    boss: false,
    weakTo: ["Electric"],
    resists: ["Ice"],
    color: [240, 170, 70]
  },
  // A slower Bat with a fuse. Once it spots the player it flies in, slows to a stop and explodes.
  // It also explodes if killed.
  BombBat: {
    length: 16,
    width: 16,
    speed: 1,
    maxHealth: 4,
    detectionRange: 220,
    contactDamage: 1,
    move: "fuse",
    flies: true,
    explodes: true,
    chaseFrames: 150,
    slowFrames: 90,
    stopFrames: 45,
    attack: null,
    boss: false,
    weakTo: ["Fire"],
    color: [220, 60, 20]
  },
  PeeperJr: {
    length: 16,
    width: 16,
    speed: 0,
    maxHealth: 8,
    detectionRange: 280,
    contactDamage: 1,
    move: "none", // a turret that turns to track the player. It can be knocked back.
    attack: {
      kind: "shoot",
      cooldown: 150,
      damage: 1,
      speed: 2,
      count: 3,
      spread: 20,
      windup: 16,
      color: [200, 40, 50]
    },
    boss: false,
    weakTo: ["Ice"],
    resists: ["Electric"],
    color: [200, 40, 50]
  },
  Bouncer: {
    length: 32,
    width: 32,
    speed: 0.9, // it bounces after the player the whole time, along one axis at a time
    maxHealth: 10,
    detectionRange: 220,
    contactDamage: 1,
    move: "bounce",
    hopHeight: 8, // it bounces along, lifting off the ground and landing again
    bouncePeriod: 30,
    noKnockback: true,
    attack: { kind: "melee", cooldown: 34, damage: 1, reach: 34, windup: 8, recover: 12 },
    lootTable: "elite",
    boss: false,
    weakTo: ["Electric"],
    resists: ["Ice"],
    color: [90, 90, 200]
  },
  SparkBark: {
    length: 16,
    width: 16,
    speed: 0,
    maxHealth: 8,
    detectionRange: 240,
    contactDamage: 1,
    move: "none", // a turret
    noKnockback: true,
    // Once the player has stayed in sight for `stare` frames it fires one spark along the
    // nearest of the eight directions to the player.
    attack: { kind: "shoot", cooldown: 60, damage: 1, speed: 2.2, windup: 14, aimSteps: 8, stare: 90,
      element: "Electric",
      color: [120, 220, 90] },
    boss: false,
    weakTo: ["Fire"],
    resists: ["Ice"],
    color: [120, 220, 90]
  },
  BrassWidow: {
    length: 32, width: 32, speed: 98 / 60, maxHealth: 64,
    detectionRange: 400, contactDamage: 0, move: "chase", attack: null,
    boss: true, multipart: true, noKnockback: true, lootTable: "boss", weakTo: ["Ice", "Water"], resists: ["Fire"], immuneToFireTraps: true,
    color: [162, 128, 41]
  },
  DemonKnight: {
    length: 64,
    width: 64,
    speed: 1,
    maxHealth: 80,
    detectionRange: 400,
    contactDamage: 2,
    move: "stomp",
    stompFrames: 24,
    stompRest: 8,
    noKnockback: true,
    // Now and then it stops, charges up, and fires one shot at the player.
    attack: { kind: "shoot", cooldown: 120, damage: 1, speed: 3, windup: 20, recover: 10, lead: 0.5,
      // A pound after every 2 shots, so a third of his attacks.
      slam: { kind: "pound", cooldown: 120, damage: 2, windup: 36, air: 48, lock: 20, peak: 56,
        recover: 24, range: 260, size: 40, every: 2 },
      color: [200, 60, 220] },
    phases: [
      {
        below: 0.5,
        speed: 1.6,
        // Second phase: a spread of three shots, then a spread of two, and round again.
        attack: {
          kind: "shoot",
          cooldown: 75,
          damage: 1,
          speed: 3.5,
          volleys: [
            { count: 3, spread: 20 },
            { count: 2, spread: 20 }
          ],
          windup: 14,
          recover: 10,
          lead: 0.5,
          color: [255, 120, 60],
          // Only after every 3 volleys, so a quarter of his attacks: shooting stays the main threat.
          slam: { kind: "pound", cooldown: 75, damage: 2, windup: 28, air: 40, lock: 18, peak: 56,
            recover: 18, range: 260, size: 40, every: 3 }
        }
      }
    ],
    lootTable: "boss",
    boss: true,
    weakTo: ["Ice", "Water"],
    resists: ["Fire"],
    color: [150, 30, 160]
  },

  // Moss Wyrm: a Dungeon 1 boss (#17), only ever in the last room. A fast flying serpent that weaves over pits and
  // rams you: it has no shots, so touching it is what hurts. Its body is a chain of segments: cut
  // them off one by one (the head only takes a quarter of each hit until the body is gone) and it speeds up as it
  // shrinks. Every so often it sweeps straight across the room and off the map, then curves back for another
  // pass; below half health the passes come faster.
  MossWyrm: {
    length: 48,
    width: 36, // the head: the body trails behind it
    speed: 1.6,
    maxHealth: 90, // 16 segments of 4 health, then a head with 26
    segments: { count: 16, size: 28, tailSize: 12, spacing: 17, health: 4, headArmor: 0.25, speedup: 0.03 },
    detectionRange: 420,
    contactDamage: 1,
    move: "serpent",
    flies: true,
    passesWalls: true, // it flies through walls and off the edge of the map
    noKnockback: true,
    serpentTurn: 0.04, // radians it can turn per frame: a wide, swooping curve
    serpentChase: 150, // frames of curving after the player
    serpentPass: 80, // frames of sweeping straight across, usually right off the map
    serpentBoost: 1.8,
    attack: null,
    phases: [
      {
        below: 0.5,
        speed: 2.1,
        serpentChase: 90,
        serpentPass: 100
      }
    ],
    lootTable: "boss",
    boss: true,
    weakTo: ["Fire"],
    resists: ["Ice", "Water"],
    color: [70, 150, 80]
  },

  // The final boss, fought in the final room (final-room.js). It gets faster and meaner each
  // phase: aimed spreads and a lightning strike on the player's spot, then rings with a gap on the
  // line to the player plus bats, then a faster, denser ring, more lightning and skeletons. Its
  // minions are capped (summon.max) so the room never floods.
  Archmage: {
    length: 64,
    width: 64,
    speed: 0.8,
    maxHealth: 260,
    detectionRange: 500,
    contactDamage: 1,
    move: "chase",
    noKnockback: true,
    attack: { kind: "shoot", cooldown: 130, damage: 1, speed: 2.6, windup: 30, recover: 10, lead: 0.4,
      count: 3, spread: 18, strikes: { count: 1, delay: 60, active: 12, size: 32 },
      element: "Ice",
      color: [120, 200, 255] },
    phases: [
      {
        below: 0.66,
        speed: 0.9,
        attack: {
          kind: "shoot", cooldown: 115, damage: 1, speed: 2.2, windup: 26, recover: 10, lead: 0.4,
          // A ring with a two-shot opening on the line to the player, then a wide spread.
          volleys: [{ count: 16, spread: 22.5, gap: 3 }, { count: 5, spread: 14 }],
          summon: { minion: "Bat", count: 1, max: 3, every: 2 },
          strikes: { count: 1, delay: 55, active: 12, size: 32 },
          color: [255, 200, 80],
          element: "Electric"
        }
      },
      {
        below: 0.33,
        speed: 1.1,
        attack: {
          kind: "shoot", cooldown: 90, damage: 1, speed: 2.5, windup: 22, recover: 8, lead: 0.3,
          // A denser ring with a narrow opening, then a quick aimed spread, over and over.
          volleys: [{ count: 18, spread: 20, gap: 3 }, { count: 3, spread: 20 }],
          summon: { minion: "Skeleton", count: 1, max: 3, every: 3 },
          strikes: { count: 2, delay: 50, active: 12, size: 32 },
          color: [255, 80, 80],
          element: "Fire"
        }
      }
    ],
    lootTable: "boss",
    boss: true,
    weakTo: ["Electric"],
    resists: ["Ice"],
    color: [60, 40, 140]
  },

  // Guardener walks in short steps, sends out a jumpable expanding wave, and summons radishes.
  // It is a heavy boss and cannot be knocked back.
  Guardener: {
    length: 64,
    width: 64,
    speed: 0.8,
    maxHealth: 48,
    detectionRange: 500,
    contactDamage: 1,
    move: "guardener",
    guardenerStepFrames: 18,
    guardenerRestFrames: 24,
    noKnockback: true,
    attack: {
      kind: "guardenerSlam",
      cooldown: 180,
      damage: 1,
      windup: 54,
      recover: 28,
      summon: {
        minion: "Radish",
        count: 3,
        max: 6,
        every: 1,
        spawnAnywhere: true,
        spawnEffect: false,
        dropHeight: 480
      },
      color: [248, 184, 0]
    },
    lootTable: "boss",
    boss: true,
    weakTo: ["Fire"],
    resists: ["Ice", "Water"],
    color: [248, 184, 0]
  },

  // One of the bosses a dungeon can end in. He spins in place until the player launches him; only wall
  // spikes can hurt him.
  Ballrog: {
    length: 60,
    width: 60,
    speed: 1.1,
    maxHealth: 8,
    detectionRange: 600,
    contactDamage: 1,
    move: "spin",
    spinRate: 0.035, // radians per frame at normal speed (about 3 seconds a turn)
    spinBoost: 0.4,
    maxSpinLevel: 4,
    damageOnlyFrom: "wallSpikes",
    noKnockback: true,
    attack: { kind: "ballrogBurst", cooldown: 1, damage: 1, speed: 2.2, count: 10, spread: 36,
      color: [255, 120, 40], element: "Fire" },
    lootTable: "boss",
    boss: true, // health bar, always spawns, never falls
    weakTo: ["Ice", "Water"],
    resists: ["Fire"],
    color: [200, 40, 40]
  },

  Blockette: {
    length: 16,
    width: 16,
    speed: 0.5,
    maxHealth: 8,
    detectionRange: 0, // it never notices the player: it just walks its route
    contactDamage: 1,
    move: "patrol",
    // Walks with a wall, pit or obstacle on its right hand, so it goes round the edge of the room
    // and round anything standing in it. A room template can give it a route instead.
    patrol: "follow",
    facing: "travel", // its shield is on the side it walks toward
    blocksFront: true,
    attack: null,
    boss: false,
    weakTo: ["Electric"],
    resists: ["Fire"],
    color: [60, 150, 60]
  },

  // A Blockette with a tennis racket in place of the shield: it knocks shots back at the player
  // from any side. A sword still gets through.
  Rackette: {
    length: 16,
    width: 16,
    speed: 0.5,
    maxHealth: 8,
    detectionRange: 0,
    contactDamage: 1,
    move: "patrol",
    patrol: "follow",
    facing: "travel",
    deflects: true,
    swingFrames: 18,
    attack: null,
    boss: false,
    weakTo: ["Electric", "Water"],
    resists: ["Fire"],
    color: [60, 170, 200]
  },

  // The Shadow Wizard Money Gang. None of them chase: they amble about and attack a player they see.
  ShadowWizardPurple: {
    length: 16,
    width: 16,
    speed: 0.4,
    maxHealth: 6,
    detectionRange: 200,
    contactDamage: 1,
    move: "wander",
    facing: "travel",
    // A magic bolt along whichever of the four directions the player is nearest to, but only once the
    // player is standing in that line (inLine), so it never fires and misses.
    attack: { kind: "shoot", cooldown: 110, damage: 1, speed: 2.4, windup: 20, recover: 12, aimSteps: 4,
      inLine: true, color: [150, 110, 255] },
    boss: false,
    weakTo: ["Fire"],
    resists: ["Electric"],
    color: [90, 60, 200]
  },
  // The Digger: wanders like a Shadow Wizard, and when it sees the player it winds up and shovels a
  // boulder at them. The boulder hops along the floor and breaks on a wall or in a pit.
  Digger: {
    length: 16,
    width: 16,
    speed: 0.4,
    maxHealth: 16,
    detectionRange: 200,
    contactDamage: 1,
    move: "wander",
    facing: "travel",
    attack: { kind: "shoot", cooldown: 170, damage: 1, speed: 1.6, windup: 54, recover: 24,
      projectile: "boulder", color: [150, 100, 50] },
    boss: false,
    weakTo: ["Electric", "Water"],
    resists: ["Fire"],
    color: [150, 100, 50]
  },
  ShadowWizardYellow: {
    length: 16,
    width: 16, // the art is 16x32, but the hitbox stays 16x16
    speed: 0.4,
    maxHealth: 8,
    detectionRange: 56, // only close up
    contactDamage: 1,
    move: "wander",
    facing: "travel",
    // Short range lightning toward the nearest of the four sides. It reaches 40 pixels from the
    // wizard's middle, which is 32 pixels past its hitbox, the length of the lightning art.
    // sideRaise lifts it 4 pixels when it points left or right, and verticalRaise lifts it 4 pixels
    // when it points up or down, to come out of his hands. The picture and the damage box both move.
    // inLine: he only zaps a player who is already standing in one of his four bolts.
    attack: { kind: "zap", cooldown: 90, damage: 1, reach: 40, thickness: 16, windup: 24, active: 10, recover: 14,
      sideRaise: 4, verticalRaise: 4, inLine: true, element: "Electric" },
    boss: false,
    weakTo: ["Ice", "Water"],
    resists: ["Fire"],
    color: [250, 160, 60]
  },
  // Easter egg: our CS professor, for the room editor only (editorOnly). He paces about with his
  // calculator and fires two math and computer science symbols at a time (attack.symbols).
  Riley: {
    length: 16,
    width: 16, // the art is 16x32, tall rather than wide, like the Ghoul
    speed: 0.5,
    maxHealth: 6,
    detectionRange: 240,
    contactDamage: 1,
    move: "keepDistance",
    keepRange: 100,
    attack: { kind: "shoot", cooldown: 130, damage: 1, speed: 2.2, count: 2, spread: 14, windup: 20,
      lead: 0.3, color: [250, 250, 240],
      symbols: ["integral", "sigma", "zeta", "epsilon", "pi", "delta", "infinity", "sqrt", "partial",
        "braces", "angles", "arrow", "bigO", "lambda", "xor", "null", "binary", "hash", "andand",
        "oror"] },
    editorOnly: true,
    boss: false,
    weakTo: ["Fire"], // paper burns
    resists: ["Electric"],
    color: [60, 130, 110]
  },
  ShadowWizardGreen: {
    length: 32,
    width: 32,
    speed: 0.3,
    maxHealth: 12,
    detectionRange: 220,
    contactDamage: 1,
    move: "wander",
    facing: "travel",
    // Raises its hands, then lightning lands on the spot the player is standing on. The spot is
    // marked for `delay` frames first, so the player can step away.
    attack: { kind: "strike", cooldown: 150, damage: 2, windup: 30, delay: 28, active: 12, size: 24, recover: 12 },
    lootTable: "elite",
    boss: false,
    weakTo: ["Electric"],
    resists: ["Ice"],
    color: [0, 160, 0]
  },

  // A boss. Nothing hurts it but its own blue orbs sent back with a sword swing. Cursed
  // (purple) orbs heal it if sent back, so they are for dodging. Later throws mix speeds and kinds.
  MirrorSprite: {
    length: 32,
    width: 32,
    speed: 0.8,
    maxHealth: 14,
    detectionRange: 300,
    contactDamage: 1,
    move: "keepDistance",
    keepRange: 150,
    noKnockback: true,
    flies: true,
    attack: { kind: "shoot", cooldown: 170, damage: 1, speed: 1.6, windup: 50, recover: 20,
      reflect: { damage: 1, speed: 3.4, heal: 1 }, color: [255, 220, 120] },
    phases: [
      {
        // Two orbs at different speeds, so they arrive apart, and now and then a cursed one.
        below: 0.7,
        attack: {
          kind: "shoot",
          cooldown: 150,
          damage: 1,
          speed: 1.6,
          volleys: [
            { count: 1, spread: 0 },
            { count: 2, spread: 40, speeds: [1.4, 2.4] },
            { count: 1, spread: 0, kinds: ["cursed"] }
          ],
          windup: 50,
          recover: 20,
          reflect: { damage: 1, speed: 3.4, heal: 1 },
          color: [255, 220, 120]
        }
      },
      {
        // Blue and cursed mixed in the same throw, and one fast single.
        below: 0.35,
        attack: {
          kind: "shoot",
          cooldown: 135,
          damage: 1,
          speed: 1.8,
          volleys: [
            { count: 2, spread: 36, kinds: ["blue", "cursed"], speeds: [2, 1.5] },
            { count: 3, spread: 30, kinds: ["blue", "cursed", "blue"], speeds: [1.6, 1.6, 2.2] },
            { count: 1, spread: 0, speeds: [2.6] }
          ],
          windup: 45,
          recover: 20,
          reflect: { damage: 1, speed: 3.4, heal: 1 },
          color: [255, 220, 120]
        }
      }
    ],
    lootTable: "boss",
    boss: true,
    reflectOnly: true,
    weakTo: ["Electric"],
    resists: ["Ice"],
    color: [190, 220, 255]
  },
  // The Mummy (after Stardew Valley's): a slow shambler that does not die when its health runs out.
  // It collapses into a pile of bandages and gets back up a few seconds later with full health.
  // Only a sword blow on the pile finishes it, so shooting it from afar is not enough: you have to go in.
  Mummy: {
    length: 16,
    width: 16,
    speed: 0.7,
    maxHealth: 12,
    detectionRange: 220,
    contactDamage: 1,
    move: "chase",
    attack: null,
    boss: false,
    revives: { frames: 270, health: 1 },
    weakTo: ["Fire"],
    resists: ["Electric"],
    color: [205, 190, 150]
  }
});

const ENEMY_TYPE_NAMES = Object.freeze(Object.keys(ENEMY_TYPES));

// The enemy types that may turn up on their own: every random pool uses this, not ENEMY_TYPE_NAMES.
function naturalEnemyTypeNames(types = ENEMY_TYPES) {
  return Object.keys(types).filter((name) => types[name].editorOnly !== true);
}

// Makes an enemy of the named type. Throws on an unknown name so a typo is loud.
// Pass spawnIn as true in the game so the enemy is harmless for a moment while it appears.
function createEnemy(typeName, x, y, spawnIn = false) {
  if (!ENEMY_TYPE_NAMES.includes(typeName)) {
    throw new Error("Unknown enemy type: " + typeName);
  }
  const enemy = typeName === "BrassWidow" ? new BrassWidow(x, y) : new Enemy(x, y, typeName);
  if (spawnIn) {
    enemy.spawnTimer = ENEMY_SPAWN_FRAMES;
  }
  return enemy;
}

function isNumberAtLeast(value, min) {
  return typeof value === "number" && value >= min;
}

function isColor(value) {
  return Array.isArray(value) && value.length === 3 && value.every((c) => isNumberAtLeast(c, 0));
}

// The numbers each kind of attack must have, all above 0.
const ENEMY_ATTACK_KEYS = Object.freeze({
  shoot: ["cooldown", "damage", "speed"],
  melee: ["cooldown", "damage", "reach", "windup", "recover"],
  zap: ["cooldown", "damage", "reach", "windup", "recover"],
  strike: ["cooldown", "damage", "windup", "delay", "active"],
  guardenerSlam: ["cooldown", "damage", "windup", "recover"],
  hypnosis: ["cooldown", "speed", "windup", "recover", "range", "reach", "duration", "interval"],
  pound: ["cooldown", "damage", "windup", "air", "lock", "peak", "recover", "range", "size"]
});

// Checks one attack table, used for the base attack and for each phase attack.
function checkEnemyAttack(attackTable, bad) {
  const attack = attackTable || {};
  if (!Object.keys(ENEMY_ATTACKS).includes(attack.kind)) {
    bad("attack.kind is not in ENEMY_ATTACKS: " + attack.kind);
  }
  const attackKeys = ENEMY_ATTACK_KEYS[attack.kind] || ENEMY_ATTACK_KEYS.shoot;
  for (const key of attackKeys) {
    if (!isNumberAtLeast(attack[key], 0.01)) {
      bad("attack." + key + " must be a number above 0");
    }
  }
  if (attack.every !== undefined && (attack.kind !== "pound" || !isNumberAtLeast(attack.every, 1))) {
    bad("attack.every must be a number from 1, on a pound attack");
  }
  if (attack.count !== undefined && !isNumberAtLeast(attack.count, 1)) {
    bad("attack.count must be at least 1");
  }
  if (attack.spread !== undefined && !isNumberAtLeast(attack.spread, 0)) {
    bad("attack.spread must be at least 0");
  }
  if (attack.kind === "zap" || attack.kind === "strike") {
    for (const key of ["thickness", "active", "size"]) {
      if (attack[key] !== undefined && !isNumberAtLeast(attack[key], 1)) {
        bad("attack." + key + " must be a number of at least 1");
      }
    }
    if (attack.recover !== undefined && !isNumberAtLeast(attack.recover, 0)) {
      bad("attack.recover must be at least 0");
    }
  }
  if (attack.reflect !== undefined) {
    const reflect = attack.reflect;
    if (attack.kind !== "shoot" || !reflect || !isNumberAtLeast(reflect.damage, 0.01)
        || !isNumberAtLeast(reflect.speed, 0.01) || !isNumberAtLeast(reflect.heal, 0.01)) {
      bad("attack.reflect must be { damage, speed, heal } above 0, and only a shoot has one");
    }
    for (const volley of attack.volleys || []) {
      const kinds = volley.kinds || [];
      const speeds = volley.speeds || [];
      if (!kinds.every((k) => MIRROR_ORB_KINDS.includes(k)) || !speeds.every((v) => v > 0)) {
        bad("a volley's kinds must be blue or cursed, and its speeds above 0");
      }
    }
  }
  if (attack.sideRaise !== undefined && (attack.kind !== "zap" || !isNumberAtLeast(attack.sideRaise, 0))) {
    bad("attack.sideRaise must be a number of at least 0, and only a zap has one");
  }
  if (attack.verticalRaise !== undefined && (attack.kind !== "zap" || !isNumberAtLeast(attack.verticalRaise, 0))) {
    bad("attack.verticalRaise must be a number of at least 0, and only a zap has one");
  }
  if (attack.kind === "zap" && attack.inLine !== undefined && typeof attack.inLine !== "boolean") {
    bad("attack.inLine must be true or false");
  }
  if (attack.inLine !== undefined && attack.kind !== "shoot" && attack.kind !== "zap") {
    bad("attack.inLine is only for a shoot or a zap");
  }
  if (attack.kind === "shoot" || attack.kind === "guardenerSlam") {
    if (attack.shotHeight !== undefined && !isNumberAtLeast(attack.shotHeight, 0)) {
      bad("attack.shotHeight must be at least 0 or left out");
    }
    if (attack.windup !== undefined && !isNumberAtLeast(attack.windup, 0)) {
      bad("attack.windup must be at least 0");
    }
    if (attack.recover !== undefined && !isNumberAtLeast(attack.recover, 0)) {
      bad("attack.recover must be at least 0");
    }
    if (attack.volleys !== undefined) {
      const good =
        Array.isArray(attack.volleys) &&
        attack.volleys.length > 0 &&
        attack.volleys.every((v) => v && isNumberAtLeast(v.count, 1) && isNumberAtLeast(v.spread, 0));
      if (!good) {
        bad("attack.volleys must be a non-empty list of { count, spread }");
      }
      const badGap = (attack.volleys || []).some((v) => v.gap !== undefined
        && !(Number.isInteger(v.gap) && v.gap >= 0 && v.gap < v.count));
      if (badGap) {
        bad("a volley gap must be a whole number from 0 up to below its count");
      }
    }
    if (attack.lead !== undefined && !(isNumberAtLeast(attack.lead, 0) && attack.lead <= 1)) {
      bad("attack.lead must be between 0 and 1");
    }
    if (attack.aimSteps !== undefined && !(Number.isInteger(attack.aimSteps) && attack.aimSteps >= 2)) {
      bad("attack.aimSteps must be a whole number of at least 2");
    }
    if (attack.inLine !== undefined && (typeof attack.inLine !== "boolean" || attack.aimSteps === undefined)) {
      bad("attack.inLine must be true or false, and needs aimSteps");
    }
    const strikes = attack.strikes;
    if (strikes !== undefined) {
      const good = strikes && isNumberAtLeast(strikes.count, 1) && isNumberAtLeast(strikes.delay, 1)
        && isNumberAtLeast(strikes.active, 1) && isNumberAtLeast(strikes.size, 1);
      if (!good) {
        bad("attack.strikes must be { count, delay, active, size }");
      }
    }
    const summon = attack.summon;
    if (summon !== undefined) {
      const good = summon && naturalEnemyTypeNames().includes(summon.minion)
        && isNumberAtLeast(summon.count, 1) && isNumberAtLeast(summon.max, 1)
        && isNumberAtLeast(summon.every, 1);
      if (!good) {
        bad("attack.summon must be { minion (an enemy type), count, max, every }");
      }
    }
    if (attack.symbols !== undefined
        && !(Array.isArray(attack.symbols) && attack.symbols.length > 0
          && attack.symbols.every((s) => typeof s === "string" && s !== ""))) {
      bad("attack.symbols must be a list of names, at least one");
    }
    if (attack.stare !== undefined && !isNumberAtLeast(attack.stare, 1)) {
      bad("attack.stare must be a number of at least 1");
    }
    if (!isColor(attack.color)) {
      bad("attack.color must be [r, g, b]");
    }
  }
  if (attack.slam !== undefined) {
    if (attack.kind !== "shoot" || !attack.slam || typeof attack.slam !== "object") {
      bad("attack.slam must be a pound attack attached to a shoot attack");
    } else if (attack.slam.kind !== "pound") {
      bad("attack.slam.kind must be pound");
    } else {
      checkEnemyAttack(attack.slam, (message) => bad("attack.slam " + message));
    }
  }
}

// Checks a phases list: below values between 0 and 1 and falling, plus the optional overrides.
function checkEnemyPhases(phases, bad) {
  if (!Array.isArray(phases) || phases.length === 0) {
    bad("phases must be a non-empty list");
    return;
  }
  const phaseBad = (message) => bad("phase " + message);
  let lastBelow = 1;
  for (const phase of phases) {
    if (typeof phase !== "object" || phase === null) {
      bad("each phase must be an object");
      continue;
    }
    if (!(typeof phase.below === "number" && phase.below > 0 && phase.below < 1)) {
      phaseBad("below must be a number above 0 and below 1");
    } else if (phase.below >= lastBelow) {
      phaseBad("below values must get smaller down the list");
    } else {
      lastBelow = phase.below;
    }
    if (phase.move !== undefined && !Object.keys(ENEMY_MOVES).includes(phase.move)) {
      phaseBad("move is not in ENEMY_MOVES: " + phase.move);
    }
    if (phase.speed !== undefined && !isNumberAtLeast(phase.speed, 0)) {
      phaseBad("speed must be a number of at least 0");
    }
    if (phase.attack !== undefined && phase.attack !== null) {
      checkEnemyAttack(phase.attack, phaseBad);
    }
  }
}

// True for "follow", or for a list of at least one { dx, dy } whole-number tile offset where some
// offset is not 0, 0.
function isPatrolPath(path) {
  return (
    path === "follow" ||
    Array.isArray(path) &&
    path.length > 0 &&
    path.every((p) => p && Number.isInteger(p.dx) && Number.isInteger(p.dy)) &&
    path.some((p) => p.dx !== 0 || p.dy !== 0)
  );
}

// Returns a list of problems with an enemy table. An empty list means it is valid.
// How much more or less a hit of this element hurts an enemy type. Null (the sword) is neutral.
const ELEMENT_WEAK_MULTIPLIER = 2;
const ELEMENT_RESIST_MULTIPLIER = 0.5;

function getElementMultiplier(type, element) {
  if (element === null || element === undefined) {
    return 1;
  }
  if (Array.isArray(type.weakTo) && type.weakTo.includes(element)) {
    return ELEMENT_WEAK_MULTIPLIER;
  }
  if (Array.isArray(type.resists) && type.resists.includes(element)) {
    return ELEMENT_RESIST_MULTIPLIER;
  }
  return 1;
}

// True when the type's base move, or the move of any of its phases, is the named one.
function typeUsesMove(type, name) {
  return type.move === name || Array.isArray(type.phases) && type.phases.some((phase) => phase && phase.move === name);
}

function validateEnemyTypes(types = ENEMY_TYPES) {
  const problems = [];
  for (const name of Object.keys(types)) {
    const type = types[name];
    const bad = (message) => problems.push(name + ": " + message);

    if (!isNumberAtLeast(type.length, 1) || !isNumberAtLeast(type.width, 1)) {
      bad("length and width must be numbers of at least 1");
    }
    if (!isNumberAtLeast(type.maxHealth, 1)) {
      bad("maxHealth must be a number of at least 1");
    }
    for (const key of ["speed", "detectionRange", "contactDamage"]) {
      if (!isNumberAtLeast(type[key], 0)) {
        bad(key + " must be a number of at least 0");
      }
    }
    if (typeof type.boss !== "boolean") {
      bad("boss must be true or false");
    }
    if (!Object.keys(ENEMY_MOVES).includes(type.move)) {
      bad("move is not in ENEMY_MOVES: " + type.move);
    }
    if (type.move === "wanderChase" && !isNumberAtLeast(type.wanderSpeed, 0.01)) {
      bad("wanderChase needs wanderSpeed above 0");
    }
    if (type.vision !== undefined && type.vision !== "line") {
      bad('vision must be "line" or left out');
    }
    if (type.sightSpeed !== undefined && !isNumberAtLeast(type.sightSpeed, type.speed)) {
      bad("sightSpeed must be at least speed");
    }
    if (type.sightAccel !== undefined && !isNumberAtLeast(type.sightAccel, 0.01)) {
      bad("sightAccel must be above 0");
    }
    if (type.facing !== undefined && type.facing !== "travel") {
      bad('facing must be "travel" or left out');
    }
    for (const key of ["weakTo", "resists"]) {
      const list = type[key];
      if (list !== undefined
          && (!Array.isArray(list) || list.some((e) => !ELEMENTS.includes(e)))) {
        bad(key + " must be a list of elements (" + ELEMENTS.join(", ") + ") or left out");
      }
    }
    if (Array.isArray(type.weakTo) && Array.isArray(type.resists)
        && type.weakTo.some((e) => type.resists.includes(e))) {
      bad("an element cannot be in both weakTo and resists");
    }
    if (type.blocksFront !== undefined && typeof type.blocksFront !== "boolean") {
      bad("blocksFront must be true or false");
    }
    if (type.blocksFront && type.facing !== "travel") {
      bad('blocksFront needs facing "travel", or the shield would turn to the player');
    }
    if (type.editorOnly !== undefined && typeof type.editorOnly !== "boolean") {
      bad("editorOnly must be true or false");
    }
    if (type.reflectOnly !== undefined
        && (type.reflectOnly !== true || !type.attack || !type.attack.reflect)) {
      bad("reflectOnly must be true, and needs an attack with reflect or nothing could hurt it");
    }
    if (type.noKnockback !== undefined && typeof type.noKnockback !== "boolean") {
      bad("noKnockback must be true or false");
    }
    if (type.damageResist !== undefined
        && !(typeof type.damageResist === "number" && type.damageResist >= 0 && type.damageResist <= 0.9)) {
      bad("damageResist must be a number from 0 to 0.9");
    }
    if (type.deflects !== undefined && typeof type.deflects !== "boolean") {
      bad("deflects must be true or false");
    }
    if (type.deflects === true && !isNumberAtLeast(type.swingFrames, 1)) {
      bad("deflects needs swingFrames of at least 1");
    } else if (type.swingFrames !== undefined && !isNumberAtLeast(type.swingFrames, 1)) {
      bad("swingFrames must be a number of at least 1 or left out");
    }
    if (type.explodes !== undefined && typeof type.explodes !== "boolean") {
      bad("explodes must be true or false");
    }
    if (type.damageOnlyFrom !== undefined && type.damageOnlyFrom !== "wallSpikes") {
      bad('damageOnlyFrom must be "wallSpikes" or left out');
    }
    if (type.move === "patrol" && !isPatrolPath(type.patrol)) {
      bad('patrol needs "follow" or a patrol list of { dx, dy } tile offsets, not all zero');
    }
    if (type.move === "keepDistance" && !isNumberAtLeast(type.keepRange, 1)) {
      bad("keepDistance needs keepRange above 0");
    }
    for (const key of ["height", "hopHeight"]) {
      if (type[key] !== undefined && !isNumberAtLeast(type[key], 0)) {
        bad(key + " must be a number of at least 0 or left out");
      }
    }
    if (type.segments !== undefined) {
      const seg = type.segments;
      const good = seg && typeof seg === "object" && Number.isInteger(seg.count) && seg.count >= 1
        && isNumberAtLeast(seg.size, 1) && isNumberAtLeast(seg.tailSize, 1)
        && isNumberAtLeast(seg.spacing, 1) && isNumberAtLeast(seg.health, 0.01)
        && typeof seg.headArmor === "number" && seg.headArmor >= 0 && seg.headArmor <= 1
        && (seg.speedup === undefined || isNumberAtLeast(seg.speedup, 0));
      if (!good) {
        bad("segments must be { count (a whole number), size, tailSize, spacing, health, headArmor (0 to 1), speedup }");
      } else if (!(type.maxHealth > seg.count * seg.health)) {
        bad("maxHealth must be more than segments.count * segments.health, so the head has some");
      }
    }
    if (type.revives !== undefined) {
      const rev = type.revives;
      if (!rev || typeof rev !== "object" || !isNumberAtLeast(rev.frames, 1)
          || typeof rev.health !== "number" || !(rev.health > 0 && rev.health <= 1)) {
        bad("revives must be { frames (at least 1), health (above 0, up to 1) }");
      }
      for (const key of ["segments", "splitOnDeath", "explodes", "freezes"]) {
        if (type[key]) {
          bad("revives cannot go with " + key);
        }
      }
    }
    if (type.bouncePeriod !== undefined && !isNumberAtLeast(type.bouncePeriod, 2)) {
      bad("bouncePeriod must be a number of at least 2 or left out");
    }
    if (typeUsesMove(type, "hop")) {
      for (const key of ["hopRest", "hopFrames", "hopSpeed"]) {
        if (!isNumberAtLeast(type[key], 0.01)) {
          bad(type.move + " needs " + key + " above 0");
        }
      }
    }
    if (typeUsesMove(type, "stomp")) {
      for (const key of ["stompFrames", "stompRest"]) {
        if (!isNumberAtLeast(type[key], 1)) {
          bad(type.move + " needs " + key + " of at least 1");
        }
      }
    }
    if (type.move === "guardener") {
      for (const key of ["guardenerStepFrames", "guardenerRestFrames"]) {
        if (!isNumberAtLeast(type[key], 1)) {
          bad(type.move + " needs " + key + " of at least 1");
        }
      }
    }
    if (type.move === "bounce") {
      if (!(type.attack && type.attack.kind === "melee")) {
        bad("bounce needs a melee attack");
      }
      if (!isNumberAtLeast(type.speed, 0.01)) {
        bad("bounce needs speed above 0");
      }
    }
    if (type.move === "fuse") {
      for (const key of ["chaseFrames", "slowFrames", "stopFrames"]) {
        if (!isNumberAtLeast(type[key], 1)) {
          bad("fuse needs " + key + " of at least 1");
        }
      }
      if (type.explodes !== true) {
        bad("fuse needs explodes true");
      }
    }
    if (type.attack !== null) {
      checkEnemyAttack(type.attack, bad);
    }
    if (type.freezes !== undefined && type.freezes !== true) {
      bad("freezes must be true when given");
    }
    if (type.freezes === true) {
      const shatter = type.shatter;
      if (!shatter || typeof shatter.damage !== "number" || shatter.damage < 0
          || typeof shatter.speed !== "number" || shatter.speed <= 0) {
        bad("freezes needs shatter { damage, speed }");
      }
    }
    if (type.splitOnDeath !== undefined) {
      const split = type.splitOnDeath;
      if (!split || typeof split !== "object" || Array.isArray(split)
          || !naturalEnemyTypeNames(types).includes(split.minion)
          || !Number.isInteger(split.count) || split.count < 1) {
        bad("splitOnDeath must be { minion (an enemy type), count }");
      }
    }
    if (type.phases !== undefined) {
      checkEnemyPhases(type.phases, bad);
    }
    if (type.lootTable !== undefined) {
      if (typeof type.lootTable !== "string" || type.lootTable === "") {
        bad("lootTable must be a non-empty string");
      } else if (typeof LOOT_TABLES === "object" && !(type.lootTable in LOOT_TABLES)) {
        bad("lootTable " + type.lootTable + " is not in LOOT_TABLES");
      }
    }
  }
  return problems;
}
