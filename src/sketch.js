// The game screen is always 1280x720. fitToWindow() scales the whole page to fit the browser
// window, so zooming or resizing never changes how much of the game you can see.
// The room stays 640x400 (a multiple of 16 for the wall tiles) in the middle of it.
const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;
const WORLD_ZOOM = 2; // the world is drawn this many times bigger than its pixels; the HUD is not
let game;
let completionFrame = 0; // frames since the completion screen started
let run; // the run in progress: run.player, run.room, run.dungeon and the shots (model/run.js)
let overworlds; // the three big outdoor areas of the run, in order (model/overworld.js)
let camera; // which part of the overworld the screen shows (model/camera.js)
let roomGraphics = new Map(); // room -> { graphic, version }, the room's picture and the room.tileVersion it shows
let settings; // the saved settings (model/settings.js)
let bindings; // the keys of the chosen controls preset (controller/key-bindings.js)
let gameAudio; // sound effects and music (view/audio.js)
let titleMenu;
let pauseMenu; // the system tab's actions
let travelMenu; // the waypoint's list of regions
let worldMapScreen = null; // the world map while it is open (model/world-map-menu.js)
let landmarkMessage = null; // { text, frames }: what the last landmark gave, shown over the world
let settingsMenu;
let pauseMessage = ""; // how the last Save Game went, or why it cannot be chosen
let worldFrame = 0; // frames the world has moved, so animations stop with it
let inventoryDrag = null;
let inventorySelection = null;
let inventoryInfoLines = [];
let resumeInputBlocked = false;
let activeDialogue;
let activeCutscene; // the cutscene playing, if any (model/cutscene-engine.js)
let activeTraining; // the training screen, open while the player is buying levels from a trainer (model/training-menu.js)
let activeWish; // the wish screen (model/wish-menu.js), open while the player makes wishes
let activeShop; // the shop screen, open while the player is buying from a shopkeeper (model/shop-menu.js)
const debugMenu = new DebugMenu(); // F4 or ` (controller/debug-menu.js)
let setupDone = false; // draw() waits for this, because setup() loads art with await
//temp
const ROOM_WIDTH = 640;
const ROOM_HEIGHT = 400;
const ROOM_X = (CANVAS_WIDTH - ROOM_WIDTH) / 2;
const ROOM_Y = (CANVAS_HEIGHT - ROOM_HEIGHT) / 2;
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

// The dungeon for a stage, built with the rooms saved from the room editor that are switched on for
// it (see custom-rooms.js). If anything goes wrong with those rooms the dungeon is built without
// them, so a room made in the editor can never stop a run.
function generateDungeonWithCustomRooms(stage, seed) {
  const options = { screenX: ROOM_X, screenY: ROOM_Y, seed };
  try {
    const extraTemplates = usableCustomTemplates(loadCustomRooms(getBrowserStorage()), stage);
    return generateDungeonFor(stage, { ...options, extraTemplates });
  } catch (error) {
    console.warn("The rooms from the room editor were left out of the dungeon:", error.message);
    return generateDungeonFor(stage, options);
  }
}

// Makes the dungeon for the overworld the player is entering it from (the first overworld has the
// first dungeon, and so on). The run calls this the first time the
// player walks onto the dungeon entrance in an overworld.
function makeDungeon(entrance, fromOverworld, seed) {
  releaseRoomGraphics(overworlds); // the last dungeon's pictures go, the overworlds' stay
  const dungeon = generateDungeonWithCustomRooms(fromOverworld.index, seed);
  console.log(dungeon.name + " seed:", dungeon.seed); // pass this as seed to replay a dungeon
  dungeon.start.items = []; // nothing lies in the starting room
  clearDyingEnemies();
  return dungeon;
}

// Saves the profile. It runs after every change to it (see Profile.onChange).
function saveCurrentProfile() {
  saveProfile(game.profile, getBrowserStorage());
}

// Saves when the run asks for it (see Run.autosavePending). It waits while the party is down.
function autosave() {
  if (!run.autosavePending || run.player.isDead()) {
    return;
  }
  run.autosavePending = false;
  saveGame(getBrowserStorage(), run);
  if (run.inOverworld()) {
    releaseRoomGraphics(overworlds); // the domain is built new each time, so drop its old pictures
  }
}

// Starts a new run with the model and look picked on the menus. It begins in the first
// overworld; each dungeon is made when the player first walks into it.
function startRun() {
  releaseRoomGraphics(null); // free the old run's pictures
  overworlds = createOverworlds(ROOM_X, ROOM_Y); // houses sit where a dungeon room would
  run = new Run(
    null, game.selectedModel, game.appearance, overworlds, makeDungeon, makeFinalRoom(), game.profile
  );
  resetRunScreens();
}

// Continue on the title screen: carries on from the saved game (model/save-game.js). A save that
// cannot be loaded leaves the title screen up, with Continue greyed out.
function continueGame() {
  const save = loadSave(getBrowserStorage());
  releaseRoomGraphics(null);
  overworlds = createOverworlds(ROOM_X, ROOM_Y);
  const loaded = save === null ? null : runFromSave(save, overworlds, makeDungeon, makeFinalRoom(), game.profile);
  if (loaded === null || !game.continueRun(save)) {
    showTitleMenu();
    return;
  }
  run = loaded;
  resetRunScreens();
}

// The room after the last dungeon's boss.
function makeFinalRoom() {
  const finalRoom = new FinalRoom(ROOM_X, ROOM_Y);
  finalRoom.tileTint = DUNGEON_DEFINITIONS[DUNGEON_DEFINITIONS.length - 1].tileTint;
  return finalRoom;
}

// Clears what the last run left on screen, for a run that has just started or been loaded.
function resetRunScreens() {
  updateCamera();
  debugMenu.close();
  clearDyingEnemies();
  inventoryDrag = null;
  inventorySelection = null;
  inventoryInfoLines = [];
  game.ui.cursor = 0;
  resumeInputBlocked = true; // a key held to start the run does not attack
  activeDialogue.close();
  activeShop.close();
  activeTraining.close();
  activeWish.close();
  activeCutscene.reset();
}

// Makes the title menu. Continue is greyed out unless there is a save to load, so this runs each
// time the title screen comes up.
function showTitleMenu() {
  titleMenu = buildTitleMenu({
    continueRun: continueGame,
    canContinue: hasSave(getBrowserStorage()),
    newRun: () => game.startNewRun(),
    settings: openSettingsScreen,
    editor: openRoomEditor,
    credits: () => game.openCredits(),
    busy: isCloudHolding(),
    accountRows: getAccountRows()
  });
}

// What cloud saves need from the game (see startCloud).
function cloudHooks() {
  return {
    // only the title screen holds nothing of the old data in memory
    canApply: () => game.isTitle(),
    onApplied: () => {
      game.profile = loadProfile(getBrowserStorage());
      game.profile.onChange = saveCurrentProfile;
      Object.assign(settings, loadSettings(getBrowserStorage())); // gameAudio holds this object
      bindings = new KeyBindings(settings.preset);
      gameAudio.applyVolume();
    },
    refresh: refreshTitleMenu
  };
}

