// The Skull Domain: a dig site entered from the first overworld. Three authored rooms of waves,
// then a chest of relics. It is built new on every walk in, so it can be played over and over.
// No p5 drawing calls.
// Load after wave-system.js, chest.js, artifact-system.js and dungeon-generator.js.

const SKULL_TINT = Object.freeze([232, 208, 164]); // sandstone
const SKULL_RELICS = Object.freeze({ min: 1, max: 2 }); // in the chest at the end

// Each room: its drawing (see room-templates.js), how tough its enemies are, where they appear and
// what comes. chest is where the reward appears once the room is beaten.
const SKULL_ROOMS = Object.freeze([
  {
    healthScale: 1,
    waves: [
      ["Jelly", "Jelly", "Jelly"],
      ["Jelly", "Jelly", "Bat", "Bat"]
    ],
    spots: [{ col: 4, row: 3 }, { col: 25, row: 3 }, { col: 25, row: 15 }, { col: 4, row: 13 },
      { col: 15, row: 3 }],
    template: {
      name: "skull-dig-mouth",
      role: "start",
      rows: [
        "##############################",
        "#............................#",
        "#............................#",
        "#............................#",
        "#.......xx..........xx.......#",
        "#.......xx..........xx.......#",
        "#............................#",
        "#............................#",
        "#............................+",
        "#............................+",
        "#............................#",
        "#............................#",
        "#.......xx..........xx.......#",
        "#.......xx..........xx.......#",
        "#............................#",
        "#............................#",
        "#............................#",
        "#............................#",
        "#############==###############"
      ]
    }
  },
  {
    healthScale: 1.25,
    waves: [
      ["Ghoul", "Ghoul", "Jelly", "Jelly"],
      ["Skeleton", "Skeleton", "Bat", "Bat"],
      ["Ghoul", "Ghoul", "Skeleton", "Bat", "Bat"]
    ],
    spots: [{ col: 6, row: 3 }, { col: 24, row: 3 }, { col: 24, row: 15 }, { col: 6, row: 15 },
      { col: 15, row: 9 }],
    template: {
      name: "skull-trench",
      rows: [
        "##############################",
        "#............................#",
        "#............................#",
        "#............................#",
        "#............................#",
        "#.........oooooooooo.........#",
        "#.........oooooooooo.........#",
        "#............................#",
        "+............................+",
        "+............................+",
        "#............................#",
        "#............................#",
        "#.........oooooooooo.........#",
        "#.........oooooooooo.........#",
        "#............................#",
        "#............................#",
        "#............................#",
        "#............................#",
        "##############################"
      ]
    }
  },
  {
    healthScale: 1.5,
    waves: [
      ["Skeleton", "Skeleton", "Ghoul", "Ghoul"],
      ["BigJelly", "BigJelly", "Bat", "Bat", "Bat"],
      ["BigJelly", "Skeleton", "Skeleton", "Skeleton", "Ghoul", "Ghoul"]
    ],
    spots: [{ col: 8, row: 4 }, { col: 21, row: 4 }, { col: 21, row: 14 }, { col: 8, row: 14 },
      { col: 16, row: 3 }, { col: 16, row: 15 }],
    chest: { col: 15, row: 9 },
    template: {
      name: "skull-tomb",
      rows: [
        "##############################",
        "#............................#",
        "#............................#",
        "#...xx..................xx...#",
        "#...xx..................xx...#",
        "#............................#",
        "#............xx..xx..........#",
        "#............................#",
        "+............................#",
        "+............................#",
        "#............................#",
        "#............................#",
        "#............xx..xx..........#",
        "#............................#",
        "#...xx..................xx...#",
        "#...xx..................xx...#",
        "#............................#",
        "#............................#",
        "#############==###############"
      ]
    }
  }
]);

// A chest that holds only relics: one or two of the set, each on the floor to be picked up by choice.
class RelicChest extends Chest {
  open(run, rng = Math.random) {
    if (this.opened) {
      return false;
    }
    this.opened = true;
    const count = randInt(SKULL_RELICS.min, SKULL_RELICS.max, rng);
    const center = this.getCenter();
    const gap = ITEM_DROP_SIZE; // between two relics, so only one is underfoot at a time
    let x = center.x - (count * ITEM_DROP_SIZE + (count - 1) * gap) / 2;
    for (let i = 0; i < count; i++) {
      const relic = new ArtifactItem(rollArtifact(rng));
      run.room.items.push(makeChoiceDrop(x, this.y + this.size + 4, relic));
      if (this.rarity !== "rare") {
        this.rarity = relic.rarity; // the beam shows the best thing inside
      }
      x += ITEM_DROP_SIZE + gap;
    }
    return true;
  }
}

// A room of the domain. The last one gets its chest when its waves are beaten.
class SkullRoom extends WaveRoom {
  constructor(x, y, def) {
    super(x, y, parseRoomTemplate(def.template), def.waves, def.spots);
    this.healthScale = def.healthScale;
    this.rewardScale = BALANCE.skullRewardScale;
    this.tileTint = SKULL_TINT;
    this.chestSpot = def.chest || null;
  }

  onClear() {
    super.onClear();
    if (this.chestSpot) {
      this.chests.push(new RelicChest(
        this.x + (this.chestSpot.col + 0.5) * this.tileSize - CHEST_SIZE / 2,
        this.y + (this.chestSpot.row + 0.5) * this.tileSize - CHEST_SIZE / 2
      ));
    }
  }
}

// A fresh domain: the three rooms in a row, west to east. screenX and screenY are the top-left of
// the screen area they are centered in.
function createSkullDomain(screenX = 0, screenY = 0) {
  let worldCol = 0;
  const rooms = SKULL_ROOMS.map((def, id) => {
    const cols = def.template.rows[0].length;
    const rows = def.template.rows.length;
    const room = new SkullRoom(
      screenX + Math.floor((SCREEN_COLS - cols) / 2) * TILE_SIZE,
      screenY + Math.floor((SCREEN_ROWS - rows) / 2) * TILE_SIZE,
      def
    );
    Object.assign(room, { id, role: room.template.role, worldCol, worldRow: 0 });
    worldCol += cols;
    return room;
  });
  for (let i = 0; i + 1 < rooms.length; i++) {
    const east = rooms[i].doors.find((door) => door.side === "E");
    const west = rooms[i + 1].doors.find((door) => door.side === "W");
    rooms[i].openDoor(east, i + 1, west.index);
    rooms[i + 1].openDoor(west, i, east.index);
  }
  const domain = new Dungeon(0, rooms);
  domain.name = "Skull Domain";
  return domain;
}
