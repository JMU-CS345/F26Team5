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

  it("has 8 weapons, each with exactly one hook that suits its kind", function () {
    expect(LEGENDARIES.length).toBe(8);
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
});
