// Projectile model. No p5 drawing calls, so Jasmine can test it without a canvas.

const PROJECTILE_LENGTH = 8;
const PROJECTILE_WIDTH = 8;
const PROJECTILE_SPEED = 5; // pixels per frame (the sketch runs at 60 fps)
const PROJECTILE_DAMAGE = 1;
const PROJECTILE_HEIGHT = 8; // pixels tall, flying along the ground: short enough to jump over
const TRAIL_LENGTH = 10; // past positions a shot remembers, for the view's trail

const BASKETBALL_SIZE = 16;
const BASKETBALL_BOUNCE_SPEED = 3.5;
const BASKETBALL_MIN_DEFLECTION = Math.PI / 6;
const BASKETBALL_MAX_DEFLECTION = Math.PI / 3;

class Projectile {
  constructor(x, y, dir, damage = PROJECTILE_DAMAGE, speed = PROJECTILE_SPEED) {
    this.length = PROJECTILE_LENGTH;
    this.width = PROJECTILE_WIDTH;
    this.damage = damage;
    this.pos = new p5.Vector(x - this.length / 2, y - this.width / 2);
    this.vel = dir.copy().setMag(speed);
    this.z = 0; // pixels off the ground its bottom is, and how tall it is (see height.js)
    this.height = PROJECTILE_HEIGHT;
    this.alive = true;
    this.age = 0; // frames flown, for animated pictures
    this.shooter = null; // name of the enemy type that fired it, so the view can pick its picture
    this.targetsEnemies = false; // true for a hostile projectile that can hurt other enemies
    this.element = null; // "Fire", "Ice" or "Electric" for a weapon's shot. Enemies can be weak or strong against it.
    this.statusElement = undefined; // override for the effect applied on hit; undefined uses element
    this.art = null; // key into WEAPON_ART for a weapon's shot. Null draws a plain square.
    this.charged = false; // true for the shot a full charge makes, which can have its own picture
    this.scale = 1; // how much bigger than normal the picture is drawn (a charged fireball)
    this.pierce = 0; // how many more enemies the shot can pass through before it stops
    this.hitEnemies = []; // enemies a piercing shot already hurt, so it hurts each only once
    this.homing = 0; // radians per frame it can turn toward a target (see steerToward)
    this.range = 0; // pixels it flies before it vanishes, 0 means no limit
    this.travelled = 0; // pixels flown
    this.returns = false; // true turns the shot back once at the end of its range
    this.statusBonus = 1; // how much longer than normal its element's effect lasts
    this.lifeSteal = 0; // fraction of its damage that heals the player
    this.trail = []; // where its middle was on recent frames, oldest first
  }

  // Makes the shot a bit bigger or smaller around its middle. Keeps the picture in step.
  resize(scale) {
    const cx = this.pos.x + this.length / 2;
    const cy = this.pos.y + this.width / 2;
    this.length = PROJECTILE_LENGTH * scale;
    this.width = PROJECTILE_WIDTH * scale;
    this.pos.set(cx - this.length / 2, cy - this.width / 2);
    this.scale = scale;
  }

  // Turns the shot's direction toward a point, by at most `homing` radians. Does nothing for a
  // shot that does not home. Its speed does not change.
  steerToward(target) {
    if (this.homing <= 0) {
      return;
    }
    const want = Math.atan2(target.y - (this.pos.y + this.width / 2), target.x - (this.pos.x + this.length / 2));
    let turn = want - Math.atan2(this.vel.y, this.vel.x);
    turn = Math.atan2(Math.sin(turn), Math.cos(turn)); // the short way round, -PI to PI
    turn = Math.max(-this.homing, Math.min(this.homing, turn));
    const speed = this.vel.mag();
    const angle = Math.atan2(this.vel.y, this.vel.x) + turn;
    this.vel.set(Math.cos(angle) * speed, Math.sin(angle) * speed);
  }
  
