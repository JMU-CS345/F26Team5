// The debug menu: F3 or F4 (or `) opens a list of things to spawn or do, for testing. The sketch
// freezes the player while it is open, but the room keeps running, so spawned enemies act and money
// falls.
// This file is the menu's logic only (no drawing, see view/debug-menu-view.js), so Jasmine can test it.
// Load it after debug-tools.js. To add a thing to the menu, add an entry to a category in
// buildDebugCategories(): { label, run(ctx) }, where label is text or a function giving text, ctx is
// { run, dialogue } and run returns the message to show.

const DEBUG_SPAWN_DISTANCE = 72; // pixels from the player's middle to the first spot tried

// What a key does in the menu: { type: "row" | "tab" | "activate" | "close", step? }, or null.
// W and S or Up and Down pick an entry, A and D or Left and Right change category, PageUp and PageDown
// jump 8 entries, Enter or Space does it, Escape, F3, F4 and ` close.
function getDebugMenuAction(key, keyCode) {
  const lower = typeof key === "string" ? key.toLowerCase() : "";
  if (keyCode === 38 || lower === "w") {
    return { type: "row", step: -1 };
  }
  if (keyCode === 40 || lower === "s") {
    return { type: "row", step: 1 };
  }
  if (keyCode === 33) {
    return { type: "row", step: -8 };
  }
  if (keyCode === 34) {
    return { type: "row", step: 8 };
  }
  if (keyCode === 37 || lower === "a") {
    return { type: "tab", step: -1 };
  }
  if (keyCode === 39 || lower === "d") {
    return { type: "tab", step: 1 };
  }
  if (keyCode === 13 || keyCode === 32) {
    return { type: "activate" };
  }
  if (keyCode === 27 || isDebugMenuToggleKey(key, keyCode)) {
    return { type: "close" };
  }
  return null;
}

// F3 (114), F4 (115) or the ` key opens and closes the menu.
function isDebugMenuToggleKey(key, keyCode) {
  return keyCode === 114 || keyCode === 115 || key === "`";
}

// The text of an entry, which may be a string or a function (for entries that show an on/off state).
function debugEntryLabel(entry) {
  return typeof entry.label === "function" ? entry.label() : entry.label;
}

class DebugMenu {
  constructor(categories = buildDebugCategories()) {
    this.categories = categories;
    this.open = false;
    this.tab = 0;
    this.rows = categories.map(() => 0); // each category remembers which entry was picked
    this.message = ""; // what the last entry said it did
  }

  toggle() {
    this.open = !this.open;
  }

  close() {
    this.open = false;
  }

  get entries() {
    return this.categories[this.tab].entries;
  }

  get row() {
    return this.rows[this.tab];
  }

  get selected() {
    return this.entries[this.row];
  }

  // Moves the pick up or down, wrapping round the ends.
  moveRow(step) {
    const count = this.entries.length;
    this.rows[this.tab] = (((this.row + step) % count) + count) % count;
  }

  // Moves to the next or previous category, wrapping round the ends.
  moveTab(step) {
    const count = this.categories.length;
    this.tab = (((this.tab + step) % count) + count) % count;
  }

  // Does the picked entry. Returns its message, which the menu also keeps to show.
  activate(ctx) {
    this.message = this.selected.run(ctx);
    return this.message;
  }
}

// A free spot near the player for a w by h thing: the way the player faces first, then round the
// compass, near then far. Returns the top left corner as { x, y }, or null when nothing is free.
// Skips walls, pits and other enemies.
function findDebugSpawnSpot(run, w, h, distance = DEBUG_SPAWN_DISTANCE) {
  const room = run.room;
  const center = run.player.getCenter();
  const facing = run.player.facingVector();
  const first = Math.atan2(facing.y, facing.x);
  const turns = [0, 1, -1, 2, -2, 3, -3, 4];
  for (const reach of [distance, distance * 1.6, distance * 0.6]) {
    for (const turn of turns) {
      const angle = first + (turn * Math.PI) / 4;
      const box = {
        x: center.x + Math.cos(angle) * reach - w / 2,
        y: center.y + Math.sin(angle) * reach - h / 2,
        w,
        h
      };
      const free = !room.collidesWithWall(box)
        && !room.overlapsPit(box)
        && !room.enemies.some((enemy) => !enemy.isDead() && rectsOverlap(enemy.getBounds(), box));
      if (free) {
        return { x: box.x, y: box.y };
      }
    }
  }
  return null;
}

