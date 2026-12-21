// The handmade legendaries and their hooks.

describe("Legendaries", function () {
  const right = new p5.Vector(1, 0);
  let run;
  let player;

  beforeEach(function () {
    const room = new NormalRoom(0, 0, 640, 400);
    run = { room, projectiles: [] };
    player = new Player(100, 100);
    run.player = player;
  });

  function equip(id) {
    const weapon = createLegendary(id);
    useMember(player, weapon instanceof MeleeWeapon ? "frost" : "pyra");
    player.active.equip(weapon);
    return weapon;
  }

  it("has 20 weapons, each with exactly one hook that suits its kind", function () {
    expect(LEGENDARIES.length).toBe(20);
    for (const row of LEGENDARIES) {
      const weapon = createLegendary(row.id);
      expect(weapon.rarity).toBe("legendary");
      if (weapon instanceof MeleeWeapon) {
        expect(typeof weapon.onHit).toBe("function");
      } else {
        expect(typeof weapon.onFire).toBe("function");
      }
    }
  });

  it("is what a legendary roll gives", function () {
    const rng = createRng(3);
    let found = null;
    for (let i = 0; i < 2000 && found === null; i++) {
      const weapon = generateWeapon(rng, { depth: 8, source: "boss" });
      if (weapon.rarity === "legendary") {
        found = weapon;
      }
    }
    expect(found.legendaryId).toBeDefined();
  });

  it("runs a hitbox's onHit once, however often it hits", function () {
    let calls = 0;
    const box = new Hitbox({ rect: {}, onHit: () => calls++ });
    const target = () => ({
      health: 5,
      damageFromSlash() {
        this.health -= 1;
        return true;
      }
    });
    box.resolve([target()]);
    box.resolve([target()]);
    expect(calls).toBe(1);
  });

  it("Emberbrand throws one fireball on the finisher only", function () {
    const weapon = equip("emberbrand");
    player.comboStep = 1;
    weapon.onHit(run, []);
    expect(run.projectiles.length).toBe(0);
    player.comboStep = COMBO_STEPS;
    weapon.onHit(run, []);
    expect(run.projectiles.length).toBe(1);
  });

  it("Gravemaul pulls the other enemies in, Frostfang chills, Thornspire heals", function () {
    const near = createEnemy("Jelly", 140, 100);
    run.room.enemies = [near];
    createLegendary("gravemaul").onHit(run, []);
    expect(near.knockback.x).toBeLessThan(0);
    createLegendary("frostfang").onHit(run, []);
    expect(near.statuses.has("Ice")).toBe(true);
    player.health = 1;
    createLegendary("thornspire").onHit(run, []);
    expect(player.health).toBe(1 + THORN_HEAL);
  });

  it("Echo Tome shots turn back once at the end of their range", function () {
    const shot = player.makeShots(right, equip("echo-tome"));
    shot.range = 10;
    shot.update(run.room);
    shot.update(run.room);
    expect(shot.vel.x).toBeLessThan(0);
    expect(shot.alive).toBe(true);
    shot.update(run.room);
    shot.update(run.room);
    expect(shot.alive).toBe(false);
  });

  it("Nova Orb bursts on every fifth shot", function () {
    const weapon = equip("nova-orb");
    const counts = [];
    for (let i = 0; i < 10; i++) {
      counts.push([].concat(player.makeShots(right, weapon)).length);
    }
    expect(counts).toEqual([1, 1, 1, 1, 9, 1, 1, 1, 1, 9]);
  });

  it("Janus Staff also shoots backward and Starseeker homes", function () {
    const shots = player.makeShots(right, equip("janus-staff"));
    expect(shots.length).toBe(2);
    expect(shots[1].vel.x).toBeLessThan(0);
    expect(player.makeShots(right, equip("starseeker")).homing).toBeGreaterThan(0);
  });

  describe("the archetype weapons", function () {
    function foe(x, y) {
      const e = createEnemy("Jelly", x, y);
      run.room.enemies.push(e);
      return e;
    }

    it("Aurelian Edge pulses and heals on the finisher only", function () {
      const near = foe(140, 100);
      player.health = 1;
      player.comboStep = 1;
      createLegendary("aurelian-edge").onHit(run, []);
      expect(near.health).toBe(near.maxHealth);
      expect(player.health).toBe(1);
      player.comboStep = COMBO_STEPS;
      createLegendary("aurelian-edge").onHit(run, []);
      expect(near.health).toBeLessThan(near.maxHealth);
      expect(player.health).toBeGreaterThan(1);
    });

    it("Mistral Saber soaks enemies beside the target", function () {
      const target = foe(140, 100);
      const beside = foe(160, 100);
      const far = foe(400, 300);
      createLegendary("mistral-saber").onHit(run, [target]);
      expect(beside.statuses.aura.element).toBe("Water");
      expect(far.statuses.aura.element).not.toBe("Water");
    });

    it("Wolfsbane Cleaver bites only the wounded", function () {
      const healthy = foe(140, 100);
      const hurt = foe(140, 160);
      hurt.health = hurt.maxHealth * 0.2;
      const before = hurt.health;
      createLegendary("wolfsbane-cleaver").onHit(run, [healthy, hurt]);
      expect(healthy.health).toBe(healthy.maxHealth);
      expect(hurt.health).toBeLessThan(before);
    });

    it("Verdant Pike hits harder deeper into a combo", function () {
      const a = foe(140, 100);
      player.comboStep = 1;
      createLegendary("verdant-pike").onHit(run, [a]);
      const first = a.maxHealth - a.health;
      const b = foe(140, 200);
      player.comboStep = COMBO_STEPS;
      createLegendary("verdant-pike").onHit(run, [b]);
      expect(b.maxHealth - b.health).toBeGreaterThan(first);
    });

    it("Quakebreaker knocks nearby enemies away", function () {
      const near = foe(140, 100);
      createLegendary("quakebreaker").onHit(run, []);
      expect(near.knockback.x).toBeGreaterThan(0);
    });

    it("Lunar Dirk punishes only frozen targets", function () {
      const plain = foe(140, 100);
      const frozen = foe(140, 200);
      frozen.statuses.apply("Ice");
      createLegendary("lunar-dirk").onHit(run, [plain, frozen]);
      expect(plain.health).toBe(plain.maxHealth);
      expect(frozen.health).toBeLessThan(frozen.maxHealth);
    });

    it("Gale Codex ramps damage over a five shot cycle", function () {
      const weapon = equip("gale-codex");
      const damages = [];
      for (let i = 0; i < 6; i++) {
        damages.push(player.makeShots(right, weapon).damage);
      }
      expect(damages[4]).toBeGreaterThan(damages[0]);
      expect(damages[5]).toBeCloseTo(damages[0], 5);
    });

    it("Skyfall Scepter adds two angled shots", function () {
      const shots = player.makeShots(right, equip("skyfall-scepter"));
      expect(shots.length).toBe(3);
      expect(shots[1].vel.y).toBeLessThan(0);
      expect(shots[2].vel.y).toBeGreaterThan(0);
    });

    it("Longshot Wand pierces and flies farther", function () {
      const weapon = equip("longshot-wand");
      const shot = player.makeShots(right, weapon);
      expect(shot.pierce).toBe(weapon.pierce + 2);
      expect(shot.range).toBeCloseTo(weapon.range * 1.5, 5);
    });

    it("Bloodmoon Orb shots steal life", function () {
      expect(player.makeShots(right, equip("bloodmoon-orb")).lifeSteal).toBe(0.2);
    });

    it("Prism Staff shots pierce everything and prolong status", function () {
      const shot = player.makeShots(right, equip("prism-staff"));
      expect(shot.pierce).toBe(99);
      expect(shot.statusBonus).toBe(2);
    });

    it("Stormcaller Rod rings out on every third shot", function () {
      const weapon = equip("stormcaller-rod");
      const counts = [];
      for (let i = 0; i < 6; i++) {
        counts.push([].concat(player.makeShots(right, weapon)).length);
      }
      expect(counts).toEqual([1, 1, 7, 1, 1, 7]);
    });
  });
});
