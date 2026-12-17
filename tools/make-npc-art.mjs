// Builds the 16x32 NPC sprites in assets/npc from the player's standing frame (by Vincent Barr):
// recolored skin, eyes, shirt, pants and shoes, plus pixel accessories. Then an outline pass
// (black, like the player) and a light-from-top-left shading pass give each material four tones,
// as docs/art-style.md asks. The game never runs this; it only loads the PNGs it writes.
//
// Run it from anywhere with Node 18 or later. It needs no packages:
//   node tools/make-npc-art.mjs                  writes assets/npc/<name>.png
//   node tools/make-npc-art.mjs <dir> [sheet]    writes to <dir>, and a 6x preview sheet of all
//                                                the sprites on grass to [sheet] if given
// To change an NPC, edit its colors in BODY and its accessories in NPCS, run it, and check the
// sheet. To add one, add it to both, run it, and register the name in NPC_ART
// (src/view/npc-art.js).
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const W = 16;
const H = 32;
const OUTLINE = "#000000";

// The player's standing-down frame, read from assets/player (16x32 Player.png and its layers).
// O outline, S skin, E eye, H shirt, P pants, F shoes, . empty.
const BASE = [
  "................",
  "................",
  "......OOOO......",
  ".....OSSSSO.....",
  "....OSSSSSSO....",
  "....OSSSSSSO....",
  "...OSSSSSSSSO...",
  "...OSSESSESSO...",
  "...OSSESSESSO...",
  "...OSSESSESSO...",
  "....OSSSSSSO....",
  "....OSSSSSSO....",
  ".....OSSSSO.....",
  "....OHOOOOHO....",
  "...OHHHHHHHHO...",
  "..OHHHHHHHHHHO..",
  "..OHHHHHHHHHHO..",
  ".OHHHHHHHHHHHHO.",
  ".OHHHHHHHHHHHHO.",
  ".OHHHHHHHHHHHHO.",
  ".OHHHHHHHHHHHHO.",
  ".OSSOHHHHHHOSSO.",
  ".OSSOPPPPPPOSSO.",
  "..OOOPPPPPPOOO..",
  "....OPPOOPPO....",
  "....OPPOOPPO....",
  "....OPPOOPPO....",
  "....OPPOOPPO....",
  "....OPPOOPPO....",
  "...OFFFOOFFFO...",
  "..OFFFFOOFFFFO..",
  "...OOOO..OOOO..."
];

// ---------- a tiny drawing kit on a 16x32 grid of "#rrggbb" or null ----------

function makeSprite(colors) {
  const material = { O: OUTLINE, S: colors.skin, E: colors.eyes, H: colors.shirt,
    P: colors.pants, F: colors.shoes };
  const grid = BASE.map((row) => [...row].map((ch) => (ch === "." ? null : material[ch])));
  return { grid };
}

function set(s, x, y, c) {
  if (x >= 0 && x < W && y >= 0 && y < H) {
    s.grid[y][x] = c;
  }
}

// Paints rows of text starting at row y: each character is looked up in key, " " leaves the
// pixel alone, "O" is the outline color and "_" clears it.
function stamp(s, y, rows, key) {
  rows.forEach((row, dy) => {
    [...row].forEach((ch, x) => {
      if (ch === " ") return;
      if (ch === "_") set(s, x, y + dy, null);
      else if (ch === "O") set(s, x, y + dy, OUTLINE);
      else set(s, x, y + dy, key[ch]);
    });
  });
}

// ---------- accessories ----------

const hair = {
  short(s, c) {
    stamp(s, 2, [
      "      aaaa      ",
      "     aaaaaa     ",
      "    aaaaaaaa    ",
      "    a      a    ",
      "   Oa      aO   "
    ], { a: c });
  },
  messy(s, c) {
    stamp(s, 1, [
      "     a  a       ",
      "    Oaaaaa      ",
      "    aaaaaaa     ",
      "    aaaaaaaa    ",
      "    aa a  aa    ",
      "   Oa      aO   "
    ], { a: c });
  },
  long(s, c) {
    stamp(s, 2, [
      "      aaaa      ",
      "     aaaaaa     ",
      "    aaaaaaaa    ",
      "   aaa    aaa   ",
      "   aa      aa   ",
      "   aa      aa   ",
      "   aa      aa   ",
      "   aa      aa   ",
      "   Oa      aO   ",
      "    a      a    ",
      "    a      a    ",
      "    a      a    "
    ], { a: c });
  },
  // A bald crown with hair left at the sides.
  sides(s, c) {
    stamp(s, 6, [
      "   Oa      aO   ",
      "   Oa      aO   ",
      "   Oa      aO   "
    ], { a: c });
  }
};

