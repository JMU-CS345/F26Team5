// What each NPC looks like: one still picture, keyed by the NPC's name as written in
// model/overworld-map.js. This file draws nothing, so Jasmine can load it.
//
// To give an NPC art, save a PNG at assets/npc/<name in kebab case>.png (npcSpritePath gives the
// path: "Trader" is assets/npc/trader.png, "Old Tom" is assets/npc/old-tom.png) and add a line
// here: "Trader": {}. An entry may name another file instead: "Trader": { sprite: "..." }.
// The picture is 16x32 (or 16x16), drawn with its bottom edge on the NPC's tile and centered on
// it. A sheet of several frames side by side says so: "Trader": { frames: 2, frameTime: 30 }
// (frameTime is the ticks each frame shows; frames missing means 1). An NPC without an entry, or whose picture fails to load, is drawn as a yellow square.
// The Mentor and the townsfolk below are made by tools/make-npc-art.mjs; change them there,
// not by hand, or the next run of the script overwrites the edit. Credit third-party art in
// assets/CREDITS.md.

// Every NPC sheet below holds two 16x32 idle frames side by side (32x32), each shown for 30
// ticks. (Each entry is spelled out with its name before a brace, which tools/check-assets.mjs
// reads to know which files are used.)

const NPC_ART = Object.freeze({
  // Trainer
  Mentor: { frames: 2, frameTime: 30 },
  // First meadow
  Fench: { frames: 2, frameTime: 30 },
  Cousinel: { frames: 2, frameTime: 30 },
  Sella: { frames: 2, frameTime: 30 },
  Hank: { frames: 2, frameTime: 30 },
  Mossa: { frames: 2, frameTime: 30 },
  Trader: { frames: 2, frameTime: 30 },
  Customer: { frames: 2, frameTime: 30 },
  Elder: { frames: 2, frameTime: 30 },
  // Autumn hollow
  Pazzik: { frames: 2, frameTime: 30 },
  // Act II (cast of the story domains and the Parlour)
  Corvallo: { frames: 2, frameTime: 30 },
  Rook: { frames: 2, frameTime: 30 },
  Lilt: { frames: 2, frameTime: 30 },
  // Act III
  Joram: { frames: 2, frameTime: 30 },
  Harvester: { frames: 2, frameTime: 30 },
  Herbalist: { frames: 2, frameTime: 30 },
  Smith: { frames: 2, frameTime: 30 },
  Apprentice: { frames: 2, frameTime: 30 },
  // Ashen peak
  Veteran: { frames: 2, frameTime: 30 },
  Traveler: { frames: 2, frameTime: 30 },
  Innkeeper: { frames: 2, frameTime: 30 },
  Quartermaster: { frames: 2, frameTime: 30 }
});

const NPC_ART_FOLDER = "assets/npc/";

// The file an NPC's picture is expected in: its name in lower case, words joined by dashes,
// anything but letters and digits left out.
function npcSpritePath(name) {
  const kebab = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-");
  return NPC_ART_FOLDER + kebab + ".png";
}

// The picture path for an NPC, or null when it has no art.
function getNpcSpritePath(name, art = NPC_ART) {
  const entry = art[name];
  if (!entry) {
    return null;
  }
  return typeof entry.sprite === "string" ? entry.sprite : npcSpritePath(name);
}

// Checks the art table against the NPC names in use and returns a list of problems (empty if
// all is well), so a typo in a name does not leave an NPC silently without art.
function validateNpcArt(knownNames, art = NPC_ART) {
  const problems = [];
  const known = new Set(knownNames);
  for (const [name, entry] of Object.entries(art)) {
    if (!known.has(name)) {
      problems.push("NPC art for " + name + ": no NPC has that name");
    }
    if (!entry || typeof entry !== "object") {
      problems.push("NPC art for " + name + ": must be an object like {}");
    } else {
      if (entry.sprite !== undefined && typeof entry.sprite !== "string") {
        problems.push("NPC art for " + name + ": sprite must be a file path");
      }
      if (entry.frames !== undefined && !(Number.isInteger(entry.frames) && entry.frames >= 1)) {
        problems.push("NPC art for " + name + ": frames must be a whole number, 1 or more");
      }
      if (entry.frameTime !== undefined && !(Number.isFinite(entry.frameTime) && entry.frameTime > 0)) {
        problems.push("NPC art for " + name + ": frameTime must be a number above 0");
      }
      if (entry.frames > 1 && entry.frameTime === undefined) {
        problems.push("NPC art for " + name + ": a sheet with frames needs a frameTime");
      }
    }
  }
  return problems;
}

// A number from an NPC's name, so each NPC gets its own phase and they do not bob in step.
function npcPhase(name) {
  let hash = 0;
  for (const ch of String(name)) {
    hash = (hash * 31 + ch.charCodeAt(0)) % 100003;
  }
  return hash;
}

// Which frame of its sheet an NPC shows at a tick. entry is an art entry or an NPC name; phase
// shifts the NPC's clock (default: a number made from its name, so NPCs do not move together).
// Draws nothing. A single-frame sheet (frames missing) is always frame 0.
function getNpcFrame(entry, tick, phase, art = NPC_ART) {
  const name = typeof entry === "string" ? entry : null;
  const art1 = name === null ? entry : art[name];
  const frames = art1 && art1.frames > 1 ? Math.floor(art1.frames) : 1;
  if (frames === 1) {
    return 0;
  }
  const frameTime = art1.frameTime > 0 ? art1.frameTime : 30;
  const offset = phase === undefined ? (name === null ? 0 : npcPhase(name)) : phase;
  const t = Math.max(0, Math.floor(tick + offset));
  return Math.floor(t / frameTime) % frames;
}
