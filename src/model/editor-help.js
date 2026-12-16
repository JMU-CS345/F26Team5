// What the room editor tells the player about each thing it can draw and each button: what it is,
// how it is used, and (for enemies) its real numbers. No p5 drawing calls, so Jasmine can test it.
// Load after enemy-types.js, money.js, experience.js and room-editor.js.
//
// The words about tiles and objects follow the legend at the top of room-templates.js. An enemy's
// numbers (health, damage, speed, size, weaknesses, rewards) are read from ENEMY_TYPES, so they
// cannot go out of date; only the sentence about how it behaves is written here. A spec fails when an
// enemy letter has no sentence, so a new enemy gets one.

// { what it is, how to use it } for everything that is not an enemy, by its character.
const EDITOR_ITEM_HELP = Object.freeze({
  "#": {
    title: "Wall",
    what: "A solid wall. Nothing walks through it.",
    use: "The outer ring of every room is wall, except where doors go. A wall you draw sticking into the room must be at least 2 tiles thick: use an interior wall for anything thinner. Click a door on the outer wall with this to turn it back into wall."
  },
  ".": {
    title: "Floor",
    what: "Open ground, where everything walks.",
    use: "Paint it over anything to clear it. All the floor of a room must join up in one piece, or part of the room cannot be reached. The two tiles just inside every door must stay plain floor."
  },
  o: {
    title: "Pit",
    what: "A drop. The player falls in and comes back at the door they came in by. An enemy knocked over one dies, but Bats fly across.",
    use: "Use pits for hazards and to steer fights. Leave a way round or across, so the floor stays in one piece."
  },
  x: {
    title: "Interior wall",
    what: "A solid interior wall inside the room. Nothing walks through it.",
    use: "Use for cover and to steer enemies. Interior walls can be one tile thick; walls around the room must be at least 2 tiles thick."
  },
  [DOOR_CHAR]: {
    title: "Door",
    what: "A way into the next room. It stays a wall until the dungeon places a room against it with a matching door straight across. Shown open here so you can see it.",
    use: "Click the outer wall. A door is always 2 tiles wide, clears the floor just inside it, and needs a wall tile between it and any other door. Every room needs at least one. More doors give the dungeon more ways to join the room up."
  },
  [OVERWORLD_EXIT_CHAR]: {
    title: "Way out",
    what: "The way out to the overworld. It is open from the start and never needs a room beside it.",
    use: "Start rooms only, exactly one. Click the outer wall: it is 2 tiles wide, needs plain floor just inside it, and must not touch a door."
  },
  [ONWARD_DOOR_CHAR]: {
    title: "Next area",
    what: "The door to the next area. It stays shut while the boss is alive and opens when the room is cleared, so the player can only go on once the boss is dead.",
    use: "Boss rooms only, exactly one. Click the outer wall: it is 2 tiles wide, needs plain floor just inside it, and must not touch another door."
  },
  [PLAYER_START_CHAR]: {
    title: "Player start",
    what: "Where the player stands when the run begins.",
    use: "Start rooms only, exactly one. Placing it again moves it."
  },
  [CHEST_CHAR]: {
    title: "Chest",
    what: "A treasure chest. Opening it gives a weapon, and the deeper the dungeon, the better the weapon can be.",
    use: "Stands on floor. Leave plain floor below it for the weapon it holds."
  },
  [KEY_CHAR]: {
    title: "Key",
    what: "A key lying on the floor. Picking it up lets the player open one locked chest of its color. The color is not drawn here: the dungeon gives it one when it is built, and gives the matching locked chest to one of its chest rooms. Shown red here.",
    use: "Key rooms only, exactly one. Placing it again moves it. Put it on open floor, and guard it with enemies. Each dungeon uses as many key rooms as it has locked chests: one, two and three."
  },
  [LOCKED_CHEST_CHAR]: {
    title: "Locked chest",
    what: "A chest that only opens for a key of its color, and offers a choice of skills. The dungeon gives it its color when it is built, and leaves the matching key in one of its key rooms. Shown red here.",
    use: "Chest rooms only, exactly one. Placing it again moves it. Put it on open floor with plain floor below it, and guard it with enemies. Each dungeon uses as many chest rooms as it has locked chests: one, two and three."
  },
  b: {
    title: "Barrel",
    what: "A solid, breakable barrel that sometimes drops a little gold.",
    use: "Place it on a floor tile. The player's sword or a shot can break it."
  },
  q: {
    title: "Powder keg",
    what: "A solid, breakable keg that explodes, hurts nearby enemies and the player, and can set off other kegs.",
    use: "Place it on a floor tile. Break it with the player's sword or a shot, or let another keg's blast reach it."
  },
  "^": {
    title: "Spikes",
    what: "A floor trap that warns before its spikes fire, then rests before the next cycle.",
    use: "Place adjacent tiles to make a trap strip. The spikes travel along connected tiles; jumping avoids their damage."
  },
  [WALL_SPIKE_TOOL]: {
    title: "Wall spike",
    what: "A spike fixed to an outer wall. Ballrog is the only enemy it can hurt.",
    use: "Only available when Ballrog is in the room. Click a wall tile to place spikes; use the eraser or right-click to remove them."
  },
  "!": {
    title: "Fire trap",
    what: "A floor trap that warns before flames erupt, then rests before the next cycle.",
    use: "Place adjacent tiles to make a trap strip. The flames travel along connected tiles; jumping avoids their damage."
  },
  F: {
    title: "Shrine of Fury",
    what: "A shrine that makes the player's attacks stronger for a time.",
    use: "There can be only one shrine in a room. Place another shrine to move it; use it by standing close."
  },
  W: {
    title: "Shrine of Swiftness",
    what: "A shrine that makes the player move faster for a time.",
    use: "There can be only one shrine in a room. Place another shrine to move it; use it by standing close."
  },
  N: {
    title: "Shrine of Renewal",
    what: "A shrine that fully heals the player.",
    use: "There can be only one shrine in a room. Place another shrine to move it; use it by standing close."
  }
});