function beard(s, c, long = false) {
  stamp(s, 10, [
    "     abbbba     ",
    "     aaaaaa     ",
    "      aaaa      "
  ], { a: c, b: c });
  if (long) {
    stamp(s, 13, [
      "     aaaaaa     ",
      "     aaaaaa     ",
      "      aaaa      ",
      "      aaaa      ",
      "       aa       "
    ], { a: c });
  }
}

function mustache(s, c) {
  stamp(s, 10, ["     aaaaaa     "], { a: c });
}

const hats = {
  wizard(s, c, band) {
    stamp(s, 0, [
      "         a      ",
      "        aa      ",
      "       aaa      ",
      "      aaaaa     ",
      "     bbbbbb     ",
      "   aaaaaaaaaa   ",
      "    OOOOOOOO    "
    ], { a: c, b: band });
  },
  straw(s, c, band) {
    stamp(s, 1, [
      "      aaaa      ",
      "     aaaaaa     ",
      "     bbbbbb     ",
      "  aaaaaaaaaaaa  ",
      "   OOOOOOOOOO   "
    ], { a: c, b: band });
  },
  helmet(s, c) {
    stamp(s, 1, [
      "      aaaa      ",
      "     aaaaaa     ",
      "    aaaaaaaa    ",
      "    aaaaaaaa    ",
      "   aaaaaaaaaa   ",
      "   Oa  aa  aO   ",
      "   Oa  aa  aO   "
    ], { a: c });
  },
  scarf(s, c) {
    stamp(s, 2, [
      "      aaaa      ",
      "     aaaaaa     ",
      "    aaaaaaaa    ",
      "    aaaaaaaaaa  ",
      "            aa  "
    ], { a: c });
  },
  bandana(s, c) {
    stamp(s, 4, [
      "    aaaaaaaa    ",
      "    aaaaaaaaa   ",
      "            aa  "
    ], { a: c });
  },
  fur(s, c, trim) {
    stamp(s, 1, [
      "      aaaa      ",
      "     aaaaaa     ",
      "    aaaaaaaa    ",
      "   bbbbbbbbbb   ",
      "   Ob      bO   "
    ], { a: c, b: trim });
  }
};

// A hood over the head and shoulders, leaving the face open.
function hood(s, c) {
  stamp(s, 1, [
    "      aaaa      ",
    "     aaaaaa     ",
    "    aaaaaaaa    ",
    "   aaaaaaaaaa   ",
    "   aaO    Oaa   ",
    "  aaa      aaa  ",
    "  aaa      aaa  ",
    "  aaa      aaa  ",
    "  aaa      aaa  ",
    "  aaaa    aaaa  ",
    "  aaaaa  aaaaa  ",
    "  aaaaaaaaaaaa  ",
    "   aaaaaaaaaa   "
  ], { a: c });
}

// A long robe from the waist down, with the shoes peeking out.
function robe(s, c, shoes) {
  stamp(s, 22, [
    "     aaaaaa     ",
    "    aaaaaaaa    ",
    "    aaaaaaaa    ",
    "    aaaaaaaa    ",
    "   aaaaaaaaaa   ",
    "   aaaaaaaaaa   ",
    "   aaaaaaaaaa   ",
    "  aaaaaaaaaaaa  ",
    "  ObbbaaaabbbO  ",
    "   OOO____OOO   "
  ], { a: c, b: shoes });
}

function apron(s, c, long = false) {
  stamp(s, 14, [
    "     a    a     ",
    "     aaaaaa     ",
    "     aaaaaa     ",
    "     aaaaaa     ",
    "     aaaaaa     ",
    "     aaaaaa     ",
    "     aaaaaa     ",
    "     aaaaaa     ",
    "     aaaaaa     ",
    "     aaaaaa     ",
    "     aaaaaa     "
  ], { a: c });
  if (long) {
    stamp(s, 25, ["     aaaaaa     ", "     aaaaaa     "], { a: c });
  }
}

function belt(s, c, buckle) {
  stamp(s, 21, ["     aabbaa     "], { a: c, b: buckle });
}