// Rebuilds the title menu after the account or the saved game changes, keeping the highlight.
function refreshTitleMenu() {
  const picked = titleMenu.getSelected();
  const wasHeld = titleMenu.items[1].disabled; // New Run is only greyed out while waiting
  showTitleMenu();
  // by name: a row that turned into something else (Sign in to Sign out) does not keep it
  const index = titleMenu.items.findIndex((item) => picked && item.label === picked.label);
  if (!wasHeld && index !== -1 && !titleMenu.items[index].disabled) {
    titleMenu.selected = index;
  }
}

// A key on the playermodel screen: move the highlight, pick it, or go back.
// Returns true when the key was one of those, so the page does not scroll on Space.
function handleMenuKey(key) {
  const action = getMenuAction(key);
  if (action === null) {
    return false;
  }
  if (action.type === "move") {
    game.moveMenuCursor(action.step);
    gameAudio.playSfx("menu");
  } else if (action.type === "back") {
    game.menuBack();
  } else {
    game.confirmMenuChoice();
  }
  return true;
}

// Ends the character creator and starts the run.
function finishCustomizing() {
  if (game.finishCustomization()) {
    // A New Run starts over. Done here, so backing out of the character creator loses nothing.
    game.profile.reset();
    deleteSave(getBrowserStorage());
    startRun();
  }
}

// Puts the run on hold and shows the game menu on a tab. Does nothing outside a run. Returns
// whether it opened.
function openGameMenu(tab) {
  if (!game || !game.isPlaying()) {
    return false;
  }
  game.openMenu(tab, run.player.party.activeIndex);
  debugMenu.close();
  clearInventoryUiState();
  const canSave = canSaveRun(run);
  pauseMessage = canSave ? "" : "The game saves by itself in here.";
  pauseMenu = buildPauseMenu({
    resume: closeGameMenu,
    save: () => {
      pauseMessage = saveGame(getBrowserStorage(), run) ? "Game saved." : "Could not save.";
      if (cloud !== null && cloud.user !== null) {
        pauseMessage += " " + cloud.statusText();
      }
    },
    canSave,
    wish: typeof WishMenu === "undefined" ? null : () => {
      if (!openWishScreen()) {
        pauseMessage = "Wishes need a quiet moment, not a fight.";
      }
    },
    worldMap: openWorldMapScreen,
    settings: openSettingsScreen,
    quit: () => {
      activeDialogue.close();
      if (game.quitToTitle()) {
        showTitleMenu();
      }
    }
  });
  if (cloud !== null && cloud.status === "waiting") {
    pauseMessage = cloud.statusText();
  }
  return true;
}

function closeGameMenu() {
  if (game.closeMenu()) {
    clearInventoryUiState();
    resumeInputBlocked = true; // keys still held from the menu do not move the player
  }
}

// Switching away from the window pauses a run.
function pauseGame() {
  if (openGameMenu("system")) {
    gameAudio.pauseMusic(); // now, because draw() stops in a hidden tab
  }
}

function openSettingsScreen() {
  if (game.openSettings()) {
    settingsMenu = buildSettingsMenu(settings, applySettings, () => game.closeSettings(),
      getCloudSettingsRows());
  }
}

// Saves the settings and puts them to use at once.
function applySettings() {
  saveSettings(getBrowserStorage(), settings);
  bindings = new KeyBindings(settings.preset);
  gameAudio.applyVolume();
}

function openWorldMapScreen() {
  if (!game.openWorldMap()) {
    return;
  }
  worldMapScreen = new WorldMapScreen(run, (travelled) => {
    if (game.closeWorldMap(travelled) && travelled) {
      clearInventoryUiState();
      clearDyingEnemies();
      resumeInputBlocked = true;
    }
  });
}

// What a landmark just gave, over the world for a few seconds.
function drawLandmarkMessage() {
  if (landmarkMessage === null) {
    return;
  }
  landmarkMessage.frames--;
  if (landmarkMessage.frames <= 0) {
    landmarkMessage = null;
    return;
  }
  push();
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(20);
  const alpha = Math.min(255, landmarkMessage.frames * 6);
  fill(...PALETTE.panel, alpha * 0.8);
  rect(width / 2 - 360, 96, 720, 36, 6);
  fill(...PALETTE.highlight, alpha);
  text(landmarkMessage.text, width / 2, 114);
  pop();
}

// Opens the waypoint's travel menu.
function openTravelScreen() {
  if (!game.openTravel()) {
    return;
  }
  const close = () => {
    if (game.closeTravel()) {
      resumeInputBlocked = true; // keys still held from the menu do not move the player
    }
  };
  travelMenu = buildTravelMenu(run.getRegions(), (region) => {
    if (run.travelTo(region)) {
      clearDyingEnemies();
      close();
    }
  }, close);
}

// Opens the Chaos Spire's floor list, which shares the travel menu's screen.
function openSpireScreen() {
  if (!game.openTravel()) {
    return;
  }
  const close = () => {
    if (game.closeTravel()) {
      resumeInputBlocked = true;
    }
  };
  const stars = SPIRE_FLOORS.map((def, i) => getSpireStars(run.storyProgress, i + 1));
  travelMenu = buildSpireMenu(stars, (floor) => {
    if (run.enterSpire(floor)) {
      clearDyingEnemies();
      close();
    }
  }, close);
}

// True when the NPC runs a shop.
function isMerchant(npc) {
  return npc instanceof Shopkeeper;
}

function openShopScreen(merchant) {
  if (!isMerchant(merchant)) {
    return false;
  }
  return activeShop.open(merchant);
}

// The player's wishing purse for the wish screen: Starlight to spend and where rewards go. It reads
// the current run each time, so a loaded save or a New Run is picked up with no rebuilding.
function makeWishWallet() {
  return {
    getStars: () => (run ? run.getStarlight() : 0),
    spendStars: (n) => (run ? run.spendStarlight(n) : false),
    giveItem: (item) => {
      if (run && item) {
        run.player.inventory.add(item, 1);
        run.autosavePending = true;
      }
    }
  };
}

// Opens the wish screen. Like the shop it needs a quiet moment: not in a fight, a dialogue,
// a cutscene or another screen. Closes the game menu first when it is the pause menu that asked.
function openWishScreen() {
  if (typeof WishMenu === "undefined" || typeof WishState === "undefined" || !game || !game.isPlaying()) {
    return false;
  }
  if (run.player.isDead() || activeDialogue.isActive() || activeShop.isActive()
      || activeTraining.isActive() || activeCutscene.isActive()
      || run.room.enemies.some((e) => !e.isDead())) {
    return false;
  }
  if (game.isMenuOpen()) {
    closeGameMenu();
  }
  activeWish.state = run.wishState; // the pity counters are saved with the run
  return activeWish.open();
}

// Opens the chest within reach, if there is one. An ordinary chest throws out its loot. A locked
// one needs a key of its color from the bag, and without one the player is only told (by the prompt
// over it) what it needs. Returns whether there was a chest to try.
function openNearbyChest() {
  const chest = run.room.chests.find((c) => !c.opened && c.isPlayerNear(run.player));
  if (!chest) {
    return false;
  }
  if (!run.openChest(chest)) {
    gameAudio.playSfx("menu"); // locked, and no key for it
    return true;
  }
  gameAudio.playSfx("chest");
  return true;
}