  update(room) {
    this.age++;
    this.trail.push({ x: this.pos.x + this.length / 2, y: this.pos.y + this.width / 2 });
    if (this.trail.length > TRAIL_LENGTH) {
      this.trail.shift();
    }
    this.pos.add(this.vel);
    this.travelled += this.vel.mag();
    if (this.range > 0 && this.travelled >= this.range) {
      if (this.returns) {
        this.returns = false;
        this.vel.mult(-1);
        this.travelled = 0;
        this.hitEnemies = []; // it can hurt them again on the way back
      } else {
        this.alive = false;
      }
    }
    if (room.collidesWithWall(this.getBounds())) {
      this.alive = false;
    }
  }

  getBounds() {
    return { x: this.pos.x, y: this.pos.y, w: this.length, h: this.width };
  }

  // True while the shot can hurt the player. A plain shot always can.
  canHurt() {
    return true;
  }

  // Called when the shot has just hurt the player. A plain shot is used up.
  onHit() {
    this.alive = false;
  }

  // The way the shot shoves the player. A plain shot pushes along its flight.
  hitDirection(player) {
    return this.vel;
  }
}

// A basketball launched by the skill: it bounces without losing speed until it falls in a pit.
class BasketballProjectile extends Projectile {
  constructor(x, y, dir) {
    super(x, y, dir, 2, 5);
    this.length = BASKETBALL_SIZE;
    this.width = BASKETBALL_SIZE;
    this.pos.set(x - this.length / 2, y - this.width / 2);
    this.height = BASKETBALL_SIZE;
    this.art = "basketball";
    this.pierce = Infinity;
    this.vz = BASKETBALL_BOUNCE_SPEED;
    this.fallingIntoPit = false;
    this.bounceCount = 0;
  }

  deflect() {
    this.bounceCount++;
    const spread = BASKETBALL_MAX_DEFLECTION - BASKETBALL_MIN_DEFLECTION;
    const angle = BASKETBALL_MIN_DEFLECTION + Math.random() * spread;
    this.vel.rotate(this.bounceCount % 2 === 0 ? -angle : angle);
  }

  bounceOffEnemy(enemy) {
    const speed = this.vel.mag();
    if (speed === 0) {
      return;
    }

    const enemyCenter = enemy.getCenter();
    const ballCenterX = this.pos.x + this.length / 2;
    const ballCenterY = this.pos.y + this.width / 2;
    let nx = ballCenterX - enemyCenter.x;
    let ny = ballCenterY - enemyCenter.y;
    const normalLength = Math.hypot(nx, ny);
    if (normalLength === 0) {
      nx = -this.vel.x / speed;
      ny = -this.vel.y / speed;
    } else {
      nx /= normalLength;
      ny /= normalLength;
    }

    let dot = this.vel.x * nx + this.vel.y * ny;
    if (dot > 0) {
      nx = -nx;
      ny = -ny;
      dot = -dot;
    }
    this.vel.set(this.vel.x - 2 * dot * nx, this.vel.y - 2 * dot * ny);
    this.deflect();
    this.vel.setMag(speed);
  }

  update(room) {
    this.age++;
    this.trail.push({ x: this.pos.x + this.length / 2, y: this.pos.y + this.width / 2 });
    if (this.trail.length > TRAIL_LENGTH) {
      this.trail.shift();
    }

    this.travelled += this.vel.mag();
    const previousX = this.pos.x;
    this.pos.x += this.vel.x;
    if (room.collidesWithWall(this.getBounds())) {
      this.pos.x = previousX;
      this.vel.x *= -1;
      this.deflect();
    }

    const previousY = this.pos.y;
    this.pos.y += this.vel.y;
    if (room.collidesWithWall(this.getBounds())) {
      this.pos.y = previousY;
      this.vel.y *= -1;
      this.deflect();
    }

    this.hitEnemies = this.hitEnemies.filter((enemy) => enemy.isTouchingProjectile(this));
    const centerX = this.pos.x + this.length / 2;
    const centerY = this.pos.y + this.width / 2;
    if (!this.fallingIntoPit && typeof room.isPitAt === "function"
        && room.isPitAt(centerX, centerY)) {
      this.fallingIntoPit = true;
      this.vel.set(0, 0);
    }

    if (this.fallingIntoPit) {
      this.z += this.vz;
      this.vz -= GRAVITY;
      if (this.z <= -this.height) {
        this.alive = false;
      }
      return;
    }

    this.z += this.vz;
    this.vz -= GRAVITY;
    if (this.z <= 0) {
      this.z = 0;
      this.vz = BASKETBALL_BOUNCE_SPEED;
    }
  }
}

