// Colours for the playermodel and customization screens. This file draws nothing, so Jasmine can load it.

const MENU_ACCENT = [100, 112, 148]; // a neutral slate for the arrows, cards and title
const MENU_CARD_BASE = Object.freeze([16, 16, 32]); // the dark a card is before it takes on the accent colour
// A colour part of the way from one colour to another: amount 0 is `from`, 1 is `to`.
function blendToward(from, to, amount) {
  return from.map((channel, i) => Math.round(channel + (to[i] - channel) * amount));
}

// The fill of a card: dark, with some of the accent colour mixed in. A selected card takes more of
// it.
function getCardFill(accent, selected) {
  return blendToward(MENU_CARD_BASE.slice(), accent, selected ? 0.3 : 0.16);
}
