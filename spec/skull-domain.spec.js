// The Skull Domain: waves, the relic chest, coming and going, and levelling what it gives.

describe("WaveRunner", function () {
  // Calls update with nothing left alive until it hands out a wave or is done.
  function nextWave(runner) {
    for (let frame = 0; frame <= WAVE_PAUSE_FRAMES; frame++) {
      const wave = runner.update(0);
      if (wave !== null || runner.isDone()) {
        return wave;
      }
    }
    return null;
  }

  it("waits, then sends each wave once the last is gone", function () {
    const runner = new WaveRunner([["Jelly"], ["Bat", "Bat"]]);
    for (let frame = 0; frame < WAVE_PAUSE_FRAMES; frame++) {
      expect(runner.update(0)).toBeNull();
    }
    expect(runner.update(0)).toEqual(["Jelly"]);
    expect(runner.number).toBe(1);
    for (let frame = 0; frame < 3 * WAVE_PAUSE_FRAMES; frame++) {
      expect(runner.update(1)).toBeNull();
    }
    expect(nextWave(runner)).toEqual(["Bat", "Bat"]);
    expect(runner.isDone()).toBe(false);
    runner.update(2);
    expect(runner.isDone()).toBe(false);
    runner.update(0);
    expect(runner.isDone()).toBe(true);
    expect(runner.update(0)).toBeNull();
  });

  it("refuses an empty list of waves or an empty wave", function () {
    expect(() => new WaveRunner([])).toThrowError(TypeError);
    expect(() => new WaveRunner([[]])).toThrowError(TypeError);
  });

  it("spawns on the spots farthest from the player, fading in and toughened", function () {
    const room = new NormalRoom(0, 0, 640, 400);
    room.healthScale = 2;
    const spots = [{ col: 2, row: 2 }, { col: 37, row: 22 }];
    const [enemy] = spawnWave(room, ["Ghoul"], spots, { x: 0, y: 0 });
    expect(room.enemies).toEqual([enemy]);
    expect(enemy.getCenter().x).toBe(37.5 * TILE_SIZE);
    expect(enemy.isSpawning()).toBe(true);
    expect(enemy.health).toBe(2 * ENEMY_TYPES.Ghoul.maxHealth);
  });
});

describe("Skull Domain", function () {
  function makeRun() {
    return new Run(null, "Mage", undefined, createOverworlds(320, 160));
  }

  function enter(run) {
    expect(run.enterDomain(run.overworld.domains[0])).toBe(true);
    return run.dungeon;
  }

  function step(run) {
    return run.update({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) });
  }

  // Plays a room, killing whatever appears, until it is beaten. Returns the size of each wave.
  function clearRoom(run) {
    const sizes = [];
    let last = 0;
    for (let frame = 0; frame < 2000 && !run.room.cleared; frame++) {
      step(run);
      if (run.room.waves.number > last) {
        last = run.room.waves.number;
        sizes.push(run.room.enemies.length);
      }
      run.room.enemies.forEach((enemy) => enemy.kill());
    }
    return sizes;
  }

  function goTo(run, index) {
    const exit = run.room.exits.find((e) => e.toId === index);
    run.useExit(exit);
  }

  it("is entered by walking onto its entrance in the first overworld only", function () {
    const run = makeRun();
    expect(run.overworlds.map((o) => o.domains.length)).toEqual([1, 0, 0]);
    const tile = run.overworld.domains[0].tiles[0];
    run.placePlayer({ x: (tile.col + 0.5) * TILE_SIZE, y: (tile.row + 0.5) * TILE_SIZE });
    step(run);
    expect(run.dungeon.name).toBe("Skull Domain");
    expect(run.room).toBe(run.dungeon.rooms[0]);
  });

  it("is three rooms joined in a row, each with more waves or tougher than the last", function () {
    const domain = createSkullDomain(320, 160);
    expect(domain.rooms.length).toBe(3);
    expect(domain.rooms.map((r) => r.exits.map((e) => e.toId))).toEqual([[1], [0, 2], [1]]);
    const scales = domain.rooms.map((r) => r.healthScale);
    expect(scales[1]).toBeGreaterThan(scales[0]);
    expect(scales[2]).toBeGreaterThan(scales[1]);
    for (const room of domain.rooms) {
      const sizes = room.waves.waves.map((wave) => wave.length);
      expect(sizes).toEqual(sizes.slice().sort((a, b) => a - b));
    }
  });

  it("has floor under every spawn spot and the chest, for the biggest enemy there", function () {
    for (const room of createSkullDomain().rooms) {
      expect(room.rows).toBeLessThanOrEqual(SCREEN_ROWS);
      const spots = room.spots.concat(room.chestSpot || []);
      for (const { col, row } of spots) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            expect(room.getTile(col + dx, row + dy)).toBe(TILE.FLOOR);
          }
        }
      }
    }
  });

  it("keeps the doors shut until the last wave falls, then opens them", function () {
    const run = makeRun();
    enter(run);
    const room = run.room;
    const door = room.exits[0].tiles[0];
    expect(room.getTile(door.col, door.row)).toBe(TILE.DOOR_CLOSED);
    expect(clearRoom(run)).toEqual(SKULL_ROOMS[0].waves.map((wave) => wave.length));
    expect(room.getTile(door.col, door.row)).toBe(TILE.DOOR_OPEN);
    expect(run.stats.roomsCleared).toBe(1);
  });

  it("puts a relic chest in the last room once it is beaten", function () {
    const run = makeRun();
    enter(run);
    clearRoom(run);
    goTo(run, 1);
    clearRoom(run);
    goTo(run, 2);
    expect(run.room.chests.length).toBe(0);
    clearRoom(run);
    expect(run.room.chests.length).toBe(1);
    run.room.items = [];
    expect(run.room.chests[0].open(run, createRng(1))).toBe(true);
    expect(run.room.items.length).toBeGreaterThan(0);
    expect(run.room.items.every((d) => d.item instanceof ArtifactItem && !d.collectible)).toBe(true);
    expect(run.storyProgress.bossesBeaten).toEqual([]);
  });

  it("rolls one or two relics, never two underfoot at once", function () {
    const counts = new Set();
    const rng = createRng(3);
    for (let i = 0; i < 40; i++) {
      const run = { room: new NormalRoom(0, 0, 320, 320) };
      const chest = new RelicChest(100, 100);
      chest.open(run, rng);
      counts.add(run.room.items.length);
      const [first, second] = run.room.items;
      if (second) {
        expect(second.x - first.x).toBeGreaterThanOrEqual(2 * ITEM_DROP_SIZE);
      }
      expect(chest.open(run, rng)).toBe(false);
    }
    expect([...counts].sort()).toEqual([1, 2]);
  });

  it("is built new on every entry, any number of times", function () {
    const run = makeRun();
    const seen = new Set();
    for (let visit = 0; visit < 3; visit++) {
      const domain = enter(run);
      expect(run.room.cleared).toBe(false);
      expect(run.room.waves.number).toBe(0);
      clearRoom(run);
      seen.add(domain);
      expect(run.leaveDungeon()).toBe(true);
      expect(run.inOverworld()).toBe(true);
    }
    expect(seen.size).toBe(3);
  });

  it("stops sending waves once the party has fallen", function () {
    const run = makeRun();
    enter(run);
    for (const member of run.player.party.members) {
      member.health = 0;
    }
    for (let frame = 0; frame < 2 * WAVE_PAUSE_FRAMES; frame++) {
      step(run);
    }
    expect(run.room.enemies).toEqual([]);
  });
});

