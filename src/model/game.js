// Game state model. No p5 drawing calls, so Jasmine can test it without a canvas.
// Tracks which screen the game is on, and the playermodel and appearance the player picked for
// the party.

const GAME_STATES = Object.freeze({
  TITLE: "title", // the first screen
  SETTINGS: "settings", // opened from the title or the pause menu
  CREDITS: "credits", // opened from the title
  EDITOR: "editor", // the room editor, opened from the title
  MENU: "menu", // the game menu is up and the run is on hold (ui-manager.js)
  MODEL: "model", // character creator, step 1: pick a playermodel
  CUSTOMIZE: "customize", // character creator, step 2: pick the look (#23)
  PLAYING: "playing",
  DEAD: "dead", // the party is down: a short fade, then back to the last waypoint
  TRAVEL: "travel", // the waypoint's list of regions
  WISH: "wish", // the Wish screen, opened from the game menu (wish-menu.js)
  WORLD_MAP: "worldMap", // the world map and fast travel, opened from the game menu
  COMPLETE: "complete" // the main run is won: the completion screen
});

// How long the "party defeated" fade lasts. The player respawns halfway, while the screen is dark.
const DEFEAT_FADE_FRAMES = 90;

class Game {
  constructor() {
    this.state = GAME_STATES.TITLE;
    this.settingsReturn = GAME_STATES.TITLE; // the screen Settings goes back to
    this.ui = new UIManager(); // the game menu: its tab, cursor and hovered slot
    this.creditsScroll = 0; // the first line of the credits on screen
    this.selectedModel = null;
    this.menuIndex = 0; // which choice is highlighted on the playermodel screen or in the creator
    this.defeatFrames = 0; // frames into the "party defeated" fade
    this.hexBuffer = null; // the hex digits typed so far in the character creator, or null when not typing one
    this.appearance = makeAppearance(); // kept between runs, so it starts as last time's look
    this.profile = new Profile(); // experience and levels, kept between runs (profile.js)
  }

  // The choices on the current menu screen: the playermodels (left to right) on the model screen
  // and the parts of the look (top to bottom) in the character creator.
  // Empty on every other screen.
  getMenuChoices() {
    if (this.isModelSelect()) {
      return PLAYER_MODEL_NAMES;
    }
    if (this.isCustomizing()) {
      return CUSTOMIZE_PARTS; // the rows of the character creator, top to bottom
    }
    return [];
  }

  // The highlighted choice, or null when the screen has none.
  getHighlightedChoice() {
    const choices = this.getMenuChoices();
    return choices.length === 0 ? null : choices[this.menuIndex];
  }

  // Moves the highlight by step (-1 for left or up, 1 for right or down). It wraps round at the ends. Returns
  // false when the screen has no choices.
  moveMenuCursor(step) {
    const count = this.getMenuChoices().length;
    if (count === 0 || this.isEnteringHex()) {
      return false;
    }
    this.menuIndex = (((this.menuIndex + step) % count) + count) % count;
    return true;
  }

  // Picks the highlighted model on the model screen. Returns false when there is nothing to pick.
  confirmMenuChoice() {
    if (this.isModelSelect()) {
      return this.selectModel(this.getHighlightedChoice());
    }
    return false;
  }

  isTitle() {
    return this.state === GAME_STATES.TITLE;
  }

  isSettings() {
    return this.state === GAME_STATES.SETTINGS;
  }

  isCredits() {
    return this.state === GAME_STATES.CREDITS;
  }

  isMenuOpen() {
    return this.state === GAME_STATES.MENU;
  }

  // True while a run waits behind the game menu, or the settings opened from it.
  isRunOnHold() {
    return this.isMenuOpen() || this.isWish() || this.isWorldMap()
      || (this.isSettings() && this.settingsReturn === GAME_STATES.MENU);
  }

  isEditor() {
    return this.state === GAME_STATES.EDITOR;
  }

  // The room editor opens from the title screen and goes back to it.
  openEditor() {
    if (!this.isTitle()) {
      return false;
    }
    this.state = GAME_STATES.EDITOR;
    return true;
  }

  closeEditor() {
    if (!this.isEditor()) {
      return false;
    }
    this.state = GAME_STATES.TITLE;
    return true;
  }

  // New Run on the title screen: on to the start of the character creator.
  startNewRun() {
    if (!this.isTitle()) {
      return false;
    }
    this.resetChoices();
    this.state = GAME_STATES.MODEL;
    return true;
  }

  // Continue on the title screen: takes the model and look from a saved game (loadSave in
  // save-game.js) and goes straight to playing. The sketch makes the run. Restart Run then starts a
  // new run with the same choices.
  continueRun(save) {
    if (!this.isTitle() || save === null || typeof save !== "object" || !save.player) {
      return false;
    }
    const { modelName, appearance } = save.player;
    if (!PLAYER_MODEL_NAMES.includes(modelName)) {
      return false;
    }
    this.resetChoices();
    this.selectedModel = modelName;
    this.appearance = makeAppearance(appearance);
    this.state = GAME_STATES.PLAYING;
    return true;
  }