function vest(s, c) {
  stamp(s, 14, [
    "    aa    aa    ",
    "   aaa    aaa   ",
    "   aaa    aaa   ",
    "   aaaa  aaaa   ",
    "   aaaa  aaaa   ",
    "   aaaa  aaaa   ",
    "   aaaa  aaaa   "
  ], { a: c });
}

// A strap from one shoulder to the other hip.
function strap(s, c, toLeft = true) {
  const points = [[10, 14], [9, 15], [8, 16], [7, 17], [6, 18], [5, 19], [4, 20]];
  for (const [x, y] of points) {
    set(s, toLeft ? x : 15 - x, y, c);
  }
}

function cape(s, c) {
  stamp(s, 13, ["    aaaaaaaa    "], { a: c });
  stamp(s, 23, [
    "  aa        aa  ",
    "  aaa      aaa  ",
    "  aaa      aaa  ",
    "  aaa      aaa  ",
    "  aaa      aaa  ",
    "  aaa      aaa  "
  ], { a: c });
}

// Something long held upright in the right hand (the screen's right side).
function pole(s, c, top, bottom) {
  for (let y = top; y <= bottom; y++) {
    set(s, 15, y, c);
  }
  set(s, 14, 21, s.grid[21][13]); // fingers around it
  set(s, 14, 22, s.grid[21][13]);
}

const items = {
  staff(s, wood, orb) {
    pole(s, wood, 4, 30);
    if (orb) {
      stamp(s, 1, ["              aa", "             aaa", "              a "], { a: orb });
    }
  },
  walkingStick(s, wood) {
    pole(s, wood, 12, 30);
    set(s, 14, 12, wood);
  },
  spear(s, wood, tip) {
    pole(s, wood, 3, 30);
    stamp(s, 0, ["               a", "              aa", "               a"], { a: tip });
  },
  scythe(s, wood, blade) {
    pole(s, wood, 2, 30);
    stamp(s, 1, ["         aaaaaaa", "        aa      ", "        a       "], { a: blade });
  },
  hammer(s, wood, metal) {
    stamp(s, 22, ["              a ", "              a ", "              a ",
      "             bbb", "             bbb"], { a: wood, b: metal });
  },
  trowel(s, handle, metal) {
    stamp(s, 22, ["              a ", "              b ", "             bb "],
      { a: handle, b: metal });
  },
  basket(s, c, dark) {
    stamp(s, 19, [" bbb            ", "b   b           ", "aaaaa           ",
      "abab            ", "aaaa            "].map((r) => r.padEnd(16)), { a: c, b: dark });
  },
  mug(s, foam, wood) {
    stamp(s, 19, ["             aa ", "             bbb", "             b b", "             bb "],
      { a: foam, b: wood });
  },
  book(s, cover, page) {
    stamp(s, 17, ["     aaaa       ", "     abbb       ", "     abbb       ", "     aaaa       "],
      { a: cover, b: page });
  },
  pouch(s, c) {
    stamp(s, 22, ["         aa     ", "         aa     "], { a: c });
  },
  satchel(s, strapColor, bag, leaf) {
    strap(s, strapColor, true);
    stamp(s, 20, ["  aaa           ", " aaaa           ", " abaa           ", " aaaa           "],
      { a: bag, b: leaf });
  },
  bowOnBack(s, wood, string) {
    stamp(s, 6, ["  a             ", " a              ", " a              ", " ab             ",
      " ab             ", " ab             ", " a              ", "  a             "],
    { a: wood, b: string });
  },
  backpack(s, pack, roll) {
    stamp(s, 9, ["  bb        bb  ", "  bb        bb  ", "  aa        aa  ", "  aa        aa  "],
      { a: pack, b: roll });
    stamp(s, 14, ["    a      a    ", "    a      a    ", "    a      a    ", "    a      a    ",
      "    a      a    "], { a: pack });
  }
};

function redCross(s, c) {
  stamp(s, 16, ["       aa       ", "      aaaa      ", "       aa       ", "       aa       "],
    { a: c });
}

function tabard(s, c, trim) {
  stamp(s, 14, ["      aaaa      ", "      aaaa      ", "      abba      ", "      aaaa      ",
    "      aaaa      ", "      aaaa      ", "      aaaa      ", "      aaaa      ",
    "      aaaa      ", "      aaaa      "], { a: c, b: trim });
}

function pauldrons(s, c) {
  stamp(s, 14, ["   aa      aa   ", "  aaa      aaa  ", "  aa        aa  "], { a: c });
}