// The interact key: talks to the nearest NPC (a shopkeeper's or trainer's shop or lessons open when
// the talk ends, see advanceDialogue), or else opens a chest or stores the item underfoot. A
// key in a dialogue is handled by handleDialogueKey instead. Returns whether it did anything.
function interact() {
  if (run.player.isDead()) {
    return false;
  }
  const npc = findNearestNpc(run.room.npcs, run.player);
  if (npc) {
    const pages = typeof storyPagesFor === "function" ? storyPagesFor(npc, run) : null;
    activeDialogue.start(npc, pages ?? undefined);
    return true;
  }
  if (useShrine(run.player, run.room)) {
    gameAudio.playSfx("chest");
    return true;
  }
  if (openNearbyChest()) {
    return true;
  }
  const found = run.useNearbyLandmark();
  if (found !== null) {
    gameAudio.playSfx(found.isNew ? "chest" : "menu");
    if (found.isNew) {
      const gold = found.gold > 0 ? ", " + found.gold + " gold" : "";
      landmarkMessage = {
        text: found.landmark.name + ": +" + found.starlight + " Starlight" + gold
          + (found.bonuses.length > 0 ? " (" + found.bonuses.join("; ") + ")" : ""),
        frames: 240
      };
    }
    return true;
  }
  const drop = findChoiceDrop(run.player, run.room);
  if (drop) {
    if (!storeChoiceDrop(run.player, run.room, drop)) {
      gameAudio.playSfx("menu"); // no room in the bag
      return true;
    }
    recordFoundItem(run.stats, drop.item);
    run.autosavePending = true;
    gameAudio.playSfx("pickup");
    return true;
  }
  if (run.inOverworld() && run.room.isPlayerNearWaypoint(run.player)) {
    openTravelScreen();
    return true;
  }
  if (run.inOverworld() && run.room.isPlayerNearSpire(run.player)) {
    if (run.storyProgress.mainRunCleared) {
      openSpireScreen();
    } else {
      gameAudio.playSfx("menu"); // sealed: the sign over it says why
    }
    return true;
  }
  return false;
}

// The interact key in a dialogue: shows the whole page, picks the highlighted choice or goes on.
// When it closes, keys still held do not act, and a merchant's shop or trainer's lessons open.
function advanceDialogue() {
  const speaker = activeDialogue.npc;
  if (activeDialogue.advance()) {
    return;
  }
  const completed = activeDialogue.completed;
  const flags = activeDialogue.takeRaisedFlags();
  resumeInputBlocked = true;
  const job = activeDialogue.takeJob();
  activeDialogue.takeAction();
  if (completed && job) {
    run.enterStoryDomain(job);
  }
  if (completed && speaker && typeof isStoryNpc === "function" && isStoryNpc(speaker)) {
    recordStoryTalk(run, speaker, flags);
  }
  if (speaker && isMerchant(speaker)) {
    openShopScreen(speaker);
  } else if (speaker instanceof Trainer) {
    activeTraining.open(speaker);
  }
}

// A key while a dialogue is open. Interact or Enter moves it on, up and down (W, S or arrows)
// move the choice highlight, and Escape closes it. Every other key is ignored, so nothing else
// (the inventory, switching weapons) happens mid-conversation.
function handleDialogueKey(action, keyCode) {
  if (action === "pause") {
    activeDialogue.cancel();
    resumeInputBlocked = true;
  } else if (action === "interact" || keyCode === ENTER) {
    advanceDialogue();
  } else if (keyCode === UP_ARROW || keyCode === 87) {
    activeDialogue.moveChoice(-1);
  } else if (keyCode === DOWN_ARROW || keyCode === 83) {
    activeDialogue.moveChoice(1);
  }
}

// The menu of the screen being shown, or null on a screen without one.
function getScreenMenu() {
  if (game.isTitle()) {
    const prompt = getCloudPrompt();
    return prompt === null ? titleMenu : prompt.menu;
  }
  if (game.isSettings()) {
    return settingsMenu;
  }
  if (game.isTravel()) {
    return travelMenu;
  }
  if (game.isWorldMap()) {
    return worldMapScreen.menu;
  }
  return null;
}

