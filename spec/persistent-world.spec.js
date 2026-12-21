// The persistent world: wipes and respawning, region unlocks, waypoints, story progress and how
// all of it goes through a save.

describe("Persistent world", function () {
  let run;
  let worlds;
  let finalRoom;

  const idle = { move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) };
  const frame = () => run.update(idle);
  const bossRoomCleared = () => {
    run.enterDungeon(run.overworld.entrances[0]);
    run.enterRoom(run.dungeon.boss);
    for (const enemy of run.dungeon.boss.enemies) enemy.health = 0;
    frame();
  };
  const die = () => {
    loneMember(run.player).takeDamage(run.player.maxHealth + 100);
    for (let i = 0; i < DEATH_FRAMES; i++) run.player.update();
  };
  const memoryStorage = () => {
    const data = {};
    return { getItem: (key) => data[key] ?? null, setItem: (key, value) => { data[key] = value; } };
  };
  const saveAndLoad = () => {
    const storage = memoryStorage();
    expect(saveGame(storage, run)).toBe(true);
    return runFromSave(loadSave(storage), createOverworlds(320, 160));
  };

  beforeEach(function () {
    worlds = createOverworlds(320, 160);
    finalRoom = new FinalRoom(320, 160);
    run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), worlds,
      (entrance, overworld) => generateDungeonFor(overworld.index,
        { seed: 20 + overworld.index, screenX: 320, screenY: 160 }),
      finalRoom);
  });

  it("starts with only the first region, and nothing beaten", function () {
    expect(run.unlockedRegions).toEqual([0]);
    expect(run.waypoint).toBe(0);
    expect(run.storyProgress).toEqual({ bossesBeaten: [], mainRunCleared: false, spire: {}, flags: [], seenCutscenes: [] });
  });

  it("asks for an autosave on every change of room", function () {
    expect(run.autosavePending).toBe(true);
    run.autosavePending = false;
    run.enterDungeon(worlds[0].entrances[0]);
    expect(run.autosavePending).toBe(true);
    run.autosavePending = false;
    run.leaveDungeon();
    expect(run.autosavePending).toBe(true);
  });

  describe("waypoints", function () {
    it("has one in every overworld, on open ground the player can use it from", function () {
      for (const world of worlds) {
        const spot = world.getWaypointSpot();
        expect(world.template.waypoint).not.toBeNull();
        expect(world.isWallAt(spot.x, spot.y)).toBe(false);
        run.placePlayer(spot);
        expect(world.isPlayerNearWaypoint(run.player)).toBe(true);
        run.placePlayer({ x: spot.x + 4 * TILE_SIZE, y: spot.y });
        expect(world.isPlayerNearWaypoint(run.player)).toBe(false);
      }
    });

    it("will not travel to a locked region", function () {
      expect(run.travelTo(1)).toBe(false);
      expect(run.stage).toBe(0);
    });

    it("travels both ways between unlocked regions", function () {
      run.recordBossBeaten(0);
      expect(run.travelTo(1)).toBe(true);
      expect(run.room).toBe(worlds[1]);
      expect(run.stage).toBe(1);
      expect(run.waypoint).toBe(1);
      expect(run.player.getCenter().x).toBe(worlds[1].getWaypointSpot().x);
      expect(run.travelTo(0)).toBe(true);
      expect(run.room).toBe(worlds[0]);
      expect(run.unlockedRegions).toEqual([0, 1]);
    });

    it("cannot be used from inside a dungeon", function () {
      run.recordBossBeaten(0);
      run.enterDungeon(worlds[0].entrances[0]);
      expect(run.travelTo(1)).toBe(false);
    });

    it("lists the regions, greying out locked ones and where the player is", function () {
      run.recordBossBeaten(0);
      const picked = [];
      const menu = buildTravelMenu(run.getRegions(), (region) => picked.push(region), () => {});
      expect(menu.items.map((item) => item.label)).toEqual(
        ["First Meadow (you are here)", "Autumn Hollow", "Ashen Peak (locked)", "Stay"]);
      expect(menu.items.map((item) => !!item.disabled)).toEqual([true, false, true, false]);
      menu.confirm();
      expect(picked).toEqual([1]);
    });
  });

  describe("region unlocks", function () {
    it("opens the next region when a stage boss dies, keeping the old one", function () {
      bossRoomCleared();
      expect(run.storyProgress.bossesBeaten).toEqual([0]);
      expect(run.unlockedRegions).toEqual([0, 1]);
      run.leaveDungeon();
      expect(run.travelTo(1)).toBe(true);
    });

    it("counts a boss once", function () {
      run.recordBossBeaten(0);
      run.recordBossBeaten(0);
      expect(run.storyProgress.bossesBeaten).toEqual([0]);
    });

    it("never unlocks past the last region", function () {
      run.recordBossBeaten(2);
      expect(run.unlockedRegions).toEqual([0]);
    });
  });

  describe("a wipe", function () {
    it("is only over once the death animation has played", function () {
      loneMember(run.player).takeDamage(999);
      expect(run.isWiped()).toBe(false);
      for (let i = 0; i < DEATH_FRAMES; i++) run.player.update();
      expect(run.isWiped()).toBe(true);
    });

    it("puts the player on the last waypoint at full health with nothing lost", function () {
      run.recordBossBeaten(0);
      run.travelTo(1);
      run.enterDungeon(worlds[1].entrances[0]);
      run.player.inventory.add(new Gold(), 77);
      run.player.inventory.add(createCatalogItem("HealthPotion"));
      const inventory = run.player.inventory;
      die();
      expect(run.respawnAtWaypoint()).toBe(true);
      expect(run.room).toBe(worlds[1]);
      expect(run.dungeon).toBeNull();
      expect(run.player.isDead()).toBe(false);
      expect(run.player.showDeathScreen()).toBe(false);
      expect(run.player.health).toBe(run.player.maxHealth);
      expect(run.player.getCenter().y).toBe(worlds[1].getWaypointSpot().y);
      expect(run.player.inventory).toBe(inventory);
      expect(inventory.gold).toBe(77);
      expect(inventory.quantityOf("health-potion")).toBe(1);
      expect(run.unlockedRegions).toEqual([0, 1]);
    });

    it("does nothing to a living player", function () {
      expect(run.respawnAtWaypoint()).toBe(false);
    });

    it("starts the final fight over", function () {
      run.enterRoom(finalRoom);
      finalRoom.enemies[0].health = 1;
      die();
      run.respawnAtWaypoint();
      expect(finalRoom.enemies).toEqual([]);
      run.enterRoom(finalRoom);
      expect(finalRoom.enemies[0].health).toBe(finalRoom.enemies[0].maxHealth);
    });
  });

  describe("beating the Archmage", function () {
    const beat = () => {
      run.enterRoom(finalRoom);
      run.placePlayer(finalRoom.getEntryPoint());
      finalRoom.enemies[0].health = 0;
      frame();
    };

    it("clears the main run and owes one completion screen", function () {
      beat();
      expect(run.storyProgress.mainRunCleared).toBe(true);
      expect(run.completionPending).toBe(true);
      run.finishMainRun();
      expect(run.completionPending).toBe(false);
      expect(run.room).toBe(worlds[0]);
      expect(run.hasWon()).toBe(false);
      beat();
      expect(run.completionPending).toBe(false);
    });
  });

  describe("saving", function () {
    it("keeps the story progress, unlocked regions and waypoint", function () {
      run.recordBossBeaten(0);
      run.recordBossBeaten(1);
      run.travelTo(2);
      run.storyProgress.mainRunCleared = true;
      run.storyProgress.spire = { floor1: 3 };
      const loaded = saveAndLoad();
      expect(loaded.stage).toBe(2);
      expect(loaded.waypoint).toBe(2);
      expect(loaded.unlockedRegions).toEqual([0, 1, 2]);
      expect(loaded.storyProgress).toEqual(
        { bossesBeaten: [0, 1], mainRunCleared: true, spire: { floor1: 3 }, flags: [], seenCutscenes: [] });
      expect(loaded.autosavePending).toBe(false);
    });

    it("keeps the waypoint through a save made in a house", function () {
      run.enterHouse(worlds[0].houses[0]);
      const loaded = saveAndLoad();
      expect(loaded.inHouse()).toBe(true);
      expect(loaded.waypoint).toBe(0);
    });

    it("will not load a save whose world does not add up", function () {
      const breaks = [
        (d) => { delete d.storyProgress; },
        (d) => { d.storyProgress.bossesBeaten = [9]; },
        (d) => { d.storyProgress.mainRunCleared = "yes"; },
        (d) => { d.storyProgress.spire = []; },
        (d) => { delete d.storyProgress.flags; },
        (d) => { d.storyProgress.flags = ["a", "a"]; },
        (d) => { d.storyProgress.flags = ["bad flag"]; },
        (d) => { d.storyProgress.flags = "met"; },
        (d) => { d.unlockedRegions = []; },
        (d) => { d.unlockedRegions = null; },
        (d) => { d.waypoint = 2; }
      ];
      for (const breakIt of breaks) {
        const data = runToSave(run);
        data.storyProgress = JSON.parse(JSON.stringify(data.storyProgress));
        breakIt(data);
        expect(validateSave(data)).withContext(breakIt.toString()).toBe(false);
      }
    });
  });
});
