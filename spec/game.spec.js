// Game state, game flow and runs.
// Shared helpers live in helpers.js.

// ===== from game.spec.js =====
describe("Game state", function () {
  let game;

  // A game that has already picked a model, so it is in the character creator.
  function gameAtCreator() {
    const g = newGameAtModel();
    g.selectModel("Tall");
    return g;
  }

  beforeEach(function () {
    game = gameAtCreator();
  });

  it("goes from the model screen straight to customization", function () {
    expect(game.state).toBe(GAME_STATES.CUSTOMIZE);
    expect(game.isCustomizing()).toBe(true);
  });

  it("starts the run once customization is finished", function () {
    expect(game.finishCustomization()).toBe(true);
    expect(game.isPlaying()).toBe(true);
  });

  it("opens and closes the inventory menu only during a run", function () {
    expect(game.openInventory()).toBe(false);
    game.finishCustomization();

    expect(game.openInventory()).toBe(true);
    expect(game.isInventory()).toBe(true);
    expect(game.isPlaying()).toBe(false);
    expect(game.closeInventory()).toBe(true);
    expect(game.isPlaying()).toBe(true);
  });

  it("toggles between playing and the paused inventory state", function () {
    game.finishCustomization();
    expect(game.toggleInventory()).toBe(true);
    expect(game.state).toBe(GAME_STATES.INVENTORY);
    expect(game.toggleInventory()).toBe(true);
    expect(game.state).toBe(GAME_STATES.PLAYING);
  });

  it("moves to dead when the player dies during a run", function () {
    game.finishCustomization();
    expect(game.playerDied()).toBe(true);
    expect(game.isDead()).toBe(true);
  });

  it("cannot die from the creator", function () {
    expect(game.playerDied()).toBe(false);
    expect(game.isCustomizing()).toBe(true);
  });

  it("fades for a moment after dying, then carries on with the same model", function () {
    game.finishCustomization();
    expect(game.updateDefeat()).toBe(false);
    game.playerDied();
    let respawns = 0;
    for (let frame = 0; frame < DEFEAT_FADE_FRAMES - 1; frame++) {
      if (game.updateDefeat()) respawns++;
      expect(game.isDead()).toBe(true);
    }
    expect(respawns).toBe(1);
    game.updateDefeat();
    expect(game.isPlaying()).toBe(true);
  });

  it("is darkest halfway through the fade, when the player respawns", function () {
    game.finishCustomization();
    game.playerDied();
    expect(game.getDefeatDarkness()).toBe(0);
    while (!game.updateDefeat()) {
      // on to the respawn frame
    }
    expect(game.getDefeatDarkness()).toBe(1);
  });

  it("opens and closes waypoint travel only during play", function () {
    expect(game.openTravel()).toBe(false);
    game.finishCustomization();
    expect(game.closeTravel()).toBe(false);
    expect(game.openTravel()).toBe(true);
    expect(game.isTravel()).toBe(true);
    expect(game.pause()).toBe(false);
    expect(game.closeTravel()).toBe(true);
    expect(game.isPlaying()).toBe(true);
  });

});


// ===== from flow.spec.js =====
// Basic smoke specs: the main pieces of a run still work together.
// They use the model classes only, so no sketch or canvas is needed.

// A run the way the menu starts it: a model, a small room and a player.
function makeRun(modelName = "Tall") {
  const game = newGameAtModel();
  game.selectModel(modelName);
  game.finishCustomization();
  const room = new NormalRoom(0, 0, 160, 160);
  const player = new Player(80, 80, game.selectedModel);
  return { game, room, player };
}