describe("Levelling a relic from the inventory", function () {
  let player;
  let inventory;
  let member;

  beforeEach(function () {
    player = new Player(0, 0);
    inventory = player.inventory;
    member = player.active;
  });

  function relic() {
    return new ArtifactItem(rollArtifact(createRng(4), "trowel"));
  }

  it("spends gold and replaces the relic where it lies in the bag", function () {
    const item = relic();
    inventory.add(createCatalogItem("RelicBrush"));
    inventory.add(item);
    inventory.add(new Gold(), 100);
    const levelled = inventory.levelArtifact(item, member, createRng(1));
    expect(levelled.artifact.level).toBe(1);
    expect(levelled.name).toContain("+1");
    expect(inventory.contents()[1].item).toBe(levelled);
    expect(inventory.gold).toBe(100 - ARTIFACT_LEVEL_COST[0]);
  });

  it("levels a worn relic in place, raising the wearer's stats", function () {
    const item = relic();
    member.equip(item);
    inventory.add(new Gold(), 100);
    const atk = member.stats.atk;
    const levelled = inventory.levelArtifact(item, member);
    expect(member.gear.trowel).toBe(levelled);
    expect(member.stats.atk).toBeGreaterThan(atk);
  });

  it("does nothing without the gold", function () {
    const item = relic();
    inventory.add(item);
    inventory.add(new Gold(), ARTIFACT_LEVEL_COST[0] - 1);
    expect(inventory.levelArtifact(item, member)).toBeNull();
    expect(inventory.contents()[0].item).toBe(item);
    expect(inventory.gold).toBe(ARTIFACT_LEVEL_COST[0] - 1);
  });

  it("is offered on the relic's menu, with the price, and on the U key", function () {
    const item = relic();
    inventory.add(item);
    const bag = inventoryUiLayout(inventory, member).bagSlots[0];
    const selection = inventorySelectionAt(inventory, member, bag.x + 2, bag.y + 2);
    const action = () => inventoryContextActions(inventory, player, selection, member)
      .find((a) => a.id === "level");
    expect(action().enabled).toBe(false);
    expect(action().label).toBe("Level up (" + ARTIFACT_LEVEL_COST[0] + " gold)");
    inventory.add(new Gold(), 100);
    const result = performInventoryContextAction(inventory, player, selection, "level", member);
    expect(result.success).toBe(true);
    expect(result.infoLines[0]).toContain("+1");
    expect(getInventoryKeyAction(85, new KeyBindings("classic"))).toEqual({ type: "level" });
  });
});
