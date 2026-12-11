// The pseudo-Z-axis: height, the player's jump, and enemies that hop.
// Shared helpers live in helpers.js.

// Frames a body takes to land after being given a jump, and the highest it got.
function simulateJump() {
  const body = { z: 0, vz: JUMP_VELOCITY };
  let frames = 0;
  let peak = 0;
  do {
    stepHeight(body);
    frames++;
    peak = Math.max(peak, body.z);
  } while (body.z > 0 && frames < 200);
  return { frames, peak };
}

describe("stepHeight", function () {
  it("carries a body up and brings it back down to the ground", function () {
    const { frames, peak } = simulateJump();
    expect(frames).toBeGreaterThan(22);
    expect(frames).toBeLessThan(30);
    expect(peak).toBeGreaterThan(15.5);
    expect(peak).toBeLessThan(16.5); // a jump reaches 16 pixels
    expect(peak).toBeLessThan(DEFAULT_ENEMY_HEIGHT); // a jump never clears a default enemy
  });

  it("lands exactly: z is 0 and vz is 0, and it says so on that frame", function () {
    const body = { z: 0, vz: JUMP_VELOCITY };
    let landed = false;
    for (let i = 0; i < 100 && !landed; i++) {
      landed = stepHeight(body);
    }
    expect(landed).toBe(true);
    expect(body.z).toBe(0);
    expect(body.vz).toBe(0);
  });

  it("says the peak of a jump is JUMP_PEAK, near enough", function () {
    expect(simulateJump().peak).toBeCloseTo(JUMP_PEAK, 0);
    expect(JUMP_PEAK).toBeCloseTo(16, 0);
  });

  it("falls with the gravity it is given instead, when it is given one", function () {
    const heavy = { z: 10, vz: 0 };
    const light = { z: 10, vz: 0 };
    stepHeight(heavy, 1);
    stepHeight(light, 0.1);
    stepHeight(heavy, 1);
    stepHeight(light, 0.1);
    expect(heavy.z).toBeLessThan(light.z);
  });
});

describe("hopArc", function () {
  it("is 0 at the ends and the peak in the middle", function () {
    expect(hopArc(0, 10)).toBe(0);
    expect(hopArc(1, 10)).toBe(0);
    expect(hopArc(0.5, 10)).toBeCloseTo(10);
  });

  it("is 0 outside the hop", function () {
    expect(hopArc(-0.5, 10)).toBe(0);
    expect(hopArc(1.5, 10)).toBe(0);
  });

  it("is the same on the way up and the way down", function () {
    expect(hopArc(0.25, 10)).toBeCloseTo(hopArc(0.75, 10));
  });
});

describe("Player jumping", function () {
  let player;
  beforeEach(function () {
    player = new Player(50, 50, "Fire");
  });

  it("starts on the ground", function () {
    expect(player.z).toBe(0);
    expect(player.isAirborne()).toBe(false);
  });

  it("leaves the ground when it jumps, and the first frame lifts it", function () {
    expect(player.jump()).toBe(true);
    expect(player.isAirborne()).toBe(true);
    player.update(null);
    expect(player.z).toBeGreaterThan(0);
  });

  it("comes back down and can jump again", function () {
    player.jump();
    for (let i = 0; i < 60; i++) {
      player.update(null);
    }
    expect(player.isAirborne()).toBe(false);
    expect(player.z).toBe(0);
    expect(player.jump()).toBe(true);
  });

  it("cannot jump again in the air", function () {
    player.jump();
    player.update(null);
    expect(player.jump()).toBe(false);
  });

  it("cannot jump when dead, falling, shoved or swinging the sword", function () {
    const dead = new Player(0, 0, "Fire");
    dead.health = 0;
    expect(dead.jump()).toBe(false);

    const falling = new Player(0, 0, "Fire");
    falling.startFall();
    expect(falling.jump()).toBe(false);

    const shoved = new Player(0, 0, "Fire");
    shoved.takeDamage(1, new p5.Vector(1, 0));
    expect(shoved.jump()).toBe(false);

    const swinging = new Player(0, 0, "Fire");
    swinging.startSlash();
    expect(swinging.isSlashing()).toBe(true);
    expect(swinging.jump()).toBe(false);
  });

  it("walks as usual in the air", function () {
    const room = new NormalRoom(0, 0, 160, 160);
    player.pos.set(50, 50);
    player.jump();
    player.update(room);
    player.move(new p5.Vector(1, 0), room);
    expect(player.pos.x).toBeCloseTo(50 + player.speed, 5);
  });

  describe("and pits", function () {
    const pit = { isPitAt: () => true };

    it("does not fall in a pit while over it in the air", function () {
      player.jump();
      player.update(pit);
      expect(player.isAirborne()).toBe(true);
      expect(player.isFalling()).toBe(false);
    });

    it("falls in when it lands on one", function () {
      player.jump();
      let fell = false;
      for (let i = 0; i < 60 && !fell; i++) {
        player.update(pit);
        fell = player.isFalling();
      }
      expect(fell).toBe(true);
      expect(player.z).toBe(0);
    });

    it("lands on the ground beside a pit without falling", function () {
      player.jump();
      for (let i = 0; i < 60; i++) {
        player.update({ isPitAt: () => false });
      }
      expect(player.isFalling()).toBe(false);
    });

    it("is back on the ground, not in the air, after respawning", function () {
      player.jump();
      player.update(null);
      player.startFall();
      player.respawnAt(80, 80);
      expect(player.isAirborne()).toBe(false);
      expect(player.z).toBe(0);
    });
  });
});

