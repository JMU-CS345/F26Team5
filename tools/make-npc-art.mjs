// Builds the NPC sprites in assets/npc. Each is a 32x32 sheet of two 16x32 idle frames side by
// side: frame 0 is the standing pose, frame 1 is a breath bob (the head and torso drop 1 px)
// plus one detail move per NPC (a blink, a cape sway, a tool tap, a mug lift...).
//
// Bodies come from a handful of templates (slim, stocky, tall, robed, elder and a dress), not one
// shared body, so the NPCs differ in silhouette. The skin and eye palette comes from the
// player's sprite (by Vincent Barr). Then an outline pass (black, like the player) and a
// light-from-top-left shading pass give each material four tones, as docs/art-style.md asks. The
// game never runs this; it only loads the PNGs it writes.
//
// Run it from anywhere with Node 18 or later. It needs no packages:
//   node tools/make-npc-art.mjs                  writes assets/npc/<name>.png
//   node tools/make-npc-art.mjs <dir> [sheet]    writes to <dir>, and a 6x preview sheet of all
//                                                the sprites (both frames) to [sheet] if given
// To change an NPC, edit its colors in BODY, its body in TEMPLATE_OF and its accessories in NPCS,
// run it, and check the sheet. To add one, add it to all three, run it, and register the name in
// NPC_ART (src/view/npc-art.js) with { frames: 2, frameTime: 30 }.
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gridToImage, writePng, previewSheet } from "./lib/pixel.mjs";

const W = 16;
const H = 32;
const OUTLINE = "#000000";

// The player's head (rows 3 to 12 of the standing frame). S skin, E eye, . empty. The outline is
// added by outline(), so it is not drawn here.
const HEAD = [
  "......SSSS......",
  ".....SSSSSS.....",
  ".....SSSSSS.....",
  "....SSSSSSSS....",
  "....SSESSESS....",
  "....SSESSESS....",
  "....SSESSESS....",
  ".....SSSSSS.....",
  ".....SSSSSS.....",
  "......SSSS......"
];

const rep = (row, n) => Array(n).fill(row);

// Body templates: rows 13 to 30 (18 rows). H shirt (the robe on a robed body), S skin, P pants,
// F shoes. dy is how far the head sits below the player's, bobEnd the last row that bobs with the
// breath (the rows below it, the legs or a hem, stay planted).
const TEMPLATES = {
  slim: { dy: 1, bobEnd: 22, rows: [
    "....HHHHHHHH....", ...rep("....HHHHHHHH....", 7),
    "....SHHHHHHS....", "....SPPPPPPS....", ".....PPPPPP.....",
    ...rep(".....PP..PP.....", 5), "....FFF..FFF....", "....FFF..FFF...."] },
  stocky: { dy: 3, bobEnd: 24, rows: [
    ".HHHHHHHHHHHHHH.", ...rep(".HHHHHHHHHHHHHH.", 7),
    ".SSHHHHHHHHHHSS.", ".SSPPPPPPPPPPSS.", "..PPPPPPPPPPPP..", "..PPPPPPPPPPPP..",
    ...rep("..PPPPP..PPPPP..", 4), "..FFFFF..FFFFF..", "..FFFFF..FFFFF.."] },
  tall: { dy: 0, bobEnd: 22, rows: [
    "...HHHHHHHHHH...", ...rep("...HHHHHHHHHH...", 7),
    "...SHHHHHHHHS...", "...SPPPPPPPPS...", "....PPPPPPPP....",
    ...rep("....PPP..PPP....", 5), "...FFFF..FFFF...", "...FFFF..FFFF..."] },
  robed: { dy: 1, bobEnd: 20, rows: [
    "....HHHHHHHH....", "...HHHHHHHHHH...", ...rep("...HHHHHHHHHH...", 6),
    "...SHHHHHHHHS...", "...SHHHHHHHHS...", "...HHHHHHHHHH...",
    "..HHHHHHHHHHHH..", "..HHHHHHHHHHHH..", "..HHHHHHHHHHHH..",
    ".HHHHHHHHHHHHHH.", ".HHHHHHHHHHHHHH.", ".HHHHHHHHHHHHHH.", ".HHHHFFHHFFHHHH."] },
  elder: { dy: 3, bobEnd: 22, rows: [
    "..HHHHHHHHHH....", "..HHHHHHHHHHH...", "..HHHHHHHHHHH...", ...rep("...HHHHHHHHHH...", 5),
    "...SHHHHHHHHS...", "...SPPPPPPPPS...", "....PPPPPPPP....",
    ...rep("....PPP..PPP....", 5), "...FFFF..FFFF...", "...FFFF..FFFF..."] },
  dress: { dy: 1, bobEnd: 20, rows: [
    "....HHHHHHHH....", ...rep("....HHHHHHHH....", 6), ".....HHHHHH.....",
    "....SHHHHHHS....", "....SHHHHHHS....", ".....PPPPPP.....", "....PPPPPPPP....",
    "...PPPPPPPPPP...", "...PPPPPPPPPP...", "..PPPPPPPPPPPP..", "..PPPPPPPPPPPP..",
    "..PPPPPPPPPPPP..", "...PPFFPPFFPP..."] },
  // The broad robed body of Pazzik: shoulders as wide as a stocky one, then a robe to the floor.
  bulk: { dy: 2, bobEnd: 20, rows: [
    ".HHHHHHHHHHHHHH.", ...rep(".HHHHHHHHHHHHHH.", 7),
    ".SSHHHHHHHHHHSS.", ".SSHHHHHHHHHHSS.", ".HHHHHHHHHHHHHH.", ...rep(".HHHHHHHHHHHHHH.", 5),
    ".HHHHFFHHFFHHHH.", ".HHHHFFHHFFHHHH."] }
};
for (const [name, t] of Object.entries(TEMPLATES)) {
  if (t.rows.length !== 18 || t.rows.some((r) => r.length !== W)) throw new Error("template " + name);
}

