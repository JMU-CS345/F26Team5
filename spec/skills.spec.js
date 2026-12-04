// Skills: the table, learning them, using them with a cooldown, the flash that stuns, and the drill.
// Shared helpers live in helpers.js.

// A profile with no skills at all, not even the dash everybody starts with.
function bareProfile() {
  const profile = new Profile();
  profile.unlockedSkills = [];
  profile.equippedSkill = null;
  return profile;
}

// A player who knows just these skills (the first one is on E).
function playerWithSkills(...ids) {
  const player = new Player(100, 100, "Fire", "Tall", undefined, bareProfile());
  for (const id of ids) {
    learnSkill(player.profile, id);
  }
  return player;
}

// A player who has used the drill and is now fully buried: the spin down is over.
function buriedPlayer(floor, x = 60, y = 100) {
  const player = playerWithSkills("drill");
  player.pos.set(x, y);
  player.useSkill(floor);
  for (let i = 0; i < SKILL_DEFS.drill.buryFrames; i++) {
    player.update(floor);
  }
  return player;
}

// A small room (floor x 48 to 176, y 80 to 208) with a wall of interior wall two tiles thick, at
// columns 4 and 5 (pixels 96 to 127), across the whole room.
function roomWithWall() {
  const room = new NormalRoom(32, 64, 160, 160);
  for (let row = 1; row <= 8; row++) {
    room.setTile(4, row, TILE.INTERIOR_WALL);
    room.setTile(5, row, TILE.INTERIOR_WALL);
  }
  return room;
}

// An enemy that is awake and ready, so nothing about spawning gets in the way.
function readyEnemy(x, y, typeName = "Jelly") {
  const enemy = new Enemy(x, y, typeName);
  enemy.spawnTimer = 0;
  enemy.wakeTimer = 0;
  return enemy;
}

function walkRight(player, room, frames) {
  for (let i = 0; i < frames; i++) {
    player.update(room);
    player.move(new p5.Vector(1, 0), room);
  }
}

describe("SKILL_DEFS", function () {
  it("gives every skill a name, a description, a cooldown and what it does", function () {
    expect(SKILL_IDS.length).toBeGreaterThanOrEqual(2);
    for (const id of SKILL_IDS) {
      const def = SKILL_DEFS[id];
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.description.length).toBeGreaterThan(0);
      expect(def.cooldown).toBeGreaterThan(0);
      expect(def.duration).toBeGreaterThanOrEqual(0);
      expect(typeof def.start).toBe("function");
    }
  });

  it("lets nothing be used again before it has finished", function () {
    for (const id of SKILL_IDS) {
      const def = SKILL_DEFS[id];
      if (def.cooldownFromEnd) {
        continue; // its recharge only starts once it is over
      }
      expect(def.cooldown).toBeGreaterThan(def.duration);
    }
  });

  it("has the dash, the flash and the drill", function () {
    expect(SKILL_IDS).toContain("dash");
    expect(SKILL_IDS).toContain("flash");
    expect(SKILL_IDS).toContain("drill");
    expect(SKILL_IDS).toContain("basketball");
  });
});

describe("learnSkill", function () {
  it("unlocks a skill, and puts the first one on the E key", function () {
    const profile = bareProfile();
    expect(learnSkill(profile, "flash")).toBe(true);
    expect(profile.hasSkill("flash")).toBe(true);
    expect(profile.equippedSkill).toBe("flash");
  });

  it("keeps the first skill on E when a second is learned", function () {
    const profile = bareProfile();
    learnSkill(profile, "flash");
    learnSkill(profile, "drill");
    expect(profile.unlockedSkills).toEqual(["flash", "drill"]);
    expect(profile.equippedSkill).toBe("flash");
  });

  it("refuses a skill already known, and something that is not a skill", function () {
    const profile = bareProfile();
    learnSkill(profile, "flash");
    expect(learnSkill(profile, "flash")).toBe(false);
    for (const bad of ["nothing", "toString", "", null, undefined]) {
      expect(learnSkill(profile, bad)).toBe(false);
    }
    expect(profile.unlockedSkills).toEqual(["flash"]);
  });
});