function debugSpawnEnemy(ctx, typeName) {
  const type = ENEMY_TYPES[typeName];
  const spot = findDebugSpawnSpot(ctx.run, type.length, type.width, Math.max(DEBUG_SPAWN_DISTANCE, type.length));
  if (spot === null) {
    return "No free spot near the player for " + typeName;
  }
  ctx.run.room.enemies.push(createEnemy(typeName, spot.x, spot.y, true));
  ctx.run.room.cleared = false;
  return "Spawned " + typeName;
}

// Puts an item in the player's bag, or on the floor near them when the bag cannot take it.
function debugGiveItem(ctx, item, quantity, label) {
  const inventory = ctx.run.player.inventory;
  if (inventory.canAdd(item, quantity)) {
    inventory.add(item, quantity);
    return "Gave " + label;
  }
  const spot = findDebugSpawnSpot(ctx.run, ITEM_DROP_SIZE, ITEM_DROP_SIZE);
  if (spot === null) {
    return "Bag full and no free spot for " + label;
  }
  ctx.run.room.items.push(new ItemDrop(spot.x, spot.y, item, quantity));
  return "Bag full: dropped " + label + " on the floor";
}

// Potions and artifacts for the menu, from the item catalog (model/item-catalog.js). make() builds a
// fresh item each time it is used.
const DEBUG_ITEMS = Object.freeze([
  { label: "Small Health Potion x5", quantity: 5, make: () => createCatalogItem("HealthPotion") },
  { label: "Health Potion x5", quantity: 5, make: () => createCatalogItem("NormalPotion") },
  { label: "Relic Trowel", quantity: 1, make: () => createCatalogItem("RelicTrowel") },
  { label: "Relic Brush", quantity: 1, make: () => createCatalogItem("RelicBrush") },
  { label: "Relic Lantern", quantity: 1, make: () => createCatalogItem("RelicLantern") },
  { label: "Relic Skull", quantity: 1, make: () => createCatalogItem("RelicSkull") }
]);

// Opens everything the player would otherwise have to earn: every region's waypoint, and the Chaos
// Spire (which the Archmage keeps sealed). The bosses stay unbeaten, so the story does not move on.
function debugUnlockAll(ctx) {
  const run = ctx.run;
  for (let region = 0; region < run.overworlds.length; region++) {
    run.unlockRegion(region);
  }
  run.storyProgress.mainRunCleared = true;
  return "Unlocked " + run.unlockedRegions.length + " regions and the Spire";
}

