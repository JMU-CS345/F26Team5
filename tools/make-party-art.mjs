// Builds the party's own sprite layers in assets/player/party: one sheet per character per
// playermodel, holding only what sets them apart (hair, helm, hat, clothes). Each sheet is laid
// out exactly like the player's body sheet (by Vincent Barr), so frame (col, row) lines up, and
// the game draws it over the tinted body, pants and shirt layers and under the eyes. The custom
// skin, eye and pants colors therefore keep working. The game never runs this; it only loads the
// PNGs it writes.
//
// Each frame is placed from the body sheet's own pixels: the top row of the head, and the eyes
// layer to tell which way the face points. So walk bobs, turns and jumps need no hand placing.
//
// Run it from anywhere with Node 18 or later. It needs no packages:
//   node tools/make-party-art.mjs                  writes assets/player/party/<name>-<model>.png
//   node tools/make-party-art.mjs <dir> [sheet]    writes to <dir>, and a preview of the frames,
//                                                  put together as the game does, to [sheet]
// The first four are drawn by hand in LOOKS. Everyone after them is built from a palette and a hair,
// hat and outfit choice in src/model/character-looks.js (see tools/party-looks.mjs), so adding a
// character needs no pixel drawing. Same input, same PNGs.
// To change a hand drawn character, edit their rows in LOOKS, run it, and check the preview. In the rows,
// "." leaves the pixel alone, "O" is the outline and other letters are looked up in the colors.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync, inflateSync } from "node:zlib";
import vm from "node:vm";
import { buildLook } from "./party-looks.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

// How many frames each row of a body sheet has; the cells after them hold the row's name.
const MODELS = {
  tall: { name: "16x32", h: 32, frames: [3, 3, 3, 3, 3, 3, 3, 3, 4, 1, 1, 1, 1, 4, 1] },
  short: { name: "16x16", h: 16, frames: [3, 3, 2, 2, 3, 3, 2, 2, 4, 5, 8, 8, 4, 1] }
};
const W = 16;
const ROLL_RIGHT_ROW = 10; // the short model's side rolls, where what it wears turns with it
const ROLL_LEFT_ROW = 11;

// ---------- the four looks ----------

