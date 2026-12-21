// One run: the room the player is in, the player, and the shots in flight, plus the rules that
// move all of it forward by one frame. A run either sits in one dungeon, or (when it is given an
// overworld) starts in the overworld and goes into a dungeon through one of its entrances, or into
// a house through one of its doors. Given a list of overworlds it goes on from there: the door in
// a boss room (open once the boss is dead) leads on to the next overworld, and past the last
// one's dungeon to the final room. The run is the persistent world: it keeps the story progress and
// the regions unlocked, waypoints travel between them, and a wipe only sends the player back to the
// last waypoint. It
// draws nothing and reads no keys, so Jasmine can play it. The sketch tells it what the player is
// doing each frame (update) and draws whatever it holds.
// Load this after dungeon-generator.js, skull-domain.js, chaos-spire.js, overworld.js, player.js, enemy.js,
// collision.js and character-abilities.js.

// The living enemy closest to a shot, or null. Seeking shots steer toward it.
function nearestEnemy(enemies, shot) {
  let best = null;
  let bestDist = Infinity;
  for (const e of enemies) {
    if (e.isDead() || e.isDowned() || e.isSpawning()) {
      continue;
    }
    const c = e.getCenter();
    const d = (c.x - shot.pos.x) ** 2 + (c.y - shot.pos.y) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return best;
}

const RUN_WIN_DELAY = 150; // frames between the Archmage dying and the portal opening
const RESTORED_CHEST_FRAMES = 1000000; // far past a chest's opening animation

// Creates the children of an enemy that splits on death. Hopping minions leap away from the spot
// where it fell; other minions use the regular harmless spawn-in.
function spawnSplitEnemies(enemy, room) {
  const split = enemy.type.splitOnDeath;
  if (!split) {
    return;
  }
  const type = ENEMY_TYPES[split.minion];
  const center = enemy.getCenter();
  for (let i = 0; i < split.count; i++) {
    const angle = (i * Math.PI * 2) / split.count;
    const x = center.x + Math.cos(angle) * type.length / 2;
    const y = center.y + Math.sin(angle) * type.width / 2;
    const minion = createEnemy(split.minion, x - type.length / 2, y - type.width / 2, type.move !== "hop");
    minion.maxHealth = Math.max(1, Math.round(type.maxHealth * room.healthScale));
    minion.health = minion.maxHealth;
    minion.summoned = enemy.summoned === true;
    if (type.move === "hop") {
      minion.memory.hopDir = new p5.Vector(Math.cos(angle), Math.sin(angle));
      minion.setState("hop", type.hopFrames);
    }
    room.enemies.push(minion);
  }
}

class Run {
  // With just a dungeon, the run starts in the dungeon's start room. With an overworld it starts
  // there instead, and dungeon may be null: dungeonFactory(entrance, overworld, seed) makes the dungeon
  // when the player walks onto an entrance (see enterDungeon). overworld can also be a list of
  // overworlds, in the order the player reaches them; the run starts in the first. finalRoom is
  // where the boss room of the last overworld's dungeon leads (see advance).
  constructor(dungeon, modelName, appearance, overworld = null, dungeonFactory = null, finalRoom = null,
    profile = null) {
    this.dungeon = dungeon;
    this.overworlds = Array.isArray(overworld) ? overworld : overworld ? [overworld] : [];
    this.stage = 0; // which of the overworlds the player is on (or has just come out of)
    this.overworld = this.overworlds[0] || null;
    this.finalRoom = finalRoom;
    this.dungeonFactory = dungeonFactory;
    this.dungeons = new Map(); // overworld id and entrance id -> the dungeon made for it, kept while the run lasts
    this.overworldReturn = null; // where the player stands when they come back out of a dungeon
    this.houseReturn = null; // and where when they come back out of a house
    this.room = null;
    this.projectiles = []; // the player's shots
    this.enemyProjectiles = [];
    this.abilityAreas = []; // skills and bursts still going on (character-abilities.js)
    this.energyOrbs = [];
    this.skillHeld = false; // so holding a key casts only once
    this.burstHeld = false;
    // One dungeon seed per overworld, picked up front and kept in the save, so Continue gives the
    // same dungeons.
    this.dungeonSeeds = this.overworlds.map(() => Math.floor(Math.random() * 4294967296));
    this.stats = makeRunStats();
    this.chestsSinceRare = 0; // bad-luck protection (chest.js)
    // Wishing (wish-wallet.js, wish.js): the Starlight held and the pity counters. Both are saved,
    // and a new Run starts them fresh. wishState is null only if wish.js is not loaded.
    this.wishWallet = new WishWallet();
    this.wishState = typeof WishState === "function" ? new WishState() : null;
    this.feel = new GameFeel(); // hitstop, shake and damage numbers
    this.effects = new Effects(); // hit sparks and death poofs
    this.sounds = []; // names of the sounds this frame made, for the sketch to play (audio.js)
    // What the player has done in this world, all of it saved. spire is for the endgame's results.
    this.storyProgress = { bossesBeaten: [], mainRunCleared: false, spire: {}, flags: [], seenCutscenes: [] };
    this.unlockedRegions = [0]; // the overworlds the waypoints can travel to, by index
    this.waypoint = 0; // the region whose waypoint a wiped player comes back to
    this.exploration = createExplorationState(this.overworlds.length); // landmarks found and fog seen
    this.exploreChunk = -1; // the fog chunk the player was last in, so walking checks only on a change
    this.autosavePending = false; // set when something worth keeping happens; the sketch saves
    this.openedChests = []; // chests the save says are opened, by name (see lastingRooms)
    this.takenKeys = []; // keys picked up off dungeon floors, by name, so a load does not remake them
    this.creditsPending = false; // a cutscene asked for the credits (cutscene-engine.js)
    this.completionPending = false; // the main run was just cleared and its screen is still to show
    this.spire = null; // the Chaos Spire climb in progress (chaos-spire.js)
    this.enterRoom(this.overworld || dungeon.start);
    const spawn = this.room.getPlayerSpawn(); // the @ in the start room's (or overworld's) drawing
    this.player = new Player(
      spawn.x - PLAYER_LENGTH / 2,
      spawn.y - PLAYER_WIDTH / 2,
      modelName,
      appearance,
      profile || undefined // the profile the game keeps between runs, or a new one
    );
    // Where the player stands after coming through the door (or starting). A fall into a pit
    // respawns them here.
    this.entrySpot = { x: spawn.x, y: spawn.y };
    this.winFrames = 0; // counts up once the final boss is dead
    this.wasInVictoryPortal = false;
    this.won = false;
  }

  // True while the player is out in the overworld, not inside a dungeon.
  inOverworld() {
    return this.overworld !== null && this.room === this.overworld;
  }

  // True once the player has entered the active victory portal.
  hasWon() {
    return this.won;
  }

  isVictoryPortalActive() {
    return this.inFinalRoom() && this.winFrames >= RUN_WIN_DELAY;
  }

  // True while the player is in the final room, after the last dungeon.
  inFinalRoom() {
    return this.finalRoom !== null && this.room === this.finalRoom;
  }

  // Lets the waypoints travel to a region from now on.
  unlockRegion(region) {
    if (region < this.overworlds.length && !this.unlockedRegions.includes(region)) {
      this.unlockedRegions.push(region);
      this.unlockedRegions.sort((a, b) => a - b);
    }
  }

  // The boss of a region's dungeon is dead: the next region opens, and this one stays open.
  recordBossBeaten(region) {
    if (!this.storyProgress.bossesBeaten.includes(region)) {
      this.storyProgress.bossesBeaten.push(region);
    }
    this.unlockRegion(region + 1);
  }

  // The rooms that last as long as the run, as [name, room]: the overworlds, their houses and
  // every dungeon walked into. A room has the same name after a load, so a save can point at it.
  lastingRooms() {
    const rooms = [];
    for (const overworld of this.overworlds) {
      rooms.push([overworld.id, overworld]);
      for (const house of overworld.houses) {
        rooms.push([overworld.id + "/" + house.id, house]);
      }
    }
    for (const [key, dungeon] of this.dungeons) {
      rooms.push(...dungeon.rooms.map((room) => [key + "/" + room.id, room]));
    }
    return rooms;
  }

  // The names of every chest that has been opened, before the last load or since.
  spentChests() {
    const names = new Set(this.openedChests);
    for (const [name, room] of this.lastingRooms()) {
      room.chests.forEach((chest, i) => {
        if (chest.opened) {
          names.add(name + "#" + i);
        }
      });
    }
    return [...names];
  }

  // Puts a freshly built room back the way the save left it: opened chests stay open, and a key
  // already picked up is not there again.
  restoreRoom(name, room) {
    room.chests.forEach((chest, i) => {
      if (this.openedChests.includes(name + "#" + i)) {
        chest.opened = true;
        chest.openFrames = RESTORED_CHEST_FRAMES;
      }
    });
    for (const drop of room.items) {
      if (drop.item instanceof Key) {
        drop.keyName = name + ":" + drop.item.color;
      }
    }
    room.items = room.items.filter((drop) => !this.takenKeys.includes(drop.keyName));
  }

  // A dungeon built for the first time since the run started or was loaded. A boss beaten before
  // the load stays dead, so its loot cannot be had again, and the door onward is open.
  restoreDungeon(key, dungeon) {
    for (const room of dungeon.rooms) {
      this.restoreRoom(key + "/" + room.id, room);
    }
    if (dungeon.boss && this.storyProgress.bossesBeaten.includes(this.stage)) {
      dungeon.boss.spawned = true;
      dungeon.boss.bossDefeated = true;
      dungeon.boss.onClear();
    }
  }

  // The rewards lying on the floor, which a load would otherwise lose: gold, gear from chests and
  // bosses, and keys thrown down. Gear the player threw down stays thrown away.
  unclaimedLoot() {
    const rooms = new Set(this.lastingRooms().map(([, room]) => room));
    for (const room of [this.finalRoom, ...(this.dungeon ? this.dungeon.rooms : [])]) {
      if (room) {
        rooms.add(room);
      }
    }
    let gold = 0;
    const items = [];
    for (const room of rooms) {
      for (const drop of room.items) {
        if (drop.item instanceof Gold) {
          gold += drop.quantity;
        } else if (drop.item instanceof Key ? drop.discarded
          : drop.collectible === false && !drop.discarded) {
          items.push(drop.item);
        }
      }
    }
    return { gold, items };
  }

  // Opens a chest, when the player can. Returns whether it opened.
  openChest(chest) {
    if (!chest.open(this)) {
      return false;
    }
    awardStarlightForChest(this);
    this.autosavePending = true;
    return true;
  }

  // The wishing screen's way in to the wallet.
  getStarlight() {
    return this.wishWallet.balance;
  }

  // Takes n Starlight for wishes. False (nothing taken) when there is not enough. A spend is worth
  // saving at once, so quitting cannot hand the wishes back.
  spendStarlight(n) {
    if (!this.wishWallet.spend(n)) {
      return false;
    }
    this.autosavePending = true;
    return true;
  }

  // One row per region, for the waypoint's travel menu.
  getRegions() {
    return this.overworlds.map((overworld, index) => ({
      index,
      name: overworld.getDisplayName(),
      unlocked: this.unlockedRegions.includes(index),
      current: index === this.stage
    }));
  }

  // Waypoint travel: from out in one overworld to the waypoint of an unlocked one. Returns false
  // when the player is not in an overworld or the region is still locked.
  travelTo(region) {
    if (!this.inOverworld() || !this.unlockedRegions.includes(region) || !this.overworlds[region]) {
      return false;
    }
    this.goToRegion(region);
    return true;
  }

  // Reveals the fog around the player as they walk the overworld. Cheap: it works only when they
  // cross into another 8 x 8 tile chunk. Returns true when new map was seen.
  trackExploration() {
    if (!this.inOverworld()) {
      return false;
    }
    const template = this.overworld.template;
    const center = this.player.getCenter();
    const col = Math.floor((center.x - this.overworld.x) / TILE_SIZE);
    const row = Math.floor((center.y - this.overworld.y) / TILE_SIZE);
    const chunk = this.stage * 100000 + Math.floor(row / FOG_CHUNK) * fogColumns(template.cols)
      + Math.floor(col / FOG_CHUNK);
    if (chunk === this.exploreChunk) {
      return false;
    }
    this.exploreChunk = chunk;
    const added = revealAround(this.exploration, this.stage, col, row, WALK_REVEAL_RADIUS,
      template.cols, template.rows) > 0;
    if (added) {
      this.autosavePending = true;
    }
    return added;
  }

  // The landmark the player stands next to out in the overworld, or null.
  landmarkAtPlayer() {
    if (!this.inOverworld() || this.player.isDead()) {
      return null;
    }
    const c = this.player.getCenter();
    return landmarkNear(this.exploration, this.stage, c.x - this.overworld.x, c.y - this.overworld.y);
  }

  // Uses the landmark next to the player (see useLandmark). Returns its result, or null.
  useNearbyLandmark() {
    const landmark = this.landmarkAtPlayer();
    if (landmark === null) {
      return null;
    }
    const result = useLandmark(this, landmark);
    if (result !== null && result.isNew) {
      this.autosavePending = true;
    }
    return result;
  }

  // Fast travel from out in the overworld to a waypoint or found shrine (getFastTravelTargets).
  // Returns false for an id that is not a target now, or when not out in the overworld.
  fastTravelTo(id) {
    const target = getFastTravelTargets(this).find((t) => t.id === id);
    if (!this.inOverworld() || this.player.isDead() || !target) {
      return false;
    }
    this.goToRegion(target.region);
    const spot = landmarkSpot(target);
    this.placePlayer({ x: this.overworld.x + spot.x, y: this.overworld.y + spot.y });
    this.exploreChunk = -1;
    this.autosavePending = true;
    return true;
  }

  // Puts the player on a region's waypoint, leaving whatever they were in.
  goToRegion(region) {
    this.stage = region;
    this.overworld = this.overworlds[region];
    this.dungeon = null;
    this.enterRoom(this.overworld);
    this.placePlayer(this.overworld.getWaypointSpot());
  }

  // True once everyone the player controls is down and the death animation is over.
  isWiped() {
    return this.player.showDeathScreen();
  }

  // Stands the party back up at full health. A new Player drops everything that only lasts a
  // fight (stun, shove, swing, buffs); the party, the bag and the profile carry over.
  reviveParty() {
    const fallen = this.player;
    fallen.party.clearEffects();
    fallen.party.restore();
    this.player = new Player(fallen.pos.x, fallen.pos.y, fallen.modelName,
      fallen.appearance, fallen.profile, fallen.party);
    this.player.inventory = fallen.inventory;
  }

  // After a wipe: back to the last waypoint with nothing lost. Dungeons stay as they were left, but
  // the final fight starts over. Returns false when the player is alive.
  respawnAtWaypoint() {
    if (!this.player.isDead() || !this.overworlds[this.waypoint]) {
      return false;
    }
    if (this.inFinalRoom()) {
      this.resetFinalFight();
    }
    this.reviveParty();
    if (this.spire) {
      this.leaveDungeon(); // back to the Spire's way in, to try again
      return true;
    }
    this.goToRegion(this.waypoint);
    return true;
  }

  // Empties the final room, so the Archmage is waiting again the next time the player walks in.
  resetFinalFight() {
    this.finalRoom.reset();
    this.winFrames = 0;
    this.wasInVictoryPortal = false;
    this.won = false;
  }

  // The player left through the victory portal: back out into the world.
  finishMainRun() {
    this.completionPending = false;
    this.resetFinalFight();
    this.goToRegion(this.waypoint);
  }

  // True while the player is inside a house.
  inHouse() {
    return this.room !== null && this.room.isHouse === true;
  }

  // Moves the run into a room. Shots in flight don't follow the player through a door.
  enterRoom(room) {
    if (this.player && this.player.isStunned()) this.player.clearStun();
    this.room = room;
    if (this.spire && this.spire.room !== room) this.spire = null; // walked or sent out of it
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.abilityAreas = [];
    this.energyOrbs = [];
    this.feel.clear(); // these belong to places in the old room
    this.effects.clear();
    if (this.player) {
      this.player.dashFrames = 0; // a dash ends at the door
    }
    room.onEnter();
    this.refreshNpcPresence();
    room.startEnemyDelay(); // enemies by the door hold still a moment, so they cannot hit on arrival
    this.autosavePending = true;
    if (room.isOverworld) {
      this.unlockRegion(room.index);
      this.waypoint = room.index; // the last waypoint is the one of the last region walked into
    }
  }

  // Walks the player through an exit into the next room.
  useExit(exit) {
    const next = this.dungeon.rooms[exit.toId];
    const spot = this.dungeon.entryPoint(this.room, exit);
    this.enterRoom(next);
    this.entrySpot = spot;
    this.player.pos.set(spot.x - this.player.length / 2, spot.y - this.player.width / 2);
  }

  // Walks the player from the overworld into a dungeon through an entrance, and remembers where
  // to put them when they come back out. The first time through an entrance the dungeon is made
  // (by dungeonFactory); after that it is the same dungeon, as the player left it. The player
  // comes in through the start room's way out to the overworld. Does nothing (and returns false)
  // when the player is not in the overworld or the run has no way to make a dungeon.
  enterDungeon(entrance) {
    if (!this.inOverworld()) {
      return false;
    }
    const key = this.overworld.id + ":" + entrance.id;
    let dungeon = this.dungeons.get(key);
    if (!dungeon) {
      if (typeof this.dungeonFactory !== "function") {
        return false;
      }
      dungeon = this.dungeonFactory(entrance, this.overworld, this.dungeonSeeds[this.stage]);
      this.dungeons.set(key, dungeon);
      this.restoreDungeon(key, dungeon);
    }
    this.overworldReturn = this.overworld.getEntranceLanding(entrance);
    this.dungeon = dungeon;
    this.enterRoom(dungeon.start);
    this.placePlayer(this.room.getOverworldExitEntry() || this.room.getPlayerSpawn());
    return true;
  }

  // A cutscene's teleport: to the waypoint of a region (leaving a story domain on the way).
  // Does nothing for a region that does not exist.
  teleportTo(effect) {
    if (!effect || !this.overworlds[effect.region]) return false;
    this.unlockRegion(effect.region);
    this.goToRegion(effect.region);
    return true;
  }

  // Walks the player from the overworld into a story domain (story-domain.js), built new, just
  // as they come in by the way out at the bottom. Does nothing (and returns false) outside the
  // overworld or for an id that is not a story domain.
  enterStoryDomain(id) {
    if (!this.inOverworld() || !Object.hasOwn(STORY_DOMAINS, id)) {
      return false;
    }
    this.overworldReturn = this.player.getCenter();
    this.dungeon = createStoryDomain(id, this.overworld.screenX, this.overworld.screenY);
    this.enterRoom(this.dungeon.start);
    this.placePlayer(this.room.getOverworldExitEntry());
    return true;
  }

  // True while the player is in a story domain (a particular one when id is given).
  inStoryDomain(id = undefined) {
    return this.dungeon !== null && !!this.dungeon.storyDomain
      && (id === undefined || this.dungeon.storyDomain === id);
  }

  // Shows the NPCs that stand in the world in the current act and hides the rest (see
  // isNpcPresent in story.js). Kept apart from the room's own list so they can come back.
  refreshNpcPresence() {
    const room = this.room;
    if (!room || !Array.isArray(room.npcs)) return;
    if (!room.npcPool) room.npcPool = room.npcs.slice();
    const stage = storyStageOf(this.storyProgress);
    const extras = room.npcs.filter((npc) => !room.npcPool.includes(npc)); // spawned by the debug menu
    room.npcs = [...room.npcPool.filter((npc) => isNpcPresent(npc, stage)), ...extras];
  }

  // Walks the player from the overworld into the Skull Domain. It is built new every time, so
  // nothing of the last visit is left. Does nothing (and returns false) outside the overworld.
  enterDomain(entrance) {
    if (!this.inOverworld()) {
      return false;
    }
    this.overworldReturn = this.overworld.getEntranceLanding(entrance);
    this.dungeon = createSkullDomain(this.overworld.screenX, this.overworld.screenY);
    this.enterRoom(this.dungeon.start);
    this.placePlayer(this.room.getOverworldExitEntry());
    return true;
  }

  // Starts a climb of a Chaos Spire floor. Does nothing (and returns false) outside the overworld
  // that has its way in, or while it is still sealed.
  enterSpire(floor) {
    const entrance = this.inOverworld() ? this.room.spires[0] : null;
    if (!entrance || !this.storyProgress.mainRunCleared) {
      return false;
    }
    this.overworldReturn = this.overworld.getEntranceLanding(entrance);
    this.spire = new SpireAttempt(floor);
    this.loadSpireChamber();
    return true;
  }

  // Puts the party, at full health, in the climb's current chamber.
  loadSpireChamber() {
    this.dungeon = createSpireChamber(this.spire, this.overworld.screenX, this.overworld.screenY);
    Object.assign(this.spire, {
      room: this.dungeon.start, timeLeft: this.spire.total, result: null
    });
    this.enterRoom(this.dungeon.start);
    this.placePlayer(this.room.getPlayerSpawn());
    this.player.party.restore();
  }

  // Walks the player out of the dungeon and back onto the overworld, just outside the entrance
  // they went in by. The dungeon is kept, so going back in carries on where they left off. Does nothing (and returns false) when they are not in a dungeon.
  leaveDungeon() {
    if (this.overworld === null || this.dungeon === null) {
      return false;
    }
    const spot = this.overworldReturn || this.overworld.getPlayerSpawn();
    this.dungeon = null;
    this.enterRoom(this.overworld);
    this.placePlayer(spot);
    return true;
  }

  // Walks the player through the boss room's door to the next area: the next overworld, arriving
  // on its @, or, after the last dungeon, the final room. Does nothing (and returns false) when
  // the player is not in a boss room with such a door, or there is nowhere further to go.
  advance() {
    if (this.dungeon === null || !this.room.onwardDoor) {
      return false;
    }
    this.recordBossBeaten(this.stage);
    const next = this.overworlds[this.stage + 1];
    if (next) {
      this.stage += 1;
      this.overworld = next;
      this.dungeon = null; // the dungeon is behind them now
      this.enterRoom(next);
      this.placePlayer(next.getPlayerSpawn());
      return true;
    }
    if (this.finalRoom) {
      this.dungeon = null;
      this.enterRoom(this.finalRoom);
      this.placePlayer(this.finalRoom.getEntryPoint());
      this.player.party.restore(); // the last fight starts with everyone at full health
      return true;
    }
    return false;
  }

  // Walks the player from the overworld into a house, and remembers where to put them when they
  // come back out. Does nothing (and returns false) when the player is not in the overworld.
  enterHouse(house) {
    if (!this.inOverworld()) {
      return false;
    }
    this.houseReturn = this.overworld.getHouseLanding(house);
    this.enterRoom(house);
    this.placePlayer(house.getEntryPoint());
    return true;
  }

  // Walks the player out of a house and back onto the overworld, just south of its door. Does
  // nothing (and returns false) when they are not in a house.
  leaveHouse() {
    if (!this.inHouse() || this.overworld === null) {
      return false;
    }
    this.enterRoom(this.overworld);
    this.placePlayer(this.houseReturn || this.overworld.getPlayerSpawn());
    return true;
  }

  // Puts the middle of the player on a spot, which is also where a fall into a pit sends them back.
  placePlayer(spot) {
    this.entrySpot = spot;
    this.player.pos.set(spot.x - this.player.length / 2, spot.y - this.player.width / 2);
    this.player.vel.set(0, 0);
  }

  // A hit that took dealt health off an enemy: shows it, and heals the player by the weapon's
  // lifeSteal fraction.
  // shortcut: burn ticks do not heal, they are not tied to a weapon.
  recordHit(enemy, dealt, melee, lifeSteal = 0) {
    const feedback = enemy.lastHitFeedback;
    if (feedback) enemy.lastHitFeedback = null;
    const reaction = enemy.lastReaction;
    enemy.lastReaction = null;
    if (dealt <= 0) {
      if (feedback && feedback.blocked) {
        this.feel.addHit(feedback.x, feedback.y, 0, false, true);
      }
      return;
    }
    this.sounds.push("hit");
    const center = feedback || enemy.getCenter();
    this.feel.addHit(center.x, center.y, dealt, melee);
    if (!enemy.rig) this.effects.add("spark", center.x, center.y);
    this.player.heal(dealt * lifeSteal);
    if (reaction) {
      this.player.party.addEchoStack();
      this.showReaction(center, reaction);
      if (reaction.reaction === "crystallize") {
        this.player.partyBuffs.grantShield();
      }
      this.burstReaction(enemy.getCenter(), reaction, enemy);
    }
  }

  // The label, sound and flash of a reaction at a spot, on an enemy or on the player.
  showReaction(at, reaction) {
    this.feel.addLabel(at.x, at.y, REACTION_LABELS[reaction.reaction], reaction.element);
    this.sounds.push(reaction.aoe ? "widow_furnace_explosion" : "widow_steam");
    if (reaction.aoe) {
      this.effects.add("blast", at.x, at.y);
      this.feel.shake = Math.max(this.feel.shake, REACTION_SHAKE);
    }
  }

  // The part of a reaction on an enemy that reaches further than the hit: damage and a shove to
  // every enemy around it, Superconduct's buff for the party, and Swirl's spread: the aura it took up
  // lands on the others (not on `source`, the enemy it was taken from).
  burstReaction(at, reaction, source = null) {
    const aoe = reaction.aoe;
    if (!aoe) {
      return;
    }
    if (aoe.physicalBuff) {
      this.player.partyBuffs.grantPhysical();
    }
    for (const e of this.room.enemies) {
      if (e.isDead() || e.isDowned() || e.isSpawning() || !inReactionRadius(at, e.getCenter())) {
        continue;
      }
      const center = e.getCenter();
      const before = e.health;
      if (aoe.spreads) {
        if (e !== source) {
          e.takeDamage(aoe.damage, new p5.Vector(center.x - at.x, center.y - at.y), aoe.spreads,
            { push: aoe.knockback });
          this.recordHit(e, before - e.health, false); // it may set off a reaction of its own
        }
        continue;
      }
      e.takeDamage(aoe.damage, new p5.Vector(center.x - at.x, center.y - at.y), null,
        { push: aoe.knockback });
      if (before > e.health) {
        this.feel.addNumber(center.x, center.y, before - e.health, reaction.element);
      }
    }
  }

  // An Electro-Charged tick: shows it on the enemy it hit and jumps to every other one close by.
  // The arc carries no element, so it cannot set off another reaction and chain forever.
  arcCharge(source) {
    const from = source.getCenter();
    if (!source.rig) {
      this.feel.addNumber(from.x, from.y, source.shockTick, "Electric");
      this.effects.add("spark", from.x, from.y);
    }
    for (const e of this.room.enemies) {
      const center = e.getCenter();
      if (e === source || e.isDead() || e.isDowned() || e.isSpawning()
          || Math.hypot(center.x - from.x, center.y - from.y) > BALANCE.reactions.arcRadius) {
        continue;
      }
      const before = e.health;
      e.takeDamage(source.shockTick, new p5.Vector(center.x - from.x, center.y - from.y), null,
        { push: 0 });
      if (before > e.health) {
        this.feel.addNumber(center.x, center.y, before - e.health, "Electric");
        this.effects.add("spark", center.x, center.y);
      }
    }
  }

  // Hurts every enemy the sword touches this frame, once per enemy per swing.
  resolveSlash() {
    const player = this.player;
    const rect = player.getSlashHitbox();
    if (rect === null) {
      return;
    }
    const sword = player.getMeleeWeapon();
    if (player.slashBox === null) {
      player.slashBox = new Hitbox({ owner: player });
    }
    // One box per swing, so each enemy is hit once. It grows, shrinks and turns with the sword.
    Object.assign(player.slashBox, {
      rect,
      dir: player.facingVector(),
      damage: player.getSlashDamage(),
      knockback: player.getSlashKnockback(),
      element: null, // melee hits are Physical
      statusElement: null,
      duration: 1,
      onHit: null
    });
    if (sword.onHit) {
      player.slashBox.onHit = (targets) => sword.onHit(this, targets);
    }
    for (const { target, dealt } of player.slashBox.resolve(this.room.enemies)) {
      this.recordHit(target, dealt, true, sword.lifeSteal);
    }
    breakTilesIn(this, rect); // the sword smashes barrels too
  }

  // The player walks into enemies with the sword held out: each one touched is hurt and shoved
  // away, and the player is shoved back the other way.
  resolveRam() {
    const player = this.player;
    const hitbox = player.getRamHitbox();
    if (hitbox === null) {
      return;
    }
    const sword = player.getMeleeWeapon();
    const dir = player.facingVector();
    let bounced = false;
    for (const e of this.room.enemies) {
      const before = e.health;
      if (e.damageFromRam(hitbox, player.getRamDamage(), dir, null, sword.ram.cooldown,
        1, null, player)) {
        bounced = true;
        this.recordHit(e, before - e.health, true, sword.lifeSteal);
      }
    }
    if (bounced && !(player.burnBallAttack && player.dashFrames > 0)) {
      player.shove(dir.copy().mult(-1));
    }
  }

  // A sword swing that touches a reflectable enemy shot sends it back at its owner, and so does a
  // water wave, so a team without a sword can still win. A wand shot flies through it, so shooting
  // the shooter is no way to win.
  reflectShots() {
    const swing = this.player.getSlashHitbox();
    const waves = this.projectiles.filter((p) => p.reflects);
    for (const orb of this.enemyProjectiles) {
      if (!orb.reflectable) {
        continue;
      }
      const slashed = swing !== null && orb.isInReach(this.player.getCenter())
        && rectsOverlap(swing, orb.getBounds());
      // The wave is too wide to aim, so it leaves cursed orbs alone: sent back, they heal.
      const washed = orb.kind !== "cursed"
        && waves.some((w) => rectsOverlap(w.getBounds(), orb.getBounds()));
      if ((slashed || washed) && orb.sendBack()) {
        this.sounds.push("hit");
      }
    }
  }

  // Puts a benched character in a team slot, from the menu out in the overworld. Returns false
  // anywhere else, so a team cannot change in the middle of a fight. id is who comes in (an owned
  // character off the team); left out, it is the first on the bench.
  swapTeamMember(slot, id = null) {
    const party = this.player.party;
    const benched = id === null ? party.bench()[0] : party.bench().find((m) => m.id === id);
    if (!this.inOverworld() || this.player.isDead() || !benched
        || !party.replace(slot, benched.id)) {
      return false;
    }
    party.restore(); // the overworld is safe
    this.player.resetAttack();
    this.autosavePending = true;
    return true;
  }

  // Keeps the shots still flying. A shot that stopped against a barrel or keg breaks it first. A
  // lightning strike just runs out where it landed, so it breaks nothing.
  breakWithShots(shots) {
    for (const p of shots) {
      if (!p.alive && !p.isStrike) {
        breakTilesIn(this, p.getBounds());
      }
    }
    return shots.filter((p) => p.alive);
  }

  // Plays one frame. input is what the player is doing:
  //   move    p5.Vector, the direction to walk
  //   fire    p5.Vector, the direction to attack: shoots the projectile weapon or swings the melee
  //           weapon that way, whichever the party member who is out holds
  //   melee   true while the melee key is held: attacks the way the player faces
  //   strafe  true while the strafe key is held: walking does not turn the player
  //   skill   true while the elemental skill key is held: casts once per press
  //   burst   the same for the elemental burst
  //   frozen  true while something (a dialogue) has the player's attention: no walking or shooting
  //   halted  true while the whole world stands still (pause, dialogue): nothing moves at all
  // Returns the enemies that died this frame, so the view can play their death.
  update({ move, fire, melee = false, strafe = false, skill = false, burst = false, frozen = false,
    halted = false }) {
    const player = this.player;
    this.sounds = [];
    const healthBefore = player.party.totalHealth();
    if (halted) {
      player.walkFrames = 0;
      return [];
    }
    if (player.hypnoTimer > 0) {
      move = move.copy().mult(-1);
      fire = fire.copy().mult(-1);
      player.hypnoTimer--;
    }

    // Standing in a door tile means the player is leaving the room (or, in a house, going back
    // outside). Standing on a dungeon entrance or a house door in the overworld means they are
    // going in. Standing on a dungeon start room's way out means they are going back to the
    // overworld, whether or not the rooms around have been cleared. Standing in a boss room's
    // door to the next area (it can only be open once the boss is dead) means they are going on.
    if (!player.isDead()) {
      const center = player.getCenter();
      const entrance = this.inOverworld() ? this.room.getEntranceAt(center.x, center.y) : null;
      const domain = this.inOverworld() ? this.room.getDomainAt(center.x, center.y) : null;
      const house = this.inOverworld() ? this.room.getHouseAt(center.x, center.y) : null;
      const exit = this.room.getExitAt(center.x, center.y);
      if (entrance) {
        this.enterDungeon(entrance);
      } else if (domain) {
        this.enterDomain(domain);
      } else if (house) {
        this.enterHouse(house);
      } else if (exit && this.inHouse()) {
        this.leaveHouse();
      } else if (exit) {
        this.useExit(exit);
      } else if (this.dungeon !== null && this.room.getOverworldExitAt(center.x, center.y)) {
        this.leaveDungeon();
      } else if (this.dungeon !== null && this.room.getOnwardDoorAt(center.x, center.y)) {
        this.advance();
      }
    }
    const room = this.room;
    if (!player.isDead() && (this.inOverworld() || this.inHouse())) {
      player.party.restore(); // the overworld is safe: a trip starts with everyone at full health
    }

    if (frozen) {
      player.walkFrames = 0;
    } else {
      player.move(move, room, strafe);
    }
    for (const drop of room.items) {
      drop.update(room); // money drops use the room to stop at walls while they fall
    }
    for (const chest of room.chests) {
      chest.update();
    }
    for (const drop of pickupItemDrops(player, room)) {
      recordFoundItem(this.stats, drop.item);
      this.sounds.push("pickup");
      if (drop.keyName) {
        this.takenKeys.push(drop.keyName);
      }
      this.autosavePending = true;
    }

    if (!player.isDead()) {
      for (const e of room.enemies) {
        e.update(player, room);
        if (e.isFrozen() && e.isTouching(player) && player.vel.magSq() > 0.01) {
          e.pushFrozen(player.vel); // the player shoves a frozen enemy along
        }
        if (e.burnTick > 0) {
          const center = e.getCenter();
          this.feel.addNumber(center.x, center.y, e.burnTick, "Fire");
        }
        if (e.shockTick > 0) {
          this.arcCharge(e);
        }
        e.damagePlayer(player);
        e.meleeHit(player);
        for (const shot of e.tryAttack(player, room)) {
          this.enemyProjectiles.push(shot);
          if (shot.isStomp) {
            const centerX = shot.pos.x + shot.length / 2;
            const centerY = shot.pos.y + shot.width / 2;
            this.effects.add("poof", centerX, centerY);
            this.feel.shake = Math.max(this.feel.shake, STOMP_SHAKE);
            this.sounds.push("hit");
          }
        }
      }
    }

    if (!frozen) {
      const swinging = player.isSlashing();
      const shot = player.fire(fire, melee);
      if (!swinging && player.isSlashing()) {
        this.sounds.push("swing");
      }
      if (shot) {
        this.sounds.push("shoot");
        this.projectiles.push(...[].concat(shot)); // one shot, or a fan of them
      }
      if (skill && !this.skillHeld) {
        castSkill(this);
      }
      if (burst && !this.burstHeld) {
        castBurst(this);
      }
    }
    this.skillHeld = skill;
    this.burstHeld = burst;
    player.update(room);
    this.resolveSlash();
    this.resolveRam();
    updateAbilityAreas(this);
    if (player.hasFinishedFalling() && !player.isDead()) {
      player.respawnAt(this.entrySpot.x, this.entrySpot.y); // back at the door they came in through
    }

    for (const p of this.projectiles) {
      if (p.homing > 0) {
        const target = nearestEnemy(room.enemies, p);
        if (target !== null) {
          p.steerToward(target.getHomingTarget ? target.getHomingTarget() : target.getCenter());
        }
      }
      const beforeBounds = p.getBounds();
      p.previousCenter = { x: beforeBounds.x + beforeBounds.w / 2, y: beforeBounds.y + beforeBounds.h / 2 };
      p.update(room);
      for (const e of room.enemies) {
        const before = e.health;
        if (e.damageFromProjectile(p)) {
          this.recordHit(e, before - e.health, false, p.lifeSteal);
          if (p.cast && before > e.health) {
            dropEnergyOrbs(this, p.cast, e.getCenter());
          }
        }
      }
    }
    this.reflectShots();
    this.enemyProjectiles.push(...this.projectiles.filter((p) => p.reflected));
    this.projectiles = this.breakWithShots(this.projectiles.filter((p) => !p.reflected));

    for (const p of this.enemyProjectiles) {
      p.update(room);
      if (p.targetsEnemies) {
        for (const e of room.enemies) {
          const before = e.health;
          if (e.damageFromProjectile(p)) {
            this.recordHit(e, before - e.health, false);
          }
        }
      } else {
        projectileHitsPlayer(p, player);
      }
    }
    for (const p of this.enemyProjectiles) {
      if (p.isBoulder && !p.alive) {
        this.effects.add("poof", p.pos.x + p.length / 2, p.pos.y + p.width / 2 - Math.max(0, p.z));
        this.sounds.push("hit");
      }
    }
    this.enemyProjectiles = this.breakWithShots(this.enemyProjectiles);
    updateHazards(this); // traps, and kegs set off by other kegs
    updateEnergyOrbs(this);
    if (player.lastReaction) {
      this.showReaction(player.getCenter(), player.lastReaction);
      player.lastReaction = null;
    }

    if (player.party.totalHealth() < healthBefore) {
      this.sounds.push("hurt");
    }
    if (player.lastDowned) {
      const center = player.getCenter();
      this.feel.addLabel(center.x, center.y - 12, player.lastDowned.name + " is down",
        player.lastDowned.element);
      player.lastDowned = null;
    }

    // Consume multipart boss cues after combat so claw breaks and the final death
    // are heard before the enemy is removed, and each cue is played exactly once.
    for (const e of room.enemies) {
      if (e.rig?.drainSounds) this.sounds.push(...e.rig.drainSounds());
    }
    const dead = removeDeadEnemies(room);
    for (const enemy of dead) {
      if (!enemy.summoned && !enemy.selfDestructed) {
        this.stats.kills++;
      }
      if (!enemy.selfDestructed) {
        player.party.addEchoStack();
      }
      spawnSplitEnemies(enemy, room);
      if (enemy.shattered) {
        this.enemyProjectiles.push(...enemy.icicleShots());
        this.sounds.push("hit");
      }
      if (!enemy.fell) {
        const center = enemy.getCenter();
        if (enemy.type.explodes) {
          explode(this, center.x, center.y);
        } else {
          this.effects.add("poof", center.x, center.y);
        }
      }
      if (enemy.summoned || enemy.selfDestructed) {
        continue; // summoned enemies and enemies that blew themselves up do not give rewards
      }
      room.items.push(...dropMoneyFor(enemy, room)); // coins, ingots and gems for the kill
      player.gainXp(xpForEnemy(enemy, room.rewardScale)); // experience goes straight to the player
      awardStarlightForKill(this, enemy); // and so does Starlight (a boss pays extra, once)
      room.items.push(...dropGearFor(enemy, this.stage + 1, Math.random, room)); // elites and bosses
    }
    const inFinalRoom = this.inFinalRoom();
    const deadBosses = findDeadBosses(dead);
    // Recorded on the kill, not on the way through the door, so quitting here keeps it.
    if (deadBosses.length > 0 && this.dungeon !== null && room.role === "boss"
        && !room.enemies.some((e) => e.type.boss && !e.isDead())) {
      this.recordBossBeaten(this.stage);
    }
    if (deadBosses.some((boss) => !inFinalRoom || boss.typeName === FINAL_BOSS_TYPE)) {
      room.bossDefeated = true;
      this.autosavePending = true;
      if (inFinalRoom) {
        if (!this.storyProgress.mainRunCleared) {
          this.storyProgress.mainRunCleared = true;
          this.completionPending = true; // shown once, on the way out through the portal
        }
        // The Archmage takes its minions and its shots with it.
        for (const e of room.enemies) {
          e.kill();
        }
        this.enemyProjectiles = [];
      }
    }
    if (inFinalRoom && room.bossDefeated) {
      const inPortal = room.overlapsVictoryPortal(player.getBounds());
      // Require a new overlap after the portal opens, even if the player was already on the spot.
      if (this.isVictoryPortalActive() && !player.isDead() && inPortal && !this.wasInVictoryPortal) {
        this.won = true;
      }
      this.wasInVictoryPortal = inPortal;
      this.winFrames++;
    }
    if (!player.isDead() && !this.spire?.result) {
      room.updateWaves(player);
    }
    if (!room.cleared && room.isBeaten()) {
      room.onClear(); // opens the doors
      if (this.inStoryDomain() && room.finalOfDomain) {
        addStoryFlag(this.storyProgress, this.dungeon.clearFlag); // the domain is cleared
        this.autosavePending = true;
      }
      if (this.dungeon !== null && room.role === "boss") {
        this.recordBossBeaten(this.stage);
      }
      if (dead.length > 0) {
        this.stats.roomsCleared++; // rooms that never had enemies do not count
      }
    }
    const spireResult = this.spire?.result;
    updateSpire(this);
    if (this.spire?.result && !spireResult) {
      this.autosavePending = true; // the chamber's stars and rewards
    }
    return dead;
  }
}
