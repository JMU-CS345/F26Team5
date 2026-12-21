describe("Wish screen", function () {
  let run;
  let closed;
  let screen;

  beforeEach(function () {
    run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), createOverworlds(320, 160));
    closed = 0;
    screen = new WishScreen(run, createRng(42), () => closed++);
  });

  it("greys out wishes that cost more than the shards in hand", function () {
    expect(screen.menu.items[0].disabled).toBe(true);
    expect(screen.menu.items[1].disabled).toBe(true);
    expect(screen.menu.getSelected().label).toBe("Drop rates");
    run.gacha.shards = 160;
    expect(screen.menu.items[0].disabled).toBe(false);
    expect(screen.menu.items[1].disabled).toBe(true);
    run.gacha.shards = 1600;
    expect(screen.menu.items[1].disabled).toBe(false);
  });

  it("will not pull with too few shards", function () {
    expect(screen.pull(1)).toBeNull();
    expect(screen.message).toContain("Not enough");
    expect(screen.animating).toBe(false);
    expect(screen.pull(10)).toBeNull();
  });

  it("pulls, charges the cost, delivers prizes and runs the animation by frames only", function () {
    run.gacha.shards = 1600;
    const gold = run.player.inventory.gold;
    const results = screen.pull(10);
    expect(results.length).toBe(10);
    expect(run.gacha.totalPulls).toBe(10);
    expect(screen.animating).toBe(true);
    expect(run.autosavePending).toBe(true);
    const golds = results.filter((r) => r.kind === "gold").length * WISH_GOLD_PRIZE;
    expect(run.player.inventory.gold).toBeGreaterThanOrEqual(gold + golds);
    for (let i = 0; i < WISH_ANIM_FRAMES - 1; i++) {
      expect(screen.tick()).toBe(true);
    }
    expect(screen.tick()).toBe(false);
    expect(screen.animating).toBe(false);
    expect(screen.resultLines().length).toBe(10);
    expect(screen.bestStars()).toBeGreaterThanOrEqual(4);
  });

  it("can skip the animation", function () {
    run.gacha.shards = 160;
    screen.pull(1);
    expect(screen.animating).toBe(true);
    screen.skipAnimation();
    expect(screen.animating).toBe(false);
  });

  it("makes the same wishes from the same seed", function () {
    const names = (seed) => {
      const r = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), createOverworlds(320, 160));
      r.gacha.shards = 1600;
      return new WishScreen(r, createRng(seed), () => {}).pull(10).map((x) => x.name);
    };
    expect(names(5)).toEqual(names(5));
  });

  it("shows the pity counter and every rate openly", function () {
    run.gacha.pity = 12;
    const info = screen.infoLines().join("\n");
    expect(info).toContain("12 / 80");
    expect(info).toContain("68"); // wishes left to the guarantee
    const rates = screen.rateLines().join("\n");
    expect(rates).toContain("0.60%");
    expect(rates).toContain("5.1%");
    expect(rates).toContain("94.3%");
    expect(rates).toContain("66");
    expect(rates).toContain("80");
    expect(rates).toContain("cannot be bought");
  });

  it("moves between the main, rates and history views, Esc going back a step", function () {
    screen.menu.selected = 2; // Drop rates
    screen.menu.confirm();
    expect(screen.view).toBe("rates");
    screen.menu.back();
    expect(screen.view).toBe("main");
    screen.menu.selected = 3;
    screen.menu.confirm();
    expect(screen.view).toBe("history");
    expect(screen.historyLines()).toEqual(["No wishes yet."]);
    screen.menu.confirm();
    expect(screen.view).toBe("main");
    screen.menu.back();
    expect(closed).toBe(1);
  });

  it("lists the newest wishes first, at most a dozen", function () {
    run.gacha.shards = 160 * 20;
    for (let i = 0; i < 15; i++) {
      screen.pull(1);
    }
    const lines = screen.historyLines();
    expect(lines.length).toBe(WISH_HISTORY_SHOWN);
    expect(lines[0]).toContain("#15");
  });
});