// Every view is { at: first row, counted from the top of the head, rows }. "right" is mirrored
// for left. The head is 10 pixels wide on the tall model and 14 on the short one.
const LOOKS = {
  // Flame-red hair standing up in tongues, held by a gold band.
  pyra: {
    colors: { r: "#d82800", o: "#fc7400", y: "#fcc800", g: "#f8d878" },
    tall: {
      down: [{ at: -2, rows: [
        ".......O........",
        "....O.OyO.O.....",
        "...OrOoyoOrO....",
        "...OrooyooorO...",
        "..OrroooooorrO..",
        "..OrggggggggrO..",
        "..OrrOrOOrOrrO..",
        "..OrO......OrO..",
        "..OrO......OrO..",
        "..OrO......OrO..",
        "..OrrO....OrrO..",
        "...OrO....OrO...",
        "...OO......OO..."
      ] }],
      up: [{ at: -2, rows: [
        ".......O........",
        "....O.OyO.O.....",
        "...OrOoyoOrO....",
        "...OrooyooorO...",
        "..OrroooooorrO..",
        "..OrggggggggrO..",
        "..OrrroooorrrO..",
        "..OrrrroorrrrO..",
        "..OrrrrrrrrrrO..",
        "..OrrrrrrrrrrO..",
        "...OrrroorrrO...",
        "...OrrrooorrO...",
        "....OrrooorO....",
        ".....OrrorO.....",
        "......OrrO......",
        ".......OO......."
      ] }],
      right: [{ at: -2, rows: [
        ".....O..........",
        "...O.OyO.O......",
        "..OrOoyyOrO.....",
        "..OrrooyooroO...",
        ".OrrrooooooorO..",
        ".OrrrggggggggO..",
        ".OrrrrrOrOOrO...",
        ".OrrrrO.........",
        ".OrorrO.........",
        "OroorrO.........",
        "OrOorrrO........",
        ".O.OrrO.........",
        "....OO.........."
      ] }]
    },
    short: {
      down: [{ at: -1, rows: [
        "....O..O..O.....",
        "...OrOOyOOrO....",
        "..OrrooyyoorrO..",
        "..OrooooooooorO.",
        ".OrggggggggggrO.",
        ".OrrOrOOOOrOrrO.",
        ".OrO........OrO.",
        ".OrO........OrO.",
        ".OrO........OrO.",
        ".OrO........OrO.",
        "..O..........O.."
      ] }],
      up: [{ at: -1, rows: [
        "....O..O..O.....",
        "...OrOOyOOrO....",
        "..OrrooyyoorrO..",
        "..OrooooooooorO.",
        ".OrggggggggggrO.",
        ".OrrrrooooorrrO.",
        ".OrrrrrooorrrrO.",
        ".OrrrrrrorrrrrO.",
        "..OrrrrrrrrrrO..",
        "...OrrOrrOrrO...",
        "....OO.OO.OO...."
      ] }],
      right: [{ at: -1, rows: [
        "...O..O..O......",
        "..OrOOyOOrO.....",
        ".OrrooyyoorrO...",
        ".OrooooooooorO..",
        "OrggggggggggggO.",
        "OrrrrrOrOOrOO...",
        "OrorrO..........",
        "OroorO..........",
        "OrrorO..........",
        ".OrrO...........",
        "..OO............"
      ] }]
    }
  },

  // A steel helm with an ice crest, a pale scarf and shoulder plates: the sword bearer.
  frost: {
    colors: { w: "#fcfcfc", s: "#bcbcbc", d: "#7c7c7c", c: "#00e8d8", i: "#a4e4fc" },
    tall: {
      down: [{ at: -2, rows: [
        ".......OO.......",
        "......OciO......",
        ".....OOciOO.....",
        "....OwsciddO....",
        "...OwssciddsO...",
        "...OwsssssssdO..",
        "...OcccccccccO..",
        "...OsO.OO.OsO...",
        "...OsO....OsO...",
        "...OdO....OdO...",
        "....O......O....",
        "................",
        "....OOiiiiOO....",
        "...OiiiiiiiiO...",
        "..OwsOOiiOOwsO..",
        ".OwssdOiiOwssdO.",
        ".OOOOO.iiOOOOOO."
      ] }],
      up: [{ at: -2, rows: [
        ".......OO.......",
        "......OciO......",
        ".....OOciOO.....",
        "....OwsciddO....",
        "...OwssciddsO...",
        "...OwssciddsdO..",
        "...OwssciddsdO..",
        "...OwssssssddO..",
        "...OcccccccccO..",
        "....OddddddO....",
        ".....OOOOOO.....",
        "................",
        "....OOiiiiOO....",
        "...OsiiiiiisO...",
        "..OwsOiiiiOwsO..",
        ".OwssOiiiiOssdO.",
        ".OOOOOiiiiOOOOO.",
        ".....OiiiiO.....",
        ".....OiiiiO.....",
        "....OiiiiiiO....",
        "....OicciiiO....",
        ".....OOOOOO....."
      ] }],
      right: [{ at: -2, rows: [
        ".....OOO........",
        "...OOiiiO.......",
        "..OiiOciOO......",
        "..OiOwsciiO.....",
        "...OwssscssO....",
        "...OwsssssssO...",
        "...OcccccccccO..",
        "...OsssO........",
        "...OdsO.........",
        "...OddO.........",
        "....OO..........",
        "................",
        "....OOiiiiOO....",
        "...OiiiiiiiO....",
        "..Oii.OwsO......",
        "..OiO.OssdO.....",
        "...O..OOOO......"
      ] }]
    },
    short: {
      down: [{ at: -1, rows: [
        ".......OO.......",
        "......OciO......",
        "....OwsciddO....",
        "...OwsscidssO...",
        "..OwssscidsssO..",
        "..OccccccccccO..",
        ".OsO..OOOO..OsO.",
        ".OsO........OsO.",
        ".OsO........OsO.",
        ".OdO........OdO.",
        "..O..........O..",
        "...OOiiiiiiOO...",
        "....OiiiiiiO...."
      ] }],
      up: [{ at: -1, rows: [
        ".......OO.......",
        "......OciO......",
        "....OwsciddO....",
        "...OwsscidssO...",
        "..OwssscidsssO..",
        "..OwssscidsssO..",
        ".OwsssscidssddO.",
        ".OwsssssssssddO.",
        ".OcccccccccccdO.",
        "..OddddddddddO..",
        "...OOOOOOOOOO...",
        "...OOiiiiiiOO...",
        "....OiiiiiiO...."
      ] }],
      right: [{ at: -1, rows: [
        ".....OOO........",
        "...OOiiiOO......",
        "..OiOwsciiO.....",
        "..OOwsssccsO....",
        "..OwssssssssO...",
        "..OcccccccccccO.",
        ".OwsssO.........",
        ".OwssO..........",
        ".OsdsO..........",
        ".OddO...........",
        "..OO............",
        "...OOiiiiiiO....",
        "....OiiiiiO....."
      ] }]
    }
  },

  // A pointed storm-purple hat with a yellow band, and a bolt on the chest.
  volt: {
    colors: { p: "#6844fc", P: "#4428bc", l: "#9878f8", y: "#f8d800" },
    tall: {
      down: [
        { at: -2, rows: [
          "........OOOO....",
          "......OOlpPPO...",
          ".....OlppPOOyO..",
          "....OllpyPPO....",
          "...OyyyyyyyyO...",
          ".OllppppppppPPO.",
          "..OOOOOOOOOOOO.."
        ] },
        { at: 13, rows: [
          "........yy......",
          ".......yy.......",
          "......yyyy......",
          "........yy......",
          ".......yy.......",
          ".......y........"
        ] }
      ],
      up: [{ at: -2, rows: [
        "....OOOO........",
        "...OPPplOO......",
        "..OyOOPpplO.....",
        "....OPPyplO.....",
        "...OyyyyyyyyO...",
        ".OPPppppppppllO.",
        "..OOOOOOOOOOOO.."
      ] }],
      right: [
        { at: -2, rows: [
          "..OOOO..........",
          ".OPPplOO........",
          ".OyOOPpplO......",
          "....OPpppplO....",
          "...OyyyyyyyyO...",
          ".OPPpppppppppllO",
          "..OOOOOOOOOOOOO."
        ] },
        { at: 13, rows: [
          ".........y......",
          "........yy......",
          "........y......."
        ] }
      ]
    },
    short: {
      down: [
        { at: -1, rows: [
          "........OOOO....",
          ".....OOOlpPPO...",
          "....OllppPOOyO..",
          "...OllppyPPPO...",
          "..OyyyyyyyyyyO..",
          "OllppppppppppPPO",
          ".OOOOOOOOOOOOOO."
        ] },
        { at: 11, rows: [
          "........yy......",
          ".......yyy......",
          "........y......."
        ] }
      ],
      up: [{ at: -1, rows: [
        "....OOOO........",
        "...OPPplOOO.....",
        "..OyOOPppllO....",
        "...OPPPyppllO...",
        "..OyyyyyyyyyyO..",
        "OPPppppppppppllO",
        ".OOOOOOOOOOOOOO."
      ] }],
      right: [{ at: -1, rows: [
        "..OOOO..........",
        ".OPPplOOO.......",
        ".OyOOPppllO.....",
        "...OPPPppplO....",
        "..OyyyyyyyyyO...",
        "OPPpppppppppllO.",
        ".OOOOOOOOOOOOOO."
      ] }]
    }
  },

  // Long sea-green hair falling in waves, with a pearl clasp.
  marin: {
    colors: { t: "#00a0a0", T: "#58f8d8", d: "#006878", w: "#fcfcfc" },
    tall: {
      down: [{ at: -1, rows: [
        "......OOOO......",
        ".....OtTTtO.....",
        "....OtTTtttO....",
        "...OtTttttttO...",
        "..OtTttwwtttdO..",
        "..OttttOOttttO..",
        "..OttO....OttO..",
        "..OttO....OttO..",
        "..OtdO....OdtO..",
        "..OttO....OttO..",
        ".OttdO....OdttO.",
        ".OtttO....OtttO.",
        ".OtdtO....OtdtO.",
        ".OTtO......OtTO.",
        "..OO........OO.."
      ] }],
      up: [{ at: -1, rows: [
        "......OOOO......",
        ".....OtTTtO.....",
        "....OtTTtttO....",
        "...OtTttttttO...",
        "..OtTttwwtttdO..",
        "..OtTtttttttdO..",
        "..OtTttdttttdO..",
        "..OtttdttdttdO..",
        "..OttdttdttddO..",
        "..OtdttdttdtdO..",
        ".OttttdttdttttO.",
        ".OtttdttdttdttO.",
        ".OttdttdttdttdO.",
        ".OtttttdttdtttO.",
        ".OTttdtttttdtTO.",
        "..OOTttOOttTOO..",
        "....OOO..OOO...."
      ] }],
      right: [{ at: -1, rows: [
        ".....OOOO.......",
        "....OtTTtO......",
        "...OtTTttttO....",
        "..OtTttttttttO..",
        "..OtTtttwwttttO.",
        ".OtTttttOOOOOO..",
        ".OttdttO........",
        ".OtdttO.........",
        "OttdtO..........",
        "OtdttO..........",
        "OttttdO.........",
        "OtdtttO.........",
        "OttdttO.........",
        "OTOttTO.........",
        ".O.OOO.........."
      ] }]
    },
    short: {
      down: [{ at: -1, rows: [
        "......OOOO......",
        "....OOtTTtOO....",
        "...OtTTttttttO..",
        "..OtTttwwtttttO.",
        ".OtTtttOOtttttO.",
        ".OttO.O..O.OttO.",
        ".OtdO......OdtO.",
        ".OttO......OttO.",
        ".OtdO......OdtO.",
        "OttdO......OdttO",
        "OtttO......OtttO",
        "OTtO........OtTO",
        ".OO..........OO."
      ] }],
      up: [{ at: -1, rows: [
        "......OOOO......",
        "....OOtTTtOO....",
        "...OtTTttttttO..",
        "..OtTttwwtttttO.",
        ".OtTtttttttttdO.",
        ".OtTttdttdtttdO.",
        ".OttdttdttdttdO.",
        ".OtdttdttdttddO.",
        ".OttttdttdttttO.",
        "OttdttdttdttdttO",
        "OtdttdtttttdttdO",
        "OTtttOttttOtttTO",
        ".OOOO.OOOO.OOOO."
      ] }],
      right: [{ at: -1, rows: [
        ".....OOOO.......",
        "...OOtTTtOO.....",
        "..OtTTttttttO...",
        ".OtTttwwttttttO.",
        ".OtTttttOOOOOO..",
        ".OttdttO........",
        "OttdttO.........",
        "OtdttO..........",
        "OttdtO..........",
        "OtdttO..........",
        "OttttO..........",
        "OTtTO...........",
        ".OOO............"
      ] }]
    }
  }
};