describe("Jumping over enemies", function () {
  function touching(typeName, height) {
    const player = new Player(40, 40, "Fire");
    const enemy = new Enemy(40, 40, typeName);
    enemy.spawnTimer = 0;
    enemy.wakeTimer = 0;
    player.z = height;
    player.vz = height > 0 ? 1 : 0;
    return { player, enemy };
  }

  it("gives each enemy a height: a Jelly is short, others are not", function () {
    expect(new Enemy(0, 0, "Jelly").height).toBeLessThan(JUMP_PEAK);
    expect(new Enemy(0, 0, "SplashJelly").height).toBeLessThan(JUMP_PEAK);
    expect(new Enemy(0, 0, "HypnoJelly").height).toBeLessThan(JUMP_PEAK);
    expect(new Enemy(0, 0, "MetalJelly").height).toBeLessThan(JUMP_PEAK);
    for (const name of Object.keys(ENEMY_TYPES)) {
      if (name !== "Jelly" && name !== "SplashJelly" && name !== "HypnoJelly" && name !== "MetalJelly") {
        expect(new Enemy(0, 0, name).height).toBe(DEFAULT_ENEMY_HEIGHT);
      }
    }
  });

  it("hurts a player standing on it", function () {
    const { player, enemy } = touching("Jelly", 0);
    expect(enemy.damagePlayer(player)).toBe(true);
  });

  it("does not hurt a player jumping above a short enemy", function () {
    const { player, enemy } = touching("Jelly", 14);
    expect(enemy.damagePlayer(player)).toBe(false);
    expect(player.health).toBe(player.maxHealth);
  });

  it("hurts a player not yet high enough, on the way up or down", function () {
    const { player, enemy } = touching("Jelly", 3);
    expect(enemy.damagePlayer(player)).toBe(true);
  });

  it("hurts a jumping player at the very top when the enemy is tall", function () {
    const { player, enemy } = touching("Skeleton", JUMP_PEAK);
    expect(enemy.damagePlayer(player)).toBe(true);
  });

  it("hurts again once the player lands on it", function () {
    const { player, enemy } = touching("Jelly", 14);
    expect(enemy.damagePlayer(player)).toBe(false);
    player.z = 0;
    player.vz = 0;
    expect(enemy.damagePlayer(player)).toBe(true);
  });

  it("clears a short enemy for part of a real jump, and not at the start or the end", function () {
    const { player, enemy } = touching("Jelly", 0);
    const clear = [];
    player.z = 0;
    player.vz = JUMP_VELOCITY;
    while (player.isAirborne()) {
      stepHeight(player);
      clear.push(player.z >= enemy.height);
    }
    expect(clear.some((c) => c)).toBe(true);
    expect(clear[0]).toBe(false);
    expect(clear[clear.length - 1]).toBe(false);
  });
});

