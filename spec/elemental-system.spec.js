describe("Elemental reactions", function () {
  const still = () => new p5.Vector(0, 0);

  // An enemy with health to spare and no weakness, resistance or armor.
  function dummy(x, y) {
    const enemy = new Enemy(x, y);
    enemy.type = { ...enemy.type, weakTo: [], resists: [] };
    enemy.health = enemy.maxHealth = 100;
    return enemy;
  }

  describe("react", function () {
    const table = [
      ["Ice", "Fire", "melt", 2],
      ["Fire", "Ice", "reverseMelt", 1.5],
      ["Fire", "Electric", "overload", 1],
      ["Electric", "Fire", "overload", 1],
      ["Ice", "Electric", "superconduct", 1],
      ["Electric", "Ice", "superconduct", 1]
    ];

    it("gives each pair of elements its reaction and uses the aura up", function () {
      for (const [aura, incoming, reaction, multiplier] of table) {
        const result = ElementalSystem.react(aura, incoming);
        expect(result.reaction).toBe(reaction, aura + " then " + incoming);
        expect(result.multiplier).toBe(multiplier);
        expect(result.consumes).toBe(true);
        expect(REACTION_LABELS[reaction]).toBeDefined();
      }
    });

    it("hits an area only for Overload and Superconduct, and only Superconduct buffs", function () {
      for (const [aura, incoming, reaction] of table) {
        const { aoe } = ElementalSystem.react(aura, incoming);
        const area = reaction === "overload" || reaction === "superconduct";
        expect(aoe !== null).toBe(area, reaction);
        if (area) {
          expect(aoe.damage).toBeGreaterThan(0);
          expect(aoe.physicalBuff).toBe(reaction === "superconduct");
        }
      }
    });

    it("does nothing with no aura, the same element or a Physical hit", function () {
      const pairs = [[null, "Fire"], ["Fire", "Fire"], ["Ice", "Ice"], ["Electric", "Electric"],
        ["Fire", null], ["Ice", undefined]];
      for (const [aura, incoming] of pairs) {
        expect(ElementalSystem.react(aura, incoming))
          .toEqual({ reaction: null, multiplier: 1, consumes: false, aoe: null });
      }
    });
  });

  describe("aura", function () {
    let aura;

    function wait(frames) {
      for (let i = 0; i < frames; i++) {
        aura.update();
      }
    }

    beforeEach(function () {
      aura = new ElementalAura();
    });

    it("is left by an element, refreshed by the same one, and fades", function () {
      aura.apply("Fire");
      wait(AURA_FRAMES - 1);
      aura.apply("Fire");
      expect(aura.frames).toBe(AURA_FRAMES);
      wait(AURA_FRAMES);
      expect(aura.element).toBeNull();
    });

    it("is not left or touched by a Physical hit", function () {
      aura.apply(null);
      expect(aura.element).toBeNull();
      aura.apply("Ice");
      aura.apply(null);
      expect(aura.element).toBe("Ice");
    });

    it("is used up by a reaction, leaving no new aura", function () {
      aura.apply("Ice");
      expect(aura.apply("Fire").reaction).toBe("melt");
      expect(aura.element).toBeNull();
    });
  });

  describe("on an enemy", function () {
    let enemy;

    beforeEach(function () {
      enemy = dummy(100, 100);
    });

    it("multiplies the hit and takes the old effect away", function () {
      enemy.takeDamage(1, null, "Ice");
      enemy.takeDamage(3, null, "Fire");
      expect(enemy.health).toBe(100 - 1 - 6);
      expect(enemy.statuses.aura.element).toBeNull();
      expect(enemy.statuses.has("Ice")).toBe(false);
      expect(enemy.statuses.has("Fire")).toBe(false);
      expect(enemy.lastReaction.reaction).toBe("melt");
    });

    it("stacks the reaction with weakness", function () {
      enemy.type.weakTo = ["Fire"];
      enemy.takeDamage(1, null, "Ice");
      enemy.takeDamage(1, null, "Fire");
      expect(enemy.health).toBe(100 - 1 - 1 * ELEMENT_WEAK_MULTIPLIER * 2);
    });

    it("reacts to an element that leaves no effect of its own", function () {
      enemy.takeDamage(1, null, "Fire", { statusElement: null });
      expect(enemy.statuses.aura.element).toBe("Fire");
      expect(enemy.statuses.has("Fire")).toBe(false);
      expect(enemy.statuses.getTintElement()).toBe("Fire");
      enemy.takeDamage(2, null, "Ice", { statusElement: null });
      expect(enemy.health).toBe(100 - 1 - 3);
    });

    it("does not freeze with the Ice that a reaction used up", function () {
      const jelly = createEnemy("SplashJelly", 0, 0);
      jelly.health = 100;
      jelly.statuses.apply("Fire");
      jelly.takeDamage(1, null, "Ice");
      expect(jelly.isFrozen()).toBe(false);
    });
  });

  describe("in a run", function () {
    let run;
    let target;

    function hit(enemy, element) {
      const before = enemy.health;
      enemy.takeDamage(1, null, element);
      run.recordHit(enemy, before - enemy.health, false);
    }

    function labels() {
      return run.feel.numbers.filter((n) => n.label).map((n) => n.label);
    }

    beforeEach(function () {
      const room = new NormalRoom(0, 0, 640, 320);
      room.getPlayerSpawn = () => ({ x: 40, y: 40 });
      run = new Run({ start: room, rooms: [room] }, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance());
      target = dummy(200, 100);
      room.enemies = [target];
    });

    it("labels a reaction once and makes its sound", function () {
      hit(target, "Ice");
      hit(target, "Fire");
      hit(target, null);
      expect(labels()).toEqual(["Melt"]);
      expect(run.sounds).toContain("widow_steam");
    });

    it("hurts and shoves the enemies within the radius of an Overload", function () {
      const near = dummy(200 + REACTION_RADIUS, 100);
      const far = dummy(200, 101 + REACTION_RADIUS);
      run.room.enemies.push(near, far);
      hit(target, "Fire");
      hit(target, "Electric");
      expect(labels()).toEqual(["Overload"]);
      expect(target.health).toBe(100 - 1 - 1 - OVERLOAD_AOE.damage);
      expect(near.health).toBe(100 - OVERLOAD_AOE.damage);
      expect(near.knockback.x).toBeGreaterThan(ENEMY_KNOCKBACK_SPEED);
      expect(far.health).toBe(100);
      expect(run.player.partyBuffs.getPhysicalMultiplier()).toBe(1);
    });

    it("gives the party more Physical damage for a while after a Superconduct", function () {
      const player = run.player;
      const physical = player.getDamage(2, null);
      const fire = player.getDamage(2, "Fire");
      hit(target, "Ice");
      hit(target, "Electric");
      expect(player.getDamage(2, null)).toBeCloseTo(physical * (1 + PHYSICAL_BUFF));
      expect(player.getDamage(2, "Fire")).toBeCloseTo(fire);
      for (let i = 0; i < PHYSICAL_BUFF_FRAMES - 1; i++) {
        player.partyBuffs.update();
      }
      expect(player.getDamage(2, null)).toBeGreaterThan(physical);
      player.partyBuffs.update();
      expect(player.getDamage(2, null)).toBeCloseTo(physical);
    });

    it("shows a reaction on the player on the next frame", function () {
      run.room.enemies = [];
      run.player.takeDamage(1, null, { element: "Fire" });
      run.player.invulnFrames = 0;
      run.player.takeDamage(1, null, { element: "Electric" });
      run.update({ move: still(), fire: still() });
      expect(labels()).toEqual(["Overload"]);
      expect(run.player.lastReaction).toBeNull();
    });
  });

  describe("on the player", function () {
    let player;

    function hit(element) {
      player.invulnFrames = 0;
      player.takeDamage(1, new p5.Vector(1, 0), { element });
    }

    beforeEach(function () {
      player = new Player(0, 0, "Fire");
    });

    it("leaves an aura that fades", function () {
      hit("Electric");
      expect(player.aura.element).toBe("Electric");
      for (let i = 0; i < AURA_FRAMES; i++) {
        player.update();
      }
      expect(player.aura.element).toBeNull();
    });

    it("leaves none from a hit that cannot land", function () {
      player.invulnFrames = 10;
      player.takeDamage(1, null, { element: "Ice" });
      expect(player.aura.element).toBeNull();
    });

    it("multiplies a Melt", function () {
      hit("Ice");
      const before = player.health;
      hit("Fire");
      const plain = new Player(0, 0, "Fire");
      plain.takeDamage(2);
      expect(before - player.health).toBeCloseTo(plain.maxHealth - plain.health);
    });

    it("adds damage and a harder shove for an Overload, and never the party buff", function () {
      hit("Fire");
      hit("Electric");
      expect(player.lastReaction.reaction).toBe("overload");
      expect(player.knockback.mag()).toBeCloseTo(PLAYER_KNOCKBACK_SPEED * OVERLOAD_AOE.knockback);
      hit("Ice");
      hit("Electric");
      expect(player.lastReaction.reaction).toBe("superconduct");
      expect(player.partyBuffs.getPhysicalMultiplier()).toBe(1);
    });

    it("takes the element of an enemy's shot", function () {
      const bolt = new LightningStrike(8, 8, 1, 0, 10);
      expect(projectileHitsPlayer(bolt, player)).toBe(true);
      expect(player.aura.element).toBe("Electric");
    });
  });

  it("names only real elements on enemy attacks", function () {
    const attacks = [];
    for (const type of Object.values(ENEMY_TYPES)) {
      for (const owner of [type, ...(type.phases || [])]) {
        if (owner.attack && owner.attack.element) {
          attacks.push(owner.attack.element);
        }
      }
    }
    expect(attacks.length).toBeGreaterThan(0);
    for (const element of attacks) {
      expect(ELEMENTS).toContain(element);
    }
  });
});
