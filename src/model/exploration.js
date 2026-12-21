// Open-world exploration: landmarks standing in the overworlds (waypoint shrines, hidden chests and
// viewpoint towers), the fog that hides the map until it is walked or a tower is climbed, and fast
// travel between the shrines found. Model code: no p5 drawing calls. Load after overworld.js and
// wish-wallet.js, and before run.js and save-game.js. Landmarks pay Starlight into run.wishWallet.
//
// Landmarks are plain data laid over each overworld's drawing (the drawings themselves are not
// changed, so the story triggers and NPCs stay where they are). Each one stands on grass, away
// from doors, entrances and NPCs; the specs check it.
//
// The state a save keeps (see createExplorationState):
//   found      ids of the landmarks found: shrines and towers touched, chests opened
//   revealed   one list per overworld of the fog chunks seen (a chunk is 8 x 8 tiles)
//   completed  the overworlds whose landmarks were all found (their bonus is paid)

const FOG_CHUNK = 8; // tiles
const WALK_REVEAL_RADIUS = 10; // tiles around the player that are seen as they walk
const SHRINE_REVEAL_RADIUS = 18;
const TOWER_REVEAL_RADIUS = 36;
const LANDMARK_REACH = 28; // pixels between middles to use a landmark
const CHEST_SIGHT_TILES = 7; // a hidden chest only shows when the player is this close
const CHEST_GOLD = 50;

// Starlight (wish-wallet.js) each landmark pays, once. WISH_COST is 160.
const EXPLORE_STARLIGHT = Object.freeze({
  chest: 80, // half a wish
  firstChest: 80, // extra, for the first hidden chest of a region
  shrine: 40,
  tower: 60,
  regionComplete: 320 // every landmark of a region found
});

// [col, row] on grass, by overworld index. Spread so there is always something new a screen or two
// away from the last thing found. kind: "tower", "shrine" or "chest".
const EXPLORATION_LANDMARKS = Object.freeze([
  [
    ["tower", "Meadow Lookout", 40, 8], ["tower", "Eastern Overlook", 85, 26],
    ["shrine", "Westwind Shrine", 8, 40], ["shrine", "Southeast Shrine", 89, 65],
    ["chest", "", 17, 77], ["chest", "", 63, 90], ["chest", "", 59, 28]
  ],
  [
    ["tower", "Hollow Lookout", 92, 44], ["tower", "North Overlook", 44, 7],
    ["shrine", "Southern Shrine", 62, 90], ["shrine", "Heartwood Shrine", 53, 51],
    ["chest", "", 15, 25], ["chest", "", 77, 17], ["chest", "", 31, 87]
  ],
  [
    ["tower", "Peak Lookout", 11, 27], ["tower", "High Overlook", 68, 9],
    ["shrine", "Scree Shrine", 23, 85], ["shrine", "Summit Shrine", 47, 44],
    ["chest", "", 91, 34], ["chest", "", 56, 93], ["chest", "", 36, 7]
  ]
].map((rows, region) => Object.freeze(rows.map(([kind, name, col, row], i) => Object.freeze({
  id: "r" + region + "-" + kind + "-" + (rows.slice(0, i).filter((r) => r[0] === kind).length + 1),
  kind,
  name: name || "Hidden Chest",
  region,
  col,
  row
})))));

function getLandmarks(region) {
  return EXPLORATION_LANDMARKS[region] || [];
}

function findLandmark(id) {
  for (const list of EXPLORATION_LANDMARKS) {
    const found = list.find((l) => l.id === id);
    if (found) {
      return found;
    }
  }
  return null;
}

function createExplorationState(regionCount = OVERWORLD_TEMPLATES.length) {
  return {
    found: [],
    revealed: Array.from({ length: regionCount }, () => []),
    completed: []
  };
}

function copyExplorationState(state) {
  return {
    found: state.found.slice(),
    revealed: state.revealed.map((list) => list.slice()),
    completed: state.completed.slice()
  };
}

// The middle of a landmark in the overworld's pixels.
function landmarkSpot(landmark, tileSize = TILE_SIZE) {
  return { x: (landmark.col + 0.5) * tileSize, y: (landmark.row + 0.5) * tileSize };
}

function fogColumns(cols) {
  return Math.ceil(cols / FOG_CHUNK);
}

// Reveals the fog chunks whose middle is within radius tiles of (col, row). cols and rows are the
// overworld's size in tiles. Returns how many chunks were new.
function revealAround(state, region, col, row, radius, cols, rows) {
  const list = state.revealed[region];
  if (!list) {
    return 0;
  }
  const across = fogColumns(cols);
  const down = Math.ceil(rows / FOG_CHUNK);
  let added = 0;
  for (let cr = 0; cr < down; cr++) {
    for (let cc = 0; cc < across; cc++) {
      const dist = Math.hypot((cc + 0.5) * FOG_CHUNK - col, (cr + 0.5) * FOG_CHUNK - row);
      const index = cr * across + cc;
      if (dist <= radius + FOG_CHUNK / 2 && !list.includes(index)) {
        list.push(index);
        added++;
      }
    }
  }
  return added;
}

function isRevealed(state, region, col, row, cols) {
  const index = Math.floor(row / FOG_CHUNK) * fogColumns(cols) + Math.floor(col / FOG_CHUNK);
  return (state.revealed[region] || []).includes(index);
}