function buttons(s, c) {
  for (const y of [15, 17, 19]) set(s, 7, y, c);
}

function trim(s, c) {
  stamp(s, 14, ["    aaaaaaaa    "], { a: c });
  stamp(s, 21, ["     aaaaaa     "], { a: c });
}

// ---------- the 21 NPCs ----------

const SKIN = { light: "#f0d0b0", fair: "#f6dcc4", tan: "#d8a878", brown: "#a8704a",
  dark: "#704828" };
const EYE = { dark: "#202030", blue: "#2858c8", green: "#287838", brown: "#583010" };

const NPCS = {
  // Trainer (every overworld)
  Mentor(s) {
    hair.short(s, "#b8b8c0"); beard(s, "#b8b8c0"); robe(s, "#4a2a6a", "#2a1a10");
    belt(s, "#c8a040", "#f5c32d"); items.staff(s, "#5a3a1a", "#f5c32d");
  },
  // First meadow
  Wanderer(s) { hood(s, "#3f7a3a"); items.walkingStick(s, "#8a5a2a"); },
  Gardener(s) {
    hats.straw(s, "#e8c35a", "#c04030"); apron(s, "#6a4a2a"); items.trowel(s, "#8a5a2a", "#b8b8c0");
  },
  Scout(s) {
    hair.short(s, "#c06428"); vest(s, "#7a4a24"); items.bowOnBack(s, "#8a5a2a", "#e8e0c8");
  },
  Mage(s) {
    hats.wizard(s, "#2850a8", "#f5c32d"); robe(s, "#2850a8", "#3a2a1a"); beard(s, "#f0f0f0", true);
    items.staff(s, "#8a5a2a", "#78d2ff");
  },
  Trader(s) { hats.scarf(s, "#c83c3c"); apron(s, "#7a5030"); items.pouch(s, "#f5c32d"); },
  Customer(s) { hair.short(s, "#4a2c18"); items.basket(s, "#d8a860", "#8a5a2a"); },
  Elder(s) {
    hair.sides(s, "#e8e8e8"); beard(s, "#e8e8e8", true); robe(s, "#8a8a96", "#3a2a1a");
    items.staff(s, "#6a4422", null);
  },
  // Autumn hollow
  Harvester(s) { hats.bandana(s, "#b84a1a"); items.scythe(s, "#8a5a2a", "#c8c8d0"); },
  Herbalist(s) {
    hair.long(s, "#8a3a1a"); robe(s, "#5a7a3a", "#3a2a1a");
    items.satchel(s, "#6a4422", "#8a5a2a", "#78c850");
  },
  Pilgrim(s) { hood(s, "#e0d4b0"); robe(s, "#e0d4b0", "#6a4a2a"); belt(s, "#a08050", "#a08050"); },
  Healer(s) { hair.long(s, "#e8c878"); robe(s, "#f0f0f0", "#a08060"); redCross(s, "#d03030"); },
  Smith(s) {
    hair.short(s, "#202020"); beard(s, "#202020"); apron(s, "#4a3020", true);
    items.hammer(s, "#8a5a2a", "#8c8c98");
  },
  Apprentice(s) {
    hair.messy(s, "#6a4020"); hats.bandana(s, "#3a6ab0"); apron(s, "#6a4a2a");
    set(s, 5, 10, "#8c8c8c"); // soot on the cheek
  },
  // Ashen peak
  Hermit(s) {
    hair.long(s, "#9a9aa0"); beard(s, "#9a9aa0", true); robe(s, "#5a4030", "#2a1a10");
    items.walkingStick(s, "#5a3a1a");
  },
  Veteran(s) {
    hair.short(s, "#a0a0a8"); cape(s, "#a82828"); pauldrons(s, "#c0c0cc");
    set(s, 10, 8, "#c86060"); // a scar
  },
  Traveler(s) {
    hats.fur(s, "#7a5030", "#e8dcc0"); trim(s, "#e8dcc0");
    items.backpack(s, "#5a4a2a", "#6a8a4a");
  },
  Lookout(s) {
    hats.helmet(s, "#9aa0ac"); tabard(s, "#2850a8", "#f5c32d");
    items.spear(s, "#8a5a2a", "#d0d0dc");
  },
  Innkeeper(s) {
    hair.sides(s, "#6a4020"); mustache(s, "#6a4020"); vest(s, "#8a2a2a"); apron(s, "#f0ece0");
    items.mug(s, "#fafaf0", "#8a5a2a");
  },
  Patron(s) { hair.short(s, "#1a1a1a"); cape(s, "#8a2a2a"); },
  Quartermaster(s) {
    hair.short(s, "#505058"); belt(s, "#2a1a10", "#f5c32d"); buttons(s, "#f5c32d");
    items.book(s, "#6a3a1a", "#f0e8d0");
  },
  // The Barry story cast (src/model/story.js)
  Fench(s) {
    hair.messy(s, "#6a4a2a"); mustache(s, "#5a3a1a"); vest(s, "#5a4a2a");
    belt(s, "#2a1a10", "#c8a040"); items.pouch(s, "#8a5a2a");
  },
  Cousinel(s) {
    hair.sides(s, "#c8c8c8"); beard(s, "#c8c8c8"); hats.scarf(s, "#c83c3c"); cape(s, "#4a1a6a");
    items.book(s, "#8a2a2a", "#f0e8d0");
  },
  Sella(s) {
    hair.long(s, "#d8a040"); belt(s, "#2a1a10", "#c8a040"); items.book(s, "#2a4a8a", "#f0e8d0");
  },
  Hank(s) {
    hair.short(s, "#e0c070"); vest(s, "#2a6a7a"); items.satchel(s, "#4a3a2a", "#8a6a3a", "#6ac860");
  },
  Pazzik(s) {
    hats.fur(s, "#3a2a1a", "#8a7a6a"); beard(s, "#1a1a1a", true); cape(s, "#6a1a1a");
    pauldrons(s, "#5a5a6a");
  },
  Mossa(s) {
    hats.helmet(s, "#8a8a9a"); tabard(s, "#2a4a8a", "#c8a040"); items.spear(s, "#6a4a2a", "#c8c8d8");
  }
};