// The generated looks, from the game's own data file (plain data, so it runs on its own).
function loadGeneratedLooks() {
  const context = vm.createContext({});
  vm.runInContext(readFileSync(join(ROOT, "src/model/character-looks.js"), "utf8")
    + "\nthis.out = CHARACTER_LOOKS;", context);
  return Object.fromEntries(Object.entries(context.out).map(([id, spec]) => [id,
    { look: buildLook(JSON.parse(JSON.stringify(spec))), shirt: null }]));
}

// ---------- PNG in and out ----------

function readPng(path) {
  const bytes = readFileSync(path);
  const chunks = [];
  let width = 0;
  let height = 0;
  for (let at = 8; at < bytes.length; at += 12 + bytes.readUInt32BE(at)) {
    const type = bytes.toString("latin1", at + 4, at + 8);
    const data = bytes.subarray(at + 8, at + 8 + bytes.readUInt32BE(at));
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 6) throw new Error("expected 8-bit RGBA: " + path);
    } else if (type === "IDAT") {
      chunks.push(data);
    }
  }
  const raw = inflateSync(Buffer.concat(chunks));
  const stride = width * 4;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? pixels[y * stride + x - 4] : 0;
      const b = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const c = x >= 4 && y > 0 ? pixels[(y - 1) * stride + x - 4] : 0;
      let predicted = 0;
      if (filter === 1) predicted = a;
      else if (filter === 2) predicted = b;
      else if (filter === 3) predicted = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
        predicted = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      pixels[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + predicted) & 255;
    }
  }
  return { width, height, pixels };
}

