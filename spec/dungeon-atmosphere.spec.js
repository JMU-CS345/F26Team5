// Area themes, room dressing, lighting data, barrels and kegs, traps and shrines (issue #163).

// A walled room the player can start in, dressed with an area theme but no hazards yet.
class DressedRoom extends NormalRoom {
  constructor() {
    super(0, 0, 320, 240);
    this.area = AREA_THEMES.crypt;
    this.decals = [];
    this.torches = [];
    this.traps = [];
  }

  getPlayerSpawn() {
    return { x: 40, y: 40 };
  }
}

function dressedRun() {
  const room = new DressedRoom();
  const run = new Run({ start: room }, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance());
  return { room, run };
}

const STILL = () => ({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) });

// The middle of a tile, in pixels.
function tileCenter(room, col, row) {
  return { x: room.x + (col + 0.5) * room.tileSize, y: room.y + (row + 0.5) * room.tileSize };
}

function addEnemyAt(room, typeName, col, row) {
  const type = ENEMY_TYPES[typeName];
  const c = tileCenter(room, col, row);
  const enemy = createEnemy(typeName, c.x - type.length / 2, c.y - type.width / 2);
  enemy.spawnTimer = 0;
  room.enemies.push(enemy);
  return enemy;
}

function placePlayerOnTile(run, col, row) {
  const c = tileCenter(run.room, col, row);
  run.player.pos.set(c.x - run.player.length / 2, c.y - run.player.width / 2);
}

