// The Chaos Spire: the gate, stars and the clock, rewards paid once, waves and saving.

describe("Chaos Spire", function () {
  function makeRun(cleared = true) {
    const run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), createOverworlds(320, 160));
    run.storyProgress.mainRunCleared = cleared;
    return run;
  }

  const still = () => ({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) });

  // Plays frames with every enemy killed as it appears, until the chamber has its result.
  function beatChamber(run) {
    const attempt = run.spire;
    for (let frame = 0; frame < 2000 && !attempt.result; frame++) {
      run.room.enemies.forEach((enemy) => enemy.kill());
      run.update(still());
    }
    return attempt.result;
  }

  function sitOut(run, frames) {
    for (let frame = 0; frame < frames; frame++) {
      run.update(still());
    }
  }

  it("stays sealed until the main run is cleared", function () {
    const run = makeRun(false);
    expect(run.enterSpire(1)).toBe(false);
    expect(run.spire).toBeNull();
    run.storyProgress.mainRunCleared = true;
    expect(run.enterSpire(1)).toBe(true);
    expect(run.room.waves.total).toBe(3);
    expect(run.enterSpire(2)).toBe(false); // already inside
  });

  it("has its way in only in the first overworld, reached by standing on it", function () {
    const run = makeRun();
    expect(run.overworlds.map((area) => area.spires.length)).toEqual([1, 0, 0]);
    expect(run.overworld.isPlayerNearSpire(run.player)).toBe(false);
    run.placePlayer(run.overworld.getEntranceLanding(run.overworld.spires[0]));
    expect(run.overworld.isPlayerNearSpire(run.player)).toBe(true);
  });

  it("has three floors of three chambers of three growing waves, tougher each floor", function () {
    expect(SPIRE_FLOORS.length).toBe(3);
    let scale = 1;
    for (const floor of SPIRE_FLOORS) {
      expect(floor.healthScale).toBeGreaterThan(scale);
      scale = floor.healthScale;
      expect(floor.chambers.length).toBe(SPIRE_CHAMBERS);
      for (const waves of floor.chambers) {
        expect(waves.length).toBe(3);
        expect(waves[2].length).toBeGreaterThanOrEqual(waves[0].length);
        for (const name of waves.flat()) {
          expect(ENEMY_TYPES[name]).toBeDefined();
          expect(ENEMY_TYPES[name].boss).toBeFalsy();
        }
      }
    }
    const run = makeRun();
    run.enterSpire(3);
    sitOut(run, WAVE_PAUSE_FRAMES + 1);
    const enemy = run.room.enemies[0];
    expect(enemy.health).toBe(Math.round(2.5 * ENEMY_TYPES[enemy.typeName].maxHealth));
  });

  it("gives stars by the time left", function () {
    const total = 100 * 60;
    expect(spireStarsForTime(total, total)).toBe(3);
    expect(spireStarsForTime(total * 0.6, total)).toBe(3);
    expect(spireStarsForTime(total * 0.6 - 1, total)).toBe(2);
    expect(spireStarsForTime(total * 0.3, total)).toBe(2);
    expect(spireStarsForTime(total * 0.3 - 1, total)).toBe(1);
    expect(spireStarsForTime(1, total)).toBe(1);
    expect(spireStarsForTime(0, total)).toBe(0);
  });

  it("gives each floor its own clock", function () {
    expect([1, 2, 3].map(getSpireFrames)).toEqual([5400, 6600, 7800]);
    const run = makeRun();
    run.enterSpire(3);
    expect(run.spire.timeLeft).toBe(7800);
  });

  it("keeps only the best total, and hands out each tier once", function () {
    const progress = { spire: {} };
    expect(recordSpireStars(progress, 1, 2)).toEqual([]);
    expect(recordSpireStars(progress, 1, 6).map((tier) => tier.stars)).toEqual([3, 6]);
    expect(recordSpireStars(progress, 1, 4)).toEqual([]);
    expect(progress.spire[1]).toBe(6);
    expect(recordSpireStars(progress, 1, 9).map((tier) => tier.stars)).toEqual([9]);
    expect(recordSpireStars(progress, 1, 9)).toEqual([]);
    expect(getSpireStars(progress, 2)).toBe(0);
  });

  it("goes through three chambers, pays, and returns to the entrance", function () {
    const run = makeRun();
    run.enterSpire(2);
    for (let chamber = 0; chamber < SPIRE_CHAMBERS; chamber++) {
      expect(run.spire.chamber).toBe(chamber);
      expect(beatChamber(run).stars).toBe(3);
      expect(run.spire.result.reward.gold).toBe(SPIRE_TIERS[chamber].gold * 2);
      sitOut(run, SPIRE_RESULT_FRAMES);
    }
    expect(run.spire).toBeNull();
    expect(run.inOverworld()).toBe(true);
    expect(run.autosavePending).toBe(true);
    expect(run.storyProgress.spire[2]).toBe(9);
    expect(run.player.inventory.gold).toBe(1000);
    const relics = run.player.inventory.slots
      .map((slot) => slot.inspect()).filter((held) => held && held.item instanceof ArtifactItem);
    expect(relics.length).toBe(4);

    run.enterSpire(2); // again: the stars are kept and nothing more is paid
    expect(beatChamber(run).reward).toEqual({ relics: 0, gold: 0 });
    expect(run.player.inventory.gold).toBe(1000);
    expect(run.storyProgress.spire[2]).toBe(9);
  });

  it("pays gold for a relic the bag cannot hold", function () {
    const run = makeRun();
    spyOn(run.player.inventory, "canAdd").and.callFake((item) => item instanceof Gold);
    expect(paySpireRewards(run, 1, [SPIRE_TIERS[2]])).toEqual(
      { relics: 0, gold: SPIRE_TIERS[2].gold + 2 * SPIRE_RELIC_GOLD });
  });

  it("ends the climb when time runs out, with nothing lost, and can be tried again", function () {
    const run = makeRun();
    run.enterSpire(1);
    beatChamber(run);
    sitOut(run, SPIRE_RESULT_FRAMES);
    run.spire.timeLeft = 1;
    run.update(still());
    expect(run.spire.result.stars).toBe(0);
    sitOut(run, SPIRE_RESULT_FRAMES);
    expect(run.inOverworld()).toBe(true);
    expect(run.spire).toBeNull();
    expect(run.storyProgress.spire[1]).toBe(3);
    expect(run.enterSpire(1)).toBe(true);
    expect(run.spire.timeLeft).toBe(getSpireFrames(run.spire.floor));
  });

  it("sends a wiped party back to the entrance", function () {
    const run = makeRun();
    run.enterSpire(1);
    spyOn(run.player, "isDead").and.returnValue(true);
    expect(run.respawnAtWaypoint()).toBe(true);
    expect(run.spire).toBeNull();
    expect(run.inOverworld()).toBe(true);
    expect(run.overworld.isPlayerNearSpire(run.player)).toBe(true);
  });

  it("is left by walking out of the chamber", function () {
    const run = makeRun();
    run.enterSpire(1);
    run.leaveDungeon();
    expect(run.spire).toBeNull();
  });

  it("keeps its stars through a save", function () {
    const run = makeRun();
    run.enterSpire(1);
    beatChamber(run);
    run.leaveDungeon();
    const data = JSON.parse(JSON.stringify(runToSave(run)));
    const loaded = runFromSave(data, createOverworlds(320, 160));
    expect(loaded.storyProgress.spire).toEqual({ 1: 3 });
  });

  it("can be opened from the debug menu's Unlock all", function () {
    const run = makeRun(false);
    const entry = buildDebugCategories().flatMap((c) => c.entries)
      .find((e) => e.label === "Unlock all");
    entry.run({ run });
    expect(run.enterSpire(1)).toBe(true);
  });
});
