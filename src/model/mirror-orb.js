// A shot the player can send back. A sword swing that touches it turns it round, and it flies
// home and hurts whoever fired it (see Run.reflectShots). Model code: no drawing.
// Load it after projectile.js.
const MIRROR_ORB_SCALE = 1.5; // bigger than a plain shot, so a swing or a shot can find it
const MIRROR_ORB_TURN = 0.25; // radians per frame a sent back orb can curve toward its owner

class MirrorOrb extends Projectile {
  // owner is the enemy that fired it. reflect is { damage, speed }: what it does to the owner
  // and how fast it flies once sent back.
  constructor(x, y, dir, damage, speed, owner, reflect) {
    super(x, y, dir, damage, speed);
    this.owner = owner;
    this.reflect = reflect;
    this.reflectable = true;
    this.reflected = false;
    this.resize(MIRROR_ORB_SCALE);
  }

  // A sent back orb no longer hurts the player.
  canHurt() {
    return !this.reflected;
  }

  // Turns the orb round toward its owner, faster than it came. Does nothing a second time.
  sendBack() {
    if (this.reflected || !this.alive) {
      return false;
    }
    const mine = this.getCenter();
    const theirs = this.owner.getCenter();
    this.vel.set(theirs.x - mine.x, theirs.y - mine.y);
    if (this.vel.magSq() === 0) {
      this.vel.set(0, 1); // right on top of it: any way will do
    }
    this.vel.setMag(this.reflect.speed);
    this.homing = MIRROR_ORB_TURN;
    this.reflected = true;
    return true;
  }

  getCenter() {
    return { x: this.pos.x + this.length / 2, y: this.pos.y + this.width / 2 };
  }

  update(room) {
    if (this.reflected && this.alive) {
      this.steerToward(this.owner.getCenter());
    }
    super.update(room);
    if (!this.reflected || !this.alive || this.owner.isDead()) {
      return;
    }
    if (rectsOverlap(this.getBounds(), this.owner.getBounds())) {
      this.owner.takeDamage(this.reflect.damage, this.vel, null, { reflected: true });
      this.alive = false;
    }
  }
}