// How each enemy behaves and what it asks of a room, by its letter.
const EDITOR_ENEMY_HELP = Object.freeze({
  J: {
    what: "Hops straight at the player, over walls and obstacles alike.",
    use: "Works anywhere, even behind interior walls, because its hops ignore walls."
  },
  M: {
    what: "A slower, tougher Jelly that splits into two regular Jellies when defeated.",
    use: "Its hops are slower, but it takes more hits to defeat and leaves two Jellies to finish the fight."
  },
  Z: {
    what: "Shambles about slowly and only sees along the row or column it faces. When it spots the player it charges to that spot, even if they have moved off the line.",
    use: "Interior walls and corners hide the player from it; long straight halls make it dangerous."
  },
  S: {
    what: "Keeps its distance and shoots single bolts, aiming a little ahead of a moving player.",
    use: "It needs a clear line of sight to shoot, so cover in the room matters."
  },
  B: {
    what: "Flies erratically at the player and crosses pits.",
    use: "The only enemy a pit does not stop. Fast and fragile."
  },
  E: {
    what: "A turret. It never moves, but turns to follow the player and fires a spread of three bolts.",
    use: "It can only shoot with a clear line of sight, so corners and alcoves suit it."
  },
  K: {
    what: "A big armored knight that bounces toward the player through walls and stabs when close. Hits never shove it.",
    use: "Keep a 3x3 tile area around it clear. It drops a weapon."
  },
  r: {
    what: "Riley, our CS professor, an easter egg. He paces slowly with his calculator, keeps his distance and fires two math and computer science symbols at a time: integrals, sigmas, curly braces, O(n) and more.",
    use: "Only here: he never turns up in a dungeon on his own. Give him a little room to back away. A fair fight for a normal room."
  },
  T: {
    what: "A stationary tree. It fires lightning in 8 directions once the player has stayed in its sight for a moment. Hits never shove it.",
    use: "Guards a spot. The delay before it fires gives the player time to step out of its sight."
  },
  D: {
    what: "The boss. It stomps toward the player, fires bolts, and sometimes flies above the player to slam down. Below half health it speeds up and fires a spread of three, then a spread of two. Hits never shove it.",
    use: "For boss rooms. Keep a 5x5 tile area around it clear. It drops a weapon."
  },
  g: {
    what: "A fast flying boss with a body of segments. It has no shots: it weaves at the player and rams. Cut its segments off one by one, since its head takes only a quarter of each hit while any are left. Below half health it lunges in straight lines. Hits never shove it.",
    use: "For boss rooms. It flies, so pits do not stop it. Keep a 5x5 tile area around it clear. It drops a weapon."
  },
  u: {
    what: "Walks at the player. When beaten it collapses into a pile of bandages and gets up again after a while; only a sword blow on the pile kills it.",
    use: "For normal rooms. Fire hurts it, and shots fly over a downed one, so leave space to get close and finish it."
  },
  U: {
    what: "An armored mechanical spider that grapples, charges and bursts into flame. Break its two exposed arms to unlock the core.",
    use: "For boss rooms. Leave plenty of open floor for its extending arms, swings and fire trails."
  },
  R: {
    what: "A boss who spins in place until a hit to his back launches him in the hit's direction. He slows to a stop after hitting a wall spike; only wall spikes can hurt him.",
    use: "Add wall spikes manually along the walls. A room with Ballrog needs at least one wall spike."
  },
  V: {
    what: "A boss that walks in steps, slams the ground and sends out radial jumpable shockwaves. The slam also rains down fast radishes.",
    use: "For an open boss arena. Leave enough floor to jump over the shockwaves and fight the summoned radishes."
  },
  X: {
    what: "Hops like a Jelly, then sends out slow rings that reverse the player's movement and aim controls.",
    use: "The rings are low enough to jump over, but a hit reverses controls for a while. It attacks when the player is close and beside it."
  },
  m: {
    what: "A slow, armored Jelly that hunches, jumps high, and pounds the ground near the player.",
    use: "It follows the player in the air until just before landing. Jump over the damaging ground zone, or step away when it locks its target."
  },
  I: {
    what: "A fast flying radish summoned by Guardener. It zigzags toward the player like a Bat.",
    use: "Summoned enemies do not drop rewards. They add pressure after Guardener slams the ground."
  },
  A: {
    what: "Patrols like a Blockette, but swings its racket to knock shots back from any side. A sword still hurts it.",
    use: "Put it on a route where players will want to shoot from far off."
  },
  O: {
    what: "A slow flier that chases the player, comes to a stop and explodes. It also explodes when killed.",
    use: "Give the player room to back away. Its blast sets off powder kegs."
  },
  L: {
    what: "Patrols, and shrugs off any hit that lands on its front. A hit on its side or back hurts. It has no attack, but touching it does damage.",
    use: "With no route it walks with the wall on its right hand, round the room and round anything standing in it. Click this enemy in the room, then click walkable tiles in the order it should visit."
  },
  P: {
    what: "Wanders, and fires a bolt along one of four straight lines, but only when the player is standing on that line.",
    use: "The player is safe standing off its lines, on a diagonal."
  },
  Q: {
    what: "A Jelly that an Ice hit freezes solid. Hit it frozen, or push it into a wall, and it shatters into eight icicles.",
    use: "Put walls and pillars near it: a frozen one slid into them breaks, and the icicles fly out along the room."
  },
  H: {
    what: "Wanders, and when it sees the player winds up and shovels a boulder at them.",
    use: "The boulder hops along the floor and breaks on a wall or where it lands in a pit, so cover and pits stop it. Keep it a tile off the wall."
  },
  Y: {
    what: "Wanders, and zaps a short bolt of lightning in front of it, but only when the player is close and standing in the bolt's line.",
    use: "A close-range ambusher: it suits corridors and corners."
  },
  G: {
    what: "A big wizard that marks the spot where the player is standing and calls lightning down on it a moment later.",
    use: "Keep a 3x3 tile area around it clear. It drops a weapon."
  },
  s: {
    what: "A boss mirror. Nothing hurts it but its own slow orbs, which a sword swing sends back.",
    use: "For boss rooms. Keep a 3x3 tile area around it clear and the room open."
  }
});

