// Which keys do what. Each preset lists the key codes of every action.
// Letters are their capital's code (W 87), Space 32, Shift 16, Esc 27, arrows 37 to 40.
// Every key the game plays with is listed here, so a key belongs to one action only (the specs check
// it). Menus read their own keys (Enter, Space and so on) and are not part of this.

const KEY_PRESETS = Object.freeze({
  classic: Object.freeze({
    moveUp: [87],
    moveDown: [83],
    moveLeft: [65],
    moveRight: [68],
    melee: [74], // J
    fire: [75], // K, shoots the way the player faces
    strafe: [76], // L
    interact: [70], // F
    menu: [9], // Tab, the game menu on its inventory tab
    pause: [27], // Esc, the game menu on its system tab
    member1: [49], // 1
    member2: [50], // 2
    member3: [51], // 3
    quick1: [52], // 4
    quick2: [53], // 5
    quick3: [54], // 6
    elementalSkill: [69], // E
    elementalBurst: [81], // Q
    jump: [32], // Space
    dodge: [16], // Shift
    wish: [80] // P, the wish screen
  }),
  twinStick: Object.freeze({
    moveUp: [87],
    moveDown: [83],
    moveLeft: [65],
    moveRight: [68],
    fireUp: [38],
    fireDown: [40],
    fireLeft: [37],
    fireRight: [39],
    interact: [70], // F
    menu: [9], // Tab, the game menu on its inventory tab
    pause: [27], // Esc, the game menu on its system tab
    member1: [49], // 1
    member2: [50], // 2
    member3: [51], // 3
    quick1: [52], // 4
    quick2: [53], // 5
    quick3: [54], // 6
    elementalSkill: [69], // E
    elementalBurst: [81], // Q
    jump: [32], // Space
    dodge: [16], // Shift
    wish: [80] // P, the wish screen
  })
});

// The party actions, in the order of the party: member1 brings out the first member.
const MEMBER_ACTIONS = Object.freeze(["member1", "member2", "member3"]);
// The quick slot actions, in the order of the hotbar.
const QUICK_ACTIONS = Object.freeze(["quick1", "quick2", "quick3"]);

// How a key that is not a letter is named in a prompt.
const KEY_NAMES = Object.freeze({
  9: "Tab", 13: "Enter", 16: "Shift", 27: "Esc", 32: "Space",
  37: "Left", 38: "Up", 39: "Right", 40: "Down"
});

class KeyBindings {
  constructor(preset = "twinStick") {
    if (!KEY_PRESETS[preset]) {
      throw new RangeError("unknown controls preset: " + preset);
    }
    this.keys = {}; // action -> key codes, a copy so rebinding leaves the preset alone
    for (const action of Object.keys(KEY_PRESETS[preset])) {
      this.keys[action] = KEY_PRESETS[preset][action].slice();
    }
  }

  // The name of an action's first key, for prompts: the letter, or Space, Shift and so on.
  getKeyName(action) {
    const code = this.keys[action][0];
    return KEY_NAMES[code] || String.fromCharCode(code);
  }

  // The action a key is bound to, or null.
  getAction(keyCode) {
    for (const action of Object.keys(this.keys)) {
      if (this.keys[action].includes(keyCode)) {
        return action;
      }
    }
    return null;
  }

  // Makes keyCode the only key of an action. A key belongs to one action, so it is taken from its
  // old one, which gets this action's old keys if it would have none left. False for an action
  // this preset does not have.
  rebind(action, keyCode) {
    if (!this.keys[action]) {
      return false;
    }
    const oldKeys = this.keys[action];
    for (const other of Object.keys(this.keys)) {
      if (other !== action && this.keys[other].includes(keyCode)) {
        this.keys[other] = this.keys[other].filter((code) => code !== keyCode);
        if (this.keys[other].length === 0) {
          this.keys[other] = oldKeys;
        }
      }
    }
    this.keys[action] = [keyCode];
    return true;
  }
}
