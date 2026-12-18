// The room's light: where each light reaches, with walls blocking it, worked out on a coarse grid
// of cells. No p5 drawing calls, so Jasmine can test it. light-view.js draws the result.
//
// A light is { x, y, r, color: [r, g, b] (0 to 255), intensity, flicker, seed, isStatic, glow }
// in world pixels. flicker (0 to 1) is how much it dims at worst. A static light does not move, so
// its wall rays are kept until a tile changes.

const LIGHT_CELL = 4; // pixels per cell: a quarter of a tile
const LIGHT_RAYS = 72; // rays per light that measure how far it gets before a wall
const MAX_LIGHTS = 24; // more than this and the dimmest are dropped
const MAX_LIGHT_RADIUS = 140; // pixels, so one huge light cannot cost a whole frame
const WALL_SOFT = 6; // pixels past a wall's face the light still reaches, so walls are lit
const MIN_LIGHT_LEVEL = 0.45; // nothing is ever darker than this, 0 is black and 1 is unlit
const RAY_CACHE_MAX = 256;

// Whether a light has real numbers to work with, so a broken one cannot spoil a frame.
function isUsableLight(light) {
  return Boolean(light) && light.r > 0 && light.intensity > 0 && Number.isFinite(light.x)
    && Number.isFinite(light.y) && Number.isFinite(light.r) && Number.isFinite(light.intensity)
    && Array.isArray(light.color) && light.color.every(Number.isFinite);
}

// How much of a light is left at dist: 1 at the light, 0 at its radius, never rising.
function lightAtDistance(dist, radius) {
  if (!(radius > 0) || dist >= radius) {
    return 0;
  }
  const ratio = Math.max(dist, 0) / radius;
  const left = 1 - ratio * ratio;
  return left * left; // broad in the middle, smooth to nothing at the edge
}

// Adds two light colors (each channel 0 to 1), staying within 0 to 1.
function mixLight(a, b) {
  return [0, 1, 2].map((i) => Math.min(1, Math.max(0, a[i] + b[i])));
}

// A wobble between 1 - amount and 1 that never settles: a few sines at odd speeds.
function flickerFactor(frame, seed, amount) {
  const wave = Math.sin(frame * 0.21 + seed * 12.9) * 0.5 + Math.sin(frame * 0.53 + seed * 4.1) * 0.3
    + Math.sin(frame * 0.11 + seed) * 0.2; // between -1 and 1
  const dim = Math.min(Math.max(amount, 0), 1);
  return 1 - dim * (wave * 0.5 + 0.5);
}

// The light level outside any light for an area theme: [r, g, b] from 0 to 1, tinted by the
// theme's shade color, and never below MIN_LIGHT_LEVEL. No theme is plain full light.
function ambientLevel(area) {
  if (!area || typeof area.darkness !== "number") {
    return [1, 1, 1];
  }
  const base = 1 - Math.min(Math.max(area.darkness, 0), 255) / 255;
  const shade = area.shade || [0, 0, 0];
  const top = Math.max(shade[0], shade[1], shade[2], 1);
  return [0, 1, 2].map((i) => Math.min(1, Math.max(MIN_LIGHT_LEVEL, base * (0.7 + 0.3 * shade[i] / top))));
}

// The lighting choice from the settings: "off", "simple" or "full". Anything else is "full".
function lightingMode(settings) {
  if (settings && (settings.lighting === "off" || settings.lighting === "simple")) {
    return settings.lighting;
  }
  return "full";
}

// Whether glow (the bloom around bright lights) is on. Only an explicit false turns it off.
function glowEnabled(settings) {
  return !(settings && settings.glow === false);
}

class LightField {
  constructor(room) {
    this.room = room;
    this.cols = Math.ceil(room.width / LIGHT_CELL);
    this.rows = Math.ceil(room.height / LIGHT_CELL);
    this.ambient = [1, 1, 1];
    // light only, summed from every light and not yet capped at 1
    this.red = new Float32Array(this.cols * this.rows);
    this.green = new Float32Array(this.cols * this.rows);
    this.blue = new Float32Array(this.cols * this.rows);
    this.solid = null;
    this.wallVersion = -1;
    this.rayCache = new Map();
    this.cellWork = 0; // cells looked at by the last compute, for the per frame budget
  }

