describe("Skills, bursts and energy", function () {
  const still = () => new p5.Vector(0, 0);
  let room;
  let run;
  let player;

  // An enemy that stays put, with health to spare and no weakness, resistance or armor.
  function dummy(x, y) {
    const enemy = new Enemy(x, y);
    enemy.type = { ...enemy.type, weakTo: [], resists: [], contactDamage: 0 };
    enemy.health = enemy.maxHealth = 200;
    enemy.speed = 0;
    enemy.update = () => {};
    return enemy;
  }

  // To the right of the player, who stands at (200, 200) facing that way.
  function dummyAhead(distance = 40) {
    const enemy = dummy(200 + distance, 200);
    room.enemies.push(enemy);
    return enemy;
  }

  function step(input = {}, frames = 1) {
    for (let i = 0; i < frames; i++) {
      run.update({ move: still(), fire: still(), ...input });
    }
  }

  beforeEach(function () {
    room = new NormalRoom(0, 0, 640, 400);
    room.getPlayerSpawn = () => ({ x: 208, y: 208 });
    run = new Run({ start: room, rooms: [room] }, PLAYER_MODEL_NAMES[0], makeAppearance());
    player = run.player;
    player.facing = "right";
  });

  it("gives every member a skill and a burst that costs a full bar", function () {
    for (const def of CHARACTER_DEFS) {
      const { skill, burst } = CHARACTER_ABILITIES[def.id];
      expect(skill.cooldown).toBeGreaterThan(0);
      expect(burst.cost).toBe(def.maxEnergy);
    }
  });

  it("casts each member's skill with their element", function () {
    for (const member of player.party.members) {
      useMember(player, member.id);
      room.enemies = [];
      const enemy = dummyAhead(30);
      step({ skill: true });
      step({}, 30);
      expect(enemy.health).toBeLessThan(200);
      expect(enemy.statuses.aura.element).toBe(member.element);
    }
  });

  it("casts each member's burst with their element, for a full bar of energy", function () {
    for (const member of player.party.members) {
      useMember(player, member.id);
      room.enemies = [];
      run.abilityAreas = [];
      const enemy = dummyAhead(30);
      member.energy = member.maxEnergy;
      step({ burst: true });
      step({}, 45);
      expect(member.energy).toBe(0);
      expect(enemy.health).toBeLessThan(200);
      expect(enemy.statuses.aura.element).toBe(member.element);
    }
  });

  it("will not cast a burst without the energy, and takes none", function () {
    player.active.energy = player.active.maxEnergy - 1;
    expect(castBurst(run)).toBe(false);
    expect(player.active.energy).toBe(player.active.maxEnergy - 1);
    expect(run.abilityAreas).toEqual([]);
  });

  it("waits out the skill's cooldown, also while the member waits on the bench", function () {
    const pyra = player.active;
    const { cooldown } = CHARACTER_ABILITIES.pyra.skill;
    expect(castSkill(run)).toBe(true);
    expect(castSkill(run)).toBe(false);
    useMember(player, "frost");
    expect(castSkill(run)).toBe(true); // each has their own
    step({}, cooldown - 1);
    expect(pyra.skillCooldown).toBe(1);
    step();
    useMember(player, "pyra");
    expect(castSkill(run)).toBe(true);
  });

  it("casts once for each press, however long the key is held", function () {
    step({ skill: true }, CHARACTER_ABILITIES.pyra.skill.cooldown + 30);
    expect(player.active.skillCooldown).toBe(0);
    step();
    step({ skill: true });
    expect(player.active.skillCooldown).toBeGreaterThan(0);
  });

  it("cannot cast in the air, stunned or downed", function () {
    player.jump();
    expect(castSkill(run)).toBe(false);
    player.z = 0;
    player.airFrames = 0;
    player.stunFrames = 10;
    expect(castSkill(run)).toBe(false);
    player.stunFrames = 0;
    player.health = 0;
    expect(castSkill(run)).toBe(false);
  });

  it("sets off reactions, which give Ancestral Echo its stack", function () {
    const enemy = dummyAhead(30);
    enemy.statuses.apply("Ice");
    spyOn(player.party, "addEchoStack").and.callThrough();
    step({ skill: true }); // Pyra's ring melts
    expect(enemy.statuses.aura.element).toBeNull();
    expect(run.feel.numbers.map((n) => n.label)).toContain("Melt");
    expect(player.party.addEchoStack).toHaveBeenCalled();
    expect(200 - enemy.health).toBeCloseTo(2 * player.getDamage(4, "Fire"), 1);
  });

  it("reacts across members: Frost's wave on Pyra's aura", function () {
    const enemy = dummyAhead(40);
    step({ skill: true });
    useMember(player, "frost");
    step();
    step({ skill: true });
    step({}, 20);
    expect(run.feel.numbers.map((n) => n.label)).toContain("Reverse Melt");
    expect(enemy.health).toBeLessThan(200);
  });

  it("casts the wave past a wall beside the player", function () {
    useMember(player, "frost");
    player.pos.set(200, 16); // against the top wall
    const enemy = dummy(250, 16);
    room.enemies.push(enemy);
    step({ skill: true });
    step({}, 30);
    expect(enemy.health).toBeLessThan(200);
  });

  it("catches a hopping enemy in the wave", function () {
    useMember(player, "frost");
    const enemy = dummyAhead(40);
    enemy.z = 10; // the top of a Jelly's hop, above an ordinary shot
    step({ skill: true });
    step({}, 20);
    expect(enemy.health).toBeLessThan(200);
  });

  it("pulses the storm field five times over five seconds", function () {
    useMember(player, "volt");
    player.active.energy = player.active.maxEnergy;
    const enemy = dummyAhead(30);
    step({ burst: true });
    step({}, 310);
    expect(200 - enemy.health).toBeCloseTo(5 * player.getDamage(3, "Electric"), 1);
    expect(run.abilityAreas).toEqual([]);
  });

  it("drops one to three orbs for a skill's first hit, once a cast", function () {
    const cast = { element: "Fire", orbsDropped: false };
    dropEnergyOrbs(run, cast, { x: 0, y: 0 }, () => 0);
    expect(run.energyOrbs.length).toBe(ORBS_PER_SKILL.min);
    dropEnergyOrbs(run, cast, { x: 0, y: 0 }, () => 0);
    expect(run.energyOrbs.length).toBe(ORBS_PER_SKILL.min);
    run.energyOrbs = [];
    dropEnergyOrbs(run, { element: "Fire" }, { x: 0, y: 0 }, () => 0.999);
    expect(run.energyOrbs.length).toBe(ORBS_PER_SKILL.max);
  });

  it("drops orbs once when a cast hits several enemies", function () {
    for (const id of ["pyra", "volt"]) {
      const member = useMember(player, id);
      for (const one of player.party.members) one.energy = 0;
      room.enemies = [];
      const enemies = [dummyAhead(30), dummyAhead(36)];
      step({ skill: true });
      step({}, 180); // long enough for every orb to arrive
      expect(enemies.some((e) => e.health < 200)).toBe(true);
      const orbs = member.energy / ORB_ENERGY;
      expect(orbs).toBeGreaterThanOrEqual(ORBS_PER_SKILL.min);
      expect(orbs).toBeLessThanOrEqual(ORBS_PER_SKILL.max);
    }
  });

  it("drops nothing for a burst or a skill that hits nobody", function () {
    player.active.energy = player.active.maxEnergy;
    step({ skill: true });
    step({}, 30);
    dummyAhead(30);
    step({ burst: true });
    step({}, 60);
    expect(run.energyOrbs).toEqual([]);
    expect(player.active.energy).toBe(0);
  });

  it("gives the one out an orb's energy and the others a share when it arrives", function () {
    run.energyOrbs.push(new EnergyOrb(300, 100, "Fire", 0));
    step({}, 120);
    expect(run.energyOrbs).toEqual([]);
    expect(player.party.members.map((m) => m.energy))
      .toEqual([ORB_ENERGY, ORB_ENERGY * 0.6, ORB_ENERGY * 0.6]);
  });

  it("leaves shots and areas behind at a door, and clears cooldowns on a wipe", function () {
    step({ skill: true });
    run.energyOrbs.push(new EnergyOrb(0, 0, "Fire", 0));
    run.enterRoom(room);
    expect(run.abilityAreas).toEqual([]);
    expect(run.energyOrbs).toEqual([]);
    player.party.clearEffects();
    expect(player.active.skillCooldown).toBe(0);
  });

  it("keeps the ability boxes on screen and apart", function () {
    const saved = ["CANVAS_WIDTH", "CANVAS_HEIGHT"].map((n) => [n, n in window, window[n]]);
    window.CANVAS_WIDTH = 1280;
    window.CANVAS_HEIGHT = 720;
    const [skill, burst] = [abilityBoxBounds(0), abilityBoxBounds(1)];
    expect(burst.x - skill.x).toBeGreaterThanOrEqual(120); // the names under them stay apart
    expect(burst.y + burst.h + 20).toBeLessThanOrEqual(720);
    expect(skill.x).toBeGreaterThan(partyCardBounds(0).x + partyCardBounds(0).w);
    saved.forEach(([name, existed, value]) => {
      if (existed) {
        window[name] = value;
      } else {
        delete window[name];
      }
    });
  });
});
