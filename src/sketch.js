// The game screen is always 1280x720. fitToWindow() scales the whole page to fit the browser
// window, so zooming or resizing never changes how much of the game you can see.
// The room stays 640x400 (a multiple of 16 for the wall tiles) in the middle of it.
const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;
let game;
let run; // the run in progress: run.player, run.room, run.dungeon and the shots (model/run.js)
let overworlds; // the three big outdoor areas of the run, in order (model/overworld.js)
let camera; // which part of the overworld the screen shows (model/camera.js)
let restartButton;
let roomGraphics = new Map(); // room -> { graphic, version }, the room's picture and the room.tileVersion it shows
let restartShown = false;
let inventoryDrag = null;
let inventorySelection = null;
let inventoryInfoLines = [];
let resumeInputBlocked = false;
let activeDialogue;
let activeTraining; // the training screen, open while the player is buying levels from a trainer (model/training-menu.js)
let activeShop; // the shop screen, open while the player is buying from a shopkeeper (model/shop-menu.js)
const debugMenu = new DebugMenu(); // F4 or ` (controller/debug-menu.js)
let setupDone = false; // draw() waits for this, because setup() loads art with await
//temp
const ROOM_WIDTH = 640;
const ROOM_HEIGHT = 400;
const ROOM_X = (CANVAS_WIDTH - ROOM_WIDTH) / 2;
const ROOM_Y = (CANVAS_HEIGHT - ROOM_HEIGHT) / 2;
const DUNGEON_ROOM_COUNT = 10;
let pageScale = 1; // set by fitToWindow(), also used to line up the page background
let pageLeft = 0;
let pageTop = 0;

// Makes the picture of a room the first time it is needed and reuses it after that. If a tile
// has changed since (a door opened or closed), the picture is made again.
function getRoomGraphic(r) {
  const cached = roomGraphics.get(r);
  if (cached && cached.version === r.tileVersion) {
    return cached.graphic;
  }
  if (cached) {
    cached.graphic.remove();
  }
  const graphic = buildRoomGraphic(r);
  roomGraphics.set(r, { graphic, version: r.tileVersion });
  return graphic;
}

// Frees the pictures of every room except the ones in keepRooms (a list), or all of them if it is
// null. A freed picture is built again the next time its room is drawn.
function releaseRoomGraphics(keepRooms) {
  for (const [room, cached] of roomGraphics) {
    if (!keepRooms || !keepRooms.includes(room)) {
      cached.graphic.remove();
      roomGraphics.delete(room);
    }
  }
}

// Makes the dungeon for the overworld the player is entering it from (the first overworld has the
// first dungeon, and so on), with its starting pickups. The run calls this the first time the
// player walks onto the dungeon entrance in an overworld.
function makeDungeon(entrance, fromOverworld) {
  releaseRoomGraphics(overworlds); // the last dungeon's pictures go, the overworlds' stay
  const dungeon = generateDungeonFor(fromOverworld.index, { screenX: ROOM_X, screenY: ROOM_Y });
  console.log(dungeon.name + " seed:", dungeon.seed); // pass this as seed to replay a dungeon
  const spawn = dungeon.start.getPlayerSpawn();
  // Placeholder pickups in the first dungeon, until room data supplies item placement.
  dungeon.start.items = fromOverworld.index > 0 ? [] : [
    new ItemDrop(spawn.x + 48, spawn.y - 48, createCatalogItem("ApprenticeRobe")),
    new ItemDrop(spawn.x - 48, spawn.y + 48, createCatalogItem("HealthPotion"))
  ];
  clearDyingEnemies();
  return dungeon;
}

// The browser's storage, or null where the page may not use it (some private windows).
function browserStorage() {
  try {
    return window.localStorage;
  } catch (error) {
    return null;
  }
}

// Saves the profile. It runs after every change to it (see Profile.onChange).
function saveCurrentProfile() {
  saveProfile(game.profile, browserStorage());
}