// If a file from an update was not copied in (or index.html was not updated to load it), the game
// breaks in confusing ways: the player stuck, or nothing drawn. Each line here is something an
// update added and the file it lives in. Any that are missing mean some files are out of date,
// and the page says which.
const FILES_ADDED_BY_UPDATES = [
  { file: "src/model/elemental-system.js", exists: () => typeof ElementalSystem !== "undefined" },
  { file: "src/model/artifact-system.js", exists: () => typeof rollArtifact !== "undefined" },
  { file: "src/model/skull-domain.js", exists: () => typeof createSkullDomain !== "undefined" },
  { file: "src/model/chaos-spire.js", exists: () => typeof createSpireChamber !== "undefined" },
  { file: "src/view/spire-view.js", exists: () => typeof drawSpireHud !== "undefined" },
  { file: "src/model/character-looks.js", exists: () => typeof CHARACTER_LOOKS !== "undefined" },
  { file: "src/model/party-manager.js", exists: () => typeof PartyManager !== "undefined" },
  { file: "src/view/party-hud-view.js (the newest one)", exists: () => typeof drawMemberPortrait !== "undefined" },
  { file: "src/view/hud-party-view.js", exists: () => typeof drawPartyList !== "undefined" },
  { file: "src/model/ui-manager.js", exists: () => typeof UIManager !== "undefined" },
  { file: "src/view/hud-buttons-art.js", exists: () => typeof hudButtonPiece !== "undefined" },
  { file: "src/view/hotbar-view.js", exists: () => typeof drawHotbar !== "undefined" },
  { file: "src/view/menu-overlay-view.js", exists: () => typeof drawMenuOverlay !== "undefined" },
  { file: "src/model/energy-orb.js", exists: () => typeof EnergyOrb !== "undefined" },
  { file: "src/model/character-abilities.js", exists: () => typeof CHARACTER_ABILITIES !== "undefined" },
  { file: "src/model/story.js", exists: () => typeof storyStageOf !== "undefined" },
  { file: "src/model/story-lines.js", exists: () => typeof STORY_LINES !== "undefined" },
  { file: "src/model/cutscene-engine.js", exists: () => typeof CutscenePlayer !== "undefined" },
  { file: "src/model/cutscene-data.js", exists: () => typeof CUTSCENES !== "undefined" },
  { file: "src/model/cutscene-triggers.js", exists: () => typeof findDueCutscene !== "undefined" },
  { file: "src/model/story-domain.js", exists: () => typeof STORY_DOMAINS !== "undefined" },
  { file: "src/model/atmosphere.js", exists: () => typeof storyAtmosphere !== "undefined" },
  { file: "src/view/atmosphere-view.js", exists: () => typeof drawAtmosphere !== "undefined" },
  { file: "src/controller/cutscene-input.js", exists: () => typeof getCutsceneAction !== "undefined" },
  { file: "src/view/cutscene-art.js", exists: () => typeof letterboxRects !== "undefined" },
  { file: "src/view/cutscene-view.js", exists: () => typeof drawCutsceneOverlay !== "undefined" },
  { file: "src/model/shop.js", exists: () => typeof Shopkeeper !== "undefined" },
  { file: "src/model/shop-menu.js", exists: () => typeof ShopMenu !== "undefined" },
  { file: "src/controller/shop-input.js", exists: () => typeof getShopAction !== "undefined" },
  { file: "src/model/exploration.js", exists: () => typeof useLandmark !== "undefined" },
  { file: "src/model/world-map-menu.js", exists: () => typeof WorldMapScreen !== "undefined" },
  { file: "src/view/world-map-view.js", exists: () => typeof drawWorldMapScreen !== "undefined" },
  { file: "src/model/wish-menu.js", exists: () => typeof WishMenu !== "undefined" },
  { file: "src/controller/wish-input.js", exists: () => typeof getWishAction !== "undefined" },
  { file: "src/view/wish-view.js", exists: () => typeof drawWishScreen !== "undefined" },
  { file: "src/view/shop-view.js", exists: () => typeof drawShopMenu !== "undefined" },
  { file: "src/model/item-catalog.js", exists: () => typeof createCatalogItem !== "undefined" },
  { file: "src/model/height.js", exists: () => typeof stepHeight !== "undefined" },
  { file: "src/view/height-view.js", exists: () => typeof drawShadow !== "undefined" },
  { file: "src/model/experience.js", exists: () => typeof xpForEnemy !== "undefined" },
  { file: "src/view/player-view.js (the newest one)", exists: () => typeof drawXpHud !== "undefined" },
  { file: "src/model/profile.js", exists: () => typeof Profile !== "undefined" },
  { file: "src/model/locks.js", exists: () => typeof createKey !== "undefined" },
  { file: "src/model/dungeon-locks.js", exists: () => typeof stockDungeonLocks !== "undefined" },
  { file: "src/model/trainer.js", exists: () => typeof Trainer !== "undefined" },
  { file: "src/model/training-menu.js", exists: () => typeof TrainingMenu !== "undefined" },
  { file: "src/view/training-view.js", exists: () => typeof drawTrainingMenu !== "undefined" },
  { file: "src/model/player-stats.js (the newest one)", exists: () => typeof applyStatLevels !== "undefined" },
  { file: "src/model/custom-rooms.js", exists: () => typeof loadCustomRooms !== "undefined" },
  { file: "src/model/room-editor.js", exists: () => typeof RoomEditor !== "undefined" },
  { file: "src/model/editor-help.js", exists: () => typeof editorItemHelp !== "undefined" },
  { file: "src/controller/editor-input.js", exists: () => typeof EditorSession !== "undefined" },
  { file: "src/view/editor-view.js", exists: () => typeof drawEditorScreen !== "undefined" },
  { file: "src/editor-screen.js", exists: () => typeof openRoomEditor !== "undefined" },
  { file: "src/model/cloud-sync.js", exists: () => typeof CloudSync !== "undefined" },
  { file: "src/controller/firebase-adapter.js", exists: () => typeof createFirebaseAdapter !== "undefined" },
  { file: "src/controller/cloud-ui.js", exists: () => typeof startCloud !== "undefined" },
  { file: "src/view/cloud-view.js", exists: () => typeof drawCloudChooser !== "undefined" },
  { file: "src/view/ability-view.js", exists: () => typeof drawAbilityOverhead !== "undefined" }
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
  await loadDressingImage();
  await loadOverworldImages();
  await loadEnemySheets();
  await loadMoneySprites();
  await loadItemSprites();
  await loadWeaponSprites();
  await loadChestSprite();
  await loadNpcSprites();
  await loadUiImages();
  await loadHudPartyImage();
  await loadHudIconImages();
  await loadHudButtonImage();
  createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT);
  pixelDensity(1); // one canvas pixel per game pixel, so high density screens do not blur the art
  fitToWindow();
  noSmooth();
  camera = new Camera(CANVAS_WIDTH / WORLD_ZOOM, CANVAS_HEIGHT / WORLD_ZOOM, WORLD_ZOOM);
  buildBackground();
  frameRate(60); // movement is pixels per frame, so keep the frame rate fixed
  game = new Game();
  game.profile = loadProfile(getBrowserStorage()); // what the last visit left: experience and levels
  game.profile.onChange = saveCurrentProfile;
  activeDialogue = new DialogueBox();
  activeCutscene = new CutscenePlayer();
  activeShop = new ShopMenu();
  if (typeof WishMenu !== "undefined" && typeof WishState !== "undefined") {
    activeWish = new WishMenu(makeWishWallet(), new WishState()); // its state is the run's, set on open
  } else {
    activeWish = { isActive: () => false, close() {} }; // wish.js is not there: the screen never opens
  }
  activeTraining = new TrainingMenu();
  settings = loadSettings(getBrowserStorage());
  bindings = new KeyBindings(settings.preset);
  gameAudio = new GameAudio(settings);
  showTitleMenu();
  startCloud(cloudHooks());
  window.addEventListener("blur", pauseGame); // switching away from the window pauses a run
  // The room editor erases with the right mouse button, so the browser's menu stays shut there.
  document.addEventListener("contextmenu", (event) => {
    if (game.isEditor()) {
      event.preventDefault();
    }
  });
  setupDone = true;
}

