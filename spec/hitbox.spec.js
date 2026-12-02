describe("Hitbox", function () {
  const rect = { x: 100, y: 100, w: 40, h: 40 };
  const right = () => new p5.Vector(1, 0);
  const box = (options = {}) => new Hitbox({ rect, damage: 1, dir: right(), ...options });

  it("hits only what it overlaps, with damage and knockback", function () {
    const near = new Enemy(110, 110);
    const far = new Enemy(300, 300);
    const hits = box().resolve([near, far]);
    expect(hits.length).toBe(1);
    expect(near.health).toBe(near.maxHealth - 1);
    expect(near.knockback.x).toBeGreaterThan(0);
    expect(far.health).toBe(far.maxHealth);
  });

  it("hits each enemy once", function () {
    const a = new Enemy(100, 100);
    const b = new Enemy(120, 120);
    const hitbox = box();
    hitbox.resolve([a, b]);
    expect(hitbox.resolve([a, b])).toEqual([]);
    expect(a.health).toBe(a.maxHealth - 1);
    expect(b.health).toBe(b.maxHealth - 1);
  });

  it("expires when its life runs out", function () {
    const hitbox = box({ life: 1 });
    hitbox.resolve([]);
    expect(hitbox.isAlive()).toBe(false);
    const enemy = new Enemy(110, 110);
    expect(hitbox.resolve([enemy])).toEqual([]);
    expect(enemy.health).toBe(enemy.maxHealth);
  });

  it("never hurts its owner", function () {
    const owner = new Enemy(110, 110);
    expect(box({ owner }).resolve([owner])).toEqual([]);
    expect(owner.health).toBe(owner.maxHealth);
  });
});