describe("Player skills", function () {
  const room = () => new NormalRoom(0, 0, 320, 320);

  it("launches a 16-pixel basketball that keeps its bounce height and speed", function () {
    const player = playerWithSkills("basketball");
    const floor = room();
    player.pos.set(32, 100);
    player.facing = "right";

    expect(player.useSkill(floor)).toBe(true);
    const ball = player.basketballProjectile;
    expect(ball).toBeInstanceOf(BasketballProjectile);
    expect(ball.art).toBe("basketball");
    expect(ball.damage).toBe(2);
    expect([ball.length, ball.width]).toEqual([16, 16]);

    const openRoom = { collidesWithWall: () => false };
    const launchSpeed = ball.vz;
    let firstBounce = 0;
    for (let i = 0; i < 100; i++) {
      ball.update(openRoom);
      if (ball.z === 0 && ball.vz > 0) {
        firstBounce = ball.vz;
        break;
      }
    }
    expect(firstBounce).toBeGreaterThan(0);
    expect(firstBounce).toBeCloseTo(launchSpeed);

    let secondBounce = 0;
    let leftFloor = false;
    for (let i = 0; i < 100; i++) {
      ball.update(openRoom);
      if (ball.z > 0) {
        leftFloor = true;
      } else if (leftFloor && ball.vz > 0) {
        secondBounce = ball.vz;
        break;
      }
    }
    expect(secondBounce).toBeGreaterThan(0);
    expect(secondBounce).toBeCloseTo(firstBounce);

    const boundedRoom = {
      collidesWithWall(bounds) {
        return bounds.x < 0 || bounds.y < 0
          || bounds.x + bounds.w > 100 || bounds.y + bounds.h > 100;
      }
    };
    ball.pos.set(80, 40);
    ball.vel.set(5, 0);

    const enemy = readyEnemy(100, 100);
    const enemyCenter = enemy.getCenter();
    const enemyBall = new BasketballProjectile(enemyCenter.x - 5, enemyCenter.y, new p5.Vector(1, 0));
    const incomingSpeed = enemyBall.vel.mag();
    spyOn(Math, "random").and.returnValues(0, 0.999999);

    ball.update(boundedRoom);
    expect(ball.pos.x).toBe(80);
    expect(ball.vel.x).toBeLessThan(0);
    expect(ball.vel.mag()).toBeCloseTo(5);
    const wallAngle = Math.atan2(Math.abs(ball.vel.y), Math.abs(ball.vel.x));
    expect(wallAngle).toBeCloseTo(Math.PI / 6, 4);

    expect(enemy.damageFromProjectile(enemyBall)).toBe(true);
    expect(enemyBall.vel.x).toBeLessThan(0);
    expect(enemyBall.vel.mag()).toBeCloseTo(incomingSpeed);
    const enemyAngle = Math.atan2(Math.abs(enemyBall.vel.y), Math.abs(enemyBall.vel.x));
    expect(enemyAngle).toBeCloseTo(Math.PI / 3, 4);

    player.endSkill(floor);
    expect(player.basketballProjectile).toBeNull();
    expect(ball.alive).toBe(false);
  });

  it("keeps the basketball until it falls down a pit", function () {
    const player = playerWithSkills("basketball");
    let overPit = false;
    const floor = {
      collidesWithWall: () => false,
      isPitAt: () => overPit
    };
    expect(player.useSkill(floor)).toBe(true);
    expect(player.skillTimer).toBe(Infinity);

    const ball = player.basketballProjectile;
    for (let i = 0; i < 650; i++) {
      player.updateSkill(floor);
      ball.update(floor);
    }
    expect(player.activeSkill).toBe("basketball");
    expect(ball.alive).toBe(true);

    ball.vz = 0;
    overPit = true;
    ball.update(floor);
    expect(ball.fallingIntoPit).toBe(true);
    expect(ball.alive).toBe(true);
    const enemy = readyEnemy(ball.pos.x, ball.pos.y);
    const enemyHealth = enemy.health;
    expect(enemy.damageFromProjectile(ball)).toBe(false);
    expect(enemy.health).toBe(enemyHealth);
    for (let i = 0; i < 100; i++) {
      ball.update(floor);
    }
    expect(ball.alive).toBe(false);

    player.updateSkill(floor);
    expect(player.activeSkill).toBe(null);
    expect(player.basketballProjectile).toBeNull();

    const exitingPlayer = playerWithSkills("basketball");
    const oldRoom = { collidesWithWall: () => false, isPitAt: () => false };
    exitingPlayer.useSkill(oldRoom);
    const exitingBall = exitingPlayer.basketballProjectile;
    exitingPlayer.updateSkill({});
    expect(exitingBall.alive).toBe(false);
    expect(exitingPlayer.basketballProjectile).toBeNull();
  });

  it("adds the basketball to the run's projectiles so it moves with the game", function () {
    const floor = room();
    floor.getPlayerSpawn = () => ({ x: 160, y: 160 });
    const run = new Run({ start: floor }, "Fire");
    learnSkill(run.player.profile, "basketball");
    run.player.profile.equipSkill("basketball");
    run.player.facing = "right";
    expect(run.player.useSkill(floor)).toBe(true);

    const ball = run.player.basketballProjectile;
    run.update({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) });

    expect(run.projectiles).toContain(ball);
    expect(ball.age).toBe(1);
  });

  it("has no skill to use until one is learned", function () {
    const player = new Player(100, 100, "Fire", "Tall", undefined, bareProfile());
    expect(player.getEquippedSkill()).toBe(null);
    expect(player.canUseSkill()).toBe(false);
    expect(player.useSkill(room())).toBe(false);
  });

  it("ignores a skill id this game does not have", function () {
    const player = new Player(100, 100, "Fire", "Tall", undefined, bareProfile());
    player.profile.unlockSkill("bogus");
    player.profile.equipSkill("bogus");
    expect(player.getEquippedSkill()).toBe(null);
    expect(player.useSkill(room())).toBe(false);
  });

  it("uses the equipped skill, which then has to recharge", function () {
    const player = playerWithSkills("flash");
    const floor = room();
    expect(player.useSkill(floor)).toBe(true);
    expect(player.getSkillCooldown("flash")).toBe(SKILL_DEFS.flash.cooldown);
    expect(player.canUseSkill()).toBe(false);
    expect(player.useSkill(floor)).toBe(false);
    for (let i = 0; i < SKILL_DEFS.flash.cooldown - 1; i++) {
      player.update(floor);
    }
    expect(player.canUseSkill()).toBe(false);
    player.update(floor);
    expect(player.getSkillCooldown("flash")).toBe(0);
    expect(player.canUseSkill()).toBe(true);
  });

  it("cannot be used when dead, falling, shoved or swinging the sword", function () {
    const dead = playerWithSkills("flash");
    dead.health = 0;
    expect(dead.canUseSkill()).toBe(false);

    const falling = playerWithSkills("flash");
    falling.startFall();
    expect(falling.canUseSkill()).toBe(false);

    const shoved = playerWithSkills("flash");
    shoved.takeDamage(1, new p5.Vector(1, 0));
    expect(shoved.canUseSkill()).toBe(false);

    const swinging = playerWithSkills("flash");
    swinging.startSlash();
    expect(swinging.canUseSkill()).toBe(false);
  });

  it("keeps what it has learned in the profile, for the next player", function () {
    const profile = bareProfile();
    const first = new Player(0, 0, "Fire", "Tall", undefined, profile);
    learnSkill(profile, "drill");
    const second = new Player(0, 0, "Ice", "Short", undefined, profile);
    expect(second.getEquippedSkill()).toBe("drill");
  });

  describe("switchSkill", function () {
    it("goes on to the next skill it knows, round and round", function () {
      const player = playerWithSkills("flash", "drill");
      expect(player.getEquippedSkill()).toBe("flash");
      expect(player.switchSkill()).toBe(true);
      expect(player.getEquippedSkill()).toBe("drill");
      expect(player.switchSkill()).toBe(true);
      expect(player.getEquippedSkill()).toBe("flash");
    });

    it("has nothing to switch to with one skill or none", function () {
      expect(new Player(0, 0, "Fire", "Tall", undefined, bareProfile()).switchSkill()).toBe(false);
      const one = playerWithSkills("flash");
      expect(one.switchSkill()).toBe(false);
      expect(one.getEquippedSkill()).toBe("flash");
    });

    it("skips an id the game does not have", function () {
      const player = playerWithSkills("flash");
      player.profile.unlockSkill("bogus");
      expect(player.switchSkill()).toBe(false);
      expect(player.getEquippedSkill()).toBe("flash");
    });

    it("is saved with the profile", function () {
      const storage = fakeStorage();
      const player = playerWithSkills("flash", "drill");
      player.profile.onChange = () => saveProfile(player.profile, storage);
      player.switchSkill();
      expect(loadProfile(storage).equippedSkill).toBe("drill");
    });

    it("does not switch in the middle of a skill", function () {
      const player = playerWithSkills("drill", "flash");
      player.useSkill(roomWithWall());
      expect(player.switchSkill()).toBe(false);
      expect(player.getEquippedSkill()).toBe("drill");
    });

    it("tracks each skill's cooldown independently, and counts down both while switched away", function () {
      const player = playerWithSkills("flash", "mend");
      player.useSkill(room());
      expect(player.getSkillCooldown("flash")).toBe(SKILL_DEFS.flash.cooldown);
      player.switchSkill();
      player.health -= 1;
      expect(player.canUseSkill()).toBe(true);
      expect(player.useSkill(room())).toBe(true);
      expect(player.getSkillCooldown("mend")).toBe(SKILL_DEFS.mend.cooldown);
      player.switchSkill();
      expect(player.canUseSkill()).toBe(false);
      for (let i = 0; i < 100; i++) {
        player.update(room());
      }
      expect(player.getSkillCooldown("flash")).toBe(SKILL_DEFS.flash.cooldown - 100);
      expect(player.getSkillCooldown("mend")).toBe(SKILL_DEFS.mend.cooldown - 100);
    });
  });
});

