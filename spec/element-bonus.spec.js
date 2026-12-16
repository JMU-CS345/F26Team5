describe("Class-match bonus", function () {
  const fire = new Player(0, 0, "Fire");
  const plain = (element) => scaleDamage(2, element, fire.stats);

  it("raises damage and effect time for the class element", function () {
    expect(fire.getDamage(2, "Fire")).toBeCloseTo(plain("Fire") * CLASS_DAMAGE_BONUS);
    const shot = fire.makeShot(new p5.Vector(1, 0), fire.getRangedWeapon());
    expect(shot.statusBonus).toBe(CLASS_DURATION_BONUS);
    const enemy = new Enemy(shot.pos.x, shot.pos.y);
    enemy.damageFromProjectile(shot);
    expect(enemy.statuses.active.Fire.frames)
      .toBe(Math.round(STATUS_EFFECTS.Fire.frames * CLASS_DURATION_BONUS));
  });

  it("gives a mismatched or plain weapon nothing", function () {
    for (const element of ["Ice", "Electric", null]) {
      expect(fire.getDamage(2, element)).toBeCloseTo(plain(element));
      expect(fire.getStatusBonus(element)).toBe(1);
    }
    expect(new Player(0, 0).getStatusBonus(null)).toBe(1);
  });

  it("applies each elemental status effect only for a matching mage", function () {
    const weapons = { Fire: "Fireballer", Ice: "Freezer", Electric: "Dreamcatcher" };
    for (const element of Object.keys(weapons)) {
      const player = new Player(100, 100, element);
      const shot = player.makeShot(new p5.Vector(1, 0), createWeapon(weapons[element]));
      const enemy = new Enemy(shot.pos.x, shot.pos.y);
      expect(enemy.damageFromProjectile(shot)).toBe(true);
      expect(enemy.statuses.has(element)).toBe(true, element);
    }

    for (const [mageClass, element, weaponName] of [
      ["Fire", "Ice", "Freezer"],
      ["Ice", "Electric", "Dreamcatcher"],
      ["Electric", "Fire", "Fireballer"]
    ]) {
      const player = new Player(100, 100, mageClass);
      const shot = player.makeShot(new p5.Vector(1, 0), createWeapon(weaponName));
      const enemy = new Enemy(shot.pos.x, shot.pos.y);
      const startingHealth = enemy.health;
      expect(enemy.damageFromProjectile(shot)).toBe(true);
      expect(enemy.health).toBeLessThan(startingHealth);
      expect(enemy.statuses.has(element)).toBe(false, mageClass + " with " + element);
    }
  });
});