// Scales the whole page (canvas and any DOM controls) to fit the window and centers it.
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
  // throws, p5 stops its loop for good, so nothing is ever drawn.
  // Skip frames until setup() has finished.
  if (!setupDone) {
    return;
  }
  gameAudio.setMusicPlaying(!game.isRunOnHold());
  background(0);
  updateBackground();
  drawBackground();
  if (debugMenu.open && !game.isPlaying()) {
    debugMenu.close();
  }
  if (game.isTitle()) {
    const prompt = getCloudPrompt();
    if (prompt !== null) {
      drawCloudChooser(prompt);
    } else {
      drawTitleScreen(titleMenu);
      drawCloudStatusLine(getCloudStatusLine());
    }
    return;
  }
  if (game.isCredits()) {
    drawCreditsScreen(game.creditsScroll);
    return;
  }
  if (game.isEditor()) {
    drawEditorFrame();
    return;
  }
  if (game.isSettings()) {
    if (game.settingsReturn === GAME_STATES.MENU) {
      drawRunScene(run);
    }
    drawSettingsScreen(settingsMenu);
    return;
  }
  if (game.isModelSelect()) {
    drawModelMenu(game);
    return;
  }
  if (game.isCustomizing()) {
    drawCustomizeMenu(game);
    return;
  }
  if (game.isTravel()) {
    drawRunScene(run);
    drawTravelScreen(travelMenu);
    return;
  }
  if (game.isWorldMap()) {
    drawRunScene(run);
    drawWorldMapScreen(worldMapScreen);
    return;
  }
  if (game.isDead()) {
    if (game.updateDefeat()) {
      run.respawnAtWaypoint();
      clearDyingEnemies();
      resumeInputBlocked = true; // a key held through the fade does not act
    }
    updateCamera();
    drawRunScene(run);
    if (game.isDead()) {
      drawDefeatFade(game.getDefeatDarkness());
    }
    return;
  }
  if (game.isComplete()) {
    drawRunScene(run); // the world holds still behind the screen
    drawCompletionScreen(completionFrame, run.stats, run.player.element,
      run.player.inventory.gold);
    completionFrame++;
    return;
  }
  if (game.isMenuOpen()) {
    const pointer = canvasPointer();
    updateCamera();
    drawRunScene(run);
    drawMenuOverlay(run, {
      ui: game.ui,
      drag: inventoryDrag,
      selection: inventorySelection,
      infoLines: inventoryInfoLines,
      pointerX: pointer.x,
      pointerY: pointer.y,
      systemMenu: pauseMenu,
      message: pauseMessage
    });
    return;
  }

  const heldInputBlocked = resumeInputBlocked && isGameplayInputHeld(keyIsDown, bindings);
  if (resumeInputBlocked && !heldInputBlocked) {
    resumeInputBlocked = false;
  }
  // With the debug menu open the player stands still, but the room keeps running. A dialogue
  // stops the whole room.
  const inputBlocked = heldInputBlocked || debugMenu.open;
  const none = new p5.Vector(0, 0);
  startDueCutscene();
  const halted = activeDialogue.isActive() || activeShop.isActive() || activeTraining.isActive()
    || activeWish.isActive() || activeCutscene.isActive();
  activeDialogue.update(); // the typewriter runs while the world is halted
  updateCutscene();
  const facing = run.player.facingVector();
  let dead = [];
  // A melee hit freezes the world for a few frames.
  if (halted || !run.feel.consumeHitstop()) {
    dead = run.update({
      move: inputBlocked || halted ? none : getMoveDirection(keyIsDown, bindings),
      fire: inputBlocked || halted ? none : getFireDirection(keyIsDown, bindings, facing),
      melee: !inputBlocked && !halted && isAnyKeyDown(keyIsDown, bindings.keys.melee),
      strafe: !inputBlocked && !halted && isAnyKeyDown(keyIsDown, bindings.keys.strafe),
      skill: !inputBlocked && !halted && isAnyKeyDown(keyIsDown, bindings.keys.elementalSkill),
      burst: !inputBlocked && !halted && isAnyKeyDown(keyIsDown, bindings.keys.elementalBurst),
      frozen: debugMenu.open,
      halted
    });
    // each sound once a frame, however many things made it
    for (const name of new Set(run.sounds)) {
      gameAudio.playSfx(name);
    }
    if (!halted) {
      worldFrame++;
      run.effects.update();
    }
    autosave();
  }
  if (!halted) {
    run.feel.update(); // the shake and the numbers carry on through a freeze
  }
  if (debugTools.invincible && !run.player.isDead()) {
    run.player.health = run.player.maxHealth;
  }
  for (const enemy of dead) {
    startEnemyDeath(enemy); // the model has already removed it from the room
  }
  updateCamera();
  if (!halted) {
    run.trackExploration(); // lifts the fog around the player; cheap unless they enter a new chunk
  }
  drawRunScene(run);
  drawLandmarkMessage();
  if (debugMenu.open) {
    drawDebugMenu(debugMenu);
  }
  // Entering the victory portal leads back out into the world. The first time, the completion
  // screen comes up on the way.
  if (game.isPlaying() && run.hasWon() && !run.player.isDead()) {
    activeDialogue.close();
    debugMenu.close();
    const firstClear = run.completionPending;
    run.finishMainRun();
    autosave();
    clearDyingEnemies();
    updateCamera();
    resumeInputBlocked = true;
    if (firstClear && game.completeRun()) {
      completionFrame = 0;
      resetCompletionParticles();
    }
  }
  if (run.isWiped()) {
    activeDialogue.close();
    activeShop.close();
    activeTraining.close();
    activeWish.close();
    game.playerDied();
  }
}

// Starts the first cutscene that is due, if the moment is a safe one (model/cutscene-triggers.js).
function startDueCutscene() {
  const state = {
    playing: game.isPlaying(),
    dialogue: activeDialogue.isActive(),
    shop: activeShop.isActive() || activeWish.isActive(),
    training: activeTraining.isActive(),
    menuOpen: game.isMenuOpen(),
    debugOpen: debugMenu.open,
    cutscene: activeCutscene.isActive(),
    dead: run.player.isDead(),
    wiped: run.isWiped(),
    liveEnemies: run.room.enemies.filter((e) => !e.isDead()).length
  };
  const script = findDueCutscene(run, state);
  if (script) {
    activeCutscene.start(script, run);
  }
}

// Runs the cutscene on a frame. When one ends, its effects and seen marker are committed together,
// the player gets control back, and a scene it chains to starts.
function updateCutscene() {
  if (!activeCutscene.isActive()) {
    return;
  }
  activeCutscene.update();
  for (const name of activeCutscene.takeSounds()) {
    gameAudio.playSfx(name);
  }
  const result = activeCutscene.takeResult();
  if (!result) {
    return;
  }
  commitCutscene(run, result);
  run.refreshNpcPresence(); // the scene may have ended an act
  resumeInputBlocked = true; // keys held through the scene do not act
  autosave();
  if (run.creditsPending) {
    run.creditsPending = false;
    showTitleMenu(); // so the title is ready, with Continue, when the credits close
    game.showCreditsFromRun();
    return;
  }
  if (result.next && CUTSCENES[result.next]) {
    activeCutscene.start(CUTSCENES[result.next], run, { preview: result.preview });
  }
}

// A key or click during a cutscene: advance the dialogue, ask to skip, or move the choice.
function handleCutsceneAction(act) {
  if (act === "advance") {
    activeCutscene.advance();
  } else if (act === "skip") {
    activeCutscene.requestSkip();
  } else if (act === "choiceUp") {
    activeCutscene.moveChoice(-1);
  } else if (act === "choiceDown") {
    activeCutscene.moveChoice(1);
  }
}

// Points the camera at the player, or where a cutscene has panned it. An area smaller than the
// zoomed view is centered instead.
function updateCamera() {
  const panned = activeCutscene.isActive() ? activeCutscene.view().camera : null;
  const center = panned || run.player.getCenter();
  camera.follow(center.x, center.y, run.room);
}

// Draws the whole run: the world, then the HUD on top of it.
function drawRunScene(run, advanceDeathFades = game.isPlaying() || game.isDead()) {
  drawRunWorld(run, advanceDeathFades);
  drawRunHud(run);
}