// The categories and entries. Enemies and weapons come from their own tables (ENEMY_TYPES,
// WEAPON_DEFS), so a new one shows up here by itself.
function buildDebugCategories() {
  const enemies = ENEMY_TYPE_NAMES.map((name) => ({
    label: name,
    run: (ctx) => debugSpawnEnemy(ctx, name)
  }));

  const items = [
    ...Object.keys(WEAPON_DEFS).map((name) => ({
      label: WEAPON_DEFS[name].options.name,
      run: (ctx) => debugGiveItem(ctx, createWeapon(name), 1, WEAPON_DEFS[name].options.name)
    })),
    ...DEBUG_ITEMS.map((spec) => ({
      label: spec.label,
      run: (ctx) => debugGiveItem(ctx, spec.make(), spec.quantity, spec.label)
    })),
    ...LOCK_COLORS.map((color) => ({
      label: LOCK_TYPES[color].keyName,
      run: (ctx) => debugGiveItem(ctx, createKey(color), 1, LOCK_TYPES[color].keyName)
    }))
  ];

  const playerAndRoom = [
    { label: "Unlock all", run: debugUnlockAll },
    {
      label: "Heal to full",
      run: (ctx) => {
        ctx.run.player.party.restore();
        return "Health is full";
      }
    },
    {
      label: "Add 1000 gold",
      run: (ctx) => {
        ctx.run.player.inventory.add(new Gold(), 1000);
        return "Added 1000 gold";
      }
    },
    {
      label: "Add 500 XP",
      run: (ctx) => {
        ctx.run.player.gainXp(500);
        return "Added 500 XP";
      }
    },
    {
      label: () => "Invincible: " + (debugTools.invincible ? "ON" : "OFF"),
      run: () => {
        debugTools.invincible = !debugTools.invincible;
        return debugTools.invincible ? "Invincible on" : "Invincible off";
      }
    },
    {
      label: "Kill all enemies",
      run: (ctx) => {
        const alive = ctx.run.room.enemies.filter((enemy) => !enemy.isDead());
        for (const enemy of alive) {
          enemy.kill(); // the next frame removes it and drops its money
        }
        return "Killed " + alive.length + (alive.length === 1 ? " enemy" : " enemies");
      }
    },
    {
      label: "Clear room (open doors)",
      run: (ctx) => {
        ctx.run.room.onClear();
        return "Room cleared";
      }
    },
    {
      label: "Test Brass Widow (Ember Vault)",
      run: (ctx) => {
        const run = ctx.run;
        const dungeon = generateDungeonFor(2, { bossPool: [
          { type: "BrassWidow", rooms: ["boss-brass-widow"] }
        ] });
        run.stage = 2;
        if (run.overworlds[2]) run.overworld = run.overworlds[2];
        run.dungeon = dungeon;
        run.enterRoom(dungeon.boss);
        const room = dungeon.boss;
        run.placePlayer({ x: room.x + room.width / 2, y: room.y + room.height - 44 });
        return "Entered Brass Widow test arena";
      }
    },
    {
      label: "Test Moss Wyrm (Mossy Dungeon)",
      run: (ctx) => {
        const run = ctx.run;
        const dungeon = generateDungeonFor(0, { bossPool: [
          { type: "MossWyrm", rooms: ["boss-wyrm"] }
        ] });
        run.stage = 0;
        if (run.overworlds[0]) run.overworld = run.overworlds[0];
        run.dungeon = dungeon;
        run.enterRoom(dungeon.boss);
        const room = dungeon.boss;
        run.placePlayer({ x: room.x + room.width / 2, y: room.y + room.height - 44 });
        return "Entered Moss Wyrm test arena";
      }
    },
    {
      label: () => "Enemy hitboxes: " + (debugTools.overlay ? "ON" : "OFF"),
      run: () => {
        debugTools.overlay = !debugTools.overlay;
        return debugTools.overlay ? "Hitboxes on" : "Hitboxes off";
      }
    }
  ];

  // One "Play" entry per cutscene, so a new script shows up by itself. A preview applies no
  // effects and marks nothing seen.
  const story = [
    ...Object.keys(CUTSCENES).map((id) => ({
      label: "Play (preview): " + id,
      run: (ctx) => {
        if (!ctx.cutscene || ctx.cutscene.isActive()) return "A cutscene is already playing";
        ctx.cutscene.start(CUTSCENES[id], ctx.run, { preview: true });
        if (ctx.closeMenu) ctx.closeMenu();
        return "Playing " + id + " (preview: nothing is saved)";
      }
    })),
    ...Object.keys(STORY_JUMPS).map((stage) => ({
      label: "Jump to " + STORY_JUMPS[stage].label,
      run: (ctx) => {
        storyJumpToAct(ctx.run.storyProgress, stage);
        for (let region = 0; region < ctx.run.overworlds.length; region++) ctx.run.unlockRegion(region);
        ctx.run.refreshNpcPresence();
        ctx.run.autosavePending = true;
        return "Story is now at " + stage;
      }
    })),
    {
      label: "Reset seen cutscenes",
      run: (ctx) => {
        const count = (ctx.run.storyProgress.seenCutscenes || []).length;
        ctx.run.storyProgress.seenCutscenes = [];
        return "Forgot " + count + " seen cutscene" + (count === 1 ? "" : "s");
      }
    }
  ];

  return [
    { name: "Enemies", entries: enemies },
    { name: "Items", entries: items },
    { name: "Player & Room", entries: playerAndRoom },
    { name: "Story", entries: story }
  ];
}
