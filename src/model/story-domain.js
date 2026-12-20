// The story domains: places the Barrow story takes the player after the main run (the Feral
// Tavern, the Monastery, the Iron Keep, the Grand Playhouse). Like the Skull Domain they are built
// new on every walk in and are not part of a save, so a cutscene that follows one must fire from the
// flag the domain raises when it is cleared (clearFlag), never from state inside it. No p5 calls.
// Load after skull-domain.js. The rooms here are one arena each for now; later acts of the plan
// give the Keep and the Playhouse their own layouts and bosses.

const STORY_REWARD_SCALE = BALANCE.skullRewardScale;

// One authored arena with the way out to the overworld at the bottom, like the Skull Domain's mouth.
const STORY_ARENA_ROWS = Object.freeze([
  "##############################",
  "#............................#",
  "#............................#",
  "#............................#",
  "#.......xx..........xx.......#",
  "#.......xx..........xx.......#",
  "#............................#",
  "#............................#",
  "#............................#",
  "#............................#",
  "#............................#",
  "#............................#",
  "#.......xx..........xx.......#",
  "#.......xx..........xx.......#",
  "#............................#",
  "#............................#",
  "#............................#",
  "#............................#",
  "#############==###############"
]);

const STORY_ARENA_SPOTS = Object.freeze([
  { col: 4, row: 3 }, { col: 25, row: 3 }, { col: 25, row: 15 }, { col: 4, row: 13 }, { col: 15, row: 3 }
]);

// name: shown on the screen; tint: the floor's colour; waves: enemy types by wave; clearFlag: the
// story flag raised when the last wave is beaten.
const STORY_DOMAINS = Object.freeze({
  "feral-tavern": {
    name: "The Feral Tavern",
    tint: [150, 110, 70],
    healthScale: 1.4,
    clearFlag: "feral-cleared",
    waves: [["Bouncer", "Bouncer", "Skeleton"], ["Ghoul", "Ghoul", "Bat", "Bat"], ["Bouncer", "Ghoul", "Skeleton", "Skeleton"]]
  },
  "monastery": {
    name: "The Monastery",
    tint: [90, 80, 110],
    healthScale: 1.7,
    clearFlag: "raid-cleared",
    waves: [["ShadowWizardPurple", "Skeleton", "Skeleton"], ["Rackette", "Rackette", "Ghoul", "Ghoul"],
      ["ShadowWizardPurple", "ShadowWizardPurple", "Digger", "Digger"], ["Rackette", "Digger", "Ghoul", "Skeleton", "Bat"]]
  },
  "iron-keep": {
    name: "The Iron Keep",
    tint: [80, 85, 95],
    healthScale: 2,
    clearFlag: "keep-cleared",
    waves: [["Skeleton", "Skeleton", "Rackette"], ["MetalJelly", "MetalJelly", "Ghoul"], ["Rackette", "Rackette", "Digger", "Digger"]]
  },
  "grand-playhouse": {
    name: "The Grand Playhouse",
    tint: [140, 60, 70],
    healthScale: 2.3,
    clearFlag: "playhouse-cleared",
    waves: [["ShadowWizardYellow", "ShadowWizardYellow", "Bouncer"], ["Blockette", "Rackette", "Rackette"],
      ["ShadowWizardGreen", "ShadowWizardGreen", "BigJelly", "PeeperJr"], ["BrassWidow"]] // the Guild-Baron's Clockwork Patron
  }
});

// The arena of a domain. It is the last room, so clearing it clears the domain.
class StoryRoom extends WaveRoom {
  constructor(x, y, def) {
    super(x, y, parseRoomTemplate({ name: "story-arena", role: "start", rows: STORY_ARENA_ROWS }),
      def.waves, STORY_ARENA_SPOTS);
    this.healthScale = def.healthScale;
    this.rewardScale = STORY_REWARD_SCALE;
    this.tileTint = def.tint;
    this.finalOfDomain = true;
  }
}

// A fresh domain, centered in the screen area whose top-left is screenX, screenY. Returns null for
// an id that is not a story domain.
function createStoryDomain(id, screenX = 0, screenY = 0) {
  if (!Object.hasOwn(STORY_DOMAINS, id)) return null;
  const def = STORY_DOMAINS[id];
  const cols = STORY_ARENA_ROWS[0].length;
  const rows = STORY_ARENA_ROWS.length;
  const room = new StoryRoom(
    screenX + Math.floor((SCREEN_COLS - cols) / 2) * TILE_SIZE,
    screenY + Math.floor((SCREEN_ROWS - rows) / 2) * TILE_SIZE,
    def
  );
  Object.assign(room, { id: 0, role: "start", worldCol: 0, worldRow: 0 });
  const domain = new Dungeon(0, [room]);
  domain.name = def.name;
  domain.storyDomain = id;
  domain.clearFlag = def.clearFlag;
  return domain;
}