  // Rebuilds what walls block when a tile has changed, and drops the rays that went with it.
  refreshWalls() {
    const room = this.room;
    if (this.solid !== null && this.wallVersion === room.tileVersion) {
      return;
    }
    this.solid = new Uint8Array(room.cols * room.rows);
    for (let row = 0; row < room.rows; row++) {
      for (let col = 0; col < room.cols; col++) {
        const properties = TILE_PROPERTIES[room.getTile(col, row)];
        if (properties && properties.solid) {
          this.solid[row * room.cols + col] = 1;
        }
      }
    }
    this.wallVersion = room.tileVersion;
    this.rayCache.clear();
  }

  blocks(col, row) {
    const room = this.room;
    if (col < 0 || row < 0 || col >= room.cols || row >= room.rows) {
      return true;
    }
    return this.solid[row * room.cols + col] === 1;
  }

  // How far a ray from (ox, oy) in direction (dx, dy) (a unit vector, room pixels) goes before it
  // enters a wall tile, up to max. The tile it starts in never blocks, so a light set into a wall
  // still shines out of it.
  rayDistance(ox, oy, dx, dy, max) {
    const ts = this.room.tileSize;
    let col = Math.floor(ox / ts);
    let row = Math.floor(oy / ts);
    const stepX = Math.sign(dx);
    const stepY = Math.sign(dy);
    let nextX = Infinity;
    let nextY = Infinity;
    if (stepX !== 0) {
      nextX = ((col + Math.max(stepX, 0)) * ts - ox) / dx; // the tile edge in the way we go
    }
    if (stepY !== 0) {
      nextY = ((row + Math.max(stepY, 0)) * ts - oy) / dy;
    }
    const deltaX = Math.abs(ts / dx);
    const deltaY = Math.abs(ts / dy);
    for (;;) {
      let t;
      if (nextX < nextY) {
        t = nextX;
        nextX += deltaX;
        col += stepX;
      } else {
        t = nextY;
        nextY += deltaY;
        row += stepY;
      }
      if (t >= max) {
        return max;
      }
      if (this.blocks(col, row)) {
        return t;
      }
    }
  }

  // The distance each ray gets, evenly spread around the light. A static light's are kept.
  castRays(x, y, radius, isStatic) {
    const key = Math.round(x) + "," + Math.round(y) + "," + Math.round(radius);
    if (isStatic && this.rayCache.has(key)) {
      return this.rayCache.get(key);
    }
    const reach = new Float32Array(LIGHT_RAYS + 1);
    for (let i = 0; i < LIGHT_RAYS; i++) {
      const angle = (i / LIGHT_RAYS) * Math.PI * 2;
      reach[i] = this.rayDistance(x, y, Math.cos(angle), Math.sin(angle), radius);
    }
    reach[LIGHT_RAYS] = reach[0]; // so the last cell's neighbor is the first ray
    if (isStatic) {
      if (this.rayCache.size >= RAY_CACHE_MAX) {
        this.rayCache.clear();
      }
      this.rayCache.set(key, reach);
    }
    return reach;
  }

  // Works out every cell's light for this frame. lights is a list of light objects (see the top).
  compute(lights, area, frame) {
    this.refreshWalls();
    this.ambient = ambientLevel(area);
    this.red.fill(0);
    this.green.fill(0);
    this.blue.fill(0);
    this.cellWork = 0;
    const list = (lights || []).filter(isUsableLight);
    list.sort((a, b) => b.r * b.intensity - a.r * a.intensity);
    for (const light of list.slice(0, MAX_LIGHTS)) {
      this.addLight(light, frame);
    }
  }

