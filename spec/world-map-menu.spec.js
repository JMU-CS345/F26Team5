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


describe("Game states for the world map", function () {
  let game;
  beforeEach(function () {
    game = new Game();
    game.state = GAME_STATES.PLAYING;
  });

  it("opens only from the game menu and goes back to it", function () {
    expect(game.openWorldMap()).toBe(false);
    game.openMenu("system");
    expect(game.openWorldMap()).toBe(true);
    expect(game.isWorldMap()).toBe(true);
    expect(game.isRunOnHold()).toBe(true);
    expect(game.closeWorldMap(false)).toBe(true);
    expect(game.isMenuOpen()).toBe(true);
    expect(game.closeWorldMap(false)).toBe(false);
  });

  it("returns to playing after a fast travel", function () {
    game.openMenu("system");
    game.openWorldMap();
    expect(game.closeWorldMap(true)).toBe(true);
    expect(game.isPlaying()).toBe(true);
    expect(game.isMenuOpen()).toBe(false);
  });

  it("adds a World Map row to the pause menu when given", function () {
    const labels = buildPauseMenu({ resume() {}, worldMap() {} }).items.map((i) => i.label);
    expect(labels).toEqual(["Resume", "Save Game", "World Map", "Settings", "Quit to Title"]);
  });
});
