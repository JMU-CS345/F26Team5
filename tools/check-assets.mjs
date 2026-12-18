// Fails when a PNG under assets/ is not used by the game, so unused art can't pile up.
//
//   node tools/check-assets.mjs
//
// A PNG counts as used when its path (assets/enemy/Bat.png) or, for the folders below that build
// a path from a name, the name that builds it appears in src/ or index.html. Tools and specs do
// not count: the art scripts name their own output, which would hide a file nothing loads.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, basename, extname } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

function walk(dir, keep) {
  const found = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) found.push(...walk(path, keep));
    else if (keep(path)) found.push(path);
  }
  return found;
}

const sourceFiles = [join(root, "index.html"), ...walk(join(root, "src"), (p) => /\.(js|html|css)$/.test(p))];
const source = sourceFiles.map((p) => readFileSync(p, "utf8")).join("\n");

// An NPC's picture is assets/npc/<name in kebab case>.png, built by npcSpritePath from the names
// in NPC_ART (src/view/npc-art.js), so those names stand for their files.
function kebab(name) {
  return String(name).toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/[\s-]+/g, "-");
}
const npcArt = /const NPC_ART = Object\.freeze\(\{([\s\S]*?)\}\);/.exec(source);
const npcNames = npcArt ? [...npcArt[1].matchAll(/^\s*"?([A-Za-z' ]+?)"?:\s*\{/gm)].map((m) => m[1]) : [];
const npcFiles = new Set(npcNames.map((n) => "assets/npc/" + kebab(n) + ".png"));

const unused = walk(join(root, "assets"), (p) => extname(p) === ".png")
  .map((p) => relative(root, p).split("\\").join("/"))
  .filter((rel) => !source.includes(rel) && !npcFiles.has(rel));

if (unused.length) {
  console.error("Unused art (nothing in src/ or index.html loads it):");
  for (const rel of unused) console.error("  " + rel);
  console.error("Delete it, or load it from the game.");
  process.exit(1);
}
console.log("check-assets: every PNG under assets/ is used.");