function crc32(bytes) {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return ~crc >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "latin1");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function writePng(path, { width, height, pixels }) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    pixels.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header), chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0))]));
}

function blank(width, height) {
  return { width, height, pixels: Buffer.alloc(width * height * 4) };
}

function rgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

// ---------- placing a look on every frame ----------

function alphaAt(image, x, y) {
  return image.pixels[(y * image.width + x) * 4 + 3];
}

// The first row of the cell with anything in it: the top of the head.
function headTop(body, col, row, h) {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < W; x++) {
      if (alphaAt(body, col * W + x, row * h + y)) return y;
    }
  }
  return 0;
}

// Which way the face points, from where the eyes are. No eyes means the back of the head.
function facingOf(eyes, col, row, h) {
  let left = 0;
  let right = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < W; x++) {
      if (alphaAt(eyes, col * W + x, row * h + y)) {
        if (x < W / 2) left++;
        else right++;
      }
    }
  }
  if (left && right) return "down";
  if (right) return "right";
  return left ? "left" : "up";
}

// One frame of what a character wears, as a 16 by h grid of hex colors or null.
function frame(look, size, view, top) {
  const h = MODELS[size].h;
  const grid = Array.from({ length: h }, () => Array(W).fill(null));
  const mirrored = view === "left";
  for (const part of look[size][mirrored ? "right" : view]) {
    part.rows.forEach((text, dy) => {
      if (text.length !== W) throw new Error("row is not " + W + " wide: " + text);
      const y = top + part.at + dy;
      if (y < 0 || y >= h) return;
      [...text].forEach((ch, x) => {
        if (ch === ".") return;
        const color = ch === "O" ? "#000000" : look.colors[ch];
        if (!color) throw new Error("unknown color " + ch);
        grid[y][mirrored ? W - 1 - x : x] = color;
      });
    });
  }
  return grid;
}

