// A small pixel-art kit shared by the art scripts in tools/. The game never loads this file.
//
// An image is { width, height, pixels }: pixels is a Buffer of 8-bit RGBA, row by row. A "grid" is
// the same picture as rows of "#rrggbb" strings or null, which is easier to draw on by hand.
import { readFileSync, writeFileSync } from "node:fs";
import { inflateSync, deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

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

export function blank(width, height) {
  return { width, height, pixels: Buffer.alloc(width * height * 4) };
}

export function hexToRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

// "#rrggbb" or "#rrggbbaa" (alpha 00 to ff) as [r, g, b, a].
export function hexToRgba(hex) {
  return [...hexToRgb(hex), hex.length >= 9 ? parseInt(hex.slice(7, 9), 16) : 255];
}

export function rgbToHex([r, g, b]) {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}

export function encodePng({ width, height, pixels }) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    pixels.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([PNG_SIGNATURE, chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

export function writePng(path, image) {
  writeFileSync(path, encodePng(image));
}

export function readPng(path) {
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

// A grid of "#rrggbb" or null, as an image, each art pixel drawn scale x scale.
export function gridToImage(grid, scale = 1) {
  const height = grid.length * scale;
  const width = (grid[0] ? grid[0].length : 0) * scale;
  const image = blank(width, height);
  grid.forEach((row, y) => row.forEach((color, x) => {
    if (!color) return;
    const [r, g, b, a] = hexToRgba(color);
    for (let dy = 0; dy < scale; dy++) {
      for (let dx = 0; dx < scale; dx++) {
        image.pixels.set([r, g, b, a], ((y * scale + dy) * width + x * scale + dx) * 4);
      }
    }
  }));
  return image;
}

// An image as a grid. A fully clear pixel is null, a part clear one keeps its alpha as "#rrggbbaa".
export function imageToGrid({ width, height, pixels }) {
  return Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
    const at = (y * width + x) * 4;
    const alpha = pixels[at + 3];
    if (alpha === 0) return null;
    const hex = rgbToHex([pixels[at], pixels[at + 1], pixels[at + 2]]);
    return alpha === 255 ? hex : hex + alpha.toString(16).padStart(2, "0");
  }));
}

// Like paste, but a part clear pixel ("#rrggbbaa") is mixed with what is under it.
export function compose(grid, part, x, y) {
  part.forEach((row, dy) => row.forEach((color, dx) => {
    const under = grid[y + dy] && grid[y + dy][x + dx];
    if (!color || under === undefined || !grid[y + dy] || x + dx < 0 || x + dx >= grid[y + dy].length) return;
    const [r, g, b, a] = hexToRgba(color);
    if (a === 255 || !under) {
      grid[y + dy][x + dx] = color;
      return;
    }
    const [ur, ug, ub] = hexToRgb(under);
    const mix = (top, low) => Math.round((top * a + low * (255 - a)) / 255);
    grid[y + dy][x + dx] = rgbToHex([mix(r, ur), mix(g, ug), mix(b, ub)]);
  }));
}

// A copy of a grid cell: width x height starting at (x, y).
export function cropGrid(grid, x, y, width, height) {
  return Array.from({ length: height }, (_, dy) => grid[y + dy].slice(x, x + width));
}

// Draws `part` onto `grid` with its top left at (x, y). Empty (null) pixels are skipped.
export function paste(grid, part, x, y) {
  part.forEach((row, dy) => row.forEach((color, dx) => {
    if (color && grid[y + dy] && x + dx >= 0 && x + dx < grid[y + dy].length) {
      grid[y + dy][x + dx] = color;
    }
  }));
}

export function emptyGrid(width, height) {
  return Array.from({ length: height }, () => Array(width).fill(null));
}

// The same pass for any grid: a 1 px outline round every filled pixel, in `color`. Pixels that
// already hold `color` count as filled. Returns a new grid.
export function outlined(grid, color = "#000000") {
  const h = grid.length;
  const w = grid[0].length;
  const out = grid.map((row) => row.slice());
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y][x]) continue;
      const touches = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
        grid[y + dy] && grid[y + dy][x + dx]);
      if (touches) out[y][x] = color;
    }
  }
  return out;
}

// The shared palette in src/view/palette.js, as { name: "#rrggbb" }. The file is plain JS with no
// imports, so it is read as text and evaluated on its own.
export function readPalette() {
  const path = fileURLToPath(new URL("../../src/view/palette.js", import.meta.url));
  const source = readFileSync(path, "utf8");
  const PALETTE = new Function(source + "\nreturn PALETTE;")();
  return Object.fromEntries(Object.entries(PALETTE).map(([name, rgb]) => [name, rgbToHex(rgb)]));
}

// A preview sheet: each sprite (a grid) side by side on a floor color with `pad` px between them,
// `cols` to a row, drawn at `scale`. Returns an image.
export function previewSheet(sprites, { cols = 10, pad = 2, floor = "#4c8c3c", scale = 6 } = {}) {
  const cellW = Math.max(...sprites.map((g) => g[0].length));
  const cellH = Math.max(...sprites.map((g) => g.length));
  const rows = Math.ceil(sprites.length / cols);
  const sheet = Array.from({ length: rows * (cellH + pad) + pad },
    () => Array(Math.min(cols, sprites.length) * (cellW + pad) + pad).fill(floor));
  sprites.forEach((grid, i) => {
    const ox = pad + (i % cols) * (cellW + pad);
    const oy = pad + Math.floor(i / cols) * (cellH + pad);
    paste(sheet, grid, ox, oy + (cellH - grid.length));
  });
  return gridToImage(sheet, scale);
}
