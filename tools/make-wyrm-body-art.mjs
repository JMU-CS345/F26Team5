// Adds the Moss Wyrm's body art to assets/enemy/moss-wyrm.png: the body segments and the tail, drawn
// on a new row of 16x16 cells under the head art (the head, mouth and spore cells are kept as they
// are). The game never runs this; it only loads the PNG it writes.
//
// The cells, all at y = 80 and facing right (toward the head, so the view turns each one to look
// along the body):
//   x = 0, 16   body segment, two frames that differ in the scale marks
//   x = 32, 48  tail, two frames: a tapering tip with a moss leaf that sways
// Light comes from the top left and each material has four tones, as docs/art-style.md asks.
//
// Run it from the repo root with Node 18 or later. It needs no packages:
//   node tools/make-wyrm-body-art.mjs            rewrites assets/enemy/moss-wyrm.png
//   node tools/make-wyrm-body-art.mjs <out.png>  writes to <out.png> instead
import { readFileSync, writeFileSync } from "node:fs";
import { inflateSync, deflateSync } from "node:zlib";

const SHEET = "assets/enemy/moss-wyrm.png";
const BODY_Y = 80; // the first row below the head art
const CELL = 16;

// Colors, taken from the head art in the same sheet.
const COLORS = {
  a: [3, 5, 1, 255], // outline
  d: [40, 54, 25, 255], // deep shadow
  g: [46, 71, 12, 255], // shadow
  e: [87, 103, 46, 255], // scale marks
  h: [107, 142, 50, 255], // base
  i: [91, 156, 36, 255], // highlight
  k: [216, 198, 166, 255] // belly plates
};

// --- PNG reading and writing (8-bit RGBA out, any 1 to 8 bit indexed or 8-bit RGBA in) ---

function readPng(path) {
  const data = readFileSync(path);
  let pos = 8;
  let header;
  let palette = [];
  let alpha = [];
  const parts = [];
  while (pos < data.length) {
    const length = data.readUInt32BE(pos);
    const type = data.toString("ascii", pos + 4, pos + 8);
    const body = data.subarray(pos + 8, pos + 8 + length);
    if (type === "IHDR") {
      header = { w: body.readUInt32BE(0), h: body.readUInt32BE(4), depth: body[8], color: body[9] };
    } else if (type === "PLTE") {
      for (let i = 0; i < length; i += 3) {
        palette.push([body[i], body[i + 1], body[i + 2]]);
      }
    } else if (type === "tRNS") {
      alpha = [...body];
    } else if (type === "IDAT") {
      parts.push(body);
    }
    pos += 12 + length;
  }
  const { w, h, depth, color } = header;
  const channels = color === 6 ? 4 : 1;
  if (!(color === 3 || color === 6)) {
    throw new Error("expected an indexed or RGBA png");
  }
  const bits = depth * channels;
  const stride = Math.ceil((w * bits) / 8);
  const bpp = Math.max(1, bits >> 3);
  const raw = inflateSync(Buffer.concat(parts));
  const rows = [];
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (stride + 1)];
    const line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? line[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) {
        const pa = Math.abs(b - c);
        const pb = Math.abs(a - c);
        const pc = Math.abs(a + b - 2 * c);
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      line[x] = (line[x] + add) & 255;
    }
    rows.push(line);
    prev = line;
  }
  const pixels = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      if (color === 6) {
        pixels.set(rows[y].subarray(x * 4, x * 4 + 4), o);
      } else {
        const bit = x * depth;
        const index = (rows[y][bit >> 3] >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
        const [r, g, b] = palette[index];
        pixels.set([r, g, b, index < alpha.length ? alpha[index] : 255], o);
      }
    }
  }
  return { w, h, pixels };
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, body) {
  const out = Buffer.alloc(12 + body.length);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, "ascii");
  body.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
  return out;
}

function writePng(path, w, h, pixels) {
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(pixels.buffer, pixels.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  writeFileSync(path, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0))
  ]));
}

// --- The drawing: each cell is a grid of letters from COLORS, "." empty ---

