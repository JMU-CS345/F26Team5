describe("Ranged weapons", function () {
  const right = () => new p5.Vector(1, 0);
  const open = { collidesWithWall: () => false };
  let player;

  function equip(options) {
    const weapon = new ProjectileWeapon({ id: "wand", name: "Wand", damage: 3, ...options });
    player.active.equip(weapon);
    return weapon;
  }

  beforeEach(function () {
    player = new Player(100, 100);
  });

  it("defaults to one unlimited shot that stops at the first enemy", function () {
    const weapon = equip({});
    expect([weapon.range, weapon.count, weapon.spread, weapon.pierce]).toEqual([0, 1, 0, 0]);
    expect(player.fire(right())).toBeInstanceOf(Projectile);
  });

  it("applies damage, speed, range, pierce and cooldown", function () {
    equip({ projectileSpeed: 7, cooldown: 22, range: 100, pierce: 2 });
    const shot = player.fire(right());
    expect(shot.damage).toBeCloseTo(player.getWeaponDamage(player.getRangedWeapon()));
    expect(shot.vel.x).toBeCloseTo(7);
    expect(shot.range).toBe(100);
    expect(shot.pierce).toBe(2);
    expect(player.fireCooldown).toBe(22);
    player.fire(new p5.Vector(0, 0));
    expect(player.fire(right())).toBeNull();
  });

  it("drops a shot at its range", function () {
    equip({ projectileSpeed: 10, range: 30 });
    const shot = player.fire(right());
    shot.update(open);
    shot.update(open);
    expect(shot.alive).toBe(true);
    shot.update(open);
    expect(shot.alive).toBe(false);
  });

  it("fans count shots across the spread", function () {
    equip({ count: 3, spread: 1 });
    const shots = player.fire(right());
    const angles = shots.map((s) => Math.atan2(s.vel.y, s.vel.x));
    expect(shots.length).toBe(3);
    expect(angles[0]).toBeCloseTo(-0.5);
    expect(angles[1]).toBeCloseTo(0);
    expect(angles[2]).toBeCloseTo(0.5);
  });

  it("passes through enemies while it has pierce left", function () {
    equip({ pierce: 1 });
    const shot = player.fire(right());
    const enemies = [0, 1].map(() => new Enemy(shot.pos.x, shot.pos.y));
    enemies[0].damageFromProjectile(shot);
    expect(shot.alive).toBe(true);
    enemies[1].damageFromProjectile(shot);
    expect(shot.alive).toBe(false);
  });
});
