// Sprint 7, end to end: one run played from a guest start through all four mages, every reaction,
// a dungeon boss, a save and load, the Archmage, the Chaos Spire and the Skull Domain. The other
// specs check each part alone; this one checks that the parts hold together in the order a player
// meets them.

describe("Sprint 7 end to end", function () {
  const SCREEN_X = 320;
  const SCREEN_Y = 160;
  const idle = () => ({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) });

  // A stand in for localStorage, so the spec never touches the real one.
  function makeStorage() {
    const data = {};
    return {
      data,
      getItem: (key) => (Object.hasOwn(data, key) ? data[key] : null),
      setItem: (key, value) => {
        data[key] = value;
      },
      removeItem: (key) => {
        delete data[key];
      }
    };
  }

  function makeFinal() {
    const finalRoom = new FinalRoom(SCREEN_X, SCREEN_Y);
    finalRoom.tileTint = DUNGEON_DEFINITIONS[DUNGEON_DEFINITIONS.length - 1].tileTint;
    return finalRoom;
  }

  function makeDungeon(entrance, fromOverworld, seed) {
    const dungeon = generateDungeonFor(fromOverworld.index, {
      screenX: SCREEN_X, screenY: SCREEN_Y, seed
    });
    dungeon.start.items = [];
    return dungeon;
  }

  // The way the game starts a run: a guest, in the first overworld, nothing saved.
  function startGuestRun() {
    return new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(),
      createOverworlds(SCREEN_X, SCREEN_Y), makeDungeon, makeFinal());
  }

  // An enemy that stays put, with health to spare and no weakness, resistance or armor.
  function dummy(x, y) {
    const enemy = new Enemy(x, y);
    enemy.type = { ...enemy.type, weakTo: [], resists: [], damageResist: 0, contactDamage: 0 };
    enemy.health = enemy.maxHealth = 400;
    enemy.speed = 0;
    enemy.update = () => {};
    return enemy;
  }

  function step(run, input = {}, frames = 1) {
    for (let i = 0; i < frames; i++) {
      run.update({ ...idle(), ...input });
    }
  }

  function takeTeamAndLead(run, ids, leader) {
    const party = run.player.party;
    expect(party.setTeam(ids)).toBe(true);
    party.swapCooldown = 0;
    party.swapTo(party.members.findIndex((member) => member.id === leader));
    expect(party.active().id).toBe(leader);
  }

  it("plays a guest run from the first meadow to the Spire and the Skull Domain", function () {
    const storage = makeStorage();
    const run = startGuestRun();

    // 1. A guest starts in the first overworld, with Pyra, Frost and Volt and Marin on the bench.
    expect(run.inOverworld()).toBe(true);
    expect(run.player.party.members.map((member) => member.id)).toEqual(["pyra", "frost", "volt"]);
    expect(run.player.party.bench().map((member) => member.id)).toEqual(["marin"]);

    // 2. All four play, each from a team picked in the overworld: skill and burst, own element.
    const seen = new Set();
    for (const team of [["pyra", "frost", "volt"], ["marin", "frost", "volt"]]) {
      for (const leader of team) {
        takeTeamAndLead(run, team, leader);
        const member = run.player.party.active();
        run.room.enemies = [];
        run.abilityAreas = [];
        run.player.facing = "right";
        const center = run.player.getCenter();
        const target = dummy(center.x + 30, center.y - 12);
        run.room.enemies.push(target);
        member.skillCooldown = 0;
        step(run, { skill: true });
        step(run, {}, 30);
        expect(target.health).withContext(member.name + "'s skill").toBeLessThan(400);
        expect(target.statuses.aura.element).toBe(member.element);
        member.energy = member.maxEnergy;
        const before = target.health;
        step(run, { burst: true });
        step(run, {}, 45);
        // the burst's own hits give a little back, so the bar is spent, not necessarily empty
        expect(member.energy).withContext(member.name + "'s burst").toBeLessThan(member.maxEnergy);
        expect(target.health).toBeLessThan(before);
        seen.add(member.id);
      }
    }
    expect([...seen].sort()).toEqual(["frost", "marin", "pyra", "volt"]);
    run.room.enemies = [];
    run.abilityAreas = [];
    takeTeamAndLead(run, ["pyra", "frost", "marin"], "pyra");

    // 3. Every pair of elements reacts, in both orders, and each reaction has its label.
    for (const first of ELEMENTS) {
      for (const second of ELEMENTS) {
        if (first === second) {
          continue;
        }
        if (!AURA_ELEMENTS.includes(first)) {
          continue; // Wind and Earth leave no aura, so nothing reacts with them second
        }
        const result = ElementalSystem.react(first, second);
        expect(result.reaction).withContext(first + " then " + second).not.toBeNull();
        expect(REACTION_LABELS[result.reaction]).toBeDefined();
      }
    }

    // 4. The dodge on Shift: a short invulnerable dash, open in at least one direction from here.
    let moved = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const from = run.player.pos.copy();
      run.player.dodgeCooldown = 0;
      expect(run.player.dodge(new p5.Vector(dx, dy))).toBe(true);
      expect(run.player.isDodging()).toBe(true);
      step(run, {}, 10);
      expect(run.player.isDashing()).toBe(false);
      moved += Math.abs(run.player.pos.x - from.x) + Math.abs(run.player.pos.y - from.y);
    }
    expect(moved).toBeGreaterThan(0);

    // 5. The first dungeon: walk in, beat the boss, and the kill is recorded and queued to save.
    const entrance = run.overworld.entrances[0];
    expect(run.enterDungeon(entrance)).toBe(true);
    const bossRoom = run.dungeon.rooms.find((room) => room.role === "boss");
    expect(bossRoom).toBeDefined();
    run.enterRoom(bossRoom);
    run.placePlayer(bossRoom.getPlayerSpawn());
    run.player.party.restore();
    expect(bossRoom.enemies.some((enemy) => enemy.type.boss)).toBe(true);
    run.autosavePending = false;
    for (const enemy of bossRoom.enemies) {
      enemy.kill();
    }
    step(run, {}, 5);
    expect(run.storyProgress.bossesBeaten).toContain(0);
    expect(run.autosavePending).toBe(true);

    // 6. Saved as a guest, in the dungeon: loading brings back the team, Marin and the kill.
    expect(saveGame(storage, run)).toBe(true);
    const data = loadSave(storage);
    expect(data).not.toBeNull();
    const loaded = runFromSave(data, createOverworlds(SCREEN_X, SCREEN_Y), makeDungeon, makeFinal());
    expect(loaded).not.toBeNull();
    expect(loaded.player.party.members.map((member) => member.id)).toEqual(["pyra", "frost", "marin"]);
    expect(loaded.storyProgress.bossesBeaten).toContain(0);

    // 7. Out of the dungeon, into the final room, where the Archmage dies and the run is cleared.
    run.leaveDungeon();
    expect(run.inOverworld()).toBe(true);
    const finalRoom = run.finalRoom;
    run.enterRoom(finalRoom);
    run.placePlayer(finalRoom.getEntryPoint());
    const archmage = finalRoom.enemies.find((enemy) => enemy.typeName === "Archmage");
    expect(archmage).toBeDefined();
    archmage.kill();
    step(run, {}, 5);
    expect(run.storyProgress.mainRunCleared).toBe(true);
    expect(run.completionPending).toBe(true);
    expect(finalRoom.bossDefeated).toBe(true);

    // 8. With the Archmage dead the Chaos Spire opens: a chamber is cleared and given a result.
    run.enterRoom(run.overworld);
    run.placePlayer(run.overworld.getPlayerSpawn());
    run.dungeon = null;
    expect(run.inOverworld()).toBe(true);
    expect(run.enterSpire(1)).toBe(true);
    const attempt = run.spire;
    for (let frame = 0; frame < 3000 && !attempt.result; frame++) {
      run.room.enemies.forEach((enemy) => enemy.kill());
      run.update(idle());
    }
    expect(attempt.result).toBeTruthy();

    // 9. And the Skull Domain: built new, with its waves waiting.
    run.spire = null;
    run.dungeon = null;
    run.enterRoom(run.overworld);
    run.placePlayer(run.overworld.getPlayerSpawn());
    expect(run.enterDomain(run.overworld.domains[0])).toBe(true);
    expect(run.dungeon).not.toBeNull();
    expect(run.room.waves).toBeDefined();
  });
});
