// The arena after the third dungeon, where the player fights the Archmage and leaves through
// the victory portal.
// No p5 drawing calls, so Jasmine can test it without a canvas.
// Load after room.js and tile-types.js, and before run.js.
//
//   #  wall     .  floor
const FINAL_BOSS_TYPE = "Archmage";
const VICTORY_PORTAL = Object.freeze({ col: 18, row: 3, w: 24, h: 36 });

const FINAL_ROOM_TEMPLATE = Object.freeze({
  name: "final-arena",
  // Where the final boss stands, as a tile.
  bossSpawn: Object.freeze({ col: 18, row: 7 }),
  // Where the player stands on coming in: the middle of the south end.
  entry: Object.freeze({ col: 18, row: 17 }),
  rows: Object.freeze([
    "####################################",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "#..................................#",
    "####################################"
  ])
});

class FinalRoom extends Room {
  // screenX, screenY: the top-left of the screen area; the arena is centered in the same 640x400
  // area (or bigger, this one fills the screen's width) a dungeon room is.
  constructor(screenX = 0, screenY = 0, template = FINAL_ROOM_TEMPLATE) {
    const cols = template.rows[0].length;
    const rows = template.rows.length;
    super(
      screenX + Math.floor((SCREEN_COLS - cols) / 2) * TILE_SIZE,
      screenY + Math.floor((SCREEN_ROWS - rows) / 2) * TILE_SIZE,
      cols * TILE_SIZE,
      rows * TILE_SIZE
    );
    this.template = template;
    this.id = "final-room"; // dungeon rooms have numbers, so this can never clash with one
    this.name = template.name;
    this.role = "final";
    this.isFinalRoom = true;
    this.tileGrid = [];
    this.generateLayout();
  }

  generateLayout() {
    this.tileGrid = this.template.rows.map((row) =>
      [...row].map((ch) => (ch === "#" ? TILE.WALL : TILE.FLOOR))
    );
  }

  // Where the middle of the player stands on coming in.
  getEntryPoint() {
    return {
      x: this.x + (this.template.entry.col + 0.5) * this.tileSize,
      y: this.y + (this.template.entry.row + 0.5) * this.tileSize
    };
  }

  // Clears away a finished or abandoned fight, so onEnter puts a fresh boss in.
  reset() {
    this.enemies = [];
    this.items = [];
    this.bossDefeated = false;
    this.cleared = false;
  }

  // Puts the boss in, once.
  onEnter() {
    if (this.enemies.length > 0) {
      return;
    }
    const type = ENEMY_TYPES[FINAL_BOSS_TYPE];
    const spot = this.getBossSpawn();
    this.enemies.push(createEnemy(FINAL_BOSS_TYPE, spot.x - type.length / 2, spot.y - type.width / 2));
  }

  // Where the middle of the final boss stands when the fight starts.
  getBossSpawn() {
    return {
      x: this.x + (this.template.bossSpawn.col + 0.5) * this.tileSize,
      y: this.y + (this.template.bossSpawn.row + 0.5) * this.tileSize
    };
  }

  getVictoryPortalBounds() {
    const { col, row, w, h } = VICTORY_PORTAL;
    return {
      x: this.x + (col + 0.5) * this.tileSize - w / 2,
      y: this.y + (row + 0.5) * this.tileSize - h / 2,
      w,
      h
    };
  }

  overlapsVictoryPortal(bounds) {
    return rectsOverlap(this.getVictoryPortalBounds(), bounds);
  }

  // The player's spawn, so a FinalRoom answers the same question the other rooms do.
  getPlayerSpawn() {
    return this.getEntryPoint();
  }
}