// ---------- a tiny drawing kit on a 16x32 grid of "#rrggbb" or null ----------

function makeSprite(templateName, colors) {
  const t = TEMPLATES[templateName];
  const material = { O: OUTLINE, S: colors.skin, E: colors.eyes, H: colors.shirt,
    P: colors.pants, F: colors.shoes };
  const grid = Array.from({ length: H }, () => Array(W).fill(null));
  const paint = (rows, y0) => rows.forEach((row, i) => [...row].forEach((ch, x) => {
    if (ch !== "." && y0 + i < H) grid[y0 + i][x] = material[ch];
  }));
  paint(t.rows, 13);
  paint(HEAD, 3 + t.dy); // the head goes over the shoulders, so a low head sinks into them
  for (let x = 6; x <= 9; x++) grid[13 + t.dy][x] = OUTLINE; // under the chin
  return { grid, dy: t.dy, bobEnd: t.bobEnd, skin: colors.skin, eyes: colors.eyes };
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

// Like stamp, for things worn on the head: y is for the player's body, and moves with the head.
const hstamp = (s, y, rows, key) => stamp(s, y + s.dy, rows, key);

// Cuts the pixels in a box and pastes them dx, dy away.
function moveRegion(s, x0, y0, x1, y1, dx, dy) {
  const part = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (s.grid[y][x] !== null) part.push([x, y, s.grid[y][x]]);
      s.grid[y][x] = null;
    }
  }
  for (const [x, y, c] of part) set(s, x + dx, y + dy, c);
}

// Shifts whole rows sideways (a cape or a hem swaying).
function swayRows(s, y0, y1, dx) {
  for (let y = y0; y <= y1; y++) {
    const row = s.grid[y].slice();
    s.grid[y] = Array(W).fill(null);
    row.forEach((c, x) => { if (c !== null) set(s, x + dx, y, c); });
  }
}

// Shuts the eyes: the top eye row turns skin and the bottom one stays as a lid line.
function blink(s) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (s.grid[y][x] === s.eyes && s.grid[y + 1] && s.grid[y + 1][x] === s.eyes) {
        s.grid[y][x] = s.skin;
      }
    }
  }
}

// The breath: everything down to bobEnd drops 1 px.
function bob(s) {
  for (let y = s.bobEnd; y >= 1; y--) s.grid[y] = s.grid[y - 1].slice();
  s.grid[0] = Array(W).fill(null);
}

// ---------- accessories ----------