function blank() {
  return Array.from({ length: CELL }, () => Array(CELL).fill("."));
}

// Light from the top left: highlight, base, shadow, deep shadow.
function tone(nx, ny) {
  const light = -(nx + ny) / Math.SQRT2; // 1 toward the light, -1 away
  if (light > 0.45) return "i";
  if (light > -0.1) return "h";
  if (light > -0.6) return "g";
  return "d";
}

// A rounded body segment, a little longer than tall, with chevron scale marks pointing toward the
// head (right) and a strip of belly plates along the bottom edge. `marks` shifts the chevrons, so
// the two frames ripple.
function bodyCell(marks) {
  const grid = blank();
  const cx = 7.5;
  const cy = 7.5;
  const rx = 7.2;
  const ry = 6.4;
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const d = Math.hypot(nx, ny);
      if (d > 1.0) continue;
      if (d > 0.82) {
        grid[y][x] = "a";
      } else {
        grid[y][x] = tone(nx, ny);
      }
    }
  }
  for (const [x, y] of marks) {
    if (grid[y][x] !== "." && grid[y][x] !== "a") grid[y][x] = "g";
  }
  // Belly plates peeking under the shadow edge.
  for (let x = 4; x <= 11; x += 2) {
    if (grid[12][x] !== "." && grid[12][x] !== "a") grid[12][x] = "k";
  }
  return grid;
}

// A chevron ">" of marks centered at (x, y).
function chevron(x, y) {
  return [[x - 1, y - 2], [x, y - 1], [x + 1, y], [x, y + 1], [x - 1, y + 2]];
}

// The tail: a taper that runs from a full-width end (right, toward the body) to a point (left),
// with a moss leaf on the tip, up or down by frame.
function tailCell(leafUp) {
  const grid = blank();
  for (let x = 0; x < CELL; x++) {
    const t = x / (CELL - 1); // 0 at the tip, 1 at the body
    // A curved taper: slim at the tip, swelling to the width of a body segment.
    // The body end is rounded off so it reads as a tip of the body, not a cone.
    const round = t > 0.72 ? Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.72) / 0.3, 2))) : 1;
    const half = (0.5 + 5.6 * Math.pow(Math.min(t, 0.72) / 0.72, 0.8)) * round;
    for (let y = 0; y < CELL; y++) {
      const dy = y - 7.5;
      if (Math.abs(dy) > half) continue;
      const edge = Math.abs(dy) > half - 1.1 || x === 0;
      grid[y][x] = edge ? "a" : tone(0.2 - t * 0.2, dy / half);
    }
  }
  // Close the outline on the body side.
  for (let y = 0; y < CELL; y++) {
    if (grid[y][15] !== ".") grid[y][15] = "a";
  }
  // Moss leaf past the tip.
  const leaf = leafUp ? [[0, 5], [1, 4], [0, 4]] : [[0, 10], [1, 11], [0, 11]];
  grid[7][0] = "a";
  for (const [x, y] of leaf) grid[y][x] = "i";
  grid[leafUp ? 6 : 9][1] = "a";
  return grid;
}

const CELLS = [
  bodyCell([...chevron(7, 6), ...chevron(10, 6)]),
  bodyCell([...chevron(6, 6), ...chevron(9, 6), [12, 5]]),
  tailCell(true),
  tailCell(false)
];

const sheet = readPng(SHEET);
const width = sheet.w;
const height = BODY_Y + CELL;
const pixels = new Uint8Array(width * height * 4);
pixels.set(sheet.pixels.subarray(0, width * Math.min(sheet.h, BODY_Y) * 4)); // keep the head art
CELLS.forEach((grid, n) => {
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const color = COLORS[grid[y][x]];
      if (color) pixels.set(color, ((BODY_Y + y) * width + n * CELL + x) * 4);
    }
  }
});
writePng(process.argv[2] || SHEET, width, height, pixels);
console.log("wrote " + (process.argv[2] || SHEET) + " (" + width + "x" + height + ")");
