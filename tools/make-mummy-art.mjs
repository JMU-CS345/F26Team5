// Draws all of the Mummy's art in assets/enemy/Mummy.png. The game never runs this; it only loads
// the PNG it writes, and running it again gives the same sheet.
//
// The sheet is 48 wide. Rows 0 to 3 are the walking art, 16x32 cells like the Ghoul's (the feet stand
// on the bottom 16x16 and the body rises above it): three columns (0 standing, 1 and 2 the steps) for
// walking down, up, right and left, at y = 0, 32, 64 and 96. At y = 128 are the bandage piles, 16x16
// cells: x = 0 the pile it collapses into, x = 16 the same with a hand reaching out (it is stirring, a
// moment before it gets up), x = 32 the hand and a lit eye, the last frame before it stands.
// Light comes from the top left and each material has four tones, as docs/art-style.md asks.
//
// Run it from the repo root with Node 18 or later. It needs no packages:
//   node tools/make-mummy-art.mjs            rewrites assets/enemy/Mummy.png
//   node tools/make-mummy-art.mjs <out.png>  writes to <out.png> instead
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const SHEET = "assets/enemy/Mummy.png";
const W = 48;
const H = 144;

// Four tones of bandage, and the dark gap the eyes sit in.
const COLORS = {
  o: [38, 28, 22, 255], // outline
  s: [150, 124, 88, 255], // shadow
  b: [206, 186, 142, 255], // base
  h: [238, 224, 186, 255], // highlight
  g: [96, 76, 54, 255], // the gaps between wraps
  e: [226, 236, 96, 255], // eyes
  r: [168, 52, 44, 255] // a stain of old blood on the wrap
};

// --- PNG writing ---

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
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

// --- Drawing ---
// A cell is a grid of letters: "." empty, "m" a body pixel that is shaded later, "E" an eye,
// "R" a stain, "G" a gap. shade() turns the "m" pixels into the four tones and adds the outline.

function cell(w, h) {
  return Array.from({ length: h }, () => Array(w).fill("."));
}

function put(c, x, y, ch) {
  if (y >= 0 && y < c.length && x >= 0 && x < c[0].length) c[y][x] = ch;
}

function rect(c, x0, y0, x1, y1, ch = "m") {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(c, x, y, ch);
}

// A filled ellipse around (cx, cy).
function ellipse(c, cx, cy, rx, ry, ch = "m") {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) put(c, x, y, ch);
    }
  }
}

// Bandage wraps: diagonal gaps across every body pixel, so the whole thing looks wound.
function wrap(c, y0, y1, slant, period, x0 = 0, x1 = c[0].length - 1) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (c[y][x] === "m" && (x * slant + y + 100 * period) % period === 0) c[y][x] = "G";
    }
  }
}

// Which side a pixel's light comes from: the top left. A body pixel with nothing above or to the left
// is highlight, with nothing below or to the right is shadow. The outline goes round the outside.
function shade(c) {
  const h = c.length;
  const w = c[0].length;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && c[y][x] !== ".";
  const out = c.map((row) => row.slice());
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = c[y][x];
      if (ch === ".") {
        if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) out[y][x] = "o";
      } else if (ch === "m") {
        const lit = !solid(x, y - 1) || !solid(x - 1, y);
        const dark = !solid(x, y + 1) || !solid(x + 1, y);
        out[y][x] = lit && !dark ? "h" : dark && !lit ? "s" : "b";
      } else if (ch === "G") {
        out[y][x] = "g";
      } else if (ch === "E") {
        out[y][x] = "e";
      } else if (ch === "R") {
        out[y][x] = "r";
      }
    }
  }
  return out;
}