// Starts a new run with the class, model and look picked on the menus. It begins in the first
// overworld; each dungeon is made when the player first walks into it.
function startRun() {
  releaseRoomGraphics(null); // free the old run's pictures
  overworlds = createOverworlds(ROOM_X, ROOM_Y); // houses sit where a dungeon room would
  const finalRoom = new FinalRoom(ROOM_X, ROOM_Y);
  finalRoom.tileTint = DUNGEON_DEFINITIONS[DUNGEON_DEFINITIONS.length - 1].tileTint;
  run = new Run(null, game.selectedClass, game.selectedModel, game.appearance, overworlds, makeDungeon, finalRoom, game.profile);
  updateCamera();
  debugMenu.close();
  clearDyingEnemies();
  inventoryDrag = null;
  inventorySelection = null;
  inventoryInfoLines = [];
  resumeInputBlocked = false;
  activeDialogue.close();
  activeShop.close();
  activeTraining.close();
  restartShown = false;
  restartButton.hide();
}

// A key on the playermodel or class screen: A and D move the highlight, Enter or Space picks it.
// Returns true when the key was one of those, so the page does not scroll on Space.
function handleMenuKey(key) {
  const action = getMenuAction(key);
  if (action === null) {
    return false;
  }
  if (action.type === "move") {
    game.moveMenuCursor(action.step);
  } else {
    game.confirmMenuChoice();
  }
  return true;
}

// Ends the character creator and starts the run.
function finishCustomizing() {
  if (game.finishCustomization()) {
    startRun();
  }
}

// Ends the run and goes back to the start of the character creator.
function showMenu() {
  if (activeDialogue) {
    activeDialogue.close();
  }
  if (activeShop) {
    activeShop.close();
  }
  if (activeTraining) {
    activeTraining.close();
  }
  if (!game.newRun()) {
    return;
  }
  restartButton.hide();
}

// If a file from an update was not copied in (or index.html was not updated to load it), the game
// breaks in confusing ways: the player stuck, or nothing drawn. Each line here is something an
// update added and the file it lives in. Any that are missing mean some files are out of date,
// and the page says which.
const FILES_ADDED_BY_UPDATES = [
  { file: "src/model/shop.js", exists: () => typeof Shopkeeper !== "undefined" },
  { file: "src/model/shop-menu.js", exists: () => typeof ShopMenu !== "undefined" },
  { file: "src/controller/shop-input.js", exists: () => typeof getShopAction !== "undefined" },
  { file: "src/view/shop-view.js", exists: () => typeof drawShopMenu !== "undefined" },
  { file: "src/model/item-catalog.js", exists: () => typeof createCatalogItem !== "undefined" },
  { file: "src/model/height.js", exists: () => typeof stepHeight !== "undefined" },
  { file: "src/view/height-view.js", exists: () => typeof drawShadow !== "undefined" },
  { file: "src/model/experience.js", exists: () => typeof xpForEnemy !== "undefined" },
  { file: "src/view/player-view.js (the newest one)", exists: () => typeof drawXpHud !== "undefined" },
  { file: "src/model/profile.js", exists: () => typeof Profile !== "undefined" },
  { file: "src/model/skills.js", exists: () => typeof SKILL_DEFS !== "undefined" },
  { file: "src/view/skill-view.js", exists: () => typeof drawSkillHud !== "undefined" },
  { file: "src/model/trainer.js", exists: () => typeof Trainer !== "undefined" },
  { file: "src/model/training-menu.js", exists: () => typeof TrainingMenu !== "undefined" },
  { file: "src/view/training-view.js", exists: () => typeof drawTrainingMenu !== "undefined" },
  { file: "src/model/player-stats.js (the newest one)", exists: () => typeof applyStatLevels !== "undefined" }
];

// The files that look missing or old, as a list (empty when all is well).
function findMissingFiles() {
  return FILES_ADDED_BY_UPDATES.filter((entry) => !entry.exists()).map((entry) => entry.file);
}