describe("game flow", function () {
  it("continues a saved game from the title, with its model and look", function () {
    const game = new Game();
    const look = setAppearanceColor(makeAppearance(), "pants", "#0a0b0c");
    const save = { player: { modelName: PLAYER_MODEL_NAMES[1], appearance: look } };
    expect(game.continueRun(save)).toBe(true);
    expect(game.isPlaying()).toBe(true);
    expect(game.selectedModel).toBe(PLAYER_MODEL_NAMES[1]);
    expect(game.appearance).toEqual(look);
  });

  it("continues only from the title, and only a save with a real model", function () {
    const good = { player: { modelName: "Tall", appearance: {} } };
    expect(new Game().continueRun(null)).toBe(false);
    expect(new Game().continueRun({})).toBe(false);
    expect(new Game().continueRun({ player: { ...good.player, modelName: "Robot" } })).toBe(false);
    const playing = newGameAtModel();
    expect(playing.continueRun(good)).toBe(false);
    expect(playing.isModelSelect()).toBe(true);
  });

  it("starts a run when a model and a look are picked", function () {
    const game = newGameAtModel();
    game.selectModel("Tall");
    game.finishCustomization();
    expect(game.isPlaying()).toBe(true);
  });

  it("lets an enemy hurt the player", function () {
    const { room, player } = makeRun();
    const enemy = new Enemy(120, 80);
    for (let frame = 0; frame < 200; frame++) {
      enemy.update(player, room);
      enemy.damagePlayer(player);
    }
    expect(player.health).toBeLessThan(player.maxHealth);
  });

  it("shows the party as down when the player dies", function () {
    const { game, player } = makeRun();
    loneMember(player).takeDamage(100);
    expect(player.isDead()).toBe(true);
    game.playerDied();
    expect(game.isDead()).toBe(true);
  });

  it("lets projectiles kill an enemy", function () {
    const { room } = makeRun();
    const enemy = new Enemy(120, 80);
    for (let shot = 0; shot < 20; shot++) {
      const proj = new Projectile(90, 88, new p5.Vector(1, 0));
      for (let step = 0; step < 20; step++) {
        proj.update(room);
        enemy.damageFromProjectile(proj);
      }
    }
    expect(enemy.isDead()).toBe(true);
  });

  it("keeps the player inside the room", function () {
    const { room, player } = makeRun();
    for (let frame = 0; frame < 200; frame++) {
      player.move(new p5.Vector(-1, 0), room);
    }
    expect(room.collidesWithWall(player.getBounds())).toBe(false);
  });
});

describe("character creator", () => {
  let game;
  beforeEach(() => {
    game = newGameAtModel();
  });

  it("starts on the model screen", () => {
    expect(game.isModelSelect()).toBe(true);
    expect(game.selectedModel).toBeNull();
  });

  it("moves to the character creator once a model is picked", () => {
    expect(game.selectModel("Short")).toBe(true);
    expect(game.selectedModel).toBe("Short");
    expect(game.isCustomizing()).toBe(true);
  });

  it("ignores unknown models", () => {
    expect(game.selectModel("Giant")).toBe(false);
    expect(game.isModelSelect()).toBe(true);
  });

  it("does not allow changing the model from the character creator", () => {
    game.selectModel("Tall");
    expect(game.selectModel("Short")).toBe(false);
    expect(game.selectedModel).toBe("Tall");
  });

  it("keeps the picked model once the run starts", () => {
    game.selectModel("Short");
    game.finishCustomization();
    expect(game.isPlaying()).toBe(true);
    expect(game.selectedModel).toBe("Short");
  });

  it("goes back to the title and clears the choice on a new run", () => {
    game.selectModel("Short");
    game.finishCustomization();
    game.pause();
    expect(game.quitToTitle()).toBe(true);
    expect(game.isTitle()).toBe(true);
    expect(game.selectedModel).toBeNull();
  });
});

describe("PLAYER_ART", () => {
  it("has art for every player model name and for nothing else", () => {
    expect(Object.keys(PLAYER_ART).sort()).toEqual([...PLAYER_MODEL_NAMES].sort());
  });

  it("has a sheet, a sprite size and a walk cycle for every direction on every model", () => {
    for (const name of PLAYER_MODEL_NAMES) {
      const model = PLAYER_ART[name];
      expect(model.sheet).toBeTruthy();
      expect(model.spriteW).toBeGreaterThan(0);
      expect(model.spriteH).toBeGreaterThan(0);
      for (const facing of ["down", "up", "right", "left"]) {
        expect(model.walkCycles[facing].length).toBeGreaterThan(0);
      }
    }
  });

  it("gives the short model a two-frame side walk and a four-frame front and back walk", () => {
    const cycles = PLAYER_ART.Short.walkCycles;
    expect(cycles.right.length).toBe(2);
    expect(cycles.left.length).toBe(2);
    expect(cycles.down.length).toBe(4);
    expect(cycles.up.length).toBe(4);
  });
});