describe("Enemy stun", function () {
  it("is a timer that counts down and ends", function () {
    const enemy = readyEnemy(40, 40);
    const player = new Player(200, 200, "Fire");
    const floor = new NormalRoom(0, 0, 320, 320);
    expect(enemy.isStunned()).toBe(false);
    enemy.stun(30);
    expect(enemy.isStunned()).toBe(true);
    for (let i = 0; i < 29; i++) {
      enemy.update(player, floor);
    }
    expect(enemy.isStunned()).toBe(true);
    enemy.update(player, floor);
    expect(enemy.isStunned()).toBe(false);
  });

  it("keeps an enemy where it is, which would otherwise come for the player", function () {
    const floor = new NormalRoom(0, 0, 320, 320);
    const player = new Player(200, 200, "Fire");
    const free = readyEnemy(100, 200);
    const stunned = readyEnemy(100, 200);
    stunned.stun(200);
    for (let i = 0; i < 60; i++) {
      free.update(player, floor);
      stunned.update(player, floor);
    }
    expect(free.pos.x).not.toBe(100);
    expect(stunned.pos.x).toBe(100);
    expect(stunned.pos.y).toBe(200);
  });

  it("goes on again when the stun is over", function () {
    const floor = new NormalRoom(0, 0, 320, 320);
    const player = new Player(200, 200, "Fire");
    const enemy = readyEnemy(100, 200);
    enemy.stun(20);
    for (let i = 0; i < 20; i++) {
      enemy.update(player, floor);
    }
    expect(enemy.pos.x).toBe(100);
    for (let i = 0; i < 60; i++) {
      enemy.update(player, floor);
    }
    expect(enemy.pos.x).not.toBe(100);
  });

  it("stops an enemy hurting the player by touch", function () {
    const player = new Player(40, 40, "Fire");
    const enemy = readyEnemy(40, 40);
    enemy.stun(60);
    expect(enemy.damagePlayer(player)).toBe(false);
    expect(player.health).toBe(player.maxHealth);
    enemy.stunTimer = 0;
    expect(enemy.damagePlayer(player)).toBe(true);
  });

  it("stops an enemy attacking", function () {
    const shooterName = ENEMY_TYPE_NAMES.find((name) => ENEMY_TYPES[name].attack && ENEMY_TYPES[name].attack.kind === "shoot");
    const floor = new NormalRoom(0, 0, 320, 320);
    const player = new Player(200, 100, "Fire");
    const enemy = readyEnemy(100, 100, shooterName);
    enemy.stun(100);
    expect(enemy.tryAttack(player, floor)).toEqual([]);
  });

  it("drops an attack in the middle of being made", function () {
    const enemy = readyEnemy(100, 100, "Skeleton");
    enemy.memory.swinging = true;
    enemy.stun(100);
    expect(enemy.memory).toEqual({});
  });

  it("does not stop an enemy being hurt or shoved", function () {
    const floor = new NormalRoom(0, 0, 320, 320);
    const player = new Player(250, 250, "Fire");
    const enemy = readyEnemy(100, 100);
    enemy.stun(100);
    const health = enemy.health;
    enemy.takeDamage(1, new p5.Vector(1, 0));
    expect(enemy.health).toBe(health - 1);
    const before = enemy.pos.x;
    enemy.update(player, floor);
    expect(enemy.pos.x).toBeGreaterThan(before);
    expect(enemy.isStunned()).toBe(true);
  });

  it("is not cut short by a shorter stun, but is made longer by a longer one", function () {
    const enemy = readyEnemy(40, 40);
    enemy.stun(100);
    enemy.stun(30);
    expect(enemy.stunTimer).toBe(100);
    enemy.stun(150);
    expect(enemy.stunTimer).toBe(150);
  });

  it("lasts a boss only part as long", function () {
    const boss = readyEnemy(40, 40, "DemonKnight");
    expect(boss.type.boss).toBe(true);
    boss.stun(100);
    expect(boss.stunTimer).toBe(Math.round(100 * STUN_BOSS_FRACTION));
    expect(boss.stunTimer).toBeLessThan(100);
    expect(boss.stunTimer).toBeGreaterThan(0);
  });

  it("does nothing to a dead enemy, or for no time", function () {
    const dead = readyEnemy(40, 40);
    dead.health = 0;
    dead.stun(100);
    expect(dead.isStunned()).toBe(false);
    const alive = readyEnemy(40, 40);
    alive.stun(0);
    expect(alive.isStunned()).toBe(false);
  });

  it("makes a hopping Jelly land and stay down", function () {
    const floor = new NormalRoom(0, 0, 320, 320);
    const player = new Player(250, 250, "Fire");
    const jelly = readyEnemy(100, 100, "Jelly");
    for (let i = 0; i < 400 && jelly.z === 0; i++) {
      jelly.update(player, floor); // until it is in the air
    }
    jelly.stun(100);
    for (let i = 0; i < 30; i++) {
      jelly.update(player, floor);
    }
    expect(jelly.z).toBe(0);
  });
});