describe("Enemies that hop", function () {
  it("Jellies and Bouncer leave the ground", function () {
    for (const name of Object.keys(ENEMY_TYPES)) {
      const hops = name === "Jelly" || name === "SplashJelly" || name === "HypnoJelly"
        || name === "MetalJelly" || name === "BigJelly" || name === "Bouncer";
      expect(!!ENEMY_TYPES[name].hopHeight).toBe(hops);
    }
  });

  it("keeps a Jelly on the ground while it rests, and lifts it through a hop", function () {
    const enemy = new Enemy(20, 20, "Jelly");
    enemy.state = "idle";
    expect(enemy.getAirHeight()).toBe(0);
    const heights = [];
    for (let left = enemy.type.hopFrames; left >= 0; left--) {
      enemy.state = "hop";
      enemy.stateTimer = left;
      heights.push(enemy.getAirHeight());
    }
    expect(Math.max(...heights)).toBeGreaterThan(enemy.type.hopHeight * 0.9);
    expect(Math.max(...heights)).toBeLessThanOrEqual(enemy.type.hopHeight + 0.0001);
    expect(heights[0]).toBe(0);
    expect(heights[heights.length - 1]).toBe(0);
    expect(heights.every((h) => h >= 0)).toBe(true);
  });

  it("bounces a Bouncer again and again while it bounces, and not while it swings", function () {
    const bouncer = new Enemy(0, 0, "Bouncer");
    bouncer.state = "bounce";
    const heights = [];
    for (let age = 0; age < bouncer.type.bouncePeriod * 3; age++) {
      bouncer.age = age;
      heights.push(bouncer.getAirHeight());
    }
    expect(heights.filter((h) => h === 0).length).toBeLessThan(heights.length / 2);
    expect(heights.filter((h) => h === 0).length).toBeGreaterThanOrEqual(3); // back down each time
    bouncer.state = "windup";
    expect(bouncer.getAirHeight()).toBe(0);
  });

  it("keeps enemy z up to date as the enemy updates", function () {
    const room = new NormalRoom(0, 0, 320, 320);
    const player = new Player(200, 200, "Fire");
    const jelly = new Enemy(100, 100, "Jelly");
    jelly.spawnTimer = 0;
    jelly.wakeTimer = 0;
    let highest = 0;
    for (let i = 0; i < 240; i++) {
      jelly.update(player, room);
      highest = Math.max(highest, jelly.z);
    }
    expect(highest).toBeGreaterThan(0); // it hopped
    expect(highest).toBeLessThanOrEqual(jelly.type.hopHeight + 0.0001);
  });

  it("is checked by validateEnemyTypes: height, hopHeight and bouncePeriod", function () {
    expect(validateEnemyTypes()).toEqual([]);
    const types = { Test: { ...ENEMY_TYPES.Jelly, height: -1, hopHeight: "high", bouncePeriod: 1 } };
    const problems = validateEnemyTypes(types);
    expect(problems.some((p) => p.includes("height must"))).toBe(true);
    expect(problems.some((p) => p.includes("hopHeight"))).toBe(true);
    expect(problems.some((p) => p.includes("bouncePeriod"))).toBe(true);
  });
});

describe("JUMP_FRAMES", function () {
  it("is about 26 frames, the time a jump takes", function () {
    expect(JUMP_FRAMES).toBeGreaterThan(22);
    expect(JUMP_FRAMES).toBeLessThan(30);
    expect(JUMP_FRAMES).toBe(simulateJump().frames);
  });
});