describe("Player model name", () => {
  it("defaults to the tall model", () => {
    expect(new Player(0, 0).modelName).toBe("Tall");
  });

  it("uses the model it is given", () => {
    expect(new Player(0, 0, "Short").modelName).toBe("Short");
  });
});


// ===== from run.spec.js =====
// Specs for Run: the dungeon, the room, the player and the shots, one frame at a time.
describe("Run", function () {
  const none = () => new p5.Vector(0, 0);
  let dungeon;
  let run;

  const centerOfTile = (room, col, row) => ({
    x: room.x + col * room.tileSize + room.tileSize / 2,
    y: room.y + row * room.tileSize + room.tileSize / 2
  });
  const frame = (input = {}) => run.update({ move: none(), fire: none(), ...input });

  // A room (not the start) that has enemies in its drawing.
  const roomWithEnemies = () =>
    dungeon.rooms.find((r) => r.role === "normal" && r.template.spawns.length > 0 && r.exits.length > 0);

  beforeEach(function () {
    dungeon = generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 });
    run = new Run(dungeon, PLAYER_MODEL_NAMES[0], makeAppearance());
  });

  it("starts in the start room with the player at its spawn point", function () {
    const spawn = dungeon.start.getPlayerSpawn();
    expect(run.room).toBe(dungeon.start);
    expect(run.player.getCenter().x).toBe(spawn.x);
    expect(run.player.getCenter().y).toBe(spawn.y);
    expect(run.entrySpot).toEqual({ x: spawn.x, y: spawn.y });
  });

  it("drops the shots in flight when it enters a room", function () {
    run.projectiles.push(new Projectile(0, 0, new p5.Vector(1, 0)));
    run.enemyProjectiles.push(new Projectile(0, 0, new p5.Vector(1, 0)));
    run.enterRoom(dungeon.rooms[1]);
    expect(run.projectiles).toEqual([]);
    expect(run.enemyProjectiles).toEqual([]);
  });

  it("walks the player through an exit and remembers where they came in", function () {
    const exit = run.room.exits[0];
    const spot = dungeon.entryPoint(run.room, exit);
    run.useExit(exit);
    expect(run.room.id).toBe(exit.toId);
    expect(run.player.getCenter().x).toBe(spot.x);
    expect(run.player.getCenter().y).toBe(spot.y);
    expect(run.entrySpot).toEqual(spot);
  });

  it("takes the exit when the player stands in a door tile", function () {
    const exit = run.room.exits[0];
    const middle = centerOfTile(run.room, exit.tiles[0].col, exit.tiles[0].row);
    run.player.pos.set(middle.x - run.player.length / 2, middle.y - run.player.width / 2);
    frame();
    expect(run.room.id).toBe(exit.toId);
  });

  it("shuts the doors behind the player in a room with enemies and opens them when it is cleared", function () {
    const target = roomWithEnemies();
    run.enterRoom(target);
    const doorTile = target.exits[0].tiles[0];
    expect(target.getTile(doorTile.col, doorTile.row)).toBe(TILE.DOOR_CLOSED);
    const enemies = target.enemies.length;
    expect(enemies).toBeGreaterThan(0);

    for (const e of target.enemies) {
      e.health = 0;
    }
    const dead = frame();
    expect(dead.length).toBe(enemies);
    expect(target.enemies.length).toBe(0);
    expect(target.cleared).toBe(true);
    expect(target.getTile(doorTile.col, doorTile.row)).toBe(TILE.DOOR_OPEN);
  });

  it("keeps the doors shut while an enemy is still alive", function () {
    const target = roomWithEnemies();
    run.enterRoom(target);
    target.enemies[0].health = 0;
    frame();
    expect(target.cleared).toBe(false);
    const doorTile = target.exits[0].tiles[0];
    expect(target.getTile(doorTile.col, doorTile.row)).toBe(TILE.DOOR_CLOSED);
  });

  it("marks the boss room as defeated when its boss dies", function () {
    const bossRoom = dungeon.rooms.find((r) => r.role === "boss");
    run.enterRoom(bossRoom);
    for (const e of bossRoom.enemies) {
      e.health = 0;
    }
    frame();
    expect(bossRoom.bossDefeated).toBe(true);
  });

  it("respawns the player at the entry spot after a fall into a pit", function () {
    const room = run.room;
    const spawn = run.entrySpot;
    const tile = Math.floor((spawn.x - room.x) / room.tileSize) + 3; // a few tiles away on the same row
    const row = Math.floor((spawn.y - room.y) / room.tileSize);
    room.setTile(tile, row, TILE.PIT);
    const middle = centerOfTile(room, tile, row);
    run.player.pos.set(middle.x - run.player.length / 2, middle.y - run.player.width / 2);
    const health = run.player.health;

    frame();
    expect(run.player.isFalling()).toBe(true);
    for (let i = 0; i < PLAYER_FALL_FRAMES + 2; i++) {
      frame();
    }
    expect(run.player.isFalling()).toBe(false);
    expect(run.player.getCenter().x).toBe(spawn.x);
    expect(run.player.getCenter().y).toBe(spawn.y);
    expect(run.player.health).toBe(health - PIT_FALL_DAMAGE);
  });

  it("does not walk or shoot while frozen, as during a dialogue", function () {
    const before = run.player.pos.copy();
    frame({ move: new p5.Vector(1, 0), fire: new p5.Vector(1, 0), frozen: true });
    expect(run.player.pos.x).toBe(before.x);
    expect(run.projectiles.length).toBe(0);
  });

  it("walks and shoots when not frozen", function () {
    const before = run.player.pos.x;
    frame({ move: new p5.Vector(1, 0), fire: new p5.Vector(1, 0) });
    expect(run.player.pos.x).toBeGreaterThan(before);
    expect(run.projectiles.length).toBe(1);
  });

  it("keeps the enemies still once the player is dead", function () {
    const target = roomWithEnemies();
    run.enterRoom(target);
    for (const e of target.enemies) {
      e.spawnTimer = 0;
      e.wakeTimer = 0;
    }
    loneMember(run.player).health = 0;
    const where = target.enemies.map((e) => e.pos.copy());
    for (let i = 0; i < 20; i++) {
      frame();
    }
    target.enemies.forEach((e, i) => {
      expect(e.pos.x).toBe(where[i].x);
      expect(e.pos.y).toBe(where[i].y);
    });
  });
});