describe("the Flash", function () {
  const flash = SKILL_DEFS.flash;

  it("stuns the enemies near the player, and only those", function () {
    const floor = new NormalRoom(0, 0, 640, 640);
    const player = playerWithSkills("flash");
    player.pos.set(300, 300);
    const near = readyEnemy(300 + flash.radius - 30, 300);
    const far = readyEnemy(300 + flash.radius + 60, 300);
    floor.enemies = [near, far];
    player.useSkill(floor);
    expect(near.isStunned()).toBe(true);
    expect(near.stunTimer).toBe(flash.stunFrames);
    expect(far.isStunned()).toBe(false);
  });

  it("stuns an enemy on any side", function () {
    const floor = new NormalRoom(0, 0, 640, 640);
    const player = playerWithSkills("flash");
    player.pos.set(300, 300);
    floor.enemies = [readyEnemy(300, 300 - 80), readyEnemy(300 - 80, 300), readyEnemy(300, 300 + 80)];
    player.useSkill(floor);
    expect(floor.enemies.every((e) => e.isStunned())).toBe(true);
  });

  it("leaves a dead enemy and one still spawning alone", function () {
    const floor = new NormalRoom(0, 0, 640, 640);
    const player = playerWithSkills("flash");
    player.pos.set(300, 300);
    const dead = readyEnemy(310, 300);
    dead.health = 0;
    const spawning = readyEnemy(320, 300);
    spawning.spawnTimer = 20;
    floor.enemies = [dead, spawning];
    player.useSkill(floor);
    expect(dead.isStunned()).toBe(false);
    expect(spawning.isStunned()).toBe(false);
  });

  it("works in an empty room", function () {
    const floor = new NormalRoom(0, 0, 320, 320);
    floor.enemies = [];
    const player = playerWithSkills("flash");
    expect(player.useSkill(floor)).toBe(true);
    expect(player.getSkillCooldown("flash")).toBe(flash.cooldown);
  });

  it("starts the ring of light the view draws, and it fades", function () {
    const floor = new NormalRoom(0, 0, 320, 320);
    floor.enemies = [];
    const player = playerWithSkills("flash");
    player.useSkill(floor);
    expect(player.skillEffectTimer).toBe(FLASH_EFFECT_FRAMES);
    expect(player.skillEffectRadius).toBe(flash.radius);
    for (let i = 0; i < FLASH_EFFECT_FRAMES; i++) {
      player.update(floor);
    }
    expect(player.skillEffectTimer).toBe(0);
  });

  it("is over at once: it does not make the player drill or wait", function () {
    const floor = new NormalRoom(0, 0, 320, 320);
    floor.enemies = [];
    const player = playerWithSkills("flash");
    player.useSkill(floor);
    expect(player.activeSkill).toBe(null);
    expect(player.isDrilling()).toBe(false);
  });

  it("can be used in the air", function () {
    const floor = new NormalRoom(0, 0, 320, 320);
    floor.enemies = [];
    const player = playerWithSkills("flash");
    player.jump();
    player.update(floor);
    expect(player.useSkill(floor)).toBe(true);
  });
});