// Puts a red notice at the top of the page naming the files that look missing.
function showMissingFilesNotice(files) {
  const notice = document.createElement("div");
  notice.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:99999;padding:12px 16px;"
    + "background:#a00;color:#fff;font:16px sans-serif;";
  notice.textContent = "Some game files are missing or out of date, so the game will not work "
    + "properly. Copy these over from the updates, and use the newest index.html: " + files.join(", ");
  document.body.appendChild(notice);
}

async function setup() {
  const missingFiles = findMissingFiles();
  if (missingFiles.length > 0) {
    showMissingFilesNotice(missingFiles);
    console.error("Missing or old files:", missingFiles.join(", "));
  }
  await loadPlayerSheets();
  await loadTileImages();
  await loadEnemySheets();
  await loadMoneySprites();
  await loadItemSprites();
  await loadWeaponSprites();
  createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT);
  fitToWindow();
  noSmooth();
  camera = new Camera(CANVAS_WIDTH, CANVAS_HEIGHT);
  buildBackground();
  frameRate(60); // movement is pixels per frame, so keep the frame rate fixed
  game = new Game();
  game.profile = loadProfile(browserStorage()); // what the last visit left: experience, levels, skills
  game.profile.onChange = saveCurrentProfile;
  activeDialogue = new DialogueBox();
  activeShop = new ShopMenu();
  activeTraining = new TrainingMenu();
  restartButton = createButton("Restart");
  restartButton.size(220, 64);
  restartButton.style("font-size", "24px");
  restartButton.position(CANVAS_WIDTH / 2 - 110, CANVAS_HEIGHT / 2 + 30);
  restartButton.mousePressed(showMenu);
  restartButton.hide();
  setupDone = true;
}

// Scales the whole page (canvas and buttons) to fit the window and centers it.
// Runs on load and whenever the window changes size, which includes browser zoom.
function fitToWindow() {
  pageScale = min(window.innerWidth / CANVAS_WIDTH, window.innerHeight / CANVAS_HEIGHT);
  pageLeft = (window.innerWidth - CANVAS_WIDTH * pageScale) / 2;
  pageTop = (window.innerHeight - CANVAS_HEIGHT * pageScale) / 2;
  document.body.style.transform =
    "translate(" + pageLeft + "px, " + pageTop + "px) scale(" + pageScale + ")";
}

function windowResized() {
  fitToWindow();
}

// This p5 build reports pointer offsets after the page's CSS scale is applied.
// Convert them back to the fixed 1280x720 canvas coordinates used by every HUD layout.
function canvasPointer() {
  const scale = pageScale > 0 ? pageScale : 1;
  return { x: mouseX / scale, y: mouseY / scale };
}

function draw() {
  // p5 starts calling draw() while the async setup() is still loading images. If draw()
  // throws, p5 stops its loop for good, so nothing is ever drawn (only the DOM buttons
  // exist). Skip frames until setup() has finished.
  if (!setupDone) {
    return;
  }
  background(0);
  updateBackground();
  drawBackground();
  if (game.isModelSelect()) {
    drawModelMenu(game);
    return;
  }
  if (game.isMenu()) {
    drawClassMenu(game);
    return;
  }
  if (game.isCustomizing()) {
    drawCustomizeMenu(game);
    return;
  }
  if (game.isInventory()) {
    const pointer = canvasPointer();
    updateCamera();
    drawRunScene(run);
    drawInventoryMenu(
      run.player.inventory,
      run.player,
      inventoryDrag,
      inventorySelection,
      inventoryInfoLines,
      pointer.x,
      pointer.y
    );
    drawInventoryHudButton(true);
    return;
  }

  const heldInputBlocked = resumeInputBlocked && isGameplayInputHeld(keyIsDown);
  if (resumeInputBlocked && !heldInputBlocked) {
    resumeInputBlocked = false;
  }
  if (debugMenu.open && !game.isPlaying()) {
    debugMenu.close();
  }
  // With the debug menu open the player stands still, but the room keeps running.
  const inputBlocked = heldInputBlocked || debugMenu.open;
  const none = new p5.Vector(0, 0);
  const dead = run.update({
    move: inputBlocked ? none : getMoveDirection(keyIsDown),
    fire: inputBlocked ? none : getFireDirection(keyIsDown),
    frozen: activeDialogue.isActive() || activeShop.isActive() || activeTraining.isActive() || debugMenu.open
  });
  if (debugTools.invincible && !run.player.isDead()) {
    run.player.health = run.player.maxHealth;
  }
  for (const enemy of dead) {
    startEnemyDeath(enemy); // the model has already removed it from the room
  }
  updateCamera();
  drawRunScene(run);
  if (debugMenu.open) {
    drawDebugMenu(debugMenu);
  }
  if (run.player.showDeathScreen()) {
    activeDialogue.close();
    activeShop.close();
    activeTraining.close();
    game.playerDied();
  }
  if (game.isDead()) {
    drawDeathScreen();
    if (!restartShown) {
      restartButton.show();
      restartShown = true;
    }
  }
}