describe("getMenuAction", function () {
  it("maps A and D to moving the highlight left and right, in either case", function () {
    expect(getMenuAction("a")).toEqual({ type: "move", step: -1 });
    expect(getMenuAction("A")).toEqual({ type: "move", step: -1 });
    expect(getMenuAction("d")).toEqual({ type: "move", step: 1 });
    expect(getMenuAction("D")).toEqual({ type: "move", step: 1 });
  });

  it("maps Enter and Space to picking the highlighted choice", function () {
    expect(getMenuAction("Enter")).toEqual({ type: "confirm" });
    expect(getMenuAction(" ")).toEqual({ type: "confirm" });
  });

  it("ignores the number keys and every other key", function () {
    for (const key of ["1", "2", "3", "0", "w", "s", "h", "ArrowUp", ""]) {
      expect(getMenuAction(key)).toBeNull();
    }
  });

  it("maps the Left and Right arrows to moving the highlight, and Escape to back", function () {
    expect(getMenuAction("ArrowLeft")).toEqual({ type: "move", step: -1 });
    expect(getMenuAction("ArrowRight")).toEqual({ type: "move", step: 1 });
    expect(getMenuAction("Escape")).toEqual({ type: "back" });
  });
});

describe("Choosing with the highlight", function () {
  let game;

  beforeEach(function () {
    game = newGameAtModel();
  });

  it("starts on the first playermodel", function () {
    expect(game.getMenuChoices()).toEqual(PLAYER_MODEL_NAMES);
    expect(game.menuIndex).toBe(0);
    expect(game.getHighlightedChoice()).toBe(PLAYER_MODEL_NAMES[0]);
  });

  it("moves right and left, and wraps round at both ends", function () {
    game.moveMenuCursor(1);
    expect(game.getHighlightedChoice()).toBe(PLAYER_MODEL_NAMES[1]);
    game.moveMenuCursor(1);
    expect(game.getHighlightedChoice()).toBe(PLAYER_MODEL_NAMES[0]);
    game.moveMenuCursor(-1);
    expect(game.getHighlightedChoice()).toBe(PLAYER_MODEL_NAMES[PLAYER_MODEL_NAMES.length - 1]);
  });

  it("picks the highlighted model and moves on to the character creator", function () {
    game.moveMenuCursor(1);
    expect(game.confirmMenuChoice()).toBe(true);
    expect(game.selectedModel).toBe(PLAYER_MODEL_NAMES[1]);
    expect(game.isCustomizing()).toBe(true);
  });

  it("has the parts of the look as its rows in the character creator, and nothing to pick there", function () {
    game.confirmMenuChoice();
    expect(game.isCustomizing()).toBe(true);
    expect(game.getMenuChoices()).toEqual(CUSTOMIZE_PARTS);
    expect(game.getHighlightedChoice()).toBe(CUSTOMIZE_PARTS[0]);
    expect(game.confirmMenuChoice()).toBe(false);
    expect(game.isCustomizing()).toBe(true);
  });

  it("moves between the rows of the character creator, wrapping round", function () {
    game.confirmMenuChoice();
    game.moveMenuCursor(1);
    expect(game.getHighlightedChoice()).toBe(CUSTOMIZE_PARTS[1]);
    game.moveMenuCursor(-1);
    game.moveMenuCursor(-1);
    expect(game.getHighlightedChoice()).toBe(CUSTOMIZE_PARTS[CUSTOMIZE_PARTS.length - 1]);
  });

  it("steps the highlighted part's color, and only that part", function () {
    game.confirmMenuChoice();
    game.moveMenuCursor(2); // pants
    const before = { ...game.appearance };
    expect(game.cycleHighlightedColor(1)).toBe(true);
    expect(game.appearance.pants).toBe(APPEARANCE_PALETTES.pants[(getPaletteIndex(before, "pants") + 1) % APPEARANCE_PALETTES.pants.length]);
    for (const part of ["body", "eyes", "shirt"]) {
      expect(game.appearance[part]).toBe(before[part]);
    }
    game.cycleHighlightedColor(-1);
    expect(game.appearance.pants).toBe(before.pants);
  });

  it("does not change colors anywhere but the character creator", function () {
    const before = { ...game.appearance };
    expect(game.cycleHighlightedColor(1)).toBe(false);
    expect(game.appearance).toEqual(before);
  });

  it("starts each visit to the character creator on the first row", function () {
    game.confirmMenuChoice();
    game.moveMenuCursor(1);
    game.finishCustomization();
    game.pause();
    game.quitToTitle();
    game.startNewRun();
    game.confirmMenuChoice();
    expect(game.menuIndex).toBe(0);
  });

  it("has no choices once the run has started", function () {
    game.confirmMenuChoice();
    game.finishCustomization();
    expect(game.getMenuChoices()).toEqual([]);
    expect(game.getHighlightedChoice()).toBeNull();
    expect(game.moveMenuCursor(1)).toBe(false);
  });

  it("goes back to the title with the first choice highlighted on a new run", function () {
    game.moveMenuCursor(1);
    game.confirmMenuChoice();
    game.moveMenuCursor(1);
    game.finishCustomization();
    game.pause();
    game.quitToTitle();
    expect(game.isTitle()).toBe(true);
    expect(game.menuIndex).toBe(0);
  });
});

