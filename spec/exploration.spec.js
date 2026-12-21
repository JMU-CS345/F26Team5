describe("Exploration landmarks", function () {
  const parsed = OVERWORLD_TEMPLATES.map((t) => parseOverworldTemplate(t));

  it("has landmarks for every overworld, with unique ids and every kind", function () {
    expect(EXPLORATION_LANDMARKS.length).toBe(OVERWORLD_TEMPLATES.length);
    const ids = EXPLORATION_LANDMARKS.flat().map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    EXPLORATION_LANDMARKS.forEach((list, region) => {
      for (const kind of ["tower", "shrine", "chest"]) {
        expect(list.some((l) => l.kind === kind)).withContext(region + kind).toBe(true);
      }
    });
  });

  it("puts every landmark on open grass, clear of doors, entrances, NPCs and the start", function () {
    EXPLORATION_LANDMARKS.forEach((list, region) => {
      const template = parsed[region];
      const avoid = [];
      template.entrances.forEach((e) => avoid.push(...e.tiles));
      template.domains.forEach((e) => avoid.push(...e.tiles));
      template.spires.forEach((e) => avoid.push(...e.tiles));
      Object.values(template.houseDoors).forEach((tiles) => avoid.push(...tiles));
      template.npcs.forEach((n) => avoid.push({ col: n.col, row: n.row }));
      if (template.waypoint) avoid.push(template.waypoint);
      if (template.player) avoid.push(template.player);
      for (const l of list) {
        expect(template.grid[l.row][l.col]).withContext(l.id).toBe(TILE.FLOOR);
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            expect(template.grid[l.row + dr][l.col + dc]).withContext(l.id).toBe(TILE.FLOOR);
          }
        }
        for (const a of avoid) {
          expect(Math.hypot(a.col - l.col, a.row - l.row)).withContext(l.id).toBeGreaterThanOrEqual(5);
        }
        for (const other of list) {
          if (other !== l) {
            expect(Math.hypot(other.col - l.col, other.row - l.row)).toBeGreaterThanOrEqual(5);
          }
        }
      }
    });
  });

  describe("in a run", function () {
    let run;
    beforeEach(function () {
      run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), createOverworlds(320, 160));
    });

    const standAt = (landmark) => {
      const spot = landmarkSpot(landmark);
      run.placePlayer({ x: run.overworld.x + spot.x, y: run.overworld.y + spot.y });
    };

    it("finds a landmark only when standing next to it", function () {
      const tower = getLandmarks(0).find((l) => l.kind === "tower");
      expect(run.landmarkAtPlayer()).toBeNull();
      standAt(tower);
      expect(run.landmarkAtPlayer()).toBe(tower);
    });

    it("pays shards for a tower once, and reveals fog around it", function () {
      const tower = getLandmarks(0).find((l) => l.kind === "tower");
      standAt(tower);
      expect(isRevealed(run.exploration, 0, tower.col, tower.row, 100)).toBe(false);
      const first = run.useNearbyLandmark();
      expect(first.isNew).toBe(true);
      expect(first.shards).toBe(SHARD_REWARDS.tower);
      expect(run.gacha.shards).toBe(SHARD_REWARDS.tower);
      expect(isRevealed(run.exploration, 0, tower.col, tower.row, 100)).toBe(true);
      expect(isRevealed(run.exploration, 0, tower.col + 20, tower.row, 100)).toBe(true);
      expect(run.autosavePending).toBe(true);
      const again = run.useNearbyLandmark();
      expect(again.isNew).toBe(false);
      expect(again.shards).toBe(0);
      expect(run.gacha.shards).toBe(SHARD_REWARDS.tower);
    });

    it("pays the first-chest bonus once per region, and gold for each chest", function () {
      const chests = getLandmarks(0).filter((l) => l.kind === "chest");
      standAt(chests[0]);
      const gold = run.player.inventory.gold;
      const first = run.useNearbyLandmark();
      expect(first.shards).toBe(SHARD_REWARDS.chest + SHARD_REWARDS.firstChest);
      expect(first.bonuses.length).toBe(1);
      expect(run.player.inventory.gold).toBe(gold + CHEST_GOLD);
      expect(run.landmarkAtPlayer()).toBeNull(); // an opened chest is gone
      standAt(chests[1]);
      expect(run.useNearbyLandmark().shards).toBe(SHARD_REWARDS.chest);
    });

    it("pays a bonus once when every landmark of a region is found", function () {
      let total = 0;
      for (const l of getLandmarks(0)) {
        standAt(l);
        total += run.useNearbyLandmark().shards;
      }
      expect(run.exploration.completed).toEqual([0]);
      expect(run.gacha.shards).toBe(total);
      const base = getLandmarks(0).reduce((sum, l) => sum + SHARD_REWARDS[
        l.kind === "chest" ? "chest" : l.kind], 0);
      expect(total).toBe(base + SHARD_REWARDS.firstChest + SHARD_REWARDS.regionComplete);
    });

    it("reveals fog by walking, only when the player enters a new chunk", function () {
      expect(run.trackExploration()).toBe(true);
      expect(run.exploration.revealed[0].length).toBeGreaterThan(0);
      expect(run.trackExploration()).toBe(false);
    });

    it("pays for the first kill of a boss once, however often it is recorded", function () {
      run.recordBossBeaten(0);
      run.recordBossBeaten(0);
      run.recordBossBeaten(0);
      expect(run.gacha.shards).toBe(SHARD_REWARDS.boss);
      run.recordBossBeaten(1);
      expect(run.gacha.shards).toBe(SHARD_REWARDS.boss * 2);
    });

    it("fast travels between the waypoint and found shrines, and only those", function () {
      const shrine = getLandmarks(0).find((l) => l.kind === "shrine");
      expect(getFastTravelTargets(run).map((t) => t.id)).toEqual(["waypoint-0"]);
      expect(run.fastTravelTo(shrine.id)).toBe(false);
      standAt(shrine);
      run.useNearbyLandmark();
      expect(getFastTravelTargets(run).map((t) => t.id)).toEqual(["waypoint-0", shrine.id]);
      expect(run.fastTravelTo("waypoint-0")).toBe(true);
      const c = run.player.getCenter();
      expect(Math.hypot(c.x - run.overworld.getWaypointSpot().x, c.y - run.overworld.getWaypointSpot().y))
        .toBeLessThan(2);
      expect(run.fastTravelTo(shrine.id)).toBe(true);
      expect(run.landmarkAtPlayer()).toBe(shrine);
    });

    it("fast travels across regions only to unlocked ones", function () {
      const far = getLandmarks(1).find((l) => l.kind === "shrine");
      run.exploration.found.push(far.id);
      expect(getFastTravelTargets(run).some((t) => t.id === far.id)).toBe(false);
      run.unlockRegion(1);
      expect(getFastTravelTargets(run).some((t) => t.id === far.id)).toBe(true);
      expect(run.fastTravelTo(far.id)).toBe(true);
      expect(run.stage).toBe(1);
    });

    it("will not fast travel from a dungeon", function () {
      run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), createOverworlds(320, 160),
        (entrance, overworld, seed) => generateDungeonFor(overworld.index, { seed, screenX: 320, screenY: 160 }));
      expect(run.enterDungeon(run.overworld.entrances[0])).toBe(true);
      expect(run.inOverworld()).toBe(false);
      expect(run.fastTravelTo("waypoint-0")).toBe(false);
    });

    it("keeps Star Shards, wishes and discoveries through a save", function () {
      run.gacha.shards = 480;
      run.gacha.pity = 12;
      run.gacha.constellations = { pyra: 2 };
      const shrine = getLandmarks(0).find((l) => l.kind === "shrine");
      standAt(shrine);
      run.useNearbyLandmark();
      const data = JSON.parse(JSON.stringify(runToSave(run)));
      expect(data.version).toBe(SAVE_VERSION);
      expect(validateSave(data)).toBe(true);
      const loaded = runFromSave(data, createOverworlds(320, 160));
      expect(loaded.gacha.shards).toBe(run.gacha.shards);
      expect(loaded.gacha.pity).toBe(12);
      expect(loaded.gacha.constellations).toEqual({ pyra: 2 });
      expect(loaded.exploration.found).toEqual([shrine.id]);
      expect(loaded.exploration.revealed[0]).toEqual(run.exploration.revealed[0]);
      expect(loaded.gacha).not.toBe(run.gacha);
    });

    it("refuses saves with bad gacha or exploration values", function () {
      const good = () => JSON.parse(JSON.stringify(runToSave(run)));
      const mutations = [
        (d) => { d.gacha.shards = -5; }, (d) => { d.gacha.shards = 2.5; },
        (d) => { d.gacha.pity = 80; }, (d) => { d.gacha = null; }, (d) => { delete d.gacha; },
        (d) => { d.exploration.found = ["nope"]; },
        (d) => { d.exploration.found = ["r0-tower-1", "r0-tower-1"]; },
        (d) => { d.exploration.revealed = [[]]; },
        (d) => { d.exploration.revealed[0] = [99999]; },
        (d) => { d.exploration.completed = [7]; }, (d) => { delete d.exploration; }
      ];
      for (const mutate of mutations) {
        const data = good();
        mutate(data);
        expect(validateSave(data)).withContext(mutate.toString()).toBe(false);
      }
    });

    it("converts a version 7 save, paying shards for the bosses already beaten", function () {
      const v7 = JSON.parse(JSON.stringify(runToSave(run)));
      v7.version = 7;
      delete v7.gacha;
      delete v7.exploration;
      v7.storyProgress.bossesBeaten = [0, 1];
      const converted = migrateSave(v7);
      expect(converted.version).toBe(8);
      expect(converted.gacha.shards).toBe(SHARD_REWARDS.boss * 2);
      expect(converted.exploration.found).toEqual([]);
      expect(validateSave(converted)).toBe(true);
      expect(v7.gacha).toBeUndefined();
      expect(migrateSave({ version: 7 }).gacha.shards).toBe(0);
    });
  });

  it("lets a cutscene grantItem step pay shards", function () {
    const run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), createOverworlds(320, 160));
    grantCutsceneItem(run, { type: "grantItem", shards: 90 });
    expect(run.gacha.shards).toBe(90);
    expect(findCutsceneProblems({ id: "t-shards", steps: [{ type: "grantItem", shards: 50 }] })
      .filter((p) => /gold|item/.test(p))).toEqual([]);
    expect(findCutsceneProblems({ id: "t-none", steps: [{ type: "grantItem" }] }).length).toBeGreaterThan(0);
  });
});