// Colors of the base body for each NPC: skin, eyes, shirt, pants, shoes.
const BODY = {
  Mentor: [SKIN.tan, EYE.dark, "#4a2a6a", "#4a2a6a", "#2a1a10"],
  Wanderer: [SKIN.tan, EYE.dark, "#2e5a2a", "#6a4a2a", "#3a2a1a"],
  Gardener: [SKIN.light, EYE.blue, "#f0e8d0", "#6a4a2a", "#3a2a1a"],
  Scout: [SKIN.fair, EYE.green, "#4a8a3a", "#5a4a2a", "#3a2a1a"],
  Mage: [SKIN.light, EYE.blue, "#2850a8", "#2850a8", "#3a2a1a"],
  Trader: [SKIN.tan, EYE.brown, "#f0e4c8", "#4a3a2a", "#2a1a10"],
  Customer: [SKIN.brown, EYE.dark, "#c8a878", "#5a6a5a", "#2a1a10"],
  Elder: [SKIN.light, EYE.dark, "#8a8a96", "#8a8a96", "#3a2a1a"],
  Harvester: [SKIN.brown, EYE.dark, "#d87830", "#6a4a2a", "#3a2a1a"],
  Herbalist: [SKIN.fair, EYE.green, "#5a7a3a", "#5a7a3a", "#3a2a1a"],
  Pilgrim: [SKIN.tan, EYE.dark, "#e0d4b0", "#e0d4b0", "#6a4a2a"],
  Healer: [SKIN.light, EYE.blue, "#f0f0f0", "#f0f0f0", "#a08060"],
  Smith: [SKIN.tan, EYE.dark, "#7a7a84", "#3a3a40", "#2a1a10"],
  Apprentice: [SKIN.light, EYE.brown, "#9a9aa4", "#4a4a50", "#2a1a10"],
  Hermit: [SKIN.tan, EYE.dark, "#5a4030", "#5a4030", "#2a1a10"],
  Veteran: [SKIN.light, EYE.dark, "#8c8c98", "#4a4a54", "#2a2a2a"],
  Traveler: [SKIN.dark, EYE.dark, "#7a5030", "#4a3a2a", "#2a1a10"],
  Lookout: [SKIN.fair, EYE.blue, "#8c8c98", "#3a3a50", "#2a2a2a"],
  Innkeeper: [SKIN.light, EYE.brown, "#f4f0e4", "#4a3a2a", "#2a1a10"],
  Patron: [SKIN.brown, EYE.dark, "#8a2a2a", "#5a5a60", "#2a1a10"],
  Quartermaster: [SKIN.dark, EYE.dark, "#2a3a6a", "#2a2a40", "#1a1a1a"],
  Fench: [SKIN.fair, EYE.brown, "#7a6a3a", "#4a3a2a", "#2a1a10"],
  Cousinel: [SKIN.light, EYE.blue, "#6a2a8a", "#3a2a4a", "#2a1a10"],
  Sella: [SKIN.tan, EYE.green, "#c84a4a", "#3a3a5a", "#2a1a10"],
  Hank: [SKIN.fair, EYE.blue, "#6ac8b8", "#e8e0d0", "#3a2a1a"],
  Pazzik: [SKIN.light, EYE.dark, "#3a2a2a", "#2a2a2a", "#1a1a1a"],
  Mossa: [SKIN.brown, EYE.dark, "#3a5a8a", "#2a2a3a", "#1a1a1a"]
};