describe("Menu colours", function () {
  it("blends part of the way from one colour to another", function () {
    expect(blendToward([0, 100, 200], [100, 200, 0], 0)).toEqual([0, 100, 200]);
    expect(blendToward([0, 100, 200], [100, 200, 0], 1)).toEqual([100, 200, 0]);
    expect(blendToward([0, 100, 200], [100, 200, 0], 0.5)).toEqual([50, 150, 100]);
  });

  it("make the cards a dark version of the accent, more tinted when selected", function () {
    const plain = getCardFill(MENU_ACCENT, false);
    const selected = getCardFill(MENU_ACCENT, true);
    for (let i = 0; i < 3; i++) {
      expect(plain[i]).toBeGreaterThanOrEqual(MENU_CARD_BASE[i]);
      expect(selected[i]).toBeGreaterThanOrEqual(plain[i]);
      expect(selected[i]).toBeLessThan(MENU_ACCENT[i]);
    }
  });
});

describe("Typing a hex code in the character creator", function () {
  let game;
  const type = (text) => {
    for (const ch of text) {
      game.typeHexDigit(ch);
    }
  };

  beforeEach(function () {
    game = newGameAtModel();
    game.confirmMenuChoice();
    game.confirmMenuChoice();
    game.moveMenuCursor(1); // eyes
  });

  it("starts empty on the highlighted row, only in the character creator", function () {
    expect(game.isEnteringHex()).toBe(false);
    expect(game.startHexEntry()).toBe(true);
    expect(game.isEnteringHex()).toBe(true);
    expect(game.hexBuffer).toBe("");
    expect(newGameAtModel().startHexEntry()).toBe(false);
  });

  it("types digits in lower case, up to six, and ignores anything that is not a hex digit", function () {
    game.startHexEntry();
    type("AbC");
    expect(game.hexBuffer).toBe("abc");
    expect(game.typeHexDigit("g")).toBe(false);
    expect(game.typeHexDigit("#")).toBe(false);
    expect(game.typeHexDigit("12")).toBe(false);
    type("1234567");
    expect(game.hexBuffer).toBe("abc123");
    expect(game.typeHexDigit("f")).toBe(false);
  });

  it("does not take digits when not typing", function () {
    expect(game.typeHexDigit("a")).toBe(false);
    expect(game.hexBuffer).toBeNull();
  });

  it("deletes the last digit", function () {
    game.startHexEntry();
    type("abc");
    expect(game.deleteHexDigit()).toBe(true);
    expect(game.hexBuffer).toBe("ab");
    game.deleteHexDigit();
    game.deleteHexDigit();
    expect(game.deleteHexDigit()).toBe(false);
    expect(game.hexBuffer).toBe("");
  });

  it("previews a color once there are three or six digits, and not at other lengths", function () {
    game.startHexEntry();
    expect(game.getHexEntryColor()).toBeNull();
    type("fc");
    expect(game.getHexEntryColor()).toBeNull();
    type("9");
    expect(game.getHexEntryColor()).toBe("#ffcc99");
    type("1");
    expect(game.getHexEntryColor()).toBeNull();
    type("23");
    expect(game.getHexEntryColor()).toBe("#fc9123");
  });

  it("applies a six digit code to the highlighted part only, and stops typing", function () {
    const before = { ...game.appearance };
    game.startHexEntry();
    type("123456");
    expect(game.confirmHexEntry()).toBe(true);
    expect(game.appearance.eyes).toBe("#123456");
    for (const part of ["body", "shirt", "pants"]) {
      expect(game.appearance[part]).toBe(before[part]);
    }
    expect(game.isEnteringHex()).toBe(false);
  });

  it("applies a three digit code as the six digit color", function () {
    game.startHexEntry();
    type("0f8");
    game.confirmHexEntry();
    expect(game.appearance.eyes).toBe("#00ff88");
  });

  it("does not apply a code of the wrong length, and carries on typing", function () {
    const before = game.appearance.eyes;
    game.startHexEntry();
    type("12345");
    expect(game.confirmHexEntry()).toBe(false);
    expect(game.appearance.eyes).toBe(before);
    expect(game.isEnteringHex()).toBe(true);
    type("6");
    expect(game.confirmHexEntry()).toBe(true);
    expect(game.appearance.eyes).toBe("#123456");
  });

  it("gives up on Enter with nothing typed, and on cancel, keeping the color", function () {
    const before = game.appearance.eyes;
    game.startHexEntry();
    expect(game.confirmHexEntry()).toBe(false);
    expect(game.isEnteringHex()).toBe(false);
    game.startHexEntry();
    type("123456");
    game.cancelHexEntry();
    expect(game.isEnteringHex()).toBe(false);
    expect(game.appearance.eyes).toBe(before);
  });

  it("does not move rows or step colors while typing, since A and D are digits", function () {
    game.startHexEntry();
    const row = game.menuIndex;
    const eyes = game.appearance.eyes;
    expect(game.moveMenuCursor(1)).toBe(false);
    expect(game.cycleHighlightedColor(1)).toBe(false);
    expect(game.menuIndex).toBe(row);
    expect(game.appearance.eyes).toBe(eyes);
  });

  it("steps from a typed color to the first color on D and the last on A", function () {
    game.startHexEntry();
    type("123456");
    game.confirmHexEntry();
    game.cycleHighlightedColor(1);
    expect(game.appearance.eyes).toBe(NES_PALETTE[0]);
    game.startHexEntry();
    type("123456");
    game.confirmHexEntry();
    game.cycleHighlightedColor(-1);
    expect(game.appearance.eyes).toBe(NES_PALETTE[NES_PALETTE.length - 1]);
  });

  it("stops typing when the run starts or a new run begins", function () {
    game.startHexEntry();
    game.finishCustomization();
    expect(game.isEnteringHex()).toBe(false);
    game.pause();
    game.quitToTitle();
    game.startNewRun();
    expect(game.isEnteringHex()).toBe(false);
  });
});