// A boulder shoveled by a Digger. It hops along the floor, breaks on a wall, and falls and breaks if it
// lands over a pit (it flies over a pit while it is in the air). It breaks on the player too.
const BOULDER_SIZE = 14;
const BOULDER_HOP_SPEED = 1.8; // upward speed each bounce starts with: about 18 frames in the air

class BoulderProjectile extends Projectile {
  constructor(x, y, dir, damage, speed) {
    super(x, y, dir, damage, speed);
    this.length = BOULDER_SIZE;
    this.width = BOULDER_SIZE;
    this.pos.set(x - BOULDER_SIZE / 2, y - BOULDER_SIZE / 2);
    this.height = BOULDER_SIZE;
    this.isBoulder = true; // the view draws it with a shadow and its hop, and the run shows it breaking
    this.vz = BOULDER_HOP_SPEED;
    this.fallingIntoPit = false;
  }

  update(room) {
    this.age++;
    if (this.fallingIntoPit) {
      this.z += this.vz;
      this.vz -= GRAVITY;
      if (this.z <= -this.height) {
        this.alive = false;
      }
      return;
    }
    this.pos.add(this.vel);
    if (room.collidesWithWall(this.getBounds())) {
      this.alive = false;
      return;
    }
    if (stepHeight(this)) {
      const centerX = this.pos.x + this.length / 2;
      const centerY = this.pos.y + this.width / 2;
      if (typeof room.isPitAt === "function" && room.isPitAt(centerX, centerY)) {
        this.fallingIntoPit = true;
        this.vel.set(0, 0);
      } else {
        this.vz = BOULDER_HOP_SPEED;
      }
    }
  }

  // Once it has gone over the edge it is gone.
  canHurt() {
    return !this.fallingIntoPit;
  }
}

const HYPNO_STAGE_FRAMES = 26;
const HYPNO_HOLD_FRAMES = 50;
const HYPNO_FLASH_FRAMES = 6;
const HYPNO_STAGE_HEIGHTS = Object.freeze([16, 24, 32]);
const HYPNO_RING_WIDTH = 10;
const HYPNO_RING_LIFE = HYPNO_STAGE_FRAMES * 2 + HYPNO_HOLD_FRAMES;
const HYPNO_REVERSE_FRAMES = 16;

class HypnoRingProjectile extends Projectile {
  constructor(x, y, side, speed, duration) {
    super(x, y, new p5.Vector(side, 0), 0, speed);
    this.isHypnoRing = true;
    this.hypnotizes = duration;
    this.height = 14;
    this.fit();
  }

  stage() {
    return Math.min(2, Math.floor(this.age / HYPNO_STAGE_FRAMES));
  }

  frameIndex() {
    return this.stage() + 3 * (Math.floor(this.age / HYPNO_FLASH_FRAMES) % 2);
  }

  fit() {
    const cx = this.pos.x + this.length / 2;
    const cy = this.pos.y + this.width / 2;
    this.length = HYPNO_RING_WIDTH;
    this.width = HYPNO_STAGE_HEIGHTS[this.stage()];
    this.pos.set(cx - this.length / 2, cy - this.width / 2);
  }

  update(room) {
    this.age++;
    if (this.age >= HYPNO_RING_LIFE) {
      this.alive = false;
      return;
    }
    this.fit();
    this.pos.add(this.vel);
    if (room.collidesWithWall(this.getBounds())) {
      this.alive = false;
    }
  }
}

const STOMP_FRAMES = 6;

class StompZone extends Projectile {
  constructor(x, y, damage, size) {
    super(x, y, new p5.Vector(1, 0), damage, 0);
    this.length = size;
    this.width = size;
    this.pos.set(x - size / 2, y - size / 2);
    this.height = 10;
    this.isStomp = true;
  }

  update() {
    this.age++;
    if (this.age >= STOMP_FRAMES) {
      this.alive = false;
    }
  }
}