// The landmark of a region closest to a pixel and within reach, or null. A chest already opened
// does not count.
function landmarkNear(state, region, x, y, tileSize = TILE_SIZE) {
  let best = null;
  let bestDist = LANDMARK_REACH + 1;
  for (const landmark of getLandmarks(region)) {
    if (landmark.kind === "chest" && state.found.includes(landmark.id)) {
      continue;
    }
    const spot = landmarkSpot(landmark, tileSize);
    const dist = Math.hypot(spot.x - x, spot.y - y);
    if (dist <= LANDMARK_REACH && dist < bestDist) {
      best = landmark;
      bestDist = dist;
    }
  }
  return best;
}

function regionFullyFound(state, region) {
  return getLandmarks(region).every((l) => state.found.includes(l.id));
}

// Uses a landmark: shrines and towers are found (and reveal the map around them), chests are
// opened. Pays Starlight (and gold from a chest), including the one-time bonuses for the first
// chest of a region and for finding every landmark of one. Returns
//   { landmark, isNew, starlight, gold, bonuses: [text] }
// or null for a landmark not in the game. Using a shrine or tower again pays nothing.
function useLandmark(run, landmark) {
  if (!landmark || !findLandmark(landmark.id)) {
    return null;
  }
  const state = run.exploration;
  const result = { landmark, isNew: false, starlight: 0, gold: 0, bonuses: [] };
  if (state.found.includes(landmark.id)) {
    return result;
  }
  const overworld = run.overworlds[landmark.region];
  const cols = overworld ? overworld.template.cols : 100;
  const rows = overworld ? overworld.template.rows : 100;
  result.isNew = true;
  const firstChest = landmark.kind === "chest"
    && !getLandmarks(landmark.region).some((l) => l.kind === "chest" && state.found.includes(l.id));
  state.found.push(landmark.id);
  if (landmark.kind === "tower") {
    revealAround(state, landmark.region, landmark.col, landmark.row, TOWER_REVEAL_RADIUS, cols, rows);
    result.starlight += EXPLORE_STARLIGHT.tower;
  } else if (landmark.kind === "shrine") {
    revealAround(state, landmark.region, landmark.col, landmark.row, SHRINE_REVEAL_RADIUS, cols, rows);
    result.starlight += EXPLORE_STARLIGHT.shrine;
  } else {
    result.starlight += EXPLORE_STARLIGHT.chest;
    result.gold = CHEST_GOLD;
    if (firstChest) {
      result.starlight += EXPLORE_STARLIGHT.firstChest;
      result.bonuses.push("First hidden chest of the region");
    }
  }
  if (regionFullyFound(state, landmark.region) && !state.completed.includes(landmark.region)) {
    state.completed.push(landmark.region);
    result.starlight += EXPLORE_STARLIGHT.regionComplete;
    result.bonuses.push("Every landmark of the region found");
  }
  result.starlight = run.wishWallet.add(result.starlight);
  if (result.gold > 0) {
    run.player.inventory.add(new Gold(), result.gold);
  }
  return result;
}

// Where fast travel can go: the waypoint of each region the player can reach, and the shrines
// found. Each is { id, name, region, col, row, kind }.
function getFastTravelTargets(run) {
  const targets = [];
  run.overworlds.forEach((overworld, region) => {
    if (!run.unlockedRegions.includes(region)) {
      return;
    }
    const spot = overworld.template.waypoint || overworld.template.player;
    targets.push({
      id: "waypoint-" + region, name: overworld.getDisplayName() + " Waypoint", region,
      col: spot.col, row: spot.row, kind: "waypoint"
    });
    for (const landmark of getLandmarks(region)) {
      if (landmark.kind === "shrine" && run.exploration.found.includes(landmark.id)) {
        targets.push({
          id: landmark.id, name: landmark.name, region, col: landmark.col, row: landmark.row,
          kind: "shrine"
        });
      }
    }
  });
  return targets;
}

// True when the exploration state is well formed for this many overworlds.
function isValidExplorationState(state, regionCount = OVERWORLD_TEMPLATES.length) {
  if (state === null || typeof state !== "object" || Array.isArray(state)) {
    return false;
  }
  const ids = new Set(EXPLORATION_LANDMARKS.flat().map((l) => l.id));
  if (!Array.isArray(state.found) || state.found.some((id) => !ids.has(id))
      || new Set(state.found).size !== state.found.length) {
    return false;
  }
  if (!Array.isArray(state.revealed) || state.revealed.length !== regionCount) {
    return false;
  }
  const chunkCount = (region) => {
    const t = OVERWORLD_TEMPLATES[region];
    return fogColumns(t.rows[0].length) * Math.ceil(t.rows.length / FOG_CHUNK);
  };
  const revealedOk = state.revealed.every((list, region) => Array.isArray(list)
    && list.every((i) => Number.isInteger(i) && i >= 0 && i < chunkCount(region))
    && new Set(list).size === list.length);
  return revealedOk && Array.isArray(state.completed)
    && state.completed.every((r) => Number.isInteger(r) && r >= 0 && r < regionCount)
    && new Set(state.completed).size === state.completed.length;
}
