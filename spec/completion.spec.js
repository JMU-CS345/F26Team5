// Specs for entering the victory portal and showing the completion screen.

describe("Completion screen", function () {
  function gameInRun() {
    const game = new Game();
    game.startNewRun();
    game.selectModel("Tall");
    game.selectClass("Fire");
    game.finishCustomization();
    return game;
  }

  it("is shown when a run is won", function () {
    const game = gameInRun();
    expect(game.completeRun()).toBe(true);
    expect(game.isComplete()).toBe(true);
    expect(game.isPlaying()).toBe(false);
  });

  it("can only be reached from a run being played", function () {
    const game = new Game();
    expect(game.completeRun()).toBe(false);
    expect(game.isTitle()).toBe(true);
    const paused = gameInRun();
    paused.pause();
    expect(paused.completeRun()).toBe(false);
    expect(paused.isPaused()).toBe(true);
  });

  it("is not shown after the player has died", function () {
    const game = gameInRun();
    game.playerDied();
    expect(game.completeRun()).toBe(false);
    expect(game.isDead()).toBe(true);
  });

  it("returns to the title (the main menu) when closed", function () {
    const game = gameInRun();
    game.completeRun();
    expect(game.closeCompletion()).toBe(true);
    expect(game.isTitle()).toBe(true);
  });

  it("clears the model and class for the next run but keeps the look", function () {
    const game = gameInRun();
    const look = { ...game.appearance };
    game.completeRun();
    game.closeCompletion();
    expect(game.selectedModel).toBeNull();
    expect(game.selectedClass).toBeNull();
    expect(game.appearance).toEqual(look);
  });

  it("cannot be closed from another screen", function () {
    expect(new Game().closeCompletion()).toBe(false);
    expect(gameInRun().closeCompletion()).toBe(false);
  });

  it("lets a new run start from the title afterwards", function () {
    const game = gameInRun();
    game.completeRun();
    game.closeCompletion();
    expect(game.startNewRun()).toBe(true);
    expect(game.isModelSelect()).toBe(true);
  });
});

describe("Winning the run", function () {
  const idle = { move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) };

  function finalRun() {
    const room = new FinalRoom(0, 0);
    const run = new Run({ start: room }, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance(),
      null, null, room);
    run.enterRoom(room);
    run.placePlayer(room.getEntryPoint());
    return { run, room };
  }

  function portalCenter(room) {
    const { x, y, w, h } = room.getVictoryPortalBounds();
    return { x: x + w / 2, y: y + h / 2 };
  }

  function waitForPortal(run, room) {
    room.enemies[0].health = 0;
    for (let i = 0; i < RUN_WIN_DELAY; i++) {
      run.update(idle);
    }
  }

  it("keeps the portal unavailable while the Archmage is alive", function () {
    const { run } = finalRun();
    for (let i = 0; i < RUN_WIN_DELAY + 5; i++) {
      run.update(idle);
    }
    expect(run.isVictoryPortalActive()).toBe(false);
    expect(run.hasWon()).toBe(false);
  });

  it("collects loot after the boss dies and shows completion when walking into the portal", function () {
    const { run, room } = finalRun();
    const game = new Game();
    game.startNewRun();
    game.selectModel("Tall");
    game.selectClass("Fire");
    game.finishCustomization();
    waitForPortal(run, room);
    expect(run.hasWon()).toBe(false);
    expect(game.isPlaying()).toBe(true);

    const { x, y, w, h } = room.getVictoryPortalBounds();
    const entry = { x: x + w / 2, y: y + h + run.player.width / 2 };
    run.placePlayer(entry);
    const goldBefore = run.player.inventory.gold;
    const drop = new ItemDrop(entry.x, entry.y, new Gold(), 5);
    room.items.push(drop);
    run.update(idle);
    expect(room.items).not.toContain(drop);
    expect(run.player.inventory.gold).toBeGreaterThanOrEqual(goldBefore + drop.quantity);
    expect(run.hasWon()).toBe(false); // touching the edge does not overlap the doorway

    const walkNorth = { ...idle, move: new p5.Vector(0, -1) };
    for (let i = 0; i < 10 && !run.hasWon(); i++) {
      run.update(walkNorth);
    }
    expect(run.hasWon()).toBe(true);
    expect(game.completeRun()).toBe(true);
    expect(game.isComplete()).toBe(true);
  });

  it("requires stepping out and back in if the player enters before activation", function () {
    const { run, room } = finalRun();
    room.enemies[0].health = 0;
    run.update(idle);
    run.placePlayer(portalCenter(room));
    run.update(idle);
    expect(run.hasWon()).toBe(false);
    for (let i = 0; i < RUN_WIN_DELAY; i++) {
      run.update(idle);
    }
    expect(run.isVictoryPortalActive()).toBe(true);
    expect(run.hasWon()).toBe(false);
    run.placePlayer(room.getEntryPoint());
    run.update(idle);
    run.placePlayer(portalCenter(room));
    run.update(idle);
    expect(run.hasWon()).toBe(true);
  });

  it("does not let a dead player activate the portal", function () {
    const { run, room } = finalRun();
    waitForPortal(run, room);
    run.player.health = 0;
    run.placePlayer(portalCenter(room));
    run.update(idle);
    expect(run.isVictoryPortalActive()).toBe(true);
    expect(run.hasWon()).toBe(false);
  });

  it("starts the next run with the portal unavailable and the run unwon", function () {
    const { run, room } = finalRun();
    waitForPortal(run, room);
    run.placePlayer(portalCenter(room));
    run.update(idle);
    expect(run.hasWon()).toBe(true);

    const next = finalRun();
    next.run.placePlayer(portalCenter(next.room));
    next.run.update(idle);
    expect(next.run.isVictoryPortalActive()).toBe(false);
    expect(next.run.hasWon()).toBe(false);
  });
});

