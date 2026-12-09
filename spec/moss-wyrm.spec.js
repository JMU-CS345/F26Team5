// The Moss Wyrm, the second mini-boss of the first dungeon (issue #17), and the movers that dash
// and shoot, which it is built from. Shared helpers live in helpers.js.

describe("a dash mover that also shoots", function () {
  let room;
  let player;

  // Weaves above half health and lunges (hop) below it, firing a three-way spread either way.
  function dasher() {
    const attack = { kind: "shoot", cooldown: 40, damage: 1, speed: 2, count: 3, spread: 20, windup: 10,
      recover: 4, color: [1, 2, 3] };
    const enemy = createEnemy("Skeleton", 100, 180);
    enemy.type = {
      ...ENEMY_TYPES.Skeleton,
      length: 32,
      width: 32,
      speed: 1,
      detectionRange: 400,
      move: "erratic",
      hopRest: 20,
      hopFrames: 10,
      hopSpeed: 3,
      noKnockback: true,
      attack,
      phases: [{ below: 0.5, move: "hop", attack }]
    };
    enemy.length = 32; // the instance copies these from the type when it is made
    enemy.width = 32;
    enemy.speed = 1;
    enemy.detectionRange = 400;
    enemy.health = enemy.maxHealth * 0.4; // into the lunging phase
    return enemy;
  }

  beforeEach(function () {
    room = new NormalRoom(0, 0, 640, 400);
    player = new Player(400, 190);
  });

  it("still fires the shot it wound up, instead of dashing over the windup", function () {
    const enemy = dasher();
    let shots = 0;
    for (let frame = 0; frame < 300; frame++) {
      enemy.update(player, room);
      shots += enemy.tryAttack(player, room).length;
    }
    expect(shots).toBeGreaterThanOrEqual(3);
    expect(shots % 3).toBe(0); // every volley is whole
  });

  it("does not start a shot in the middle of a dash", function () {
    const enemy = dasher();
    enemy.attackTimer = 0;
    enemy.setState("hop", 5);
    expect(enemy.tryAttack(player, room)).toEqual([]);
    expect(enemy.state).toBe("hop");
  });

  it("stands still while it winds up a shot", function () {
    const enemy = dasher();
    enemy.setState("windup", 6);
    enemy.memory.aimDir = new p5.Vector(1, 0);
    const before = enemy.pos.copy();
    enemy.update(player, room);
    expect(enemy.pos.x).toBe(before.x);
    expect(enemy.state).toBe("windup");
  });

  it("is checked by the validator when only a phase uses the hop", function () {
    const types = { Test: dasher().type };
    types.Test = { ...types.Test, color: [1, 2, 3], boss: false };
    delete types.Test.hopSpeed;
    expect(validateEnemyTypes(types).some((p) => p.includes("hopSpeed"))).toBe(true);
    types.Test.hopSpeed = 3;
    expect(validateEnemyTypes(types)).toEqual([]);
  });
});
