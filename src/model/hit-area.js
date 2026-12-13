// An area that hurts. Whoever it overlaps is hit once, however many frames it stays out. No p5
// drawing calls.

class Hitbox {
  // owner     who made it, which it never hurts
  // rect      { x, y, w, h }
  // dir       the way the hit travels, which shoves the target
  // knockback how hard the shove is, 1 is normal
  // duration  how much longer than normal the status effect lasts, 1 is normal
  // life      how many more times it can resolve
  // onHit     called with the targets, once, the first time the box hits anything
  constructor({ owner = null, rect = null, dir = null, damage = 0, knockback = 1,
    element = null, statusElement = element, duration = 1, life = Infinity, onHit = null } = {}) {
    this.owner = owner;
    this.rect = rect;
    this.dir = dir;
    this.damage = damage;
    this.knockback = knockback;
    this.element = element;
    this.statusElement = statusElement;
    this.duration = duration;
    this.life = life;
    this.hit = new Set();
    this.onHit = onHit;
    this.triggered = false; // true once onHit has run
  }

  isAlive() {
    return this.life > 0;
  }

  // Hurts every target it overlaps and has not hit yet. Returns a { target, dealt } for each, where
  // dealt is the health it lost (0 for a hit a shield blocked).
  resolve(targets) {
    const hits = [];
    if (!this.isAlive()) {
      return hits;
    }
    this.life--;
    for (const target of targets) {
      if (target === this.owner || this.hit.has(target)) {
        continue;
      }
      const before = target.health;
      if (target.damageFromSlash(this.rect, this.damage, this.dir, this.element,
        {
          push: this.knockback,
          duration: this.duration,
          statusElement: this.statusElement,
          attacker: this.owner
        })) {
        this.hit.add(target);
        hits.push({ target, dealt: before - target.health });
      }
    }
    const landed = hits.filter((one) => one.dealt > 0); // a blocked swing triggers nothing
    if (landed.length > 0 && this.onHit !== null && !this.triggered) {
      this.triggered = true;
      this.onHit(landed.map((one) => one.target));
    }
    return hits;
  }
}
