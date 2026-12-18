// Where each piece of the party list and health bar art sits on assets/ui/hud-party.png, and the
// small pure choices the drawing makes (which look a slot has, which fill a bar uses). This file
// draws nothing, so Jasmine can load it. The sheet is drawn by tools/make-hud-party-art.mjs: change
// a position there and here together. Load it before hud-party-view.js.

const HUD_PARTY_SHEET = "assets/ui/hud-party.png";

// The 9-slice frames: { x, y, size (square), corner } in art pixels. The lit slot is white so it can
// be tinted with the member's element colour.
const HUD_PARTY_FRAMES = Object.freeze({
  slot: Object.freeze({ x: 0, y: 0, size: 16, corner: 6 }),
  slotLit: Object.freeze({ x: 16, y: 0, size: 16, corner: 6 }),
  slotDim: Object.freeze({ x: 32, y: 0, size: 16, corner: 6 }),
  bar: Object.freeze({ x: 48, y: 0, size: 5, corner: 2 })
});

// Flat bar fills, 4 x 8 art pixels each, stretched along the bar: { x, y, w, h }.
const HUD_PARTY_FILLS = Object.freeze({
  health: Object.freeze({ x: 0, y: 16, w: 4, h: 8 }),
  low: Object.freeze({ x: 4, y: 16, w: 4, h: 8 }),
  down: Object.freeze({ x: 8, y: 16, w: 4, h: 8 }),
  armour: Object.freeze({ x: 12, y: 16, w: 4, h: 8 }),
  xp: Object.freeze({ x: 16, y: 16, w: 4, h: 8 }),
  flash: Object.freeze({ x: 20, y: 16, w: 4, h: 8 })
});

// The key badges, 10 x 10 art pixels.
const HUD_PARTY_BADGES = Object.freeze({
  normal: Object.freeze({ x: 0, y: 24, size: 10 }),
  lit: Object.freeze({ x: 10, y: 24, size: 10 })
});

const HUD_PARTY_SCALE = 2; // one art pixel is a 2 x 2 block, like the sprites
const HUD_LOW_HEALTH = 0.3; // at or under this share of health the bar warns

// How a party slot looks. Returns { lit, dim, down, frame ("slotLit" | "slot" | "slotDim") }: the
// member who is out is lit, the rest dimmed; a downed member is greyed whichever they are.
function hudSlotLook(index, activeIndex, isDown) {
  const lit = index === activeIndex && !isDown;
  return { lit, dim: !lit, down: isDown, frame: lit ? "slotLit" : isDown ? "slotDim" : "slot" };
}

// Which fill a health bar uses: "down" for a member who is out, "low" at or under HUD_LOW_HEALTH,
// else "health".
function hudHealthFillKind(ratio, isDown) {
  if (isDown) {
    return "down";
  }
  return ratio <= HUD_LOW_HEALTH ? "low" : "health";
}

// How many pixels of a bar `width` wide the share `ratio` (0 to 1) fills, whole pixels, never over
// the bar. Anything above zero shows at least 1 pixel.
function hudFillWidth(width, ratio) {
  const clamped = Math.min(1, Math.max(0, ratio));
  if (clamped === 0) {
    return 0;
  }
  return Math.min(width, Math.max(1, Math.round(width * clamped)));
}

// "health / max" for a member, health rounded to a tenth (healing leaves fractions), or "Down".
function hudHealthText(health, maxHealth, isDown) {
  if (isDown) {
    return "Down";
  }
  return Math.round(health * 10) / 10 + " / " + Math.round(maxHealth * 10) / 10;
}