// ---------- outline, shading, PNG ----------

const isEmpty = (g, x, y) => x < 0 || y < 0 || x >= W || y >= H || g[y][x] === null;
const isEdge = (g, x, y) => isEmpty(g, x, y) || g[y][x] === OUTLINE;

// Every empty pixel touching a colored pixel becomes outline.
function outline(s) {
  const g = s.grid;
  const add = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (g[y][x] !== null) continue;
      const touches = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
        !isEmpty(g, x + dx, y + dy) && g[y + dy][x + dx] !== OUTLINE);
      if (touches) add.push([x, y]);
    }
  }
  for (const [x, y] of add) g[y][x] = OUTLINE;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]) {
  return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v)))
    .toString(16).padStart(2, "0")).join("");
}

// Light from the top left: pixels on a right or bottom edge get a shadow tone, pixels on a top
// left corner a highlight. Eyes stay flat.
function shade(s, eyes) {
  const g = s.grid;
  const out = g.map((row) => row.slice());
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = g[y][x];
      if (c === null || c === OUTLINE || c === eyes) continue;
      const rgb = hexToRgb(c);
      if (isEdge(g, x + 1, y) || isEdge(g, x, y + 1)) {
        out[y][x] = rgbToHex(rgb.map((v) => v * 0.72));
      } else if (isEdge(g, x - 1, y) && isEdge(g, x, y - 1)) {
        out[y][x] = rgbToHex(rgb.map((v) => v + (255 - v) * 0.3));
      }
    }
  }
  s.grid = out;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

// pixels: rows of "#rrggbb" or null, scaled up by scale for previews.
function encodePng(pixels, scale = 1) {
  const h = pixels.length * scale;
  const w = pixels[0].length * scale;
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const c = pixels[Math.floor(y / scale)][Math.floor(x / scale)];
      const i = y * (w * 4 + 1) + 1 + x * 4;
      if (c) {
        const [r, g, b] = hexToRgb(c);
        raw[i] = r; raw[i + 1] = g; raw[i + 2] = b; raw[i + 3] = 255;
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8 bits, RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))
  ]);
}

function kebab(name) {
  return name.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/[\s-]+/g, "-");
}

// ---------- main ----------

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const outDir = process.argv[2] || join(repoRoot, "assets", "npc");
const previewPath = process.argv[3];
mkdirSync(outDir, { recursive: true });
const sprites = [];
for (const [name, draw] of Object.entries(NPCS)) {
  const [skin, eyes, shirt, pants, shoes] = BODY[name];
  const s = makeSprite({ skin, eyes, shirt, pants, shoes });
  draw(s);
  outline(s);
  shade(s, eyes);
  writeFileSync(`${outDir}/${kebab(name)}.png`, encodePng(s.grid));
  sprites.push({ name, grid: s.grid });
}
console.log("wrote", sprites.length, "sprites to", outDir);

// A preview sheet: all sprites side by side on grass, 2 px apart, scaled up.
if (previewPath) {
  const cols = 10;
  const pad = 2;
  const sheetW = cols * (W + pad) + pad;
  const sheetH = Math.ceil(sprites.length / cols) * (H + pad) + pad;
  const sheet = Array.from({ length: sheetH }, () => Array(sheetW).fill("#4c8c3c"));
  sprites.forEach(({ grid }, i) => {
    const ox = pad + (i % cols) * (W + pad);
    const oy = pad + Math.floor(i / cols) * (H + pad);
    grid.forEach((row, y) => row.forEach((c, x) => { if (c) sheet[oy + y][ox + x] = c; }));
  });
  writeFileSync(previewPath, encodePng(sheet, 6));
  console.log("preview", previewPath, sprites.map((s) => s.name).join(" "));
}