// Turned a quarter clockwise. Only for square frames (the short model).
function turn(grid) {
  return grid.map((row, y) => row.map((_, x) => grid[grid.length - 1 - x][y]));
}

function frameFor(look, size, body, eyes, col, row) {
  const { h } = MODELS[size];
  if (size === "short" && (row === ROLL_RIGHT_ROW || row === ROLL_LEFT_ROW)) {
    // The ball rolls a quarter turn every two frames, and what is worn goes round with it.
    const right = row === ROLL_RIGHT_ROW;
    let grid = frame(look, size, right ? "right" : "left", headTop(body, 0, row, h));
    const quarters = Math.floor(col / 2);
    for (let i = 0; i < (right ? quarters : (4 - quarters) % 4); i++) grid = turn(grid);
    return grid;
  }
  let view = facingOf(eyes, col, row, h);
  let top = headTop(body, col, row, h);
  if (size === "short" && row === 9) {
    // the somersault: the face tips forward, then the back of the head comes round
    view = col === 2 || col === 3 ? "up" : "down";
    top += col === 1 ? 2 : 0;
  }
  return frame(look, size, view, top);
}

function paint(image, x, y, color, alpha = 255) {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return;
  image.pixels.set([...color, alpha], (y * image.width + x) * 4);
}

function sheetFor(look, size, body, eyes) {
  const { h, frames } = MODELS[size];
  const sheet = blank(body.width, body.height);
  frames.forEach((count, row) => {
    for (let col = 0; col < count; col++) {
      frameFor(look, size, body, eyes, col, row).forEach((cells, y) => {
        cells.forEach((color, x) => {
          if (color) paint(sheet, col * W + x, row * h + y, rgb(color));
        });
      });
    }
  });
  return sheet;
}

