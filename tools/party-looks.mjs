// Builds a party member's look (the same { colors, tall, short } make-party-art.mjs draws by hand
// for the first four) from a few choices, so a new character is a palette and three words:
//   palette  { hair, hairLight, accent, accentDark, cloth, clothDark, trim }: "#rrggbb" each
//   hair     "short", "long", "spiky" or "bun"
//   hat      "none", "pointed", "hood", "band" or "feather"
//   outfit   "none", "cape", "pauldrons" or "scarf"
// The result is the same every time: no randomness. Pure functions, no files; the rows use the
// letters h, H (hair and its highlight), a, A (accent), c, C (cloth), t (trim), and "O" for the
// outline, which is added here around everything the look draws.

const W = 16;

// Where things sit on each model, in rows counted from the top of the frame the look starts at
// (make-party-art.mjs places the frame so row `at` lines up with the head's first row, minus 2 or 1).
const GEOMETRY = {
  tall: {
    at: -2,
    height: 22,
    cap: [[6, 9], [5, 10], [4, 11], [3, 12], [3, 12]], // inner columns of each cap row, from capTop
    capTop: 1,
    hairline: 5, // the cap's last row; the face starts below it
    headBottom: 10,
    shoulder: 12,
    long: 7, // how far long hair hangs below the hairline
    cape: 9 // how far a cape runs down the back from the shoulders
  },
  short: {
    at: -1,
    height: 13,
    cap: [[6, 9], [4, 11], [3, 12], [3, 12]],
    capTop: 1,
    hairline: 4,
    headBottom: 9,
    shoulder: 11,
    long: 3,
    cape: 1
  }
};

const HAIRS = ["short", "long", "spiky", "bun"];
const HATS = ["none", "pointed", "hood", "band", "feather"];
const OUTFITS = ["none", "cape", "pauldrons", "scarf"];
const PALETTE_KEYS = ["hair", "hairLight", "accent", "accentDark", "cloth", "clothDark", "trim"];

class Canvas {
  constructor(g) {
    this.g = g;
    this.rows = Array.from({ length: g.height }, () => Array(W).fill("."));
  }

  set(r, c, ch) {
    if (r >= 0 && r < this.rows.length && c >= 0 && c < W) {
      this.rows[r][c] = ch;
    }
  }

  span(r, lo, hi, ch) {
    for (let c = lo; c <= hi; c++) {
      this.set(r, c, ch);
    }
  }

  // Row r's cap columns, or null above and below the cap.
  capSpan(r) {
    const i = r - this.g.capTop;
    return i >= 0 && i < this.g.cap.length ? this.g.cap[i] : null;
  }

  // The cap, in letter `ch`, with a highlight on its upper left.
  fillCap(ch, light, view) {
    const g = this.g;
    g.cap.forEach(([lo, hi], i) => {
      const r = g.capTop + i;
      const [from, to] = view === "right" ? [lo - 1, hi - 2] : [lo, hi];
      this.span(r, from, to, ch);
      if (i > 0 && i < g.cap.length - 1) {
        this.span(r, from + 1, from + 2, light);
      }
    });
  }
}

// ---------- the cap and what hangs from it, per view ----------

function drawHair(cv, spec, view) {
  const g = cv.g;
  const h = "h";
  cv.fillCap(h, "H", view);
  if (view === "up") {
    // the whole back of the head
    for (let r = g.hairline + 1; r <= g.headBottom + (spec.hair === "long" ? g.long - 3 : 0); r++) {
      const narrow = r > g.headBottom - 1 ? 1 : 0;
      cv.span(r, 3 + narrow, 12 - narrow, h);
      cv.span(r, 4 + narrow, 5 + narrow, "H");
    }
  } else if (view === "right") {
    for (let r = g.hairline + 1; r <= g.headBottom + (spec.hair === "long" ? g.long - 3 : -2); r++) {
      cv.span(r, 2, 5, h);
    }
  } else {
    // a fringe, and curtains at the sides for long hair
    for (let c = 4; c <= 11; c += 2) {
      cv.set(g.hairline + 1, c, h);
    }
    if (spec.hair === "long") {
      for (let r = g.hairline + 1; r <= g.hairline + g.long; r++) {
        cv.span(r, 3, 4, h);
        cv.span(r, 11, 12, h);
      }
    }
  }
  if (spec.hair === "spiky") {
    const top = g.capTop;
    for (let c = 4; c <= 11; c += 2) {
      cv.set(top - 1, c + (view === "right" ? -1 : 0), h);
    }
    cv.set(top - 1, 7, "H");
    cv.set(top, 6, "H");
  } else if (spec.hair === "bun") {
    const top = g.capTop;
    const x = view === "right" ? 5 : 7;
    cv.span(top - 1, x, x + 2, h);
    cv.span(top, x - 1, x + 3, h);
    cv.set(top - 1, x, "H");
  }
}