// Points the camera at the player while they are out in the overworld, which is bigger than the
// screen. A dungeon room always fits on the screen, so there the camera stays put.
function updateCamera() {
  if (run.inOverworld()) {
    const center = run.player.getCenter();
    camera.follow(center.x, center.y, run.room);
  } else {
    camera.reset();
  }
}

// Draws the whole run: the world, then the HUD on top of it.
function drawRunScene(run) {
  drawRunWorld(run);
  drawRunHud(run);
}

// Draws the room and everything standing in it: items, shots, the player, enemies and NPCs.
// Everything here sits at world positions, so it is drawn shifted by the camera.
function drawRunWorld(run) {
  const { player, room } = run;
  push();
  translate(-camera.x, -camera.y);
  drawRoom(room, getRoomGraphic(room));
  for (const drop of room.items) {
    drawItemDrop(drop);
  }
  for (const p of run.projectiles) {
    drawProjectile(p);
  }
  for (const p of run.enemyProjectiles) {
    drawEnemyProjectile(p);
  }
  if (player.isAirborne()) {
    drawShadow(player.pos.x + player.length / 2, player.pos.y + player.width, player.length, player.z);
  }
  if (!player.isAirborne()) {
    drawPlayerWithWeapon(player); // on the ground the player is under the enemies
  }
  drawChargeBar(player);
  for (const e of room.enemies) {
    drawEnemy(e);
    if (debugTools.overlay) {
      drawEnemyDebug(e, room, player);
    }
  }
  for (const npc of room.npcs) {
    drawNpc(npc, player, activeDialogue.isActive());
  }
  drawDyingEnemies(!game.isInventory());
  drawSkillEffects(player); // the flash's ring and the drill's dirt, over what is on the ground
  if (player.isAirborne()) {
    drawPlayerWithWeapon(player); // in the air they are over everything, enemies they jump over too
  }
  pop();
}

// The player and the weapon they hold, lifted by their jump height. The shadow is not part of it:
// it is drawn first and stays on the ground.
function drawPlayerWithWeapon(player) {
  push();
  translate(0, -player.z);
  drawHeldWeapon(player, true); // behind the player when facing up
  drawPlayer(player);
  drawHeldWeapon(player, false);
  pop();
}

// Draws the HUD, which stays fixed on the screen however the camera moves.
function drawRunHud(run) {
  const { player, room } = run;
  drawHealthBar(player);
  drawGoldHud(player.inventory);
  drawXpHud(player);
  drawSkillHud(player);
  drawWeaponHud(player);
  drawFirstBossBar(room);
  drawClassLabel(player.mageClass);
  if (run.dungeon) {
    drawMinimap(run.dungeon, room); // there is no dungeon map out in the overworld
  }
  if (game.isPlaying() || game.isInventory()) {
    drawInventoryHudButton(game.isInventory());
  }
  drawDialogueBox(activeDialogue); // laid out on the screen, so it is the same in a house as outdoors
  drawShopMenu(activeShop, player.inventory); // over everything else, like the inventory screen
  drawTrainingMenu(activeTraining, player);
}