const EDITOR_ELEMENT_NAMES = Object.freeze({ Fire: "Fire", Ice: "Ice", Electric: "Electric" });

// A number of frames as seconds, like "1.8 s".
function editorSeconds(frames) {
  return (Math.round(frames / 6) / 10) + " s";
}

// The facts about an enemy that come straight from its stats, as lines of text.
function editorEnemyFacts(typeName) {
  const type = ENEMY_TYPES[typeName];
  const facts = [];
  const speed = type.speed === 0 ? "never moves" : "speed " + type.speed;
  facts.push("Health " + type.maxHealth + ", touch damage " + type.contactDamage + ", " + speed + ".");
  const tiles = Math.round(type.length / TILE_SIZE);
  if (type.boss) {
    facts.push("Size " + type.length + "x" + type.width + " pixels (" + tiles + " tiles). Boss: it has a health bar.");
  } else if (type.length > TILE_SIZE) {
    facts.push("Size " + type.length + "x" + type.width + " pixels (" + tiles + " tiles).");
  }
  if (type.attack) {
    const attack = type.attack;
    const every = "every " + editorSeconds(attack.cooldown);
    if (attack.kind === "shoot") {
      const shots = attack.volleys ? "bolts" : (attack.count > 1 ? attack.count + " bolts" : "a bolt");
      facts.push("Attack: shoots " + shots + " for " + attack.damage + " damage, " + every + ".");
    } else if (attack.kind === "melee") {
      facts.push("Attack: stabs for " + attack.damage + " damage, " + every + ".");
    } else if (attack.kind === "zap") {
      facts.push("Attack: lightning for " + attack.damage + " damage, " + every + ".");
    } else if (attack.kind === "strike") {
      facts.push("Attack: lightning strike for " + attack.damage + " damage, " + every + ".");
    } else if (attack.kind === "hypnosis") {
      facts.push("Attack: rings every " + editorSeconds(attack.interval) + " that reverse controls for " +
        editorSeconds(attack.duration) + " seconds, " + every + ".");
    } else if (attack.kind === "pound") {
      facts.push("Attack: jumps and pounds the ground for " + attack.damage + " damage, " + every + ".");
    }
  }
  if (type.blocksFront) {
    facts.push("Blocks any hit on its front.");
  }
  const weak = (type.weakTo || []).map((e) => EDITOR_ELEMENT_NAMES[e]);
  const resists = (type.resists || []).map((e) => EDITOR_ELEMENT_NAMES[e]);
  if (weak.length > 0 || resists.length > 0) {
    const parts = [];
    if (weak.length > 0) {
      parts.push("weak to " + weak.join(", ") + " (x" + ELEMENT_WEAK_MULTIPLIER + " damage)");
    }
    if (resists.length > 0) {
      parts.push("resists " + resists.join(", ") + " (x" + ELEMENT_RESIST_MULTIPLIER + ")");
    }
    const text = parts.join("; ");
    facts.push(text.charAt(0).toUpperCase() + text.slice(1) + ".");
  }
  const table = LOOT_TABLES[type.lootTable];
  const goldMultiplier = table && table.goldMultiplier !== undefined ? table.goldMultiplier : 1;
  const gold = Math.round(enemyPower(type) * GOLD_PER_POWER * goldMultiplier / GOLD_ROUNDING) * GOLD_ROUNDING;
  facts.push("Worth about " + gold + " gold and " + xpForEnemy({ type, maxHealth: type.maxHealth }) + " XP.");
  return facts;
}