  // Back (Esc) on the model screen goes to the title. Returns false anywhere else.
  menuBack() {
    if (!this.isModelSelect()) {
      return false;
    }
    this.state = GAME_STATES.TITLE;
    this.menuIndex = 0;
    return true;
  }

  openSettings() {
    if (!this.isTitle() && !this.isMenuOpen()) {
      return false;
    }
    this.settingsReturn = this.state;
    this.state = GAME_STATES.SETTINGS;
    return true;
  }

  closeSettings() {
    if (!this.isSettings()) {
      return false;
    }
    this.state = this.settingsReturn;
    return true;
  }

  openCredits() {
    if (!this.isTitle()) {
      return false;
    }
    this.creditsScroll = 0;
    this.state = GAME_STATES.CREDITS;
    return true;
  }

  // The credits, rolled from a run (the epilogue's last cutscene); closing them goes to the title.
  showCreditsFromRun() {
    if (!this.isPlaying()) {
      return false;
    }
    this.ui.close();
    this.resetChoices();
    this.creditsScroll = 0;
    this.state = GAME_STATES.CREDITS;
    return true;
  }

  closeCredits() {
    if (!this.isCredits()) {
      return false;
    }
    this.state = GAME_STATES.TITLE;
    return true;
  }

  // Scrolls the credits up (-1) or down (1) a line, stopping at the ends.
  scrollCredits(step) {
    if (!this.isCredits()) {
      return false;
    }
    const last = Math.max(0, getCreditsLines().length - CREDITS_VISIBLE_LINES);
    this.creditsScroll = Math.min(last, Math.max(0, this.creditsScroll + step));
    return true;
  }

  // Opens the game menu on a tab, showing the gear of the member at that index.
  openMenu(tab, member = 0) {
    if (!this.isPlaying()) {
      return false;
    }
    this.state = GAME_STATES.MENU;
    this.ui.open(tab, member);
    return true;
  }

  closeMenu() {
    if (!this.isMenuOpen()) {
      return false;
    }
    this.state = GAME_STATES.PLAYING;
    this.ui.close();
    return true;
  }

  quitToTitle() {
    if (!this.isMenuOpen()) {
      return false;
    }
    this.ui.close();
    this.resetChoices();
    this.state = GAME_STATES.TITLE;
    return true;
  }

  isModelSelect() {
    return this.state === GAME_STATES.MODEL;
  }

  // The customization screen, the last step of the character creator.
  isCustomizing() {
    return this.state === GAME_STATES.CUSTOMIZE;
  }

  isPlaying() {
    return this.state === GAME_STATES.PLAYING;
  }

  // The hotbar is up wherever a room is being played, which includes the room editor's Play Test.
  showsHotbar() {
    return this.isPlaying() || this.isDead() || this.isEditor();
  }

  isDead() {
    return this.state === GAME_STATES.DEAD;
  }

  // Picks a playermodel and moves on to the customization screen. Only works on the model screen,
  // and only for a real model, so a stray key press cannot change it mid-game.
  selectModel(modelName) {
    if (!this.isModelSelect() || !PLAYER_MODEL_NAMES.includes(modelName)) {
      return false;
    }
    this.selectedModel = modelName;
    this.state = GAME_STATES.CUSTOMIZE;
    this.menuIndex = 0;
    return true;
  }

  // Sets one part of the look (body, eyes, shirt or pants) to a hex color like "#3c78e6".
  // Only works on the customization screen, and only for a real part and a valid color.
  changeAppearance(part, hex) {
    if (!this.isCustomizing() || !APPEARANCE_PARTS.includes(part) || !isValidHex(hex)) {
      return false;
    }
    this.appearance = setAppearanceColor(this.appearance, part, hex);
    return true;
  }

  isEnteringHex() {
    return this.hexBuffer !== null;
  }

  // Starts typing a hex code for the highlighted part, in the character creator. Returns false
  // anywhere else.
  startHexEntry() {
    if (!this.isCustomizing()) {
      return false;
    }
    this.hexBuffer = "";
    return true;
  }

  // Adds one hex digit (0-9, a-f, either case) to the code being typed, up to six. Returns whether it
  // was added.
  typeHexDigit(digit) {
    if (!this.isEnteringHex() || this.hexBuffer.length >= 6 || !/^[0-9a-fA-F]$/.test(digit)) {
      return false;
    }
    this.hexBuffer += digit.toLowerCase();
    return true;
  }

  // Deletes the last digit typed. Returns whether there was one.
  deleteHexDigit() {
    if (!this.isEnteringHex() || this.hexBuffer.length === 0) {
      return false;
    }
    this.hexBuffer = this.hexBuffer.slice(0, -1);
    return true;
  }