describe("World map screen", function () {
  let run;
  let closed;
  let screen;

  beforeEach(function () {
    run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), createOverworlds(320, 160));
    closed = [];
    screen = new WorldMapScreen(run, (travelled) => closed.push(travelled));
  });

  it("shows nothing explored at the start but the player and the area walked", function () {
    let view = screen.view;
    expect(view.percent).toBe(0);
    expect(view.landmarks).toEqual([]);
    expect(view.player).not.toBeNull();
    run.trackExploration();
    view = screen.view;
    expect(view.percent).toBeGreaterThan(0);
    expect(view.revealed.length).toBeGreaterThan(0);
  });

  it("shows a tower's neighbourhood and its landmarks once climbed, but chests only once opened", function () {
    const tower = getLandmarks(0).find((l) => l.kind === "tower");
    const chest = getLandmarks(0).find((l) => l.kind === "chest");
    const spot = landmarkSpot(tower);
    run.placePlayer({ x: spot.x, y: spot.y });
    run.useNearbyLandmark();
    const view = screen.view;
    expect(view.landmarks.some((l) => l.id === tower.id && l.found)).toBe(true);
    expect(view.landmarks.some((l) => l.id === chest.id)).toBe(false);
    expect(view.found).toBe(1);
    expect(view.total).toBe(getLandmarks(0).length);
  });

  it("lists the waypoint and found shrines as fast travel rows, and travels", function () {
    const shrine = getLandmarks(0).find((l) => l.kind === "shrine");
    const spot = landmarkSpot(shrine);
    run.placePlayer({ x: spot.x, y: spot.y });
    run.useNearbyLandmark();
    run.fastTravelTo("waypoint-0");
    screen = new WorldMapScreen(run, (t) => closed.push(t));
    const labels = screen.menu.items.map((i) => i.label);
    expect(labels[0]).toBe("Region: First Meadow");
    expect(labels).toContain("Fast travel: First Meadow Waypoint");
    expect(labels).toContain("Fast travel: " + shrine.name);
    screen.menu.selected = labels.indexOf("Fast travel: " + shrine.name);
    screen.menu.confirm();
    expect(closed).toEqual([true]);
    expect(run.landmarkAtPlayer()).toBe(shrine);
  });

  it("steps through unlocked regions only", function () {
    screen.stepRegion(1);
    expect(screen.region).toBe(0);
    run.unlockRegion(1);
    screen.stepRegion(1);
    expect(screen.region).toBe(1);
    expect(screen.menu.items[0].label).toBe("Region: Autumn Hollow");
    expect(screen.view.player).toBeNull(); // the player is in the first region
    screen.stepRegion(-1);
    expect(screen.region).toBe(0);
  });

  it("greys out fast travel in a dungeon", function () {
    const fresh = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), createOverworlds(320, 160),
      (entrance, overworld, seed) => generateDungeonFor(overworld.index, { seed, screenX: 320, screenY: 160 }));
    fresh.enterDungeon(fresh.overworld.entrances[0]);
    const inDungeon = new WorldMapScreen(fresh, () => {});
    const travel = inDungeon.menu.items.find((i) => i.label.startsWith("Fast travel"));
    expect(travel.disabled).toBe(true);
  });
});

describe("Game states for the wish and map screens", function () {
  let game;
  beforeEach(function () {
    game = new Game();
    game.state = GAME_STATES.PLAYING;
  });

  it("opens only from the game menu and goes back to it", function () {
    expect(game.openWish()).toBe(false);
    expect(game.openWorldMap()).toBe(false);
    game.openMenu("system");
    expect(game.openWish()).toBe(true);
    expect(game.isWish()).toBe(true);
    expect(game.isRunOnHold()).toBe(true);
    expect(game.closeWish()).toBe(true);
    expect(game.isMenuOpen()).toBe(true);
    expect(game.closeWish()).toBe(false);
    expect(game.openWorldMap()).toBe(true);
    expect(game.closeWorldMap(false)).toBe(true);
    expect(game.isMenuOpen()).toBe(true);
  });

  it("returns to playing after a fast travel", function () {
    game.openMenu("system");
    game.openWorldMap();
    expect(game.closeWorldMap(true)).toBe(true);
    expect(game.isPlaying()).toBe(true);
    expect(game.isMenuOpen()).toBe(false);
  });

  it("adds Wish and World Map rows to the pause menu when given", function () {
    const labels = (actions) => buildPauseMenu(actions).items.map((i) => i.label);
    expect(labels({ resume() {} })).toEqual(["Resume", "Save Game", "Settings", "Quit to Title"]);
    expect(labels({ resume() {}, wish() {}, worldMap() {} }))
      .toEqual(["Resume", "Save Game", "Wish", "World Map", "Settings", "Quit to Title"]);
  });
});