// ---------- main ----------

const outDir = process.argv[2] || join(ROOT, "assets/player/party");
const previewPath = process.argv[3];
mkdirSync(outDir, { recursive: true });

const sources = {};
const sheets = {};
const generated = loadGeneratedLooks();
const allLooks = { ...LOOKS, ...Object.fromEntries(Object.entries(generated).map(([id, g]) => [id, g.look])) };
for (const [size, model] of Object.entries(MODELS)) {
  const layer = (name) => readPng(join(ROOT, "assets/player/customization",
    model.name + " " + name + ".png"));
  sources[size] = {
    body: readPng(join(ROOT, "assets/player", model.name + " Player.png")),
    pants: layer("Pants"), shirt: layer("Shirt"), eyes: layer("Eyes")
  };
  for (const [name, look] of Object.entries(allLooks)) {
    const sheet = sheetFor(look, size, sources[size].body, sources[size].eyes);
    sheets[name + "-" + size] = sheet;
    writePng(join(outDir, name + "-" + size + ".png"), sheet);
  }
}
console.log("wrote " + Object.keys(sheets).length + " sheets to " + outDir);

// The preview: a row per character and model, tinted and stacked as drawPlayerSprite does it.
if (previewPath) {
  const scale = 4;
  // the shirt tint is each character's color in CHARACTER_DEFS (src/model/party-manager.js)
  const SHIRT = Object.fromEntries([...readFileSync(join(ROOT, "src/model/party-manager.js"), "utf8")
    .matchAll(/id: "(\w+)",[^]*?color: "(#[0-9a-f]{6})"/g)].map((m) => [m[1], m[2]]));
  const COLORS = { body: "#f0d0b0", pants: "#503000", eyes: "#0078f8" };
  // [col, row]: standing and walking each way, turning, jumping, hurt
  const SHOWN = {
    tall: [[0, 0], [1, 0], [0, 1], [0, 2], [1, 2], [0, 3], [0, 5], [0, 6], [0, 8], [0, 9],
      [0, 10], [0, 11], [0, 13], [1, 13], [2, 13], [0, 14]],
    short: [[0, 0], [1, 0], [0, 1], [0, 2], [1, 2], [0, 3], [0, 5], [0, 6], [1, 9], [2, 9],
      [2, 10], [4, 10], [6, 11], [0, 12], [1, 12], [0, 13]]
  };
  const cellW = W * scale + 8;
  const rows = Object.keys(sheets);
  const rowH = (size) => MODELS[size].h * scale + 8;
  const height = rows.reduce((sum, key) => sum + rowH(key.split("-")[1]), 0);
  const preview = blank(cellW * SHOWN.tall.length, height);
  for (let i = 0; i < preview.pixels.length; i += 4) preview.pixels.set([72, 130, 64, 255], i);
  let top = 0;
  for (const key of rows) {
    const [name, size] = key.split("-");
    const { h } = MODELS[size];
    const src = sources[size];
    const layers = [[src.body, rgb(COLORS.body)], [src.pants, rgb(COLORS.pants)],
      [src.shirt, rgb(SHIRT[name])], [sheets[key], [255, 255, 255]], [src.eyes, rgb(COLORS.eyes)]];
    SHOWN[size].forEach(([col, row], i) => {
      for (const [image, tint] of layers) {
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < W; x++) {
            const at = ((row * h + y) * image.width + col * W + x) * 4;
            if (!image.pixels[at + 3]) continue;
            const color = tint.map((t, c) => Math.round(image.pixels[at + c] * t / 255));
            for (let dy = 0; dy < scale; dy++) {
              for (let dx = 0; dx < scale; dx++) {
                paint(preview, i * cellW + 4 + x * scale + dx, top + 4 + y * scale + dy, color);
              }
            }
          }
        }
      }
    });
    top += rowH(size);
  }
  writePng(previewPath, preview);
}
