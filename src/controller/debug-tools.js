// Testing aids for the sketch, kept out of the game code. Everything is reached from the debug
// menu (F3, F4 or `, see debug-menu.js). Load this after enemy-types.js.

const debugTools = {
  overlay: false, // hitboxes and detection circles for enemies, toggled from the debug menu
  invincible: false // the sketch refills the player's health every frame
};