// A low expanding ground ring made by Guardener's slam. Its height is small enough to jump over.
const GUARDENER_SHOCKWAVE_HEIGHT = 6;
const GUARDENER_SHOCKWAVE_THICKNESS = 12;
const GUARDENER_SHOCKWAVE_REACH = 220;

class GuardenerShockwave extends Projectile {
  constructor(x, y, damage = 1, speed = 2.5) {
    super(x, y, new p5.Vector(0, 0), damage, 0);
    this.origin = { x, y };
    this.radius = 0;
    this.speed = speed;
    this.length = 1;
    this.width = 1;
    this.pos.set(x - 0.5, y - 0.5);
    this.height = GUARDENER_SHOCKWAVE_HEIGHT;
    this.isGuardenerShockwave = true;
    this.range = GUARDENER_SHOCKWAVE_REACH;
  }

  update() {
    this.age++;
    this.radius = Math.min(this.range, this.radius + this.speed);
    this.length = this.width = this.radius * 2;
    this.pos.set(this.origin.x - this.radius, this.origin.y - this.radius);
    if (this.radius >= this.range) {
      this.alive = false;
    }
  }

  hitsPlayer(player) {
    const bounds = player.getBounds();
    const closestX = Math.max(bounds.x, Math.min(this.origin.x, bounds.x + bounds.w));
    const closestY = Math.max(bounds.y, Math.min(this.origin.y, bounds.y + bounds.h));
    const minDistance = Math.hypot(this.origin.x - closestX, this.origin.y - closestY);
    const maxDistance = Math.max(
      Math.hypot(this.origin.x - bounds.x, this.origin.y - bounds.y),
      Math.hypot(this.origin.x - bounds.x - bounds.w, this.origin.y - bounds.y),
      Math.hypot(this.origin.x - bounds.x, this.origin.y - bounds.y - bounds.h),
      Math.hypot(this.origin.x - bounds.x - bounds.w, this.origin.y - bounds.y - bounds.h)
    );
    const innerRadius = Math.max(0, this.radius - GUARDENER_SHOCKWAVE_THICKNESS / 2);
    const outerRadius = this.radius + GUARDENER_SHOCKWAVE_THICKNESS / 2;
    return minDistance <= outerRadius && maxDistance >= innerRadius;
  }

  hitDirection(player) {
    const direction = player.getCenter().sub(this.origin.x, this.origin.y);
    return direction.magSq() > 0 ? direction.normalize() : new p5.Vector(0, 1);
  }

  onHit() {
    this.hasHit = true;
  }

  canHurt() {
    return !this.hasHit;
  }
}

// A bolt of lightning called down from the sky onto one spot. It does not fly. For `warn` frames
// it only marks the spot, then for `active` frames it can hurt the player (once), then it is gone.
// The view draws it from age: the marker while warning, the bolt and the impact while active.
class LightningStrike extends Projectile {
  // x and y are the center of the spot. size is the width and length of the area it hurts.
  constructor(x, y, damage, warn, active, size = 16) {
    super(x, y, new p5.Vector(0, 1), damage, 0);
    this.length = size;
    this.width = size;
    this.pos.set(x - size / 2, y - size / 2);
    this.warn = warn;
    this.active = active;
    this.isStrike = true; // the view draws these differently from a flying shot
    this.element = "Electric";
    this.height = Infinity; // it comes down from the sky, so there is no jumping over it
    this.hasHit = false;
  }

  update(room) {
    this.age++;
    if (this.age >= this.warn + this.active) {
      this.alive = false; // a strike is not stopped by walls: it comes from above
    }
  }

  isStriking() {
    return this.age >= this.warn && this.age < this.warn + this.active;
  }

  canHurt() {
    return this.isStriking() && !this.hasHit;
  }

  // The bolt stays on screen after it hurts the player, but only hurts once.
  onHit() {
    this.hasHit = true;
  }

  // Straight away from the middle of the bolt (straight down the screen if dead center).
  hitDirection(player) {
    const away = player.getCenter().sub(new p5.Vector(this.pos.x + this.length / 2, this.pos.y + this.width / 2));
    return away.magSq() === 0 ? new p5.Vector(0, 1) : away;
  }
}