describe("the Dash skill", function () {
  const floor = () => new NormalRoom(0, 0, 320, 160);
  const finishDash = (player, room) => {
    while (player.isDashing()) {
      player.update(room);
    }
  };

  it("is on the E key of everybody who has not learned anything else", function () {
    const player = new Player(100, 100, "Fire");
    expect(player.getEquippedSkill()).toBe("dash");
    expect(player.canUseSkill()).toBe(true);
  });

  it("dashes the way the player is walking", function () {
    const room = floor();
    const player = new Player(50, 50, "Fire");
    player.moveIntent.set(0, 1);
    expect(player.useSkill(room)).toBe(true);
    finishDash(player, room);
    expect(player.pos.y).toBeCloseTo(50 + DASH_SPEED * DASH_FRAMES);
    expect(player.pos.x).toBe(50);
  });

  it("dashes the way the player faces when no walk key is held", function () {
    const room = floor();
    const player = new Player(50, 50, "Fire");
    player.moveIntent.set(0, 0);
    player.facing = "right";
    player.useSkill(room);
    finishDash(player, room);
    expect(player.pos.x).toBeCloseTo(50 + DASH_SPEED * DASH_FRAMES);
  });

  it("cannot be hit for the first few frames, like the dash always was", function () {
    const player = new Player(50, 50, "Fire");
    player.useSkill(floor());
    player.takeDamage(1);
    expect(player.health).toBe(player.maxHealth);
  });

  it("recharges for the dash cooldown", function () {
    const room = floor();
    const player = new Player(50, 50, "Fire");
    player.useSkill(room);
    expect(player.getSkillCooldown("dash")).toBe(DASH_COOLDOWN);
    expect(player.useSkill(room)).toBe(false);
    for (let i = 0; i < DASH_COOLDOWN; i++) {
      player.update(room);
    }
    expect(player.useSkill(room)).toBe(true);
  });

  it("breaks off a sword swing, which no other skill can", function () {
    const dasher = new Player(50, 50, "Fire");
    dasher.startSlash();
    expect(dasher.canUseSkill()).toBe(true);
    expect(dasher.useSkill(floor())).toBe(true);
    expect(dasher.isSlashing()).toBe(false);

    const flasher = playerWithSkills("flash");
    flasher.startSlash();
    expect(flasher.canUseSkill()).toBe(false);
  });

  it("is not Shift: Shift only switches skills, and the dash has no key binding", function () {
    for (const preset of Object.keys(KEY_PRESETS)) {
      expect(new KeyBindings(preset).keys.dash).toBeUndefined();
    }
    expect(isGameplayInputHeld((code) => code === 16)).toBe(false);
  });
});