function drawHat(cv, spec, view) {
  const g = cv.g;
  const top = g.capTop;
  const shift = view === "right" ? -1 : 0;
  if (spec.hat === "pointed") {
    // a cone over the cap, a brim at the hairline and a trim band
    const rows = g.height > 16 ? 4 : 3;
    for (let i = 0; i < rows; i++) {
      const half = i + 1;
      cv.span(top - 1 + i - (rows - 3) + (g.height > 16 ? 0 : 0), 7 - half + shift, 8 + half + shift - 1, i === rows - 1 ? "C" : "c");
    }
    cv.span(top + 2, 2 + shift, 13 + shift, "c");
    cv.span(top + 3, 2 + shift, 13 + shift, "C");
    cv.span(top + 2, 4 + shift, 11 + shift, "t");
    cv.set(top - 2, 8 + shift + 1, "C");
  } else if (spec.hat === "hood") {
    cv.fillCap("c", "t", view);
    cv.span(g.hairline + 1, 3 + shift, 12 + shift - (view === "right" ? 1 : 0), "C");
    if (view === "down") {
      for (let r = g.hairline + 2; r <= g.hairline + (g.height > 16 ? 5 : 2); r++) {
        cv.span(r, 3, 3, "c");
        cv.span(r, 12, 12, "c");
      }
    } else if (view === "up") {
      for (let r = g.hairline + 2; r <= g.headBottom + 1; r++) {
        cv.span(r, 3, 12, r === g.headBottom + 1 ? "C" : "c");
      }
    }
  } else if (spec.hat === "band" || spec.hat === "feather") {
    const r = g.hairline;
    cv.span(r, 3 + shift, 12 + shift - (view === "right" ? 1 : 0), "a");
    cv.span(r, 4 + shift, 5 + shift, "A");
    if (view === "down") {
      cv.set(r, 7, "t");
      cv.set(r, 8, "t");
    }
    if (view === "right") {
      cv.set(r + 1, 2, "a");
      cv.set(r + 2, 1, "A");
    }
    if (spec.hat === "feather") {
      const x = view === "up" ? 11 : view === "right" ? 4 : 11;
      cv.set(top - 1, x + 1, "t");
      cv.set(top, x, "t");
      cv.set(top + 1, x, "a");
      cv.set(top + 2, x - 1, "A");
    }
  }
}

function drawOutfit(cv, spec, view) {
  const g = cv.g;
  const s = g.shoulder;
  const tall = g.height > 16;
  if (spec.outfit === "pauldrons") {
    const sides = view === "right" ? [[5, 9]] : [[1, 4], [11, 14]];
    for (const [lo, hi] of sides) {
      cv.span(s, lo, hi, "c");
      cv.span(s + 1, lo, hi, "c");
      cv.span(s + 1, lo, lo + 1, "C");
      cv.span(s + (tall ? 2 : 1), hi - 1, hi, "C");
      cv.span(s, lo + 1, lo + 1, "t");
    }
  } else if (spec.outfit === "cape") {
    if (view === "up") {
      for (let r = s; r <= s + g.cape; r++) {
        const narrow = r > s + g.cape - 2 ? 1 : 0;
        cv.span(r, 3 + narrow, 12 - narrow, "c");
        cv.span(r, 4 + narrow, 4 + narrow, "C");
        cv.span(r, 11 - narrow, 11 - narrow, "C");
      }
      cv.span(s, 4, 11, "t");
    } else {
      // the cape's edges show at the shoulders, held by a clasp
      const sides = view === "right" ? [[3, 6]] : [[2, 4], [11, 13]];
      for (const [lo, hi] of sides) {
        cv.span(s, lo, hi, "c");
        cv.span(s + 1, lo, hi, "C");
      }
      if (view === "down") {
        cv.set(s, 7, "t");
        cv.set(s, 8, "t");
      }
    }
  } else if (spec.outfit === "scarf") {
    const r = s - 1;
    if (view === "right") {
      cv.span(r, 6, 9, "a");
      cv.span(r + 1, 5, 6, "A");
      cv.span(r + 2, 4, 5, "a");
    } else {
      cv.span(r, 4, 11, "a");
      cv.span(r, 5, 6, "A");
      if (view === "down") {
        cv.span(r + 1, 9, 10, "a");
        cv.span(r + 2, 9, 10, "A");
        cv.span(r + 3, 9, 9, "a");
      }
    }
  }
}

