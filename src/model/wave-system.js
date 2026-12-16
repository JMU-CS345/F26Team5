// Fights in waves: enemies come a batch at a time, and the next batch only once the last one is
// gone. The Skull Domain (skull-domain.js) uses it, and any other fight can. No p5 drawing calls.
// Load after room.js, template-room.js and enemy-types.js.

const WAVE_PAUSE_FRAMES = 60; // quiet before each wave

// Which wave comes when. waves is a list of waves, each a list of enemy type names. It knows nothing
// of rooms: whoever holds it says how many enemies are left and spawns what it hands back.
class WaveRunner {
  constructor(waves, pause = WAVE_PAUSE_FRAMES) {
    if (!Array.isArray(waves) || waves.length === 0
        || !waves.every((wave) => Array.isArray(wave) && wave.length > 0)) {
      throw new TypeError("waves must be a list of lists of enemy type names");
    }
    this.waves = waves;
    this.pause = pause;
    this.number = 0; // waves sent so far, so it is also the number of the one being fought
    this.timer = pause;
    this.done = false;
  }

  get total() {
    return this.waves.length;
  }

  // True once every wave has been sent and beaten.
  isDone() {
    return this.done;
  }

  // Call once a frame with how many enemies are still alive. Returns the next wave on the frame it
  // is due, and null on every other.
  update(enemiesLeft) {
    if (this.done || enemiesLeft > 0) {
      return null;
    }
    if (this.number === this.total) {
      this.done = true;
      return null;
    }
    if (this.timer > 0) {
      this.timer--;
      return null;
    }
    this.timer = this.pause;
    return this.waves[this.number++];
  }
}

// Puts a wave into a room, harmless while it fades in, on spots ([{ col, row }]). The spots
// farthest from avoid ({ x, y } in pixels) are filled first, so nothing appears on top of the player.
// Enemies start with room.healthScale times their health. Returns them.
function spawnWave(room, types, spots, avoid = null) {
  const points = spots.map(({ col, row }) => ({
    x: room.x + (col + 0.5) * room.tileSize,
    y: room.y + (row + 0.5) * room.tileSize
  }));
  if (avoid) {
    const away = (p) => Math.hypot(p.x - avoid.x, p.y - avoid.y);
    points.sort((a, b) => away(b) - away(a));
  }
  return types.map((name, i) => {
    const type = ENEMY_TYPES[name];
    const point = points[i % points.length];
    const enemy = createEnemy(name, point.x - type.length / 2, point.y - type.width / 2, true);
    addRoomEnemy(room, enemy);
    return enemy;
  });
}

// A template room whose enemies come in waves, not from its drawing. Its doors stay shut until the
// last wave is beaten.
class WaveRoom extends TemplateRoom {
  // template is a parsed room drawing; waves is as WaveRunner takes it; spots is where they appear.
  constructor(x, y, template, waves, spots) {
    super(x, y, template);
    this.waves = new WaveRunner(waves);
    this.spots = spots;
  }

  onEnter() {
    if (!this.cleared) {
      this.closeDoors();
    }
  }

  updateWaves(player) {
    const wave = this.waves.update(this.enemies.filter((enemy) => !enemy.isDead()).length);
    if (wave !== null) {
      spawnWave(this, wave, this.spots, player.getCenter());
    }
  }

  isBeaten() {
    return this.waves.isDone();
  }
}