describe("Room dressing", () => {
  const dungeons = [];
  for (let stage = 0; stage < 3; stage++) {
    for (let seed = 1; seed <= 12; seed++) {
      dungeons.push(generateDungeonFor(stage, { seed }));
    }
  }

  it("gives every dungeon room its area's theme", () => {
    for (const dungeon of dungeons) {
      const theme = AREA_THEMES[DUNGEON_DEFINITIONS[dungeon.stage].theme];
      expect(dungeon.rooms.every((room) => room.area === theme)).toBe(true);
    }
  });

  it("dresses the same seed the same way", () => {
    const a = generateDungeonFor(1, { seed: 99 });
    const b = generateDungeonFor(1, { seed: 99 });
    expect(a.rooms.map((r) => r.tileGrid)).toEqual(b.rooms.map((r) => r.tileGrid));
    expect(a.rooms.map((r) => r.traps)).toEqual(b.rooms.map((r) => r.traps));
    expect(a.rooms.map((r) => r.decals)).toEqual(b.rooms.map((r) => r.decals));
    expect(a.rooms.map((r) => r.shrine || null)).toEqual(b.rooms.map((r) => r.shrine || null));
  });

  it("never cuts off a door, an enemy, a chest or the player's spawn", () => {
    for (const dungeon of dungeons) {
      for (const room of dungeon.rooms) {
        const where = dungeon.name + " room " + room.id;
        expect(keyTilesConnected(room, keyTilesOf(room))).withContext(where).toBe(true);
        for (const t of keyTilesOf(room)) {
          expect(TILE_PROPERTIES[room.getTile(t.col, t.row)].solid).toBe(false);
        }
      }
    }
  });

  it("keeps barrels clear of doors and traps further still", () => {
    for (const dungeon of dungeons) {
      for (const room of dungeon.rooms) {
        const entries = entryTilesOf(room);
        for (let row = 0; row < room.rows; row++) {
          for (let col = 0; col < room.cols; col++) {
            if (TILE_PROPERTIES[room.getTile(col, row)].breakable) {
              expect(tilesAway(col, row, entries)).toBeGreaterThan(DOOR_CLEARANCE);
              expect(tilesAway(col, row, keyTilesOf(room))).toBeGreaterThan(1);
            }
          }
        }
        for (const trap of room.traps) {
          for (const t of trap.tiles) {
            expect(tilesAway(t.col, t.row, entries)).not.toBeLessThan(TRAP_CLEARANCE);
            expect(room.getTile(t.col, t.row)).toBe(TILE.FLOOR);
          }
        }
      }
    }
  });

  it("puts barrels in fighting rooms only, and traps only where the area has them", () => {
    let barrels = 0;
    for (const dungeon of dungeons) {
      const theme = AREA_THEMES[DUNGEON_DEFINITIONS[dungeon.stage].theme];
      for (const room of dungeon.rooms) {
        const count = room.tileGrid.flat().filter((t) => TILE_PROPERTIES[t].breakable).length;
        barrels += count;
        if (room.role !== "normal") {
          expect(count).toBe(0);
          expect(room.traps).toEqual([]);
        }
        for (const trap of room.traps) {
          expect(trap.kind).toBe(theme.trap);
          expect(trap.tiles.length).toBeGreaterThanOrEqual(3);
        }
      }
    }
    expect(barrels).toBeGreaterThan(dungeons.length); // more than one a dungeon on average
    const hasTraps = (d) => d.rooms.some((r) => r.traps.length > 0);
    expect(dungeons.filter((d) => d.stage === 0).some(hasTraps)).toBe(false);
    expect(dungeons.filter((d) => d.stage > 0).some(hasTraps)).toBe(true);
  });

  it("puts shrines on open floor in rooms without a lock, at most the area's count", () => {
    for (const dungeon of dungeons) {
      const theme = AREA_THEMES[DUNGEON_DEFINITIONS[dungeon.stage].theme];
      const shrines = dungeon.rooms.filter((r) => r.shrine);
      expect(shrines.length).toBeGreaterThan(0);
      expect(shrines.length).toBeLessThanOrEqual(theme.shrines);
      for (const room of shrines) {
        expect(room.role).toBe("normal");
        expect(room.lockRole).toBe(null);
        expect(room.getTile(room.shrine.col, room.shrine.row)).toBe(TILE.FLOOR);
        expect(SHRINE_KINDS).toContain(room.shrine.kind);
      }
    }
  });

  it("preserves editor-authored traps and shrines when dressing a room", () => {
    const room = new DressedRoom();
    room.role = "normal";
    room.lockRole = null;
    room.traps = [makeTrap("fire", [{ col: 8, row: 8 }, { col: 9, row: 8 }], 12)];
    room.shrine = makeShrine(room, 12, 8, "renewal");

    dressDungeon({ rooms: [room] }, "crypt", createRng(7));

    expect(room.traps).toEqual([makeTrap("fire", [{ col: 8, row: 8 }, { col: 9, row: 8 }], 12)]);
    expect(room.shrine.kind).toBe("renewal");
    expect(room.shrine.col).toBe(12);
    expect(room.shrine.row).toBe(8);
  });

  it("hangs torches on a north wall above floor", () => {
    for (const dungeon of dungeons) {
      for (const room of dungeon.rooms) {
        for (const torch of room.torches) {
          expect(room.getTile(torch.col, torch.row)).toBe(TILE.WALL);
          expect(TILE_PROPERTIES[room.getTile(torch.col, torch.row + 1)].partOfWall).toBe(false);
        }
      }
    }
  });

  it("still spawns every enemy on open ground", () => {
    for (const dungeon of dungeons.slice(0, 12)) {
      for (const room of dungeon.rooms) {
        room.spawnEnemies();
        for (const e of room.enemies) {
          const c = e.getCenter();
          expect(room.isWallAt(c.x, c.y)).toBe(false);
        }
      }
    }
  });

  it("leaves the overworlds and their houses unlit and undressed", () => {
    for (const overworld of createOverworlds(0, 0)) {
      for (const room of [overworld, ...overworld.houses]) {
        expect(room.area).toBe(null);
        expect(room.traps).toEqual([]);
      }
    }
  });

  it("reports a dungeon with a theme that does not exist", () => {
    const bad = [{ ...DUNGEON_DEFINITIONS[0], theme: "swamp" }];
    expect(validateDungeonDefinitions(bad).some((p) => p.includes("theme"))).toBe(true);
    expect(validateDungeonDefinitions()).toEqual([]);
  });
});