// Draws the room and everything standing in it: items, shots, the player, enemies and NPCs.
// Everything here sits at world positions, so it is drawn shifted by the camera.
function drawRunWorld(run, advanceDeathFades) {
  const { player, room } = run;
  push();
  const shake = run.feel.getOffset(settings);
  scale(WORLD_ZOOM);
  translate(shake.x - camera.x, shake.y - camera.y);
  drawRoom(room, getRoomGraphic(room));
  drawRoomFeatures(room); // traps, the shrine and torches
  if (room.area) drawEmbers(room); // animated floor decals, beneath all actors
  if (run.isVictoryPortalActive()) {
    const { x, y, w, h } = room.getVictoryPortalBounds();
    push();
    rectMode(CORNER);
    fill("#9333ea");
    stroke("#c084fc");
    strokeWeight(2);
    // p5 centers the stroke, so inset it to keep the outer edge on the collision bounds.
    rect(x + 1, y + 1, w - 2, h - 2);
    pop();
  }
  const interactKey = bindings.getKeyName("interact");
  for (const chest of room.chests) {
    drawChest(chest, player, interactKey);
  }
  for (const drop of room.items) {
    drawItemDrop(drop);
  }
  for (const area of run.abilityAreas) {
    drawAbilityArea(area); // on the floor, under everyone
  }
  for (const p of run.projectiles) {
    drawProjectile(p);
  }
  for (const p of run.enemyProjectiles) {
    if (isEnemyGroundEffect(p)) {
      drawEnemyProjectile(p); // flat on the floor, so under the enemies
    }
  }
  // The player, NPCs and their shadows are shifted by the camera's gap so they stay aligned with
  // the rest of the world.
  const followGap = () => translate(camera.gapX, camera.gapY);
  // A scene that moves an NPC draws it itself, so the room's own copy is hidden meanwhile.
  const taken = activeCutscene.isActive()
    ? new Set(activeCutscene.view().actors.filter((a) => a.spawned).map((a) => a.name)) : null;
  push();
  followGap();
  for (const npc of room.npcs) {
    if (taken && taken.has(npc.name)) continue;
    if (isNpcBehindPlayer(npc, player)) {
      drawNpcBody(npc);
    }
  }
  if (player.isAirborne()) {
    drawShadow(player.pos.x + player.length / 2, player.pos.y + player.width, player.length, player.z);
  } else {
    drawPlayerWithWeapon(player);
    drawChargeBar(player);
  }
  drawHypnoMark(player);
  for (const npc of room.npcs) {
    if (taken && taken.has(npc.name)) continue;
    if (!isNpcBehindPlayer(npc, player)) {
      drawNpcBody(npc);
    }
  }
  pop();
  for (const e of room.enemies) {
    drawEnemy(e);
    if (debugTools.overlay) {
      drawEnemyDebug(e, room, player);
    }
  }
  drawDyingEnemies(advanceDeathFades); // they hold still on any menu
  for (const p of run.enemyProjectiles) {
    if (!isEnemyGroundEffect(p)) {
      drawEnemyProjectile(p); // in front of the enemies, so a shot is never hidden behind its shooter
    }
  }
  drawCaveStalagmiteTips(room); // over the player and enemies, so they can walk behind a stalagmite
  push();
  followGap();
  if (player.isAirborne()) {
    drawPlayerWithWeapon(player); // in the air they are over everything, enemies they jump over too
  }
  pop();
  if (settings.particles) {
    drawEffects(run.effects.list);
  }
  drawLighting(run);
  drawAtmosphere(storyAtmosphere(storyStageOf(run.storyProgress), run.stage));
  if (activeCutscene.isActive()) {
    const view = activeCutscene.view();
    drawCutsceneActors(view);
    drawCutsceneWorldFx(view);
  }
  for (const area of run.abilityAreas) {
    drawAbilityOverhead(area); // what falls on them, over the dark
  }
  for (const orb of run.energyOrbs) {
    drawEnergyOrb(orb); // they glow, so over the dark
  }
  drawShrinePrompt(room, player, interactKey);
  drawWaypointPrompt(room, player, interactKey);
  drawLandmarks(run, interactKey);
  drawDomainLabels(room);
  drawSpireLabel(room, run.storyProgress, player, interactKey);
  for (const npc of activeCutscene.isActive() ? [] : room.npcs) {
    const verb = isMerchant(npc) ? "Shop" : "Talk";
    drawNpcLabel(npc, player, activeDialogue.isActive(), "[" + interactKey + "] " + verb);
  }
  for (const e of room.enemies) if (e.typeName === "BrassWidow") drawBrassWidowTransition(e);
  drawDamageNumbers(run.feel.getNumbers(settings));
  pop();
}

// Where the player's hitbox is on the screen.
function playerScreenBox(player) {
  return {
    x: (player.pos.x - camera.x) * WORLD_ZOOM,
    y: (player.pos.y - camera.y) * WORLD_ZOOM,
    w: player.length * WORLD_ZOOM,
    h: player.width * WORLD_ZOOM
  };
}

// Draws the HUD, which stays fixed on the screen however the camera moves.
function drawRunHud(run) {
  // A cutscene hides the whole HUD (it knows nothing of the HUD's layout) and draws its own bars,
  // plate and dialogue box.
  if (activeCutscene.isActive()) {
    const view = activeCutscene.view();
    push();
    scale(WORLD_ZOOM);
    const inset = CUTSCENE_LAYOUT.barHeight * (CANVAS_HEIGHT / WORLD_ZOOM) / CUTSCENE_LAYOUT.refHeight;
    drawDialogueBox(view.dialogue, 0, 0, CANVAS_WIDTH / WORLD_ZOOM, CANVAS_HEIGHT / WORLD_ZOOM,
      bindings.getKeyName("interact"), inset);
    pop();
    drawCutsceneOverlay(view, { skip: bindings.getKeyName("pause"), zoom: WORLD_ZOOM });
    return;
  }
  const { player, room } = run;
  drawPartyList(player, MEMBER_ACTIONS.map((a) => bindings.getKeyName(a)));
  drawHealthBar(player);
  // the hotbar makes way for anything that talks or trades at the bottom of the screen
  const talking = activeDialogue.isActive() || activeShop.isActive() || activeTraining.isActive();
  if (game.showsHotbar() && !talking) {
    // see-through while the player is behind it, such as at a door in the bottom wall
    push();
    if (isUnderHud(playerScreenBox(player))) {
      drawingContext.globalAlpha = 0.35;
    }
    drawHotbar(player, {
      skill: bindings.getKeyName("elementalSkill"),
      burst: bindings.getKeyName("elementalBurst"),
      dodge: bindings.getKeyName("dodge"),
      quick: QUICK_ACTIONS.map((a) => bindings.getKeyName(a))
    });
    pop();
  }
  drawShrineBuff(player);
  drawGoldHud(player.inventory);
  drawXpHud(player);
  drawStarlightHud(run);
  drawFirstBossBar(room);
  drawWaveHud(room);
  drawSpireHud(run.spire);
  drawMinimap(run.dungeon, room, player); // in the overworld, a house or Play Test there is no dungeon (null)
  if (game.isPlaying()) {
    drawMenuIcons(null, canvasPointer());
  }
  const choice = findChoiceDrop(player, room);
  if (choice && game.isPlaying() && !player.isDead() && !activeDialogue.isActive()) {
    const wielder = player.party.wielderFor(choice.item);
    drawCompareCard(choice.item, wielder.gear[wielder.slotFor(choice.item)],
      bindings.getKeyName("interact"), player);
  }
  // zoomed like the world, so the text is big enough to read
  push();
  scale(WORLD_ZOOM);
  drawDialogueBox(activeDialogue, 0, 0, CANVAS_WIDTH / WORLD_ZOOM, CANVAS_HEIGHT / WORLD_ZOOM,
    bindings.getKeyName("interact"));
  pop();
  drawShopMenu(activeShop, player.inventory, player); // over everything else, like the inventory screen
  drawTrainingMenu(activeTraining, player);
  if (typeof drawWishScreen === "function") {
    drawWishScreen(activeWish);
  }
}