const hair = {
  short(s, c) {
    hstamp(s, 2, [
      "      aaaa      ",
      "     aaaaaa     ",
      "    aaaaaaaa    ",
      "    a      a    ",
      "   Oa      aO   "
    ], { a: c });
  },
  messy(s, c) {
    hstamp(s, 1, [
      "     a  a       ",
      "    Oaaaaa      ",
      "    aaaaaaa     ",
      "    aaaaaaaa    ",
      "    aa a  aa    ",
      "   Oa      aO   "
    ], { a: c });
  },
  long(s, c) {
    hstamp(s, 2, [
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
    hstamp(s, 6, [
      "   Oa      aO   ",
      "   Oa      aO   ",
      "   Oa      aO   "
    ], { a: c });
  }
};

function beard(s, c, long = false) {
  hstamp(s, 10, [
    "     abbbba     ",
    "     aaaaaa     ",
    "      aaaa      "
  ], { a: c, b: c });
  if (long) {
    hstamp(s, 13, [
      "     aaaaaa     ",
      "     aaaaaa     ",
      "      aaaa      ",
      "      aaaa      ",
      "       aa       "
    ], { a: c });
  }
}

function mustache(s, c) {
  hstamp(s, 10, ["     aaaaaa     "], { a: c });
}

const hats = {
  wizard(s, c, band) {
    hstamp(s, 0, [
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
    hstamp(s, 1, [
      "      aaaa      ",
      "     aaaaaa     ",
      "     bbbbbb     ",
      "  aaaaaaaaaaaa  ",
      "   OOOOOOOOOO   "
    ], { a: c, b: band });
  },
  helmet(s, c) {
    hstamp(s, 1, [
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
    hstamp(s, 2, [
      "      aaaa      ",
      "     aaaaaa     ",
      "    aaaaaaaa    ",
      "    aaaaaaaaaa  ",
      "            aa  "
    ], { a: c });
  },
  bandana(s, c) {
    hstamp(s, 4, [
      "    aaaaaaaa    ",
      "    aaaaaaaaa   ",
      "            aa  "
    ], { a: c });
  },
  fur(s, c, trim) {
    hstamp(s, 1, [
      "      aaaa      ",
      "     aaaaaa     ",
      "    aaaaaaaa    ",
      "   bbbbbbbbbb   ",
      "   Ob      bO   "
    ], { a: c, b: trim });
  }
};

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
  set(s, 14, 21, s.skin); // fingers around it
  set(s, 14, 22, s.skin);
}

const items = {
  staff(s, wood, orb) {
    pole(s, wood, 4, 30);
    if (orb) {
      stamp(s, 1, ["              aa", "             aaa", "              a "], { a: orb });
    }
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


// More hats, for the cast with a hand-tuned look.
hats.tophat = (s, c, band) => hstamp(s, 0, [
  "     aaaaaa     ",
  "     aaaaaa     ",
  "     aaaaaa     ",
  "     bbbbbb     ",
  "   aaaaaaaaaa   ",
  "    OOOOOOOO    "
], { a: c, b: band });
// A guard's helmet with a plume trailing to the right.
hats.plumed = (s, c, plume) => {
  hats.helmet(s, c);
  hstamp(s, 0, ["      aaa       ", "       aaaa     ", "         aaa    "], { a: plume });
};

// A bundle on a stick over the shoulder.
items.bindle = (s, stick, sack, tie) => {
  for (let y = 9; y <= 22; y++) set(s, 15, y, stick);
  stamp(s, 5, ["             aa ", "            aaaa", "            aaaa", "            abba"
  ].map((r) => r.padEnd(16)), { a: sack, b: tie });
};

// A bright gem on the chest.
function gem(s, x, y, c) {
  set(s, x, y, c);
  set(s, x + 1, y, c);
}

// ---------- the 18 NPCs ----------

const SKIN = { light: "#f0d0b0", fair: "#f6dcc4", tan: "#d8a878", brown: "#a8704a",
  dark: "#704828" };
const EYE = { dark: "#202030", blue: "#2858c8", green: "#287838", brown: "#583010" };

// Each draws an NPC's accessories onto its body. f is 0 for the standing frame and 1 for the
// other idle frame, where the NPC moves one detail (the breath bob is added for everyone).
const NPCS = {
  // Trainer (every overworld)
  Mentor(s, f) {
    hair.short(s, "#b8b8c0"); beard(s, "#b8b8c0"); belt(s, "#c8a040", "#f5c32d");
    stamp(s, 30, ["    OOOOOOOO    "], {});
    items.staff(s, "#5a3a1a", "#f5c32d");
    if (f) moveRegion(s, 13, 0, 15, 30, 0, -1); // the staff lifts and taps
  },
  // First meadow
  Trader(s, f) {
    hats.scarf(s, "#c83c3c"); apron(s, "#7a5030"); items.pouch(s, "#f5c32d");
    if (f) blink(s);
  },
  Customer(s, f) {
    hair.short(s, "#4a2c18"); items.basket(s, "#d8a860", "#8a5a2a");
    if (f) moveRegion(s, 0, 18, 3, 23, 0, -1); // she shifts the basket
  },
  Elder(s, f) {
    hair.sides(s, "#e8e8e8"); beard(s, "#e8e8e8", true); robe(s, "#8a8a96", "#3a2a1a");
    items.staff(s, "#6a4422", null);
    if (f) blink(s);
  },
  // Autumn hollow
  Harvester(s, f) {
    hats.bandana(s, "#b84a1a"); items.scythe(s, "#8a5a2a", "#c8c8d0");
    if (f) moveRegion(s, 9, 1, 15, 3, -1, 0); // the blade sways
  },
  Herbalist(s, f) {
    hair.long(s, "#8a3a1a"); items.satchel(s, "#6a4422", "#8a5a2a", "#78c850");
    if (f) swayRows(s, 24, 26, 1); // the robe swings
  },
  Smith(s, f) {
    hair.short(s, "#202020"); beard(s, "#202020"); apron(s, "#4a3020", true);
    items.hammer(s, "#8a5a2a", "#8c8c98");
    if (f) moveRegion(s, 14, 23, 15, 26, 0, -1); // the hammer lifts
  },
  Apprentice(s, f) {
    hair.messy(s, "#6a4020"); hats.bandana(s, "#3a6ab0"); apron(s, "#6a4a2a");
    set(s, 5, 10 + s.dy, "#8c8c8c"); // soot on the cheek
    if (f) blink(s);
  },
  // Ashen peak
  Veteran(s, f) {
    hair.short(s, "#a0a0a8"); cape(s, "#a82828"); pauldrons(s, "#c0c0cc");
    set(s, 10, 8 + s.dy, "#c86060"); // a scar
    if (f) { moveRegion(s, 2, 24, 3, 28, -1, 0); moveRegion(s, 12, 24, 13, 28, 1, 0); }
  },
  Traveler(s, f) {
    hats.fur(s, "#7a5030", "#e8dcc0"); trim(s, "#e8dcc0");
    items.backpack(s, "#5a4a2a", "#6a8a4a");
    if (f) blink(s);
  },
  Innkeeper(s, f) {
    hair.sides(s, "#6a4020"); mustache(s, "#6a4020"); vest(s, "#8a2a2a"); apron(s, "#f0ece0");
    items.mug(s, "#fafaf0", "#8a5a2a");
    if (f) blink(s);
  },
  Quartermaster(s, f) {
    hair.short(s, "#505058"); belt(s, "#2a1a10", "#f5c32d"); buttons(s, "#f5c32d");
    items.book(s, "#6a3a1a", "#f0e8d0");
    if (f) blink(s);
  },
  // The Barry story cast (src/model/story.js)
  // Fench, the pedlar: round and broad, a wide straw hat, a bindle on a stick.
  Fench(s, f) {
    hats.straw(s, "#d8b860", "#8a4a2a"); mustache(s, "#5a3a1a"); vest(s, "#5a4a2a");
    belt(s, "#2a1a10", "#c8a040"); items.bindle(s, "#6a4a2a", "#a89870", "#c83c3c");
    hstamp(s, 10, ["   aa      aa   "], { a: "#7a5a2a" }); // side whiskers
    if (f) moveRegion(s, 12, 5, 15, 9, 0, 1); // the bindle swings
  },
  // Cousinel, the playhouse's host: the tall one, in a top hat and a swirling cape.
  Cousinel(s, f) {
    hair.sides(s, "#c8c8c8"); beard(s, "#c8c8c8"); hats.tophat(s, "#2a2a3a", "#c83c3c");
    cape(s, "#4a1a6a"); items.book(s, "#8a2a2a", "#f0e8d0");
    if (f) { moveRegion(s, 2, 24, 3, 28, -1, 0); moveRegion(s, 12, 24, 13, 28, 1, 0); }
  },
  // Sella, the playhouse's player: slim, a long skirt and long hair with a bow.
  Sella(s, f) {
    hair.long(s, "#d8a040"); belt(s, "#2a1a10", "#c8a040"); items.book(s, "#2a4a8a", "#f0e8d0");
    set(s, 4, 4 + s.dy, "#f5c32d"); set(s, 3, 4 + s.dy, "#f5c32d"); // a bow in her hair
    if (f) swayRows(s, 27, 29, 1);
  },
  // Hank, the lad: the shortest, spiky hair and a big satchel.
  Hank(s, f) {
    hair.messy(s, "#e0c070"); vest(s, "#2a6a7a"); items.satchel(s, "#4a3a2a", "#8a6a3a", "#6ac860");
    if (f) blink(s);
  },
  // Pazzik, the parlour's keeper: the broadest, a tall fur hat, a black beard and a glowing gem.
  Pazzik(s, f) {
    hats.fur(s, "#3a2a1a", "#8a7a6a"); beard(s, "#1a1a1a", true); pauldrons(s, "#5a5a6a");
    gem(s, 7, 20, f ? "#ffffff" : "#e8c040");
    if (f) blink(s);
  },
  // Mossa, the watchtower guard: tall and armored, a plumed helmet and a spear.
  Mossa(s, f) {
    hats.plumed(s, "#8a8a9a", "#c83c3c"); tabard(s, "#2a4a8a", "#c8a040");
    pauldrons(s, "#8a8a9a"); items.spear(s, "#6a4a2a", "#c8c8d8");
    if (f) moveRegion(s, 13, 0, 15, 30, 0, -1); // the spear taps
  },
  // The Act II cast (docs/BARROW_CUTSCENES_AND_ENDGAME_PLAN.md)
  // Corvallo, the Monastery's warlord: tall and charming, a gold scarf, a crimson cape, gold pauldrons.
  Corvallo(s, f) {
    hair.sides(s, "#1a1a1a"); mustache(s, "#1a1a1a"); hats.scarf(s, "#c8a040");
    cape(s, "#8a2a3a"); pauldrons(s, "#c8a040");
    if (f) blink(s);
  },
  // Rook the Unfelled, the tavern brawler: broad, short hair, a thick beard, an apron and a mug.
  Rook(s, f) {
    hair.short(s, "#2a1a10"); beard(s, "#2a1a10", true); apron(s, "#8a8a7a", true);
    items.mug(s, "#f0e8d0", "#6a4a2a");
    if (f) moveRegion(s, 12, 18, 15, 24, 0, -1); // the mug lifts
  },
  // Lilt, his cursed acrobat niece: slim, long red hair under a red bandana.
  Lilt(s, f) {
    hair.long(s, "#e05a2a"); hats.bandana(s, "#c83c3c"); belt(s, "#2a1a10", "#c8a040");
    if (f) swayRows(s, 24, 29, 1);
  },
  // Inquisitor Joram Mossa, Mossa's father: tall and grey, a dark tabard and a thick ledger.
  Joram(s, f) {
    hair.short(s, "#b8b8b8"); beard(s, "#b8b8b8"); tabard(s, "#2a2a3a", "#c8c8d8");
    items.book(s, "#2a2a3a", "#f0e8d0");
    if (f) blink(s);
  }
};

// Which body each NPC has.
const TEMPLATE_OF = {
  Mentor: "robed", Trader: "stocky", Customer: "slim", Elder: "elder",
  Harvester: "tall", Herbalist: "robed", Smith: "stocky", Apprentice: "slim",
  Veteran: "tall", Traveler: "slim", Innkeeper: "stocky", Quartermaster: "slim",
  Fench: "stocky", Cousinel: "tall", Sella: "dress", Hank: "kid", Pazzik: "bulk", Mossa: "tall",
  Corvallo: "tall", Rook: "bulk", Lilt: "slim", Joram: "tall"
};
TEMPLATES.kid = { ...TEMPLATES.slim, dy: 2 };

// Colors of the base body for each NPC: skin, eyes, shirt, pants, shoes.
const BODY = {
  Mentor: [SKIN.tan, EYE.dark, "#4a2a6a", "#4a2a6a", "#2a1a10"],
  Trader: [SKIN.tan, EYE.brown, "#f0e4c8", "#4a3a2a", "#2a1a10"],
  Customer: [SKIN.brown, EYE.dark, "#c8a878", "#5a6a5a", "#2a1a10"],
  Elder: [SKIN.light, EYE.dark, "#8a8a96", "#8a8a96", "#3a2a1a"],
  Harvester: [SKIN.brown, EYE.dark, "#d87830", "#6a4a2a", "#3a2a1a"],
  Herbalist: [SKIN.fair, EYE.green, "#5a7a3a", "#5a7a3a", "#3a2a1a"],
  Smith: [SKIN.tan, EYE.dark, "#7a7a84", "#3a3a40", "#2a1a10"],
  Apprentice: [SKIN.light, EYE.brown, "#9a9aa4", "#4a4a50", "#2a1a10"],
  Veteran: [SKIN.light, EYE.dark, "#8c8c98", "#4a4a54", "#2a2a2a"],
  Traveler: [SKIN.dark, EYE.dark, "#7a5030", "#4a3a2a", "#2a1a10"],
  Innkeeper: [SKIN.light, EYE.brown, "#f4f0e4", "#4a3a2a", "#2a1a10"],
  Quartermaster: [SKIN.dark, EYE.dark, "#2a3a6a", "#2a2a40", "#1a1a1a"],
  Fench: [SKIN.fair, EYE.brown, "#7a6a3a", "#4a3a2a", "#2a1a10"],
  Cousinel: [SKIN.light, EYE.blue, "#6a2a8a", "#3a2a4a", "#2a1a10"],
  Sella: [SKIN.tan, EYE.green, "#c84a4a", "#7a3a6a", "#2a1a10"],
  Hank: [SKIN.fair, EYE.blue, "#6ac8b8", "#e8e0d0", "#3a2a1a"],
  Pazzik: [SKIN.light, EYE.dark, "#3a2a2a", "#2a2a2a", "#1a1a1a"],
  Mossa: [SKIN.brown, EYE.dark, "#3a5a8a", "#2a2a3a", "#1a1a1a"],
  Corvallo: [SKIN.tan, EYE.dark, "#8a2a3a", "#2a2a3a", "#1a1a1a"],
  Rook: [SKIN.brown, EYE.dark, "#6a4a2a", "#3a2a2a", "#1a1a1a"],
  Lilt: [SKIN.light, EYE.green, "#c8a040", "#3a3a5a", "#2a1a10"],
  Joram: [SKIN.brown, EYE.dark, "#3a3a4a", "#2a2a3a", "#1a1a1a"]
};

// ---------- outline, shading ----------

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
function shade(s) {
  const g = s.grid;
  const out = g.map((row) => row.slice());
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = g[y][x];
      if (c === null || c === OUTLINE || c === s.eyes) continue;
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

function kebab(name) {
  return name.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/[\s-]+/g, "-");
}

// One frame of one NPC: 16 wide, 32 tall.
function renderFrame(name, f) {
  const [skin, eyes, shirt, pants, shoes] = BODY[name];
  const s = makeSprite(TEMPLATE_OF[name], { skin, eyes, shirt, pants, shoes });
  NPCS[name](s, f);
  if (f) bob(s);
  outline(s);
  shade(s);
  return s.grid;
}

// ---------- main ----------

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const outDir = process.argv[2] || repoRoot + "assets/npc";
const previewPath = process.argv[3];
mkdirSync(outDir, { recursive: true });
const sheets = [];
for (const name of Object.keys(NPCS)) {
  const a = renderFrame(name, 0);
  const b = renderFrame(name, 1);
  const sheet = a.map((row, y) => row.concat(b[y])); // frame 0 left, frame 1 right
  writePng(`${outDir}/${kebab(name)}.png`, gridToImage(sheet));
  sheets.push(sheet);
}
console.log("wrote", sheets.length, "sprites to", outDir);

// A preview sheet: all sprites on grass, both frames side by side, scaled up 6x.
if (previewPath) {
  writePng(previewPath, previewSheet(sheets, { cols: 6 }));
  console.log("preview", previewPath, Object.keys(NPCS).join(" "));
}