describe("Barrels and kegs", () => {
  it("are solid, so they block walking and shots", () => {
    const { room } = dressedRun();
    room.setTile(5, 5, TILE.BARREL);
    const c = tileCenter(room, 5, 5);
    expect(room.isWallAt(c.x, c.y)).toBe(true);
    expect(room.hasLineOfSight(c.x - 40, c.y, c.x + 40, c.y)).toBe(false);
  });

  it("break when a player's shot hits them", () => {
    const { room, run } = dressedRun();
    room.setTile(10, 2, TILE.BARREL);
    placePlayerOnTile(run, 4, 2);
    const from = tileCenter(room, 6, 2);
    run.projectiles.push(new Projectile(from.x, from.y, new p5.Vector(1, 0)));
    for (let i = 0; i < 30; i++) {
      run.update(STILL());
    }
    expect(room.getTile(10, 2)).toBe(TILE.FLOOR);
    expect(run.projectiles.length).toBe(0);
  });

  it("break when an enemy's shot hits them", () => {
    const { room, run } = dressedRun();
    room.setTile(10, 8, TILE.BARREL);
    const from = tileCenter(room, 6, 8);
    run.enemyProjectiles.push(new Projectile(from.x, from.y, new p5.Vector(1, 0)));
    for (let i = 0; i < 30; i++) {
      run.update(STILL());
    }
    expect(room.getTile(10, 8)).toBe(TILE.FLOOR);
  });

  it("break under the sword's reach", () => {
    const { room, run } = dressedRun();
    room.setTile(6, 6, TILE.BARREL);
    const c = tileCenter(room, 6, 6);
    breakTilesIn(run, { x: c.x - 4, y: c.y - 4, w: 8, h: 8 });
    expect(room.getTile(6, 6)).toBe(TILE.FLOOR);
  });

  it("a barrel sometimes drops gold", () => {
    const { room, run } = dressedRun();
    room.setTile(6, 6, TILE.BARREL);
    room.setTile(8, 6, TILE.BARREL);
    breakTile(run, 6, 6, () => 0); // the roll comes up gold
    breakTile(run, 8, 6, () => 0.99); // and this one does not
    expect(room.items.length).toBeGreaterThan(0);
    expect(room.items.every((d) => d.item instanceof Gold || d.item.id !== undefined)).toBe(true);
  });

  it("a keg's blast hurts enemies within reach and not beyond", () => {
    const { room, run } = dressedRun();
    room.setTile(10, 7, TILE.KEG);
    const near = addEnemyAt(room, "Ghoul", 11, 7);
    const far = addEnemyAt(room, "Ghoul", 17, 7);
    placePlayerOnTile(run, 2, 2);
    const nearBefore = near.health;
    breakTile(run, 10, 7);
    expect(near.health).toBe(Math.max(0, nearBefore - KEG_ENEMY_DAMAGE));
    expect(far.health).toBe(far.maxHealth);
    expect(run.effects.list.some((e) => e.kind === "blast")).toBe(true);
  });

  it("a keg's blast hurts a player standing too close", () => {
    const { room, run } = dressedRun();
    room.setTile(10, 7, TILE.KEG);
    placePlayerOnTile(run, 11, 7);
    const before = run.player.health;
    breakTile(run, 10, 7);
    expect(run.player.health).toBeLessThan(before);
  });

  it("are not set off by a lightning strike that runs out next to them", () => {
    const { room, run } = dressedRun();
    room.setTile(10, 7, TILE.KEG);
    const c = tileCenter(room, 10, 7);
    run.enemyProjectiles.push(new LightningStrike(c.x - 8, c.y, 1, 2, 2));
    for (let i = 0; i < 10; i++) {
      run.update(STILL());
    }
    expect(room.getTile(10, 7)).toBe(TILE.KEG);
  });

  it("sets off other kegs nearby in a chain, a moment later", () => {
    const { room, run } = dressedRun();
    room.setTile(5, 7, TILE.KEG);
    room.setTile(7, 7, TILE.KEG);
    room.setTile(9, 7, TILE.KEG);
    room.setTile(17, 7, TILE.KEG); // too far to catch
    placePlayerOnTile(run, 2, 12);
    breakTile(run, 5, 7);
    expect(room.getTile(7, 7)).toBe(TILE.KEG);
    for (let i = 0; i < KEG_CHAIN_DELAY * 2 + 2; i++) {
      run.update(STILL());
    }
    expect(room.getTile(7, 7)).toBe(TILE.FLOOR);
    expect(room.getTile(9, 7)).toBe(TILE.FLOOR);
    expect(room.getTile(17, 7)).toBe(TILE.KEG);
  });
});