  addLight(light, frame) {
    const room = this.room;
    const x = light.x - room.x;
    const y = light.y - room.y;
    const radius = Math.min(light.r, MAX_LIGHT_RADIUS);
    const dim = flickerFactor(frame, light.seed || 0, light.flicker || 0);
    const reachRadius = radius * dim;
    const reachRadiusSq = reachRadius * reachRadius;
    const strength = light.intensity * dim;
    const rays = this.castRays(x, y, radius, light.isStatic === true);
    const colorR = light.color[0] / 255;
    const colorG = light.color[1] / 255;
    const colorB = light.color[2] / 255;
    const first = Math.max(0, Math.floor((x - reachRadius) / LIGHT_CELL));
    const last = Math.min(this.cols - 1, Math.floor((x + reachRadius) / LIGHT_CELL));
    const top = Math.max(0, Math.floor((y - reachRadius) / LIGHT_CELL));
    const bottom = Math.min(this.rows - 1, Math.floor((y + reachRadius) / LIGHT_CELL));
    for (let cy = top; cy <= bottom; cy++) {
      for (let cx = first; cx <= last; cx++) {
        const dx = (cx + 0.5) * LIGHT_CELL - x;
        const dy = (cy + 0.5) * LIGHT_CELL - y;
        const distSq = dx * dx + dy * dy;
        this.cellWork++;
        if (distSq >= reachRadiusSq) {
          continue; // outside the light: skips the sqrt and atan2 for the box's corner cells
        }
        const dist = Math.sqrt(distSq);
        let turn = Math.atan2(dy, dx) / (Math.PI * 2);
        if (turn < 0) {
          turn += 1;
        }
        const at = turn * LIGHT_RAYS;
        const i = Math.floor(at);
        const wall = rays[i] + (rays[i + 1] - rays[i]) * (at - i);
        const seen = Math.min(1, Math.max(0, 1 - (dist - wall) / WALL_SOFT));
        if (seen === 0) {
          continue;
        }
        const amount = lightAtDistance(dist, reachRadius) * strength * seen;
        const cell = cy * this.cols + cx;
        this.red[cell] += colorR * amount;
        this.green[cell] += colorG * amount;
        this.blue[cell] += colorB * amount;
      }
    }
  }

  // The light level at a world position, [r, g, b] from MIN_LIGHT_LEVEL to 1.
  levelAt(x, y) {
    const cx = Math.floor((x - this.room.x) / LIGHT_CELL);
    const cy = Math.floor((y - this.room.y) / LIGHT_CELL);
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) {
      return this.ambient.slice();
    }
    const cell = cy * this.cols + cx;
    return mixLight(this.ambient, [this.red[cell], this.green[cell], this.blue[cell]])
      .map((v) => Math.max(v, MIN_LIGHT_LEVEL));
  }

  // Fills an RGBA array (cols * rows * 4) with the level to multiply the room by.
  writeLevels(out) {
    for (let cell = 0; cell < this.cols * this.rows; cell++) {
      out[cell * 4] = 255 * Math.min(1, this.ambient[0] + this.red[cell]);
      out[cell * 4 + 1] = 255 * Math.min(1, this.ambient[1] + this.green[cell]);
      out[cell * 4 + 2] = 255 * Math.min(1, this.ambient[2] + this.blue[cell]);
      out[cell * 4 + 3] = 255;
    }
  }

  // Fills an RGBA array with the colored glow to add on top: the light itself, scaled by strength.
  writeGlow(out, strength) {
    for (let cell = 0; cell < this.cols * this.rows; cell++) {
      out[cell * 4] = 255 * Math.min(1, this.red[cell] * strength);
      out[cell * 4 + 1] = 255 * Math.min(1, this.green[cell] * strength);
      out[cell * 4 + 2] = 255 * Math.min(1, this.blue[cell] * strength);
      out[cell * 4 + 3] = 255;
    }
  }

  // Fills an RGBA array to overlay on the room: mid grey (no change) with no light, lighter and
  // tinted where lit, so lit stone brightens and keeps its detail instead of washing out.
  writeOverlay(out, strength) {
    for (let cell = 0; cell < this.cols * this.rows; cell++) {
      out[cell * 4] = 128 + 127 * Math.min(1, this.red[cell] * strength);
      out[cell * 4 + 1] = 128 + 127 * Math.min(1, this.green[cell] * strength);
      out[cell * 4 + 2] = 128 + 127 * Math.min(1, this.blue[cell] * strength);
      out[cell * 4 + 3] = 255;
    }
  }
}