function clearInventoryUiState() {
  inventoryDrag = null;
  inventorySelection = null;
  inventoryInfoLines = [];
}

function toggleInventoryMenu() {
  const wasInventoryOpen = game.isInventory();
  if (!toggleInventoryFromControl(game)) {
    return false;
  }
  clearInventoryUiState();
  if (wasInventoryOpen) {
    resumeInputBlocked = true;
  }
  return true;
}

// Only one boss bar shows, even if several bosses are alive.
function drawFirstBossBar(room) {
  const boss = room.enemies.find((e) => e.type.boss && !e.isDead());
  if (boss) {
    drawBossBar(boss);
  }
}

function keyPressed() {
  if (game.isPlaying() && !activeShop.isActive() && !activeTraining.isActive() && isDebugMenuToggleKey(key, keyCode)) {
    debugMenu.toggle();
    resumeInputBlocked = !debugMenu.open; // keys still held when it closes do not move the player
    return false;
  }
  if (debugMenu.open) {
    if (!game.isPlaying()) {
      debugMenu.close();
    } else {
      handleDebugMenuKey(key, keyCode);
      return false; // the game ignores every key while the menu is open
    }
  }
  if (game.isPlaying() && activeShop.isActive()) {
    // The shop screen takes every key while it is open, so the player stays put and Q, I and the
    // like do nothing behind it.
    performShopAction(activeShop, run.player.inventory, getShopAction(key, keyCode));
    if (!activeShop.isActive()) {
      resumeInputBlocked = true; // W or S may still be held from browsing; do not walk off with them
    }
    return false;
  }
  if (game.isPlaying() && activeTraining.isActive()) {
    // Like the shop screen: it takes every key while it is open.
    performTrainingAction(activeTraining, run.player, getShopAction(key, keyCode));
    if (!activeTraining.isActive()) {
      resumeInputBlocked = true; // W or S may still be held from browsing; do not walk off with them
    }
    return false;
  }
  if (game.isModelSelect() || game.isMenu()) {
    if (handleMenuKey(key)) {
      return false; // Space would scroll the page
    }
    return;
  }
  if (game.isCustomizing()) {
    if (game.isEnteringHex()) {
      // Typing a hex code: the digits, Backspace, Enter and Escape. Space and Backspace would
      // scroll the page or go back, so those are swallowed; other keys are left alone.
      const typed = getHexEntryAction(key);
      if (typed === null) {
        return key === " " ? false : undefined;
      }
      if (typed.type === "digit") {
        game.typeHexDigit(typed.digit);
      } else if (typed.type === "backspace") {
        game.deleteHexDigit();
      } else if (typed.type === "apply") {
        game.confirmHexEntry();
      } else {
        game.cancelHexEntry();
      }
      return false;
    }
    const action = getCustomizeAction(key);
    if (action === null) {
      return; // leave every other key alone (Tab, F5, ...)
    }
    if (action.type === "row") {
      game.moveMenuCursor(action.step);
    } else if (action.type === "color") {
      game.cycleHighlightedColor(action.step);
    } else if (action.type === "hex") {
      game.startHexEntry();
    } else {
      finishCustomizing();
    }
    return false; // Space would scroll the page
  }
  if ((game.isPlaying() || game.isInventory()) && key.toLowerCase() === "i") {
    toggleInventoryMenu();
    return false;
  }
  if (game.isInventory()) {
    if (keyCode === ESCAPE) {
      inventorySelection = null;
      inventoryInfoLines = [];
    }
    return false;
  }
  if (game.isPlaying()) {
    if (isWeaponSwitchKey(key) && !activeDialogue.isActive()) {
      run.player.switchWeapon();
      return false;
    }
    // Interaction: Space (32) or F
    if (keyCode === 32 || key.toLowerCase() === "f") {
      if (activeDialogue.isActive()) {
        const speaker = activeDialogue.npc;
        const hasMore = activeDialogue.advance();
        if (!hasMore && speaker instanceof Shopkeeper) {
          activeShop.open(speaker); // the greeting is over, so the shelves come up
        } else if (!hasMore && speaker instanceof Trainer) {
          activeTraining.open(speaker); // and for a trainer, the lessons
        }
        return false;
      }
      const nearbyNpc = run.room.npcs.find((n) => n.isPlayerNear(run.player));
      if (nearbyNpc) {
        activeDialogue.start(nearbyNpc);
        return false;
      }
    }
    // Skills: E uses the one equipped, Shift moves on to the next one the player knows
    if (key === "e" || key === "E") {
      run.player.useSkill(run.room);
      return false;
    }
    if (keyCode === 16) {
      run.player.switchSkill();
      return false;
    }
    // Jump: Space, when there is nobody to talk to
    if (keyCode === 32) {
      run.player.jump();
      return false;
    }
  }
  // Temporary damage key for testing the death screen, commented out currently.
  // if (key === "h") {
    //player.takeDamage(1);
  //}
  if (game.isDead() && keyCode === ENTER) {
    showMenu();
  }
  if (
    keyCode === LEFT_ARROW || keyCode === RIGHT_ARROW ||
    keyCode === UP_ARROW || keyCode === DOWN_ARROW ||
    keyCode === 32
  ) {
    return false;
  }
}