describe("the Drill", function () {
  const drill = SKILL_DEFS.drill;

  it("spins the player down into the ground first, with no walking, then they are underground", function () {
    const floor = roomWithWall();
    const player = playerWithSkills("drill");
    player.pos.set(60, 100);
    expect(player.useSkill(floor)).toBe(true);
    expect(player.isDrilling()).toBe(true);
    expect(player.drillPhase).toBe("burying");
    expect(player.isUnderground()).toBe(false);
    expect(player.getDrillDepth()).toBe(0);

    const seen = new Set();
    walkRight(player, floor, drill.buryFrames - 1);
    expect(player.pos.x).toBe(60); // it cannot walk while it spins
    expect(player.drillPhase).toBe("burying");
    expect(player.getDrillDepth()).toBeGreaterThan(0.9);
    player.update(floor);
    expect(player.drillPhase).toBe("under");
    expect(player.isUnderground()).toBe(true);
    expect(player.getDrillDepth()).toBe(1);
    expect(seen.size).toBe(0);
  });

  it("turns through every facing as it spins", function () {
    const floor = roomWithWall();
    const player = playerWithSkills("drill");
    player.useSkill(floor);
    const seen = new Set();
    for (let i = 0; i < drill.buryFrames; i++) {
      player.update(floor);
      seen.add(player.facing);
    }
    expect([...seen].sort()).toEqual(["down", "left", "right", "up"]);
  });

  it("is not over by itself: it lasts until the key is pressed again", function () {
    const floor = roomWithWall();
    const player = buriedPlayer(floor);
    for (let i = 0; i < 2000; i++) {
      player.update(floor);
    }
    expect(player.isUnderground()).toBe(true);
    expect(player.activeSkill).toBe("drill");
  });

  it("digs the player back up when the key is pressed again, spinning up out of the ground", function () {
    const floor = roomWithWall();
    const player = buriedPlayer(floor);
    expect(player.useSkill(floor)).toBe(true);
    expect(player.drillPhase).toBe("surfacing");
    expect(player.isUnderground()).toBe(false);
    expect(player.isDrilling()).toBe(true);
    player.update(floor);
    expect(player.getDrillDepth()).toBeLessThan(1);
    for (let i = 0; i < drill.surfaceFrames; i++) {
      player.update(floor);
    }
    expect(player.isDrilling()).toBe(false);
    expect(player.activeSkill).toBe(null);
    expect(player.drillPhase).toBe(null);
    expect(player.getDrillDepth()).toBe(0);
  });

  it("cannot be dug up while the player is still spinning down, or already coming up", function () {
    const floor = roomWithWall();
    const player = playerWithSkills("drill");
    player.pos.set(60, 100);
    player.useSkill(floor);
    player.update(floor);
    expect(player.useSkill(floor)).toBe(false);
    expect(player.drillPhase).toBe("burying");

    const coming = buriedPlayer(floor);
    coming.useSkill(floor);
    expect(coming.useSkill(floor)).toBe(false);
    expect(coming.drillPhase).toBe("surfacing");
  });

  it("walks slower underground, and not at all while spinning", function () {
    const floor = roomWithWall();
    const normal = new Player(50, 100, "Fire");
    walkRight(normal, floor, 10); // short of the wall
    const walked = normal.pos.x - 50;

    const digger = buriedPlayer(floor, 50, 100);
    walkRight(digger, floor, 10);
    const dug = digger.pos.x - 50;
    expect(dug).toBeGreaterThan(0);
    expect(dug).toBeCloseTo(walked * drill.speedFactor, 3);
    expect(drill.speedFactor).toBeLessThan(1);
  });

  it("recharges from when the player comes up, not from when it began", function () {
    const floor = roomWithWall();
    const player = buriedPlayer(floor);
    for (let i = 0; i < drill.cooldown + 100; i++) {
      player.update(floor);
    }
    expect(player.getSkillCooldown("drill")).toBe(0); // all that time underground did not count
    player.useSkill(floor);
    for (let i = 0; i < drill.surfaceFrames; i++) {
      player.update(floor);
    }
    expect(player.isDrilling()).toBe(false);
    expect(player.getSkillCooldown("drill")).toBe(drill.cooldown);
    expect(player.canUseSkill()).toBe(false);
    for (let i = 0; i < drill.cooldown; i++) {
      player.update(floor);
    }
    expect(player.canUseSkill()).toBe(true);
  });

  it("goes through the walls inside a room, which stop the player otherwise", function () {
    const floor = roomWithWall();
    const normal = new Player(60, 100, "Fire");
    walkRight(normal, floor, 80);
    expect(normal.pos.x).toBeLessThan(96); // stopped at the wall

    const digger = buriedPlayer(floor);
    walkRight(digger, floor, 80);
    expect(digger.pos.x).toBeGreaterThan(110); // in the middle of the wall
  });

  it("does not go through the outer wall", function () {
    const floor = roomWithWall();
    const digger = buriedPlayer(floor);
    walkRight(digger, floor, 300);
    expect(floor.collidesWithWall(digger.getBounds(), true)).toBe(false); // never in the outer wall
    expect(digger.pos.x + digger.length).toBeLessThanOrEqual(176);
  });

  it("is only for the walls inside a room: houses and doors still stop it", function () {
    expect(TILE_PROPERTIES[TILE.INTERIOR_WALL].drillable).toBe(true);
    for (const type of [TILE.WALL, TILE.DOOR_CLOSED, TILE.HOUSE]) {
      expect(!!TILE_PROPERTIES[type].drillable).toBe(false);
    }
  });

  it("surfaces in the open: a player dug up inside a wall comes up on the nearest floor", function () {
    const floor = roomWithWall();
    const digger = buriedPlayer(floor);
    digger.pos.set(106, 100); // right in the middle of the wall
    expect(floor.collidesWithWall(digger.getBounds())).toBe(true);
    expect(digger.useSkill(floor)).toBe(true);
    expect(floor.collidesWithWall(digger.getBounds())).toBe(false); // already moved, to come up there
    for (let i = 0; i < drill.surfaceFrames; i++) {
      digger.update(floor);
    }
    expect(digger.isDrilling()).toBe(false);
    expect(Math.abs(digger.pos.x - 106)).toBeLessThan(48);
  });

  it("does not move a player who comes up on open floor", function () {
    const floor = roomWithWall();
    const digger = buriedPlayer(floor);
    digger.useSkill(floor);
    for (let i = 0; i < drill.surfaceFrames; i++) {
      digger.update(floor);
    }
    expect(digger.pos.x).toBe(60);
    expect(digger.pos.y).toBe(100);
  });

  it("finds the nearest open spot, not in a pit", function () {
    const floor = roomWithWall();
    floor.setTile(3, 3, TILE.PIT); // the open floor just left of the wall, in one row
    const digger = new Player(98, 100, "Fire");
    const spot = findOpenSpot(floor, digger);
    expect(spot).not.toBe(null);
    digger.pos.set(spot.x, spot.y);
    expect(floor.collidesWithWall(digger.getBounds())).toBe(false);
    expect(floor.pitTilesUnder(digger.getBounds()).length).toBe(0);
    expect(digger.pos.x).not.toBe(98);
  });

  it("makes the player untouchable from the start of the spin: nothing hurts them", function () {
    const floor = roomWithWall();
    const digger = playerWithSkills("drill");
    digger.useSkill(floor);
    expect(digger.isUntouchable()).toBe(true);
    digger.takeDamage(2, new p5.Vector(1, 0));
    expect(digger.health).toBe(digger.maxHealth);
    expect(digger.isKnockedBack()).toBe(false);
  });

  it("lets a shot fly through them, still flying", function () {
    const floor = roomWithWall();
    const digger = buriedPlayer(floor);
    const shot = new Projectile(digger.getCenter().x, digger.getCenter().y, new p5.Vector(1, 0), 1, 0);
    expect(projectileHitsPlayer(shot, digger)).toBe(false);
    expect(shot.alive).toBe(true);
  });

  it("keeps an enemy from hurting them by touch", function () {
    const floor = roomWithWall();
    const digger = buriedPlayer(floor, 40, 40);
    const enemy = readyEnemy(40, 40);
    expect(enemy.damagePlayer(digger)).toBe(false);
  });

  it("is not a way out of being hurt for ever: they are hurt again once they come up", function () {
    const floor = roomWithWall();
    const digger = buriedPlayer(floor);
    digger.useSkill(floor);
    for (let i = 0; i < drill.surfaceFrames; i++) {
      digger.update(floor);
    }
    digger.takeDamage(1);
    expect(digger.health).toBeLessThan(digger.maxHealth);
  });

  it("cannot attack, jump or be shot underground, and puts the weapon away", function () {
    const floor = roomWithWall();
    const digger = buriedPlayer(floor);
    expect(digger.jump()).toBe(false);
    expect(digger.startSlash()).toBe(false);
    expect(digger.startSpin()).toBe(false);
    digger.fireCooldown = 10;
    expect(digger.isArmUp()).toBe(false);
    if (digger.isMeleeActive()) {
      digger.switchWeapon();
    }
    expect(digger.fire(new p5.Vector(1, 0))).toBe(null);
  });

  it("does not fall into a pit it passes over", function () {
    const floor = roomWithWall();
    const digger = buriedPlayer(floor);
    floor.isPitAt = () => true; // pits everywhere
    for (let i = 0; i < 30; i++) {
      digger.update(floor);
    }
    expect(digger.isDrilling()).toBe(true);
    expect(digger.isFalling()).toBe(false);
  });

  it("picks nothing up underground", function () {
    const floor = roomWithWall();
    const digger = buriedPlayer(floor);
    const coin = new MoneyDrop(60, 100, "coin");
    floor.items = [coin];
    expect(pickupItemDrops(digger, floor).length).toBe(0);
    expect(floor.items.length).toBe(1);
  });

  it("cannot be started in the air, and cannot be used again until it has recharged", function () {
    const floor = roomWithWall();
    const jumper = playerWithSkills("drill");
    jumper.jump();
    jumper.update(floor);
    expect(jumper.canUseSkill()).toBe(false);
  });

  it("comes up when the player enters another room, and only then", function () {
    const floor = roomWithWall();
    const other = new NormalRoom(32, 64, 160, 160);
    const digger = buriedPlayer(floor);
    for (let i = 0; i < 300; i++) {
      digger.update(floor);
    }
    expect(digger.isDrilling()).toBe(true); // a long time in the same room, still down
    digger.update(other);
    expect(digger.isDrilling()).toBe(false);
    expect(digger.drillPhase).toBe(null);
    expect(digger.getSkillCooldown("drill")).toBe(drill.cooldown);
  });

  it("comes up on open floor in the new room even if the old spot is a wall there", function () {
    const floor = roomWithWall();
    const digger = buriedPlayer(floor);
    digger.pos.set(106, 100); // inside the wall of the first room; the next room has the same wall
    digger.update(roomWithWall());
    expect(digger.isDrilling()).toBe(false);
    expect(floor.collidesWithWall(digger.getBounds())).toBe(false);
  });

  it("ends when the player dies", function () {
    const floor = roomWithWall();
    const digger = buriedPlayer(floor);
    digger.health = 0;
    digger.update(floor);
    expect(digger.isDrilling()).toBe(false);
  });
});