  // Stops typing and keeps the part's color as it was.
  cancelHexEntry() {
    this.hexBuffer = null;
  }

  // The color the digits typed so far make, like "#ffcc99", or null while they are not three or six
  // digits. The screen shows it as a preview.
  getHexEntryColor() {
    return this.isEnteringHex() ? normalizeHex("#" + this.hexBuffer) : null;
  }

  // Sets the highlighted part to the typed code and stops typing. A code that is not three or six
  // digits is not applied and typing carries on (returns false). Enter with nothing typed gives up.
  confirmHexEntry() {
    if (!this.isEnteringHex()) {
      return false;
    }
    if (this.hexBuffer === "") {
      this.hexBuffer = null;
      return false;
    }
    const color = this.getHexEntryColor();
    if (color === null) {
      return false;
    }
    this.appearance = setAppearanceColor(this.appearance, this.getHighlightedChoice(), color);
    this.hexBuffer = null;
    return true;
  }

  // In the character creator, moves the highlighted part (body, eyes, shirt or pants) to the next
  // color in its palette (step 1) or the previous one (step -1). Returns false anywhere else.
  cycleHighlightedColor(step) {
    if (!this.isCustomizing() || this.isEnteringHex()) {
      return false;
    }
    this.appearance = cyclePaletteColor(this.appearance, this.getHighlightedChoice(), step);
    return true;
  }

  // Finishes the character creator and starts the run.
  finishCustomization() {
    if (!this.isCustomizing()) {
      return false;
    }
    this.hexBuffer = null;
    this.state = GAME_STATES.PLAYING;
    return true;
  }

  isTravel() {
    return this.state === GAME_STATES.TRAVEL;
  }

  openTravel() {
    if (!this.isPlaying()) {
      return false;
    }
    this.state = GAME_STATES.TRAVEL;
    return true;
  }

  isWish() {
    return this.state === GAME_STATES.WISH;
  }

  isWorldMap() {
    return this.state === GAME_STATES.WORLD_MAP;
  }

  // The Wish screen and the world map open from the game menu and go back to it.
  openWish() {
    if (!this.isMenuOpen()) {
      return false;
    }
    this.state = GAME_STATES.WISH;
    return true;
  }

  closeWish() {
    if (!this.isWish()) {
      return false;
    }
    this.state = GAME_STATES.MENU;
    return true;
  }

  openWorldMap() {
    if (!this.isMenuOpen()) {
      return false;
    }
    this.state = GAME_STATES.WORLD_MAP;
    return true;
  }

  // Leaves the world map: back to the game menu, or straight to playing after a fast travel.
  closeWorldMap(travelled = false) {
    if (!this.isWorldMap()) {
      return false;
    }
    if (travelled) {
      this.state = GAME_STATES.PLAYING;
      this.ui.close();
    } else {
      this.state = GAME_STATES.MENU;
    }
    return true;
  }

  closeTravel() {
    if (!this.isTravel()) {
      return false;
    }
    this.state = GAME_STATES.PLAYING;
    return true;
  }

  // Called once the death animation has finished.
  playerDied() {
    if (!this.isPlaying()) {
      return false;
    }
    this.state = GAME_STATES.DEAD;
    this.defeatFrames = 0;
    return true;
  }

  // One frame of the "party defeated" fade. Returns true on the one frame, halfway through, when
  // the caller should respawn the player. Play carries on when the fade is over.
  updateDefeat() {
    if (!this.isDead()) {
      return false;
    }
    this.defeatFrames++;
    if (this.defeatFrames >= DEFEAT_FADE_FRAMES) {
      this.state = GAME_STATES.PLAYING;
    }
    return this.defeatFrames === DEFEAT_FADE_FRAMES / 2;
  }

  // How dark the fade is, from 0 up to 1 (at the halfway point) and back down.
  getDefeatDarkness() {
    return Math.max(0, 1 - Math.abs(this.defeatFrames / (DEFEAT_FADE_FRAMES / 2) - 1));
  }

  isComplete() {
    return this.state === GAME_STATES.COMPLETE;
  }

  // Called once the Archmage is beaten for the first time. Shows the completion screen.
  completeRun() {
    if (!this.isPlaying()) {
      return false;
    }
    this.state = GAME_STATES.COMPLETE;
    return true;
  }

  // Leaving the completion screen goes back to the world, which carries on.
  closeCompletion() {
    if (!this.isComplete()) {
      return false;
    }
    this.state = GAME_STATES.PLAYING;
    return true;
  }

  // Forgets the picks made for the last run. The appearance is kept, so the customization screen
  // starts on the last look.
  resetChoices() {
    this.selectedModel = null;
    this.menuIndex = 0;
    this.hexBuffer = null;
  }
}