function clearInventoryUiState() {
  inventoryDrag = null;
  inventorySelection = null;
  inventoryInfoLines = [];
}

// The member whose gear the inventory tab shows.
function shownMember() {
  return run.player.party.members[game.ui.member];
}

// Shows another member's gear.
function showMember(index) {
  game.ui.showMember(index);
  clearInventoryUiState();
  gameAudio.playSfx("menu");
}

// Only one boss bar shows, even if several bosses are alive.
function drawFirstBossBar(room) {
  const boss = room.enemies.find((e) => e.type.boss && !e.isDead());
  if (boss) {
    drawBossBar(boss);
  }
}

function keyPressed() {
  if (!setupDone) {
    return;
  }
  gameAudio.retryMusic();
  if (game.isEditor()) {
    return editorKeyPressed(key, keyCode) ? false : undefined;
  }
  if (game.isPlaying() && !activeShop.isActive() && !activeTraining.isActive() && !activeWish.isActive()
      && isDebugMenuToggleKey(key, keyCode)) {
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
    // The shop screen takes every key while it is open, so the player stays put and Tab, 1 and
    // the like do nothing behind it.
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
  if (game.isPlaying() && activeWish.isActive()) {
    // Like the shop screen: it takes every key while it is open.
    performWishAction(activeWish, getWishAction(key, keyCode));
    if (!activeWish.isActive()) {
      resumeInputBlocked = true;
    }
    return false;
  }
  const menu = getScreenMenu();
  if (menu !== null) {
    const selected = menu.selected;
    if (handleWidgetMenuKey(menu, keyCode)) {
      if (menu.selected !== selected) {
        gameAudio.playSfx("menu");
      }
      return false;
    }
    return;
  }
  if (game.isCredits()) {
    if (keyCode === UP_ARROW || keyCode === 87) {
      game.scrollCredits(-1);
    } else if (keyCode === DOWN_ARROW || keyCode === 83) {
      game.scrollCredits(1);
    } else if (keyCode === ESCAPE || keyCode === BACKSPACE) {
      game.closeCredits();
    }
    return false;
  }
  if (game.isModelSelect()) {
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
      gameAudio.playSfx("menu");
    } else if (action.type === "color") {
      game.cycleHighlightedColor(action.step);
      gameAudio.playSfx("menu");
    } else if (action.type === "hex") {
      game.startHexEntry();
    } else {
      finishCustomizing();
    }
    return false; // Space would scroll the page
  }
  const action = bindings.getAction(keyCode);
  if (game.isPlaying() && activeCutscene.isActive()) {
    // Tab still opens the menu (the scene waits behind it); every other key is the cutscene's.
    if (action === "menu") {
      openGameMenu("inventory");
    } else {
      handleCutsceneAction(getCutsceneAction(action, keyCode));
    }
    return false; // Space and the arrows would scroll the page
  }
  if (game.isPlaying() && activeDialogue.isActive() && !run.player.isDead()) {
    handleDialogueKey(action, keyCode);
    return false; // Space and the arrows would scroll the page
  }
  const menuKey = action === "menu" || action === "pause";
  if (game.isMenuOpen()) {
    handleGameMenuKey(keyCode, menuKey);
    return false; // Tab would move the browser's focus
  }
  if (game.isPlaying()) {
    if (menuKey) {
      openGameMenu(action === "menu" ? "inventory" : "system");
      return false;
    }
    if (action === "wish") {
      openWishScreen();
      return false;
    }
    if (MEMBER_ACTIONS.includes(action)) {
      if (run.player.swapCharacter(MEMBER_ACTIONS.indexOf(action))) {
        gameAudio.playSfx("menu");
      }
      return false;
    }
    if (QUICK_ACTIONS.includes(action)) {
      useQuickSlotAt(QUICK_ACTIONS.indexOf(action));
      return false;
    }
    if (action === "interact" && interact()) {
      return false;
    }
    // Jump. Not while talking: the world is halted then, so the jump would hang in the air. (The
    // shop and lessons screens take every key before this point.)
    if (action === "jump") {
      if (!activeDialogue.isActive()) {
        run.player.jump();
      }
      return false;
    }
    if (action === "dodge") {
      if (!activeDialogue.isActive() && run.player.dodge(getMoveDirection(keyIsDown, bindings))) {
        gameAudio.playSfx("swing");
      }
      return false;
    }
  }
  if (game.isComplete() && keyCode === ENTER) {
    if (isCompletionIntroDone(completionFrame)) {
      game.closeCompletion(); // back to the world
      resumeInputBlocked = true;
    } else {
      completionFrame = COMPLETION_TIMING.end; // skip the intro
    }
    return false;
  }
  if (
    keyCode === LEFT_ARROW || keyCode === RIGHT_ARROW ||
    keyCode === UP_ARROW || keyCode === DOWN_ARROW ||
    keyCode === 32 || keyCode === 9
  ) {
    return false;
  }
}

// Uses a quick slot on the member who is out. An empty slot, or nothing to heal, only clicks.
function useQuickSlotAt(index) {
  const used = useQuickSlot(run.player.inventory, run.player, index);
  gameAudio.playSfx(used ? "pickup" : "menu");
}

// A key while the game menu is open: close it, change tab, or act on the tab that shows.
function handleGameMenuKey(keyCode, menuKey) {
  if (game.ui.picker !== null && game.ui.tab === "party") {
    // the roster picker owns the keys (arrows, Q/E pages) until it closes
    teamChanged(menuKey ? handleTeamKey(27, game.ui, run) : handleTeamKey(keyCode, game.ui, run));
    return;
  }
  if (menuKey) {
    closeGameMenu();
    return;
  }
  const change = getMenuTabAction(keyCode, game.ui.tab);
  if (change !== null) {
    if (change.type === "step") {
      game.ui.moveTab(change.step);
    } else {
      game.ui.setTab(change.id);
    }
    clearInventoryUiState();
    gameAudio.playSfx("menu");
  } else if (game.ui.tab === "inventory") {
    handleInventoryKey(keyCode);
  } else if (game.ui.tab === "party") {
    teamChanged(handleTeamKey(keyCode, game.ui, run));
  } else if (game.ui.tab === "system") {
    const selected = pauseMenu.selected;
    handleWidgetMenuKey(pauseMenu, keyCode);
    if (pauseMenu.selected !== selected) {
      gameAudio.playSfx("menu");
    }
  }
}

// The sound for what happened on the party tab, saving a new team at once (the world is on hold).
function teamChanged(result) {
  if (result === null) {
    return;
  }
  gameAudio.playSfx("menu");
  autosave();
}

