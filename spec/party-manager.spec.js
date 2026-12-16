describe("PartyManager", function () {
  let party;

  beforeEach(function () {
    party = new PartyManager(new Profile());
  });

  const idle = () => {
    const room = new NormalRoom(0, 0, 640, 400);
    room.getPlayerSpawn = () => ({ x: 40, y: 40 });
    return room;
  };
  const wait = (frames) => {
    for (let i = 0; i < frames; i++) {
      party.update();
    }
  };
  const relic = (slot, subs = []) => new ArtifactItem({ slot, level: 0,
    main: ARTIFACT_SLOT_DEFS[slot].main, subs });

  it("holds Pyra, Frost and Volt, each with their element, weapon and health", function () {
    expect(party.members.map((m) => m.name)).toEqual(["Pyra", "Frost", "Volt"]);
    expect(party.members.map((m) => m.element)).toEqual(["Fire", "Ice", "Electric"]);
    expect(party.members.map((m) => m.weapon.name)).toEqual(["Fireballer", "Default Sword", "Dreamcatcher"]);
    expect(party.members.map((m) => m.health)).toEqual([8, 10, 8]);
    expect(party.active().id).toBe("pyra");
  });

  it("swaps to the next member in turn and then waits out the cooldown", function () {
    expect(party.swap()).toBe(true);
    expect(party.active().id).toBe("frost");
    expect(party.swap()).toBe(false);
    wait(SWAP_COOLDOWN - 1);
    expect(party.swap()).toBe(false);
    wait(1);
    expect(party.swap()).toBe(true);
    expect(party.active().id).toBe("volt");
    wait(SWAP_COOLDOWN);
    party.swap();
    expect(party.active().id).toBe("pyra");
  });

  it("skips a downed member and will not swap when nobody else stands", function () {
    party.member("frost").health = 0;
    party.swap();
    expect(party.active().id).toBe("volt");
    wait(SWAP_COOLDOWN);
    party.member("pyra").health = 0;
    expect(party.swap()).toBe(false);
  });

  it("brings the next one out when the one out is downed, cooldown or not", function () {
    party.swap();
    party.active().health = 0;
    expect(party.leaveDowned().id).toBe("frost");
    expect(party.active().id).toBe("volt");
    expect(party.leaveDowned()).toBeNull();
  });

  it("is wiped only when everyone is down", function () {
    party.members[0].health = 0;
    party.members[1].health = 0;
    expect(party.isWiped()).toBe(false);
    party.members[2].health = 0;
    expect(party.isWiped()).toBe(true);
    party.restore();
    expect(party.members.map((m) => m.health)).toEqual([8, 10, 8]);
  });

  it("lets a character hold only their own kind of weapon", function () {
    const sword = createWeapon("DefaultSword");
    const staff = createWeapon("Freezer");
    expect(party.member("pyra").canEquip(sword)).toBe(false);
    expect(party.member("frost").canEquip(staff)).toBe(false);
    expect(() => party.member("frost").equip(staff)).toThrowError(TypeError);
    expect(party.member("volt").equip(staff).name).toBe("Dreamcatcher");
    expect(party.wielderFor(sword).id).toBe("frost");
    expect(party.wielderFor(staff).id).toBe("pyra");
    expect(party.member("frost").unequip("weapon")).toBeNull();
  });

  it("works out stats from the character, the levels bought and their own artifacts", function () {
    const profile = new Profile();
    profile.statLevels.atk = 2;
    const leveled = new PartyManager(profile);
    expect(leveled.members.map((m) => m.stats.atk)).toEqual([13, 12, 12]);
    const frost = leveled.member("frost");
    frost.equip(relic("brush"));
    expect(frost.stats.hp).toBeGreaterThan(10);
    expect(leveled.member("pyra").stats.hp).toBe(8);
    frost.health = frost.maxHealth;
    frost.unequip("brush");
    expect(frost.health).toBe(10);
  });

  it("gives the one out all the energy and the others a share, up to each maximum", function () {
    party.gainEnergy(10);
    expect(party.members.map((m) => m.energy)).toEqual([10, 6, 6]);
    party.gainEnergy(1000);
    expect(party.members.map((m) => m.energy)).toEqual([60, 60, 80]);
    expect(party.active().spendEnergy(70)).toBe(false);
    expect(party.active().spendEnergy(60)).toBe(true);
    expect(party.active().energy).toBe(0);
  });

  describe("with the player as the body", function () {
    let player;

    beforeEach(function () {
      player = new Player(100, 100);
    });

    it("keeps position and velocity across a swap, and drops the attack", function () {
      player.vel.set(1, 2);
      player.fire(new p5.Vector(1, 0));
      expect(player.swapCharacter()).toBe(true);
      expect([player.pos.x, player.pos.y, player.vel.x, player.vel.y]).toEqual([100, 100, 1, 2]);
      expect(player.fireCooldown).toBe(0);
      expect(player.element).toBe("Ice");
      expect(player.health).toBe(10);
    });

    it("keeps each member's health and aura with them", function () {
      player.takeDamage(3, null, { element: "Electric" });
      const hurt = player.health;
      expect(hurt).toBeLessThan(8);
      expect(player.aura.element).toBe("Electric");
      player.swapCharacter();
      expect(player.health).toBe(10);
      expect(player.aura.element).toBeNull();
      expect(player.party.member("pyra").health).toBe(hurt);
    });

    it("swaps by itself when the one out is downed, and dies when all are", function () {
      player.takeDamage(100);
      expect(player.active.id).toBe("frost");
      expect(player.isDead()).toBe(false);
      expect(player.lastDowned.id).toBe("pyra");
      player.invulnFrames = 0;
      player.takeDamage(100);
      player.invulnFrames = 0;
      player.takeDamage(100);
      expect(player.isDead()).toBe(true);
      expect(player.party.isWiped()).toBe(true);
    });

    it("swings Frost's sword as Physical damage, even a sword with an element", function () {
      useMember(player, "frost");
      const frozen = createWeapon("DefaultSword");
      frozen.element = "Ice";
      player.active.equip(frozen);
      player.partyBuffs.grantPhysical();
      const enemy = new Enemy(player.pos.x + 24, player.pos.y);
      const room = idle();
      const run = new Run({ start: room, rooms: [room] }, "Tall", DEFAULT_APPEARANCE);
      run.player = player;
      run.room.enemies.push(enemy);
      player.fire(new p5.Vector(1, 0));
      while (player.getSlashPhase() !== "active") {
        player.update();
      }
      run.resolveSlash();
      expect(player.slashBox.element).toBeNull();
      expect(enemy.statuses.has("Ice")).toBe(false);
      expect(player.getSlashDamage()).toBeCloseTo(3 * player.partyBuffs.getPhysicalMultiplier());
    });

    it("shoots in the caster's element whatever the staff, scaled by their attack", function () {
      player.active.equip(createWeapon("Freezer"));
      const shot = shootTap(player, new p5.Vector(1, 0));
      expect(shot.element).toBe("Fire");
      expect(shot.damage).toBeCloseTo(2 * STAFF_POWER * 1.1);
    });

    it("attacks the way it faces with the melee key and a staff", function () {
      expect(player.fire(new p5.Vector(0, 0), true)).not.toBeNull();
      expect(player.isSlashing()).toBe(false);
    });

    it("never gives Frost a shot", function () {
      useMember(player, "frost");
      expect(player.fire(new p5.Vector(1, 0))).toBeNull();
      expect(player.isSlashing()).toBe(true);
    });
  });

  it("builds Ancestral Echo for the one out only, with the whole set on", function () {
    for (const slot of ARTIFACT_SLOTS) {
      party.active().equip(relic(slot));
    }
    party.addEchoStack();
    expect(party.active().getDamageMultiplier()).toBeGreaterThan(1);
    party.swap();
    party.addEchoStack();
    expect(party.active().getDamageMultiplier()).toBe(1);
  });
});