describe("Jumping animation", function () {
  const facings = ["down", "up", "right", "left"];
  const sheetFrames = { down: 5, up: 5, right: 8, left: 8 }; // pictures in each short model row

  // The columns shown, in order, over one pass of the sequence, one entry per step.
  function oneCycle(modelName, facing) {
    const jump = PLAYER_ART[modelName].jump[facing];
    const count = jump.sequence.length;
    return Array.from({ length: count }, (_, i) =>
      getJumpFrame(modelName, facing, ((i + 0.5) / count) / jump.cycles).col);
  }

  it("has frames for every direction on both models, below the turning row", function () {
    for (const modelName of ["Tall", "Short"]) {
      for (const facing of facings) {
        const jump = PLAYER_ART[modelName].jump[facing];
        expect(Number.isInteger(jump.row)).toBe(true);
        expect(jump.row).toBeGreaterThan(8); // rows 0 to 8 are walking and turning
        expect(jump.sequence.length).toBeGreaterThan(0);
        expect(jump.sequence.every((c) => Number.isInteger(c) && c >= 0)).toBe(true);
        expect(Number.isInteger(jump.cycles)).toBe(true);
        expect(jump.cycles).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("only uses pictures that are in the short model's rows", function () {
    for (const facing of facings) {
      const jump = PLAYER_ART.Short.jump[facing];
      expect(Math.max(...jump.sequence)).toBeLessThan(sheetFrames[facing]);
      expect(new Set(jump.sequence).size).toBe(sheetFrames[facing]); // every picture gets shown
    }
  });

  it("holds one pose per direction for the whole jump on the tall model", function () {
    for (const facing of facings) {
      const first = getJumpFrame("Tall", facing, 0);
      expect(getJumpFrame("Tall", facing, 0.5)).toEqual(first);
      expect(getJumpFrame("Tall", facing, 0.999)).toEqual(first);
      expect(first.col).toBe(0);
    }
    expect(new Set(facings.map((f) => getJumpFrame("Tall", f, 0).row)).size).toBe(4);
  });

  it("holds the blank back of the head for 4 steps in the somersault, 8 steps in all", function () {
    const forwards = PLAYER_ART.Short.jump.down.sequence;
    expect(forwards).toEqual([0, 1, 2, 2, 2, 2, 3, 4]);
    expect(forwards.filter((c) => c === 2).length).toBe(4);
    expect(forwards.length).toBe(8);
    expect(oneCycle("Short", "down")).toEqual(forwards);
  });

  it("plays the somersault backwards in reverse, from the same row", function () {
    expect(PLAYER_ART.Short.jump.up.row).toBe(PLAYER_ART.Short.jump.down.row);
    expect(PLAYER_ART.Short.jump.up.sequence).toEqual([...PLAYER_ART.Short.jump.down.sequence].reverse());
    expect(oneCycle("Short", "up")).toEqual([4, 3, 2, 2, 2, 2, 1, 0]);
  });

  it("takes the same 8 steps in every direction on the short model", function () {
    for (const facing of facings) {
      expect(PLAYER_ART.Short.jump[facing].sequence.length).toBe(8);
    }
  });

  it("rolls through all 8 pictures to the right and the left", function () {
    expect(oneCycle("Short", "right")).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(oneCycle("Short", "left")).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it("plays the whole short-model animation more than once in a jump, so it is quick", function () {
    for (const facing of facings) {
      const jump = PLAYER_ART.Short.jump[facing];
      expect(jump.cycles).toBeGreaterThanOrEqual(2);
      const first = jump.sequence[0];
      const cols = [];
      for (let f = 0; f < JUMP_FRAMES; f++) {
        cols.push(getJumpFrame("Short", facing, f / JUMP_FRAMES).col);
      }
      const starts = cols.filter((c, i) => c === first && (i === 0 || cols[i - 1] !== first)).length;
      expect(starts).toBeGreaterThanOrEqual(2); // it began again at least once
    }
  });

  it("starts on the first picture, ends on the last, and never goes outside the row", function () {
    const right = PLAYER_ART.Short.jump.right;
    expect(getJumpFrame("Short", "right", 0).col).toBe(right.sequence[0]);
    expect(getJumpFrame("Short", "right", 0.999).col).toBe(right.sequence[right.sequence.length - 1]);
    expect(getJumpFrame("Short", "right", -1).col).toBe(right.sequence[0]);
    for (const progress of [0, 0.3, 0.77, 0.999, 5]) {
      expect(sheetFrames.right).toBeGreaterThan(getJumpFrame("Short", "right", progress).col);
    }
  });

  it("follows the player's jump: progress 0 at takeoff, rising, under 1, and 0 again after landing", function () {
    const player = new Player(0, 0, "Fire");
    expect(player.getJumpProgress()).toBe(0);
    player.jump();
    let last = -1;
    for (let i = 0; i < JUMP_FRAMES - 1; i++) {
      player.update(null);
      const progress = player.getJumpProgress();
      expect(progress).toBeGreaterThanOrEqual(last);
      expect(progress).toBeLessThan(1);
      last = progress;
    }
    for (let i = 0; i < 10; i++) {
      player.update(null);
    }
    expect(player.isAirborne()).toBe(false);
    expect(player.getJumpProgress()).toBe(0);
  });
});

describe("No attacking in the air", function () {
  const right = () => new p5.Vector(1, 0);
  let player;
  beforeEach(function () {
    player = new Player(50, 50, "Fire");
  });

  function takeOff() {
    player.jump();
    player.update(null);
  }

  function land() {
    for (let i = 0; i < 60; i++) {
      player.update(null);
    }
  }

  it("shoots on the ground and not in the air", function () {
    if (player.isMeleeActive()) {
      player.switchWeapon();
    }
    expect(player.fire(right())).not.toBe(null);
    takeOff();
    player.shotLatch = false;
    player.fireCooldown = 0;
    expect(player.fire(right())).toBe(null);
  });

  it("does not swing or spin the sword in the air", function () {
    if (!player.isMeleeActive()) {
      player.switchWeapon();
    }
    takeOff();
    expect(player.startSlash()).toBe(false);
    expect(player.startSpin()).toBe(false);
    player.fire(right());
    expect(player.isSlashing()).toBe(false);
  });

  it("puts the weapon down for the jump", function () {
    player.fireCooldown = 10;
    expect(player.isArmUp()).toBe(true);
    takeOff();
    expect(player.isArmUp()).toBe(false);
  });

  it("does not attack on landing when the key was held through the jump", function () {
    if (player.isMeleeActive()) {
      player.switchWeapon();
    }
    takeOff();
    player.fire(right()); // pressed in the air
    land();
    player.fireCooldown = 0;
    expect(player.fire(right())).toBe(null); // still held after landing: no shot
    expect(player.fire(new p5.Vector(0, 0))).toBe(null); // let go
    expect(player.fire(right())).not.toBe(null); // pressed again, now it shoots
  });

  it("can attack again straight after landing", function () {
    if (player.isMeleeActive()) {
      player.switchWeapon();
    }
    takeOff();
    land();
    player.fireCooldown = 0;
    expect(player.fire(right())).not.toBe(null);
  });
});

describe("overlapsInHeight", function () {
  const thing = (z, height) => ({ z, height });

  it("is true for things that share some height", function () {
    expect(overlapsInHeight(thing(0, 16), thing(0, 12))).toBe(true);
    expect(overlapsInHeight(thing(5, 16), thing(0, 12))).toBe(true);
    expect(overlapsInHeight(thing(0, 12), thing(5, 16))).toBe(true);
  });

  it("is false for one thing wholly above the other, either way round", function () {
    expect(overlapsInHeight(thing(13, 16), thing(0, 12))).toBe(false);
    expect(overlapsInHeight(thing(0, 12), thing(13, 16))).toBe(false);
  });

  it("does not count touching: feet exactly on a head have jumped over it", function () {
    expect(overlapsInHeight(thing(12, 16), thing(0, 12))).toBe(false);
    expect(overlapsInHeight(thing(0, 12), thing(12, 16))).toBe(false);
  });

  it("is always true for something of unlimited height", function () {
    expect(overlapsInHeight(thing(500, 16), thing(0, Infinity))).toBe(true);
  });
});

describe("Player height", function () {
  it("is 32 for the tall model and 16 for the short one", function () {
    expect(new Player(0, 0, "Fire", "Tall").height).toBe(32);
    expect(new Player(0, 0, "Fire", "Short").height).toBe(16);
  });

  it("has a height for every playermodel", function () {
    for (const name of PLAYER_MODEL_NAMES) {
      expect(PLAYER_MODEL_HEIGHTS[name]).toBeGreaterThan(0);
    }
  });

  it("is not changed by jumping", function () {
    const player = new Player(0, 0, "Fire", "Short");
    player.jump();
    player.update(null);
    expect(player.height).toBe(16);
    expect(player.z).toBeGreaterThan(0);
  });

  it("lets a hopping Jelly pass over the head of nobody: its hop is lower than either model", function () {
    expect(ENEMY_TYPES.Jelly.hopHeight).toBeLessThan(PLAYER_MODEL_HEIGHTS.Short);
  });

  it("makes a hopping Jelly too high to jump over at the top of its hop", function () {
    const player = new Player(40, 40, "Fire", "Short");
    const jelly = new Enemy(40, 40, "Jelly");
    jelly.spawnTimer = 0;
    jelly.wakeTimer = 0;
    jelly.z = ENEMY_TYPES.Jelly.hopHeight;
    player.z = JUMP_PEAK;
    player.vz = 1;
    expect(jelly.damagePlayer(player)).toBe(true); // 16 is not above 10 + 12
  });
});

describe("Projectile height", function () {
  const room = () => new NormalRoom(0, 0, 160, 160);

  function shotAtPlayer(player, options = {}) {
    const shot = new Projectile(player.getCenter().x, player.getCenter().y, new p5.Vector(1, 0), 1, 0);
    Object.assign(shot, options);
    return shot;
  }

  it("starts on the ground and short enough to jump over", function () {
    const shot = new Projectile(0, 0, new p5.Vector(1, 0));
    expect(shot.z).toBe(0);
    expect(shot.height).toBe(PROJECTILE_HEIGHT);
    expect(PROJECTILE_HEIGHT).toBeLessThan(JUMP_PEAK);
  });

  it("hurts a player standing in it", function () {
    const player = new Player(50, 50, "Fire");
    expect(projectileHitsPlayer(shotAtPlayer(player), player)).toBe(true);
  });

  it("goes under a player jumping above it", function () {
    const player = new Player(50, 50, "Fire");
    player.z = PROJECTILE_HEIGHT + 1;
    player.vz = 1;
    const shot = shotAtPlayer(player);
    expect(projectileHitsPlayer(shot, player)).toBe(false);
    expect(shot.alive).toBe(true);
    expect(player.health).toBe(player.maxHealth);
  });

  it("still hits a player who is only just off the ground", function () {
    const player = new Player(50, 50, "Fire");
    player.z = PROJECTILE_HEIGHT - 1;
    player.vz = 1;
    expect(projectileHitsPlayer(shotAtPlayer(player), player)).toBe(true);
  });

  it("hits a player at the top of a jump when the shot is tall", function () {
    const player = new Player(50, 50, "Fire");
    player.z = JUMP_PEAK;
    player.vz = 0.1;
    expect(projectileHitsPlayer(shotAtPlayer(player, { height: 40 }), player)).toBe(true);
  });

  it("hits again once the player has landed", function () {
    const player = new Player(50, 50, "Fire");
    player.z = 10;
    player.vz = 1;
    const shot = shotAtPlayer(player);
    expect(projectileHitsPlayer(shot, player)).toBe(false);
    player.z = 0;
    player.vz = 0;
    expect(projectileHitsPlayer(shot, player)).toBe(true);
  });

  it("cannot be jumped over when it is a bolt of lightning", function () {
    const bolt = new LightningStrike(60, 60, 1, 0, 10);
    expect(bolt.height).toBe(Infinity);
    const player = new Player(52, 52, "Fire");
    player.z = JUMP_PEAK;
    player.vz = 0.1;
    bolt.age = 1; // striking
    expect(projectileHitsPlayer(bolt, player)).toBe(true);
  });

  it("is given the shotHeight of an enemy's attack, when it has one", function () {
    const attack = { kind: "shoot", cooldown: 60, damage: 1, speed: 2, color: [255, 0, 0], shotHeight: 30 };
    const shooter = new Enemy(20, 20, "Jelly");
    const shots = fireShots(shooter, new p5.Vector(1, 0), attack);
    expect(shots[0].height).toBe(30);
    const plain = fireShots(shooter, new p5.Vector(1, 0), { ...attack, shotHeight: undefined });
    expect(plain[0].height).toBe(PROJECTILE_HEIGHT);
  });

  it("is checked by validateEnemyTypes: shotHeight must be a number of at least 0", function () {
    const attack = { ...ENEMY_TYPES.Skeleton.attack, shotHeight: -3 };
    const problems = validateEnemyTypes({ Test: { ...ENEMY_TYPES.Skeleton, attack } });
    expect(problems.some((p) => p.includes("shotHeight"))).toBe(true);
  });
});

describe("Item drops and height", function () {
  function roomWith(...drops) {
    const room = new NormalRoom(0, 0, 160, 160);
    room.items = drops;
    return room;
  }

  it("lie on the floor with a height of their own", function () {
    const drop = new ItemDrop(50, 50, createCatalogItem("HealthPotion"));
    expect(drop.z).toBe(0);
    expect(drop.vz).toBe(0);
    expect(drop.height).toBeGreaterThan(0);
  });

  it("are picked up by a player standing on them", function () {
    const drop = new ItemDrop(50, 50, createCatalogItem("HealthPotion"));
    const player = new Player(50, 50, "Fire");
    expect(pickupItemDrops(player, roomWith(drop)).length).toBe(1);
  });

  it("are not picked up by a player jumping over them", function () {
    const drop = new ItemDrop(50, 50, createCatalogItem("HealthPotion"));
    const player = new Player(50, 50, "Fire");
    player.z = drop.height + 1;
    player.vz = 1;
    const room = roomWith(drop);
    expect(pickupItemDrops(player, room).length).toBe(0);
    expect(room.items.length).toBe(1);
  });

  it("are picked up when the player comes down on them", function () {
    const drop = new ItemDrop(50, 50, createCatalogItem("HealthPotion"));
    const player = new Player(50, 50, "Fire");
    player.jump();
    for (let i = 0; i < 60; i++) {
      player.update(null);
    }
    expect(pickupItemDrops(player, roomWith(drop)).length).toBe(1);
  });
});

describe("Money and the z-axis", function () {
  const room = () => new NormalRoom(0, 0, 320, 320);

  it("falls more gently than the player jumps", function () {
    expect(MONEY_GRAVITY).toBeLessThan(GRAVITY);
  });

  it("has the height of its picture", function () {
    expect(new MoneyDrop(50, 50, "coin").height).toBe(MONEY_TYPES.coin.h);
    expect(new MoneyDrop(50, 50, "blueGem").height).toBe(MONEY_TYPES.blueGem.h);
  });

  it("lies on the floor with no toss", function () {
    const coin = new MoneyDrop(50, 50, "coin");
    expect(coin.z).toBe(0);
    expect(coin.landed).toBe(true);
  });

  it("starts at the height it is tossed from, falls, and lands on the floor", function () {
    const coin = new MoneyDrop(50, 50, "coin", { vx: 0, vy: 0, z: 20 });
    expect(coin.z).toBe(20);
    expect(coin.collectible).toBe(false);
    let frames = 0;
    while (!coin.landed && frames < 500) {
      coin.update(room());
      frames++;
    }
    expect(coin.landed).toBe(true);
    expect(coin.z).toBe(0);
    expect(coin.vz).toBe(0);
    expect(coin.collectible).toBe(true);
  });

  it("starts at MONEY_START_HEIGHT when the toss does not say", function () {
    expect(new MoneyDrop(50, 50, "coin", { vx: 0, vy: 0 }).z).toBe(MONEY_START_HEIGHT);
  });

  it("takes longer to land from higher up", function () {
    const framesFrom = (z) => {
      const coin = new MoneyDrop(50, 50, "coin", { vx: 0, vy: 0, z });
      let frames = 0;
      while (!coin.landed && frames < 500) {
        coin.update(room());
        frames++;
      }
      return frames;
    };
    expect(framesFrom(30)).toBeGreaterThan(framesFrom(5));
  });

  it("comes out of the middle of a Jelly and of a taller enemy, higher up for the taller", function () {
    const jelly = new Enemy(100, 100, "Jelly");
    const skeleton = new Enemy(100, 100, "Skeleton");
    const jellyMoney = dropMoneyFor(jelly, room(), makeRng(3));
    const skeletonMoney = dropMoneyFor(skeleton, room(), makeRng(3));
    expect(jellyMoney[0].z).toBe(jelly.height / 2);
    expect(skeletonMoney[0].z).toBe(skeleton.height / 2);
    expect(skeletonMoney[0].z).toBeGreaterThan(jellyMoney[0].z);
  });

  it("starts from the hop of an enemy that dies in mid-air", function () {
    const jelly = new Enemy(100, 100, "Jelly");
    jelly.z = 8;
    const pieces = dropMoneyFor(jelly, room(), makeRng(3));
    expect(pieces[0].z).toBe(8 + jelly.height / 2);
  });

  it("never starts below the floor or lower than the default", function () {
    const tiny = new Enemy(100, 100, "Jelly");
    tiny.height = 0;
    expect(dropMoneyFor(tiny, room(), makeRng(3))[0].z).toBe(MONEY_START_HEIGHT);
  });

  it("is not picked up in the air, nor by a player jumping over it once it has landed", function () {
    const coin = new MoneyDrop(50, 50, "coin", { vx: 0, vy: 0, z: 20 });
    const player = new Player(50, 50, "Fire");
    const floor = room();
    floor.items = [coin];
    expect(pickupItemDrops(player, floor).length).toBe(0); // still falling
    while (!coin.landed) {
      coin.update(floor);
    }
    player.z = coin.height + 2;
    player.vz = 1;
    expect(pickupItemDrops(player, floor).length).toBe(0); // jumping over it
    player.z = 0;
    player.vz = 0;
    expect(pickupItemDrops(player, floor).length).toBe(1);
  });
});