describe("Completion screen intro", function () {
  const T = COMPLETION_TIMING;

  it("has its own colour, line and particles for each class", function () {
    const kinds = MAGE_CLASSES.map((c) => getCompletionTheme(c).particles);
    expect(kinds).toEqual(["embers", "snow", "runes"]);
    for (const mageClass of MAGE_CLASSES) {
      const theme = getCompletionTheme(mageClass);
      expect(theme.color.length).toBe(3);
      expect(theme.line).toContain(mageClass + " King");
    }
  });

  it("falls back to a default theme for an unknown class", function () {
    expect(getCompletionTheme(null)).toBe(COMPLETION_DEFAULT_THEME);
  });

  it("slams the title in from big to normal size", function () {
    expect(titleSlamScale(T.title)).toBeGreaterThan(3);
    expect(titleSlamScale(T.title + T.titleSlam)).toBe(1);
    expect(titleSlamScale(T.end)).toBe(1);
  });

  it("shakes the screen only after the title lands, then settles", function () {
    expect(completionShake(T.title)).toBe(0);
    expect(completionShake(T.title + T.titleSlam)).toBeGreaterThan(0);
    expect(completionShake(T.end)).toBe(0);
  });

  it("drops the crown from above and lands it in place", function () {
    expect(crownDropOffset(T.crown)).toBeLessThan(-300);
    expect(crownDropOffset(T.crown + T.crownDrop)).toBeCloseTo(0, 5);
  });

  it("types the class's line out letter by letter", function () {
    const line = getCompletionTheme("Fire").line;
    expect(typedLine(line, T.line)).toBe("");
    expect(typedLine(line, T.line + 10 * T.framesPerChar)).toBe(line.slice(0, 10));
    expect(typedLine(line, T.end)).toBe(line);
  });

  it("counts each stat up from zero, one after another", function () {
    expect(countUpValue(23, 0, T.stats)).toBe(0);
    expect(countUpValue(23, 0, T.stats + T.statCount)).toBe(23);
    expect(isStatShown(1, T.stats)).toBe(false);
    expect(isStatShown(1, T.stats + T.statGap)).toBe(true);
  });

  it("finishes every animation by the end of the intro", function () {
    for (let i = 0; i < 4; i++) {
      expect(countUpValue(99, i, T.end)).toBe(99);
    }
    expect(isCompletionIntroDone(T.end - 1)).toBe(false);
    expect(isCompletionIntroDone(T.end)).toBe(true);
  });
});
