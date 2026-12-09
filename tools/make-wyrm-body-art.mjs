// Draws the Moss Wyrm's art in assets/enemy/moss-wyrm.png: the head and the body. The spore cells
// (y = 64) are kept as they are in the sheet. The game never runs this; it only loads the PNG it
// writes, and running it again gives the same sheet.
//
// The head: eight 32x32 cells facing right, a skull and snout with a hinged jaw, a slit eye, horns
// swept back. Row 0 (y = 0) is the four flying frames: the horns bob and the eye blinks, mouth shut. Row 1 (y = 32) is the mouth: opening, open wide, open with a spore
// glowing inside (the spit), and closing again.
//
// The body, in 16x16 cells at y = 80, facing right (toward the head, so the view turns each one to
// look along the body):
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
  b: [52, 67, 43, 255], // shadow
  c: [145, 148, 93, 255], // pale
  f: [134, 117, 87, 255], // jaw shadow
  j: [217, 236, 4, 255], // eye and spore glow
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


// --- The head: built from masks (which pixels belong to which part), then shaded and outlined ---

const HEAD = 32;

function mask() {
  return Array.from({ length: HEAD }, () => Array(HEAD).fill(false));
}

function fillMask(m, inside) {
  for (let y = 0; y < HEAD; y++) {
    for (let x = 0; x < HEAD; x++) {
      if (inside(x + 0.5, y + 0.5)) m[y][x] = true;
    }
  }
  return m;
}

const inEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

// A line that tapers from width w0 to width w1.
function inLine(x, y, x0, y0, x1, y1, w0, w1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
  const width = w0 + (w1 - w0) * t;
  return Math.hypot(x - (x0 + dx * t), y - (y0 + dy * t)) <= width / 2;
}

// Skull and snout (the upper head), then the lower jaw swung down by `open` radians about its hinge.
const HINGE = [11, 20.5];
const inUpper = (x, y) => inEllipse(x, y, 13, 14, 10, 8) || inEllipse(x, y, 21.5, 13.5, 9, 4);

function inJaw(x, y, open) {
  const c = Math.cos(-open);
  const s = Math.sin(-open);
  const rx = x - HINGE[0];
  const ry = y - HINGE[1];
  const lx = HINGE[0] + rx * c - ry * s;
  const ly = HINGE[1] + rx * s + ry * c;
  return inEllipse(lx, ly, 19.5, 20.5, 9.5, 3.2);
}

// Horns swept back off the skull. `bob` lifts or drops their tips a pixel.
const inHorns = (x, y, bob) => inLine(x, y, 10, 9, 3, 5 + bob, 6, 2.6) || inLine(x, y, 15, 7.5, 9, 2 + bob, 5, 2.4);

function headCell({ open, bob, blink, glow }) {
  const upper = fillMask(mask(), (x, y) => inUpper(x, y));
  const jawOpen = fillMask(mask(), (x, y) => inJaw(x, y, open));
  const jawShut = fillMask(mask(), (x, y) => inJaw(x, y, 0));
  const horns = fillMask(mask(), (x, y) => inHorns(x, y, bob));
  // The mouth is what the shut jaw filled and the
  // open one left empty.
  const head = mask();
  const mouth = mask();
  for (let y = 0; y < HEAD; y++) {
    for (let x = 0; x < HEAD; x++) {
      const solid = upper[y][x] || jawOpen[y][x] || horns[y][x];
      mouth[y][x] = !solid && jawShut[y][x];
      head[y][x] = solid || mouth[y][x];
    }
  }
  const near = (m, x, y) => x >= 0 && y >= 0 && x < HEAD && y < HEAD && m[y][x];
  const edge = (m, x, y) => !near(m, x - 1, y) || !near(m, x + 1, y) || !near(m, x, y - 1) || !near(m, x, y + 1);
  const grid = Array.from({ length: HEAD }, () => Array(HEAD).fill("."));
  for (let y = 0; y < HEAD; y++) {
    for (let x = 0; x < HEAD; x++) {
      if (head[y][x]) {
        if (edge(head, x, y)) {
          grid[y][x] = "a";
        } else if (mouth[y][x]) {
          grid[y][x] = "d";
        } else if (upper[y][x] || horns[y][x]) {
          grid[y][x] = horns[y][x] && !upper[y][x] ? "e" : tone((x - 16) / 14, (y - 15) / 10);
        } else {
          // The lower jaw is cream, shaded toward its underside.
          grid[y][x] = !near(jawOpen, x, y + 1) || !near(jawOpen, x, y + 2) ? "f" : "k";
        }
      }
    }
  }
  // Scale marks on the skull, brow, eye and nostril.
  for (let y = 8; y < 21; y += 3) {
    for (let x = 6 + ((y / 3) % 2) * 2; x < 17; x += 4) {
      if (upper[y][x] && grid[y][x] !== "a" && !horns[y][x]) grid[y][x] = "g";
    }
  }
  for (let x = 16; x <= 21; x++) if (grid[10][x] !== "a") grid[10][x] = "g"; // brow
  if (blink) {
    for (const x of [17, 18, 19]) grid[12][x] = "a"; // the eye shut
  } else {
    for (const [x, y] of [[17, 11], [18, 11], [17, 12], [18, 12]]) grid[y][x] = "j"; // eye
    grid[11][19] = "a";
    grid[12][19] = "a"; // slit pupil
  }
  grid[12][27] = "a"; // nostril
  grid[13][27] = "g";
  // Fangs along the roof of the mouth, and the spore glowing in it when it spits.
  let lastTooth = -9;
  for (let x = 17; x < 30; x++) {
    for (let y = 14; y < 26; y++) {
      if (mouth[y][x] && upper[y - 1][x] && x - lastTooth >= 4) {
        grid[y][x] = "k";
        if (mouth[y + 1][x]) grid[y + 1][x] = "k";
        lastTooth = x;
        break;
      }
    }
  }
  if (glow) {
    for (let y = 0; y < HEAD; y++) {
      for (let x = 0; x < HEAD; x++) {
        const d = Math.hypot(x - 23, y - 19.5);
        if (mouth[y][x] && grid[y][x] === "d" && d < 4.5) grid[y][x] = d < 2.2 ? "j" : "i";
      }
    }
  }
  return grid;
}

// The four flying frames bob the horns and blink once; the mouth frames open, spit and close.
const HEAD_CELLS = [
  headCell({ open: 0, bob: 0 }),
  headCell({ open: 0, bob: 1 }),
  headCell({ open: 0, bob: 2 }),
  headCell({ open: 0, bob: 1, blink: true }),
  headCell({ open: 0.45, bob: 0 }),
  headCell({ open: 0.9, bob: 1 }),
  headCell({ open: 1.0, bob: 2, glow: true }),
  headCell({ open: 0.4, bob: 0 })
];

const sheet = readPng(SHEET);
const width = sheet.w;
const height = BODY_Y + CELL;
const pixels = new Uint8Array(width * height * 4);
pixels.set(sheet.pixels.subarray(0, width * Math.min(sheet.h, BODY_Y) * 4));
pixels.fill(0, 0, width * 64 * 4); // clear the head rows, and keep the spores under them
HEAD_CELLS.forEach((grid, n) => {
  for (let y = 0; y < HEAD; y++) {
    for (let x = 0; x < HEAD; x++) {
      const color = COLORS[grid[y][x]];
      if (color) pixels.set(color, ((Math.floor(n / 4) * HEAD + y) * width + (n % 4) * HEAD + x) * 4);
    }
  }
});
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