describe("Traps", () => {
  const trap = makeTrap("spikes", [{ col: 5, row: 5 }, { col: 6, row: 5 }, { col: 7, row: 5 }], 0);

  it("warn, then fire, then rest, each round", () => {
    expect(trapPhase(trap, 0, 0)).toBe("warn");
    expect(trapPhase(trap, 0, TRAP_WARN - 1)).toBe("warn");
    expect(trapPhase(trap, 0, TRAP_WARN)).toBe("active");
    expect(trapPhase(trap, 0, TRAP_WARN + TRAP_ACTIVE - 1)).toBe("active");
    expect(trapPhase(trap, 0, TRAP_WARN + TRAP_ACTIVE)).toBe("idle");
    expect(trapPhase(trap, 0, TRAP_CYCLE)).toBe("warn");
  });

  it("go off in a wave along the strip", () => {
    expect(trapPhase(trap, 0, TRAP_WARN)).toBe("active");
    expect(trapPhase(trap, 1, TRAP_WARN)).toBe("warn");
    expect(trapPhase(trap, 1, TRAP_WARN + TRAP_WAVE)).toBe("active");
  });

  // Runs the room until frame (the room's hazard clock) is reached.
  function runUntil(run, frame) {
    while ((run.room.hazardFrame || 0) < frame) {
      run.update(STILL());
    }
  }

  it("hurt the player only while firing", () => {
    const { room, run } = dressedRun();
    room.traps = [makeTrap("spikes", [{ col: 5, row: 5 }], 0)];
    placePlayerOnTile(run, 5, 5);
    const before = run.player.health;
    runUntil(run, TRAP_WARN - 2);
    expect(run.player.health).toBe(before);
    runUntil(run, TRAP_WARN + 2);
    expect(run.player.health).toBeLessThan(before);
  });

  it("do not hurt a player in the air", () => {
    const { room, run } = dressedRun();
    room.traps = [makeTrap("fire", [{ col: 5, row: 5 }], 0)];
    placePlayerOnTile(run, 5, 5);
    spyOn(run.player, "isAirborne").and.returnValue(true);
    const before = run.player.health;
    runUntil(run, TRAP_WARN + 5);
    expect(run.player.health).toBe(before);
  });

  it("hurt a walking enemy once a round, and never a flying one", () => {
    const { room, run } = dressedRun();
    room.traps = [makeTrap("spikes", [{ col: 10, row: 10 }, { col: 14, row: 10 }], 0)];
    placePlayerOnTile(run, 2, 2);
    const ghoul = addEnemyAt(room, "Ghoul", 10, 10);
    const bat = addEnemyAt(room, "Bat", 14, 10);
    ghoul.maxHealth = 50;
    ghoul.health = 50;
    ghoul.speed = 0;
    // hold both still on their tiles: this is about the trap, not their walking
    spyOn(ghoul, "update");
    spyOn(bat, "update");
    runUntil(run, TRAP_WARN + TRAP_ACTIVE);
    expect(ghoul.health).toBe(50 - TRAP_ENEMY_DAMAGE);
    expect(bat.health).toBe(bat.maxHealth);
  });
});

describe("Shrines", () => {
  function shrineRun(kind) {
    const { room, run } = dressedRun();
    room.shrine = makeShrine(room, 8, 8, kind);
    placePlayerOnTile(run, 8, 8);
    return { room, run };
  }

  it("Fury makes the player's hits stronger for a while", () => {
    const { room, run } = shrineRun("fury");
    const before = run.player.getDamage(2, null);
    expect(useShrine(run.player, room)).toBe(room.shrine);
    expect(run.player.getDamage(2, null)).toBeCloseTo(before * SHRINES.fury.damage);
    for (let i = 0; i < SHRINES.fury.frames; i++) {
      run.player.update(room);
    }
    expect(run.player.shrineBuff).toBe(null);
    expect(run.player.getDamage(2, null)).toBeCloseTo(before);
  });

  it("Swiftness makes the player faster", () => {
    const { room, run } = shrineRun("swiftness");
    const before = run.player.speed;
    useShrine(run.player, room);
    expect(run.player.speed).toBeCloseTo(before * SHRINES.swiftness.speed);
  });

  it("Renewal heals the player fully", () => {
    const { room, run } = shrineRun("renewal");
    run.player.health = 1;
    useShrine(run.player, room);
    expect(run.player.health).toBe(run.player.maxHealth);
    expect(run.player.shrineBuff).toBe(null);
  });

  it("works once, and only from close by", () => {
    const { room, run } = shrineRun("fury");
    placePlayerOnTile(run, 14, 8);
    expect(useShrine(run.player, room)).toBe(null);
    placePlayerOnTile(run, 8, 8);
    expect(useShrine(run.player, room)).not.toBe(null);
    expect(useShrine(run.player, room)).toBe(null);
    expect(room.shrine.used).toBe(true);
  });
});