// A key while the debug menu is open: pick an entry or category, do the entry, or close.
function handleDebugMenuKey(key, keyCode) {
  const action = getDebugMenuAction(key, keyCode);
  if (action === null) {
    return;
  }
  if (action.type === "row") {
    debugMenu.moveRow(action.step);
  } else if (action.type === "tab") {
    debugMenu.moveTab(action.step);
  } else if (action.type === "activate") {
    debugMenu.activate({ run, dialogue: activeDialogue });
  } else {
    debugMenu.close();
    resumeInputBlocked = true;
  }
}

function mousePressed() {
  if (debugMenu.open || activeShop.isActive() || activeTraining.isActive()) {
    return false; // the menu is keyboard only; keep clicks off the HUD behind it
  }
  const pointer = canvasPointer();
  if ((game.isPlaying() || game.isInventory())
      && inventoryHudButtonAt(pointer.x, pointer.y)) {
    toggleInventoryMenu();
    return false;
  }
  if (!game.isInventory()) {
    return;
  }

  const contextAction = inventoryContextActionAt(
    run.player.inventory,
    run.player,
    inventorySelection,
    pointer.x,
    pointer.y
  );
  if (contextAction !== null) {
    const result = performInventoryContextAction(
      run.player.inventory,
      run.player,
      inventorySelection,
      contextAction.id
    );
    inventoryInfoLines = result.infoLines;
    if (result.success && contextAction.id !== "view") {
      inventorySelection = null;
    }
    inventoryDrag = null;
    return false;
  }

  if (inventorySelectionAt(run.player.inventory, pointer.x, pointer.y) === null) {
    inventorySelection = null;
    inventoryInfoLines = [];
  }
  inventoryDrag = beginInventoryDrag(run.player.inventory, pointer.x, pointer.y);
  return false;
}

function mouseReleased() {
  if (!game.isInventory() || inventoryDrag === null) {
    inventoryDrag = null;
    return;
  }
  const pointer = canvasPointer();
  if (inventoryDragMoved(inventoryDrag, pointer.x, pointer.y)) {
    finishInventoryDrag(run.player.inventory, inventoryDrag, pointer.x, pointer.y);
    inventorySelection = null;
    inventoryInfoLines = [];
  } else {
    inventorySelection = inventorySelectionAt(
      run.player.inventory,
      inventoryDrag.startX,
      inventoryDrag.startY
    );
    inventoryInfoLines = [];
  }
  inventoryDrag = null;
  return false;
}