// ---------- outline and rows ----------

// Draws "O" around everything on the canvas: above, left and right of every pixel, and below it
// too, except right under the cap, where the face is and the body sheet draws its own.
function outline(cv, view) {
  const g = cv.g;
  const marks = [];
  cv.rows.forEach((row, r) => {
    row.forEach((ch, c) => {
      if (ch === ".") {
        return;
      }
      const neighbours = [[r - 1, c], [r, c - 1], [r, c + 1]];
      const faceRows = view !== "up" && r <= g.hairline + 1;
      if (!faceRows || c < 3 || c > 12) {
        neighbours.push([r + 1, c]);
      }
      for (const [nr, nc] of neighbours) {
        if (nr >= 0 && nr < cv.rows.length && nc >= 0 && nc < W && cv.rows[nr][nc] === ".") {
          marks.push([nr, nc]);
        }
      }
    });
  });
  for (const [r, c] of marks) {
    cv.rows[r][c] = "O";
  }
}

function drawView(spec, size, view) {
  const cv = new Canvas(GEOMETRY[size]);
  drawHair(cv, spec, view);
  drawHat(cv, spec, view);
  drawOutfit(cv, spec, view);
  outline(cv, view);
  // trailing empty rows are dropped, the way the hand drawn looks stop where the drawing does
  let last = cv.rows.length - 1;
  while (last > 0 && cv.rows[last].every((ch) => ch === ".")) {
    last--;
  }
  return [{ at: cv.g.at, rows: cv.rows.slice(0, last + 1).map((row) => row.join("")) }];
}

// What is wrong with a spec, as a list of messages (empty for a good one).
export function validateLookSpec(spec) {
  const problems = [];
  if (!spec || typeof spec !== "object") {
    return ["not an object"];
  }
  if (!HAIRS.includes(spec.hair)) problems.push("hair must be one of " + HAIRS.join(", "));
  if (!HATS.includes(spec.hat)) problems.push("hat must be one of " + HATS.join(", "));
  if (!OUTFITS.includes(spec.outfit)) problems.push("outfit must be one of " + OUTFITS.join(", "));
  for (const key of PALETTE_KEYS) {
    if (!spec.palette || !/^#[0-9a-fA-F]{6}$/.test(spec.palette[key])) {
      problems.push("palette." + key + " must be #rrggbb");
    }
  }
  return problems;
}

// The look for a spec, in the shape make-party-art.mjs draws. Throws for a bad spec.
export function buildLook(spec) {
  const problems = validateLookSpec(spec);
  if (problems.length > 0) {
    throw new Error("bad look: " + problems.join("; "));
  }
  const p = spec.palette;
  const look = {
    colors: { h: p.hair, H: p.hairLight, a: p.accent, A: p.accentDark, c: p.cloth, C: p.clothDark,
      t: p.trim }
  };
  for (const size of ["tall", "short"]) {
    look[size] = {
      down: drawView(spec, size, "down"),
      up: drawView(spec, size, "up"),
      right: drawView(spec, size, "right")
    };
  }
  return look;
}

export { HAIRS, HATS, OUTFITS, PALETTE_KEYS };
