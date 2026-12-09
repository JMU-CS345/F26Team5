// What each NPC looks like: one still picture, keyed by the NPC's name as written in
// model/overworld-map.js. This file draws nothing, so Jasmine can load it.
//
// To give an NPC art, save a PNG at assets/npc/<name in kebab case>.png (npcSpritePath gives the
// path: "Trader" is assets/npc/trader.png, "Old Tom" is assets/npc/old-tom.png) and add a line
// here: "Trader": {}. An entry may name another file instead: "Trader": { sprite: "..." }.
// The picture is 16x32 (or 16x16), drawn with its bottom edge on the NPC's tile and centered on
// it. An NPC without an entry, or whose picture fails to load, is drawn as a yellow square.
// The Mentor and the 20 townsfolk below are made by tools/make-npc-art.mjs; change them there,
// not by hand, or the next run of the script overwrites the edit. Credit third-party art in
// assets/CREDITS.md.

const NPC_ART = Object.freeze({
  // Trainer
  Mentor: {},
  // First meadow
  Wanderer: {},
  Gardener: {},
  Scout: {},
  Mage: {},
  Trader: {},
  Customer: {},
  Elder: {},
  // Autumn hollow
  Harvester: {},
  Herbalist: {},
  Pilgrim: {},
  Healer: {},
  Smith: {},
  Apprentice: {},
  // Ashen peak
  Hermit: {},
  Veteran: {},
  Traveler: {},
  Lookout: {},
  Innkeeper: {},
  Patron: {},
  Quartermaster: {}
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
    } else if (entry.sprite !== undefined && typeof entry.sprite !== "string") {
      problems.push("NPC art for " + name + ": sprite must be a file path");
    }
  }
  return problems;
}
