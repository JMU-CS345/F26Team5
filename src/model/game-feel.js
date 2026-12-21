// What makes a hit feel heavy: a short freeze, a screen shake and floating damage numbers. No p5
// drawing calls.

const HITSTOP_FRAMES = 3; // the world stands still this long after a melee hit
const MELEE_SHAKE = 3; // pixels the screen can move either way
const SHOT_SHAKE = 1.5;
const STOMP_SHAKE = 5; // screen shake from a Metal Jelly landing
const SHAKE_DECAY = 0.8; // the shake keeps this much of its size each frame
const DAMAGE_NUMBER_FRAMES = 40;

class GameFeel {
  constructor() {
    this.clear();
  }

  clear() {
    this.hitstop = 0; // frames of freeze left
    this.shake = 0;
    this.offset = { x: 0, y: 0 }; // where the shake has the screen this frame
    this.numbers = []; // { x, y, amount, age }
  }

  // A hit that took amount health at (x, y). Only a melee hit freezes the game.
  addHit(x, y, amount, melee, blocked = false) {
    if (melee) {
      this.hitstop = HITSTOP_FRAMES;
      this.shake = Math.max(this.shake, MELEE_SHAKE);
    } else {
      this.shake = Math.max(this.shake, SHOT_SHAKE);
    }
    this.numbers.push({ x, y, amount, age: 0, ...(blocked ? { blocked: true } : {}) });
  }

  // Damage that did not come from a blow, like a burn tick: a number, with no freeze or shake.
  addNumber(x, y, amount, element = null) {
    this.numbers.push({ x, y, amount, age: 0, element });
  }

  // A word floating up from (x, y), like the name of a reaction, in the element's color.
  addLabel(x, y, label, element = null) {
    this.numbers.push({ x, y, amount: 0, age: 0, element, label });
  }

  // Uses up one frame of freeze. True while the world should stand still.
  consumeHitstop() {
    if (this.hitstop === 0) {
      return false;
    }
    this.hitstop--;
    return true;
  }

  // Call once per frame.
  update() {
    this.offset = {
      x: (Math.random() * 2 - 1) * this.shake,
      y: (Math.random() * 2 - 1) * this.shake
    };
    this.shake *= SHAKE_DECAY;
    if (this.shake < 0.5) {
      this.shake = 0;
    }
    for (const number of this.numbers) {
      number.age++;
    }
    this.numbers = this.numbers.filter((number) => number.age < DAMAGE_NUMBER_FRAMES);
  }

  // How far to move the screen, which is nowhere with shake switched off.
  getOffset(settings) {
    if (!settings.shake) {
      return { x: 0, y: 0 };
    }
    return this.offset;
  }

  // The damage numbers to show, which is none with them switched off.
  getNumbers(settings) {
    if (!settings.damageNumbers) {
      return [];
    }
    return this.numbers;
  }
}