// Everything the editor says about a drawable character: { title, what, use, facts }.
function editorItemHelp(char) {
  if (ENEMY_CHARS[char] !== undefined) {
    const item = editorPaletteItem(char);
    const words = EDITOR_ENEMY_HELP[char];
    const type = ENEMY_TYPES[ENEMY_CHARS[char]];
    const use = type.move === "patrol"
      ? "Click this enemy in the room to edit its path, then click walkable tiles in order. While editing, right-click any pathing enemy to clear its route. Escape exits path mode."
      : words ? words.use : "Stands on floor.";
    return {
      title: item ? item.label : ENEMY_CHARS[char],
      what: words ? words.what : "An enemy.",
      use,
      facts: editorEnemyFacts(ENEMY_CHARS[char])
    };
  }
  const words = EDITOR_ITEM_HELP[char];
  return { title: words.title, what: words.what, use: words.use, facts: [] };
}

// The help for each button, by its id in editorLayout. { title, text }.
function editorWidgetHelp(id) {
  const fixed = {
    name: ["Room name", "Click it and type: the first key replaces the whole name. Use lowercase letters, digits and hyphens. It is how the room is saved and listed, and no two rooms may share a name."],
    "role:start": ["Start room", "The first room of a dungeon. It needs one player start (@) and one way out to the overworld (=)."],
    "role:normal": ["Normal room", "Any room between the start and the boss. It needs at least one door."],
    "role:boss": ["Boss room", "The last room of a dungeon. It needs a next-area door (>), which stays shut until the room is cleared."],
    "role:key": ["Key room", "A room that holds a key (k). A dungeon builds in one key room for each of its locked chests, and leaves each chest's key in a different one. It needs at least one door, and enemies guarding the key make it a challenge."],
    "role:chest": ["Chest room", "A room that holds a locked chest ($). A dungeon builds in one chest room for each of its locked chests: one in dungeon 1, two in dungeon 2 and three in dungeon 3. It needs at least one door."],
    "cols-": ["Narrower", "One tile narrower, down to 8. Tiles and doors keep their place counted from the top left."],
    "cols+": ["Wider", "One tile wider, up to 40. Tiles and doors keep their place counted from the top left."],
    "rows-": ["Shorter", "One tile shorter, down to 8. Tiles and doors keep their place counted from the top left."],
    "rows+": ["Taller", "One tile taller, up to 25. Tiles and doors keep their place counted from the top left."],
    test: ["Play Test", "Play this room now in the real game, with doors shut. Nothing you do there changes your saved progress. In a chest room you are given a red key, so you can open the chest. Press Esc to come back. It needs a room with no problems."],
    save: ["Save", "Keep this room in your browser (Ctrl+S). A saved room is used in runs only for the dungeons ticked below, and only when it has no problems."],
    export: ["Export", "Copy this room as text to paste into the ROOM_TEMPLATES list in room-templates.js, to make it a permanent room for the whole team."],
    "export-all": ["Export all", "Copy every saved room as text, ready to paste into room-templates.js."],
    undo: ["Undo", "Take back the last stroke or change (Ctrl+Z)."],
    redo: ["Redo", "Put back what was undone (Ctrl+Y)."],
    eraser: ["Eraser", "While it is on, clicks clear tiles to floor, and a door goes back to wall. The right mouse button and the E key do the same."],
    clear: ["Clear", "Empty the room down to bare floor. The doors and the pieces its kind needs stay. You can undo it."],
    library: ["Library", "Open a room you saved, or copy one of the game's rooms to change. The game's own rooms are never changed."],
    new: ["New", "Start a new empty room. If this one has unsaved changes it asks you to press again first."],
    "test-loadout": ["Test Loadout", "Choose the class, starting weapon and skills used for this room's throwaway Play Test. These choices do not change your saved profile or run."],
    "test-loadout-close": ["Close", "Close the test loadout panel and return to the room editor."],
    "test-all-skills": ["All skills", "Give every skill to the throwaway Play Test player. Turn this off for a plain player with only the dash skill."],
    back: ["Back to title", "Leave the editor. If this room has unsaved changes it asks you to press again first."]
  };
  if (fixed[id]) {
    return { title: fixed[id][0], text: fixed[id][1] };
  }
  if (id.startsWith("category:")) {
    const category = EDITOR_PALETTE_CATEGORIES.find((entry) => entry.id === id.slice(9));
    if (category) {
      return {
        title: category.label + " palette",
        text: "Show " + category.label.toLowerCase() + " for the room. Choose an item here to paint it onto the room grid."
      };
    }
  }
  if (id.startsWith("stage:")) {
    const definition = DUNGEON_DEFINITIONS[Number(id.slice(6))];
    return {
      title: "Use in " + definition.name,
      text: "Let " + definition.name + " pick this room when it builds a run. A room with problems is never used, whatever is ticked."
    };
  }
  if (id.startsWith("test-class:")) {
    const mageClass = id.slice(11);
    return {
      title: mageClass + " mage",
      text: "Use " + mageClass + " stats and armor in the throwaway Play Test."
    };
  }
  if (id.startsWith("test-weapon:")) {
    const weaponName = id.slice(12);
    const weapon = WEAPON_DEFS[weaponName];
    return {
      title: weapon.options.name,
      text: "Equip " + weapon.options.name + " in the throwaway Play Test."
    };
  }
  return { title: id, text: "" };
}