describe("Title, pause, settings and credits states", function () {
  // A game in the middle of a run.
  function playingGame() {
    const game = newGameAtModel();
    game.selectModel("Tall");
    game.finishCustomization();
    return game;
  }

  it("starts on the title screen and only New Run leads to the model screen", function () {
    const game = new Game();
    expect(game.isTitle()).toBe(true);
    expect(game.selectModel("Tall")).toBe(false);
    expect(game.startNewRun()).toBe(true);
    expect(game.isModelSelect()).toBe(true);
    expect(game.startNewRun()).toBe(false);
  });

  it("goes back from the model screen to the title", function () {
    const game = newGameAtModel();
    expect(game.menuBack()).toBe(true);
    expect(game.isTitle()).toBe(true);
    expect(game.menuBack()).toBe(false);
  });

  it("pauses and resumes only a run", function () {
    expect(new Game().pause()).toBe(false);
    const game = playingGame();
    expect(game.resume()).toBe(false);
    expect(game.pause()).toBe(true);
    expect(game.isPaused()).toBe(true);
    expect(game.pause()).toBe(false);
    expect(game.playerDied()).toBe(false);
    expect(game.resume()).toBe(true);
    expect(game.isPlaying()).toBe(true);
  });

  it("quits to the title from the pause menu, forgetting the picks", function () {
    const game = playingGame();
    expect(game.quitToTitle()).toBe(false);
    game.pause();
    expect(game.quitToTitle()).toBe(true);
    expect(game.isTitle()).toBe(true);
  });

  it("returns from Settings to wherever it was opened", function () {
    const game = playingGame();
    expect(game.openSettings()).toBe(false);
    game.pause();
    game.openSettings();
    expect(game.isSettings()).toBe(true);
    game.closeSettings();
    expect(game.isPaused()).toBe(true);
    const fresh = new Game();
    fresh.openSettings();
    fresh.closeSettings();
    expect(fresh.isTitle()).toBe(true);
  });

  it("opens the credits from the title and scrolls between the two ends", function () {
    expect(playingGame().openCredits()).toBe(false);
    const game = new Game();
    expect(game.openCredits()).toBe(true);
    game.scrollCredits(-1);
    expect(game.creditsScroll).toBe(0);
    for (let i = 0; i < 100; i++) {
      game.scrollCredits(1);
    }
    expect(game.creditsScroll).toBe(getCreditsLines().length - CREDITS_VISIBLE_LINES);
    game.closeCredits();
    expect(game.isTitle()).toBe(true);
  });
});
