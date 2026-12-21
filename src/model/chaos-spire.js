// The Chaos Spire: the endgame, entered from the first overworld once the Archmage is dead. Each
// floor is three timed chambers of waves; the time left on a chamber gives it 1 to 3 stars. A floor
// keeps its best star total in storyProgress.spire (floor -> stars), and each tier of stars pays its
// reward once. No p5 drawing calls.
// Load after wave-system.js, artifact-system.js and dungeon-generator.js.

const SPIRE_CHAMBERS = 3; // on every floor
const SPIRE_RESULT_FRAMES = 180; // how long a chamber's result stays up
const SPIRE_MAX_STARS = SPIRE_CHAMBERS * 3;
const SPIRE_TINT = Object.freeze([188, 164, 228]); // dusk violet
const SPIRE_RELIC_GOLD = 200; // paid for a reward relic the bag cannot hold

// The star totals that pay, and what each pays on floor 1. Gold is multiplied by the floor.
const SPIRE_TIERS = Object.freeze([
  Object.freeze({ stars: 3, relics: 1, gold: 100 }),
  Object.freeze({ stars: 6, relics: 1, gold: 150 }),
  Object.freeze({ stars: 9, relics: 2, gold: 250 })
]);

// Each floor: how tough its enemies are, and the three waves of each of its chambers.
const SPIRE_FLOORS = Object.freeze([
  {
    healthScale: BALANCE.spire[0].healthScale,
    seconds: BALANCE.spire[0].seconds,
    chambers: [
      [["Jelly", "Jelly", "Jelly"], ["Ghoul", "Ghoul", "Bat", "Bat"],
        ["Ghoul", "Ghoul", "Skeleton", "Skeleton"]],
      [["Skeleton", "Skeleton", "Bat", "Bat"], ["SplashJelly", "SplashJelly", "Ghoul"],
        ["BigJelly", "Skeleton", "Skeleton", "Ghoul"]],
      [["HypnoJelly", "Jelly", "Jelly", "Jelly"], ["Ghoul", "Ghoul", "BombBat", "BombBat"],
        ["BigJelly", "BigJelly", "Skeleton", "Skeleton"]]
    ]
  },
  {
    healthScale: BALANCE.spire[1].healthScale,
    seconds: BALANCE.spire[1].seconds,
    chambers: [
      [["Ghoul", "Ghoul", "Ghoul"], ["MetalJelly", "MetalJelly", "Bat", "Bat", "Bat"],
        ["PeeperJr", "PeeperJr", "Skeleton", "Skeleton"]],
      [["SparkBark", "SparkBark", "Skeleton"], ["Bouncer", "Bouncer", "SplashJelly", "SplashJelly"],
        ["BigJelly", "BigJelly", "BombBat", "BombBat"]],
      [["Rackette", "Rackette", "Ghoul", "Ghoul"], ["Digger", "Skeleton", "Skeleton", "Bat", "Bat"],
        ["MetalJelly", "PeeperJr", "SparkBark", "BigJelly"]]
    ]
  },
  {
    healthScale: BALANCE.spire[2].healthScale,
    seconds: BALANCE.spire[2].seconds,
    chambers: [
      [["Skeleton", "Skeleton", "SparkBark", "SparkBark"],
        ["ShadowWizardPurple", "ShadowWizardPurple", "Ghoul", "Ghoul"],
        ["Digger", "Digger", "BombBat", "BombBat", "Bat"]],
      [["Bouncer", "Bouncer", "PeeperJr", "PeeperJr"],
        ["ShadowWizardYellow", "ShadowWizardYellow", "BigJelly", "HypnoJelly"],
        ["Blockette", "Rackette", "Rackette", "Skeleton", "Skeleton"]],
      [["MetalJelly", "MetalJelly", "SparkBark", "SparkBark", "Ghoul"],
        ["ShadowWizardGreen", "ShadowWizardGreen", "Digger", "Digger"],
        ["Blockette", "BigJelly", "BigJelly", "ShadowWizardPurple", "PeeperJr"]]
    ]
  }
]);

// The one arena every chamber is fought in. The gap in the bottom wall walks out of the Spire.
const SPIRE_ARENA = Object.freeze({
  name: "spire-arena",
  role: "start",
  rows: [
    "##############################",
    "#............................#",
    "#............................#",
    "#............................#",
    "#......xx............xx......#",
    "#......xx............xx......#",
    "#............................#",
    "#............................#",
    "#............................#",
    "#............................#",
    "#............................#",
    "#............................#",
    "#............................#",
    "#......xx............xx......#",
    "#......xx............xx......#",
    "#............................#",
    "#............................#",
    "#............................#",
    "#############==###############"
  ]
});
const SPIRE_SPOTS = Object.freeze([{ col: 3, row: 3 }, { col: 26, row: 3 }, { col: 26, row: 15 },
  { col: 3, row: 15 }, { col: 15, row: 2 }, { col: 3, row: 9 }, { col: 26, row: 9 }]);