// Advice about a room that the validator does not insist on. Each is a sentence. The big enemies
// need open floor around them (a Demon Knight 5x5 tiles, a Bouncer or green wizard 3x3), and a boss
// room wants a boss. Nothing here stops a room being saved, tested or used.
function roomTips(template) {
  const tips = [];
  const around = { R: 2, D: 2, K: 1, G: 1, M: 1 }; // tiles needed on every side of the tile it is drawn on
  template.rows.forEach((row, r) => {
    [...row].forEach((char, c) => {
      const reach = around[char];
      if (reach === undefined) {
        return;
      }
      for (let dr = -reach; dr <= reach; dr++) {
        for (let dc = -reach; dc <= reach; dc++) {
          const cell = template.rows[r + dr] === undefined ? undefined : template.rows[r + dr][c + dc];
          if (cell === undefined || !isWalkableChar(cell)) {
            const side = 2 * reach + 1;
            tips.push("The " + editorPaletteItem(char).label + " at column " + c + ", row " + r + " is big. Keep a "
              + side + "x" + side + " tile area around it clear, but a wall, pit or interior wall is in the way.");
            return;
          }
        }
      }
    });
  });
  if (template.role === "boss" && ![...template.rows.join("")].some(char => ENEMY_TYPES[ENEMY_CHARS[char]]?.boss)) {
    tips.push("This boss room has no boss yet. Draw a boss enemy in it.");
  }
  if ((template.role === "key" || template.role === "chest") && !template.rows.join("").split("").some((ch) => ENEMY_CHARS[ch] !== undefined)) {
    tips.push("This " + template.role + " room has no enemies. Put some around the "
      + (template.role === "key" ? "key" : "chest") + " to guard it.");
  }
  return tips;
}