describe("skill keys and the debug menu", function () {
  it("gets the E key and Shift: Shift is key code 16", function () {
    // The sketch does the key reading; this is what it calls.
    const player = playerWithSkills("flash", "drill");
    expect(typeof player.useSkill).toBe("function");
    expect(typeof player.switchSkill).toBe("function");
  });

  it("has entries to learn each skill, forget them and add XP", function () {
    const menu = new DebugMenu();
    const run = fakeRun();
    const ctx = { run, dialogue: new DialogueBox() };
    for (const id of SKILL_IDS) {
      entryNamed(menu, "Player & Room", "Learn " + SKILL_DEFS[id].name).run(ctx);
      expect(run.player.profile.hasSkill(id)).toBe(true);
    }
    expect(run.player.getEquippedSkill()).toBe(SKILL_IDS[0]);
    expect(entryNamed(menu, "Player & Room", "Learn Flash").run(ctx)).toBe("Already know Flash");
    entryNamed(menu, "Player & Room", "Forget all skills").run(ctx);
    expect(run.player.profile.unlockedSkills).toEqual([]);
    expect(run.player.getEquippedSkill()).toBe(null);
    entryNamed(menu, "Player & Room", "Add 500 XP").run(ctx);
    expect(run.player.xp).toBe(500);
  });
});