// A key on the inventory tab (see getInventoryKeyAction).
function handleInventoryKey(keyCode) {
  const action = getInventoryKeyAction(keyCode, bindings);
  if (action === null) {
    return;
  }
  const ui = game.ui;
  const inventory = run.player.inventory;
  const member = shownMember();
  if (action.type === "member") {
    showMember(action.index);
  } else if (action.type === "move") {
    ui.cursor = moveInventoryCursor(inventory, member, ui.cursor, action.dx, action.dy);
    gameAudio.playSfx("menu");
  } else if (action.type === "use") {
    useInventorySlot(inventory, run.player, inventoryCursorSlot(inventory, member, ui.cursor),
      member);
  } else if (action.type === "level") {
    if (inventory.levelArtifact(inventoryCursorSlot(inventory, member, ui.cursor).item, member)) {
      run.autosavePending = true;
      autosave(); // now, because the world is on hold in the menu
    }
  } else {
    dropInventorySlot(inventory, run.player, run.room,
      inventoryCursorSlot(inventory, member, ui.cursor), member);
  }
  // the keyboard takes over from the mouse, and the box describes the item under the cursor
  ui.hover(-1);
  inventorySelection = null;
  inventoryDrag = null;
  inventoryInfoLines = [];
  const item = inventoryCursorSlot(inventory, shownMember(), ui.cursor).item;
  if (item !== null) {
    inventoryInfoLines = inventoryItemInformation(item, run.player, shownMember());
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
    debugMenu.activate({
      run,
      dialogue: activeDialogue,
      cutscene: activeCutscene,
      closeMenu: () => { debugMenu.close(); resumeInputBlocked = true; }
    });
  } else {
    debugMenu.close();
    resumeInputBlocked = true;
  }
}

function mousePressed() {
  if (game.isEditor()) {
    editorMousePressed();
    return false;
  }
  if (game.isPlaying() && activeCutscene.isActive()) {
    // The HUD is hidden, so a click only moves the scene on.
    handleCutsceneAction(getCutsceneAction(null, 0, mouseButton === LEFT ? "left" : null));
    return false;
  }
  const trading = activeShop.isActive() || activeTraining.isActive() || activeWish.isActive();
  if (areClicksBlocked(debugMenu.open, trading, game.isMenuOpen())) {
    return false;
  }
  const pointer = canvasPointer();
  const icon = game.isPlaying() || game.isMenuOpen() ? hudIconAt(pointer.x, pointer.y) : null;
  if (icon !== null) {
    const action = hudIconAction(icon, game.isMenuOpen(), game.ui.tab);
    if (action === "close") {
      closeGameMenu();
    } else if (action === "switch") {
      game.ui.setTab(icon);
      clearInventoryUiState();
      gameAudio.playSfx("menu");
    } else {
      openGameMenu(icon);
    }
    return false;
  }
  if (game.isPlaying() && !activeDialogue.isActive()) {
    pressHotbar(pointer);
    return;
  }
  if (!game.isMenuOpen()) {
    return;
  }

  const header = menuTabAt(pointer.x, pointer.y);
  if (header !== null) {
    game.ui.setTab(header);
    clearInventoryUiState();
    gameAudio.playSfx("menu");
    return false;
  }
  if (game.ui.tab === "system") {
    pressSystemRow(pointer);
    return false;
  }
  if (game.ui.tab === "party") {
    const bench = run.player.party.bench();
    if (game.ui.picker !== null) {
      const picked = rosterIndexAt(pointer.x, pointer.y, rosterPageOf(game.ui.picker.cursor), bench.length);
      const buttons = rosterPageButtons();
      if (picked !== -1) {
        game.ui.picker.cursor = picked;
        teamChanged(handleTeamKey(13, game.ui, run));
      } else if (uiPointInRect(pointer.x, pointer.y, buttons.prev)) {
        teamChanged(handleTeamKey(81, game.ui, run));
      } else if (uiPointInRect(pointer.x, pointer.y, buttons.next)) {
        teamChanged(handleTeamKey(69, game.ui, run));
      } else {
        game.ui.closePicker();
      }
      return false;
    }
    const slot = teamSwapAt(pointer.x, pointer.y);
    if (slot !== -1) {
      game.ui.teamSlot = slot;
      teamChanged(handleTeamKey(13, game.ui, run));
    }
    return false;
  }
  if (game.ui.tab !== "inventory") {
    return false;
  }

  const tab = inventoryMemberTabAt(run.player.party, pointer.x, pointer.y);
  if (tab !== -1) {
    showMember(tab);
    return false;
  }

  const contextAction = inventoryContextActionAt(
    run.player.inventory,
    run.player,
    inventorySelection,
    pointer.x,
    pointer.y,
    shownMember()
  );
  if (contextAction !== null) {
    const result = performInventoryContextAction(
      run.player.inventory,
      run.player,
      inventorySelection,
      contextAction.id,
      shownMember()
    );
    inventoryInfoLines = result.infoLines;
    if (result.success && contextAction.id === "level") {
      run.autosavePending = true;
      autosave();
    }
    if (result.success && contextAction.id !== "view") {
      inventorySelection = null;
    }
    inventoryDrag = null;
    return false;
  }

  if (inventorySelectionAt(run.player.inventory, shownMember(), pointer.x, pointer.y) === null) {
    inventorySelection = null;
    inventoryInfoLines = [];
  }
  inventoryDrag = beginInventoryDrag(run.player.inventory, shownMember(), pointer.x, pointer.y);
  return false;
}

// A click on a slot of the party list or a quick slot of the strip.
function pressHotbar(pointer) {
  const slot = hudPartySlotAt(pointer.x, pointer.y, run.player.party.members.length);
  if (slot !== -1) {
    if (run.player.swapCharacter(slot)) {
      gameAudio.playSfx("menu");
    }
    return;
  }
  const action = hotbarActionAt(pointer.x, pointer.y);
  if (action === null) {
    return;
  }
  if (action.type === "quick") {
    useQuickSlotAt(action.index);
  }
}

// A click on one of the system tab's rows does it.
function pressSystemRow(pointer) {
  const index = pauseMenu.items.findIndex(
    (item, i) => !item.disabled && uiPointInRect(pointer.x, pointer.y, systemRowRect(i)));
  if (index !== -1) {
    pauseMenu.selected = index;
    pauseMenu.confirm();
  }
}

// Keeps track of the inventory slot under the mouse, for its tooltip.
function mouseMoved() {
  if (!setupDone || !game.isMenuOpen() || game.ui.tab !== "inventory") {
    return;
  }
  const pointer = canvasPointer();
  game.ui.hover(inventorySlotIndexAt(run.player.inventory, shownMember(), pointer.x, pointer.y));
}

function mouseDragged() {
  if (game.isEditor()) {
    editorMouseDragged();
    return false;
  }
}

function mouseReleased() {
  if (game.isEditor()) {
    editorMouseReleased();
    return false;
  }
  if (!game.isMenuOpen() || game.ui.tab !== "inventory" || inventoryDrag === null) {
    inventoryDrag = null;
    return;
  }
  const pointer = canvasPointer();
  if (inventoryDragMoved(inventoryDrag, pointer.x, pointer.y)) {
    finishInventoryDrag(run.player.inventory, shownMember(), inventoryDrag, pointer.x, pointer.y);
    inventorySelection = null;
    inventoryInfoLines = [];
  } else {
    inventorySelection = inventorySelectionAt(
      run.player.inventory,
      shownMember(),
      inventoryDrag.startX,
      inventoryDrag.startY
    );
    inventoryInfoLines = [];
  }
  inventoryDrag = null;
  return false;
}