// One climb of one floor, from its first chamber until it fails or its last one is beaten.
class SpireAttempt {
  constructor(floor) {
    if (!SPIRE_FLOORS[floor - 1]) {
      throw new RangeError("Unknown spire floor: " + floor);
    }
    this.floor = floor; // 1 up
    this.chamber = 0; // 0 up
    this.stars = 0; // won so far in this climb
    this.room = null;
    this.total = getSpireFrames(floor); // each chamber's clock
    this.timeLeft = this.total;
    this.result = null; // { stars, reward } once the chamber is over; 0 stars means time ran out
    this.resultTimer = 0;
  }
}

// How long each chamber of a floor allows, in frames.
function getSpireFrames(floor) {
  return SPIRE_FLOORS[floor - 1].seconds * 60;
}

// The stars for beating a chamber with this long to go: 3 with 60% of the time left, 2 with 30%,
// 1 with any at all.
function spireStarsForTime(framesLeft, total) {
  if (framesLeft <= 0) {
    return 0;
  }
  if (framesLeft * 10 >= total * 6) {
    return 3;
  }
  return framesLeft * 10 >= total * 3 ? 2 : 1;
}

// The best star total a floor has had.
function getSpireStars(progress, floor) {
  const stars = progress.spire[floor];
  return Number.isInteger(stars) ? Math.max(0, Math.min(SPIRE_MAX_STARS, stars)) : 0;
}

// Keeps a floor's total if it beats the best one, and returns the tiers it reaches for the first time.
function recordSpireStars(progress, floor, stars) {
  const best = getSpireStars(progress, floor);
  if (stars <= best) {
    return [];
  }
  progress.spire[floor] = stars;
  return SPIRE_TIERS.filter((tier) => tier.stars > best && tier.stars <= stars);
}

// Puts a floor's tier rewards in the bag, and returns them as { relics, gold }. A relic the bag has
// no room for is paid in gold, so nothing is ever lost.
function paySpireRewards(run, floor, tiers, rng = Math.random) {
  const inventory = run.player.inventory;
  let relics = 0;
  let gold = 0;
  for (const tier of tiers) {
    gold += tier.gold * floor;
    for (let i = 0; i < tier.relics; i++) {
      const relic = new ArtifactItem(rollArtifact(rng));
      if (inventory.canAdd(relic, 1)) {
        inventory.add(relic, 1);
        recordFoundItem(run.stats, relic);
        relics++;
      } else {
        gold += SPIRE_RELIC_GOLD;
      }
    }
  }
  if (gold > 0) {
    inventory.add(new Gold(), gold);
  }
  return { relics, gold };
}

// The attempt's current chamber, as a dungeon of one room. screenX and screenY are the top-left of
// the screen area it is centered in.
function createSpireChamber(attempt, screenX = 0, screenY = 0) {
  const def = SPIRE_FLOORS[attempt.floor - 1];
  const template = parseRoomTemplate(SPIRE_ARENA);
  const room = new WaveRoom(
    screenX + Math.floor((SCREEN_COLS - template.cols) / 2) * TILE_SIZE,
    screenY + Math.floor((SCREEN_ROWS - template.rows) / 2) * TILE_SIZE,
    template, def.chambers[attempt.chamber], SPIRE_SPOTS
  );
  Object.assign(room, { id: 0, role: "start", worldCol: 0, worldRow: 0,
    healthScale: def.healthScale, tileTint: SPIRE_TINT });
  const dungeon = new Dungeon(0, [room]);
  dungeon.name = "Chaos Spire";
  return dungeon;
}

// Call once a frame, after the room's waves: runs the clock, gives stars for a beaten chamber, and
// after its result has shown moves on to the next chamber or back outside.
function updateSpire(run) {
  const attempt = run.spire;
  if (!attempt || run.player.isDead()) {
    return;
  }
  if (attempt.result) {
    if (--attempt.resultTimer > 0) {
      return;
    }
    if (attempt.result.stars > 0 && attempt.chamber + 1 < SPIRE_CHAMBERS) {
      attempt.chamber++;
      run.loadSpireChamber();
    } else {
      run.leaveDungeon();
    }
    return;
  }
  if (attempt.room.isBeaten()) {
    const stars = spireStarsForTime(attempt.timeLeft, attempt.total);
    attempt.stars += stars;
    const tiers = recordSpireStars(run.storyProgress, attempt.floor, attempt.stars);
    attempt.result = { stars, reward: paySpireRewards(run, attempt.floor, tiers) };
  } else if (--attempt.timeLeft <= 0) {
    attempt.room.enemies = [];
    attempt.result = { stars: 0, reward: { relics: 0, gold: 0 } };
  } else {
    return;
  }
  run.enemyProjectiles = []; // nothing can hurt the party while the result is up
  attempt.resultTimer = SPIRE_RESULT_FRAMES;
}