// One walking frame, 16x32. dir is down, up, left or right (the side it faces) and step 0, 1 or 2.
function walkFrame(dir, step) {
  const c = cell(16, 32);
  const side = dir === "left" || dir === "right";
  const lift = (leg) => (step === leg ? 2 : 0); // the leg that is mid-step is raised
  const bob = step === 0 ? 0 : 1; // the whole body rises a pixel between steps
  // Legs, with a gap between them so the two read as legs.
  if (side) {
    rect(c, 5, 25 - lift(1), 7, 31 - lift(1)); // back leg
    rect(c, 9, 25 - lift(2), 11, 31 - lift(2)); // front leg
  } else {
    rect(c, 4, 25 - lift(1), 6, 31 - lift(1));
    rect(c, 9, 25 - lift(2), 11, 31 - lift(2));
  }
  // Torso: wide shoulders, a narrower waist.
  rect(c, side ? 5 : 4, 14 - bob, side ? 10 : 11, 17 - bob);
  rect(c, side ? 5 : 5, 18 - bob, side ? 10 : 10, 26 - bob);
  // Neck, then a head that is narrower than the shoulders.
  rect(c, 6, 12 - bob, 9, 13 - bob);
  ellipse(c, 7.5, 7.5 - bob, side ? 3.6 : 4.2, 4.8);
  // Arms: held out in front, the way mummies are drawn, with a gap between arm and body.
  if (dir === "down") {
    rect(c, 1, 15 - bob, 3, 23 - bob);
    rect(c, 12, 15 - bob, 14, 23 - bob);
    rect(c, 3, 15 - bob, 4, 16 - bob);
    rect(c, 11, 15 - bob, 12, 16 - bob);
  } else if (dir === "up") {
    rect(c, 1, 15 - bob, 3, 22 - bob);
    rect(c, 12, 15 - bob, 14, 22 - bob);
    rect(c, 3, 15 - bob, 4, 16 - bob);
    rect(c, 11, 15 - bob, 12, 16 - bob);
  } else {
    const x0 = dir === "right" ? 9 : 1;
    rect(c, x0, 15 - bob, x0 + 6, 17 - bob); // the arm held straight out in front
    const far = dir === "right" ? 2 : 11;
    rect(c, far, 16 - bob, far + 2, 22 - bob); // the other one hanging back
  }
  // A loose end of bandage trailing from the hip.
  const trail = dir === "left" ? 11 : dir === "right" ? 4 : 12;
  put(c, trail, 24 - bob, "m");
  put(c, trail + (dir === "left" ? 1 : -1), 25 - bob, "m");
  // Wraps: a few diagonal gaps, sparse enough not to turn into noise.
  wrap(c, 14 - bob, 26 - bob, 1, 6);
  wrap(c, 3 - bob, 12 - bob, -1, 6, 3, 12);
  // The face: two lit eyes in a dark gap, or one from the side. The back of the head has none.
  const eyeY = 7 - bob;
  if (dir === "down") {
    rect(c, 4, eyeY - 1, 11, eyeY + 1, "G");
    put(c, 5, eyeY, "E");
    put(c, 6, eyeY, "E");
    put(c, 9, eyeY, "E");
    put(c, 10, eyeY, "E");
    put(c, 7, 19 - bob, "R"); // a stain on the chest
    put(c, 8, 20 - bob, "R");
  } else if (dir === "right") {
    rect(c, 7, eyeY - 1, 11, eyeY + 1, "G");
    put(c, 9, eyeY, "E");
    put(c, 10, eyeY, "E");
  } else if (dir === "left") {
    rect(c, 4, eyeY - 1, 8, eyeY + 1, "G");
    put(c, 5, eyeY, "E");
    put(c, 6, eyeY, "E");
  }
  return shade(c);
}

// The pile it collapses into, 16x16: a low heap of bandage with a loose end. frame 0 is still, 1 has a
// hand reaching out, 2 has the hand and a lit eye (it is about to stand).
function pileFrame(frame) {
  const c = cell(16, 16);
  ellipse(c, 7.5, 11.5, 7, 3.4); // the heap
  ellipse(c, 5.5, 9, 3.4, 2.4); // the skull under the wraps
  ellipse(c, 10.5, 9.5, 3.2, 2); // a coil on top
  put(c, 14, 13, "m");
  put(c, 15, 13, "m"); // a loose end
  put(c, 0, 14, "m");
  wrap(c, 6, 15, 1, 4);
  if (frame >= 1) {
    rect(c, 12, 5, 13, 9); // the arm
    rect(c, 11, 3, 14, 5); // the hand
    put(c, 12, 2, "m");
    put(c, 14, 2, "m");
  }
  if (frame >= 2) {
    rect(c, 3, 8, 7, 9, "G");
    put(c, 4, 8, "E");
    put(c, 6, 8, "E");
  }
  return shade(c);
}

// --- The sheet ---

const pixels = new Uint8Array(W * H * 4);

function paste(grid, x0, y0) {
  grid.forEach((row, y) => row.forEach((ch, x) => {
    const color = COLORS[ch];
    if (!color) return;
    const at = ((y0 + y) * W + x0 + x) * 4;
    pixels.set(color, at);
  }));
}

["down", "up", "right", "left"].forEach((dir, row) => {
  for (let step = 0; step < 3; step++) paste(walkFrame(dir, step), step * 16, row * 32);
});
for (let frame = 0; frame < 3; frame++) paste(pileFrame(frame), frame * 16, 128);

writePng(process.argv[2] || SHEET, W, H, pixels);
