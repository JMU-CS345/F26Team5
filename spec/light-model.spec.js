describe("Light model", () => {
  const OPEN = { darkness: 100, shade: [4, 6, 18] };

  // A 20 by 15 tile room: wall around open floor.
  function makeRoom() {
    return new NormalRoom(0, 0, 320, 240);
  }

  function lamp(x, y, r, extra = {}) {
    return { x, y, r, color: [255, 255, 255], intensity: 1, flicker: 0, seed: 0, isStatic: false, ...extra };
  }

  function lit(field, x, y) {
    const level = field.levelAt(x, y);
    const base = field.ambient;
    return level[0] - base[0];
  }

  function compute(room, lights, frame = 0) {
    const field = new LightField(room);
    field.compute(lights, OPEN, frame);
    return field;
  }

  describe("falloff", () => {
    it("is full at the light and gone at the radius", () => {
      expect(lightAtDistance(0, 50)).toBe(1);
      expect(lightAtDistance(50, 50)).toBe(0);
      expect(lightAtDistance(80, 50)).toBe(0);
    });

    it("never rises as the distance grows", () => {
      let last = Infinity;
      for (let d = 0; d <= 60; d += 0.5) {
        const now = lightAtDistance(d, 50);
        expect(now).toBeLessThanOrEqual(last);
        last = now;
      }
    });

    it("is zero for a radius that is zero, negative or not a number", () => {
      for (const r of [0, -5, NaN, undefined]) {
        expect(lightAtDistance(3, r)).toBe(0);
      }
    });

    it("treats a negative distance as at the light", () => {
      expect(lightAtDistance(-4, 50)).toBe(1);
    });
  });

  describe("color mixing", () => {
    it("adds channels and caps them at 1", () => {
      expect(mixLight([0.2, 0.5, 0.9], [0.3, 0.6, 0.4])).toEqual([0.5, 1, 1]);
    });

    it("does not go below 0", () => {
      expect(mixLight([0.1, 0.1, 0.1], [-1, -1, -1])).toEqual([0, 0, 0]);
    });
  });

  describe("flicker", () => {
    it("stays between 1 - amount and 1 for a long time", () => {
      for (let frame = 0; frame < 5000; frame++) {
        const f = flickerFactor(frame, 7, 0.3);
        expect(f).toBeGreaterThanOrEqual(0.7 - 1e-9);
        expect(f).toBeLessThanOrEqual(1 + 1e-9);
      }
    });

    it("actually moves", () => {
      const seen = new Set();
      for (let frame = 0; frame < 200; frame++) {
        seen.add(flickerFactor(frame, 2, 0.3).toFixed(3));
      }
      expect(seen.size).toBeGreaterThan(20);
    });

    it("is steady for no flicker and clamps a silly amount", () => {
      expect(flickerFactor(10, 1, 0)).toBe(1);
      for (let frame = 0; frame < 100; frame++) {
        const f = flickerFactor(frame, 1, 5);
        expect(f).toBeGreaterThanOrEqual(0);
        expect(f).toBeLessThanOrEqual(1);
      }
    });
  });

  describe("ambient", () => {
    it("is never below the minimum and never above 1, for every theme", () => {
      for (const area of Object.values(AREA_THEMES)) {
        for (const v of ambientLevel(area)) {
          expect(v).toBeGreaterThanOrEqual(MIN_LIGHT_LEVEL);
          expect(v).toBeLessThanOrEqual(1);
        }
      }
    });

    it("keeps every theme readable, not near black", () => {
      for (const area of Object.values(AREA_THEMES)) {
        expect(Math.max(...ambientLevel(area))).toBeGreaterThan(0.7);
      }
    });

    it("keeps the mood: crypt is bluer than red, ember redder than blue", () => {
      const crypt = ambientLevel(AREA_THEMES.crypt);
      const ember = ambientLevel(AREA_THEMES.ember);
      expect(crypt[2]).toBeGreaterThan(crypt[0]);
      expect(ember[0]).toBeGreaterThan(ember[2]);
    });

    it("floors at the minimum even for total darkness", () => {
      expect(ambientLevel({ darkness: 255, shade: [0, 0, 0] })).toEqual([MIN_LIGHT_LEVEL, MIN_LIGHT_LEVEL, MIN_LIGHT_LEVEL]);
      expect(ambientLevel({ darkness: 9999, shade: [0, 0, 0] }))
        .toEqual([MIN_LIGHT_LEVEL, MIN_LIGHT_LEVEL, MIN_LIGHT_LEVEL]);
      expect(MIN_LIGHT_LEVEL).toBeGreaterThanOrEqual(0.4); // the floor is a real brightness
    });

    it("is full light with no theme or a broken one", () => {
      expect(ambientLevel(null)).toEqual([1, 1, 1]);
      expect(ambientLevel({})).toEqual([1, 1, 1]);
    });
  });

  describe("settings", () => {
    it("falls back to full lighting and glow on", () => {
      expect(lightingMode(undefined)).toBe("full");
      expect(lightingMode({})).toBe("full");
      expect(lightingMode({ lighting: "bogus" })).toBe("full");
      expect(glowEnabled(undefined)).toBe(true);
      expect(glowEnabled({})).toBe(true);
      expect(glowEnabled({ glow: "no" })).toBe(true);
    });

    it("reads off, simple and a glow switched off", () => {
      expect(lightingMode({ lighting: "off" })).toBe("off");
      expect(lightingMode({ lighting: "simple" })).toBe("simple");
      expect(lightingMode({ lighting: "full" })).toBe("full");
      expect(glowEnabled({ glow: false })).toBe(false);
    });
  });

  describe("LightField", () => {
    it("is the ambient level everywhere with no lights", () => {
      const field = compute(makeRoom(), []);
      for (const [x, y] of [[40, 40], [160, 120], [300, 200], [0, 0]]) {
        expect(field.levelAt(x, y)).toEqual(field.ambient.map((v) => Math.max(v, MIN_LIGHT_LEVEL)));
      }
    });

    it("copes with a missing light list", () => {
      const field = compute(makeRoom(), undefined);
      expect(field.cellWork).toBe(0);
    });

    it("lights near the light and not past its radius", () => {
      const field = compute(makeRoom(), [lamp(160, 120, 60)]);
      expect(lit(field, 162, 120)).toBeGreaterThan(0.5);
      expect(lit(field, 160 + 80, 120)).toBe(0);
    });

    it("gets dimmer with distance along a line", () => {
      const field = compute(makeRoom(), [lamp(160, 120, 90)]);
      let last = Infinity;
      for (let d = 2; d < 90; d += 4) {
        const now = lit(field, 160 + d, 120);
        expect(now).toBeLessThanOrEqual(last + 1e-6);
        last = now;
      }
    });

    it("does not leak through a closed wall", () => {
      const room = makeRoom();
      for (let row = 0; row < room.rows; row++) {
        room.setTile(10, row, TILE.WALL); // a wall splitting the room, x from 160 to 176
      }
      const field = compute(room, [lamp(120, 120, 120)]);
      expect(lit(field, 130, 120)).toBeGreaterThan(0.1);
      for (let x = 182; x < 240; x += 4) {
        for (let y = 20; y < 220; y += 8) {
          expect(lit(field, x, y)).toBe(0);
        }
      }
    });

    it("lights the face of a wall it hits", () => {
      const room = makeRoom();
      for (let row = 0; row < room.rows; row++) {
        room.setTile(10, row, TILE.WALL);
      }
      const field = compute(room, [lamp(140, 120, 80)]);
      expect(lit(field, 161, 120)).toBeGreaterThan(0);
    });

    it("casts a shadow behind a pillar", () => {
      const room = makeRoom();
      room.setTile(8, 7, TILE.WALL); // x 128 to 144, y 112 to 128
      const field = compute(room, [lamp(88, 120, 130)]);
      const behind = lit(field, 168, 120);
      const beside = lit(field, 88 + 80 * Math.cos(0.9), 120 + 80 * Math.sin(0.9));
      expect(behind).toBeLessThan(0.02);
      expect(beside).toBeGreaterThan(0.02);
    });

    it("lets light through once a wall tile is opened", () => {
      const room = makeRoom();
      for (let row = 0; row < room.rows; row++) {
        room.setTile(10, row, TILE.WALL);
      }
      const field = new LightField(room);
      const light = lamp(140, 120, 100, { isStatic: true });
      field.compute([light], OPEN, 0);
      expect(lit(field, 200, 120)).toBe(0);
      room.setTile(10, 7, TILE.FLOOR);
      field.compute([light], OPEN, 0);
      expect(lit(field, 200, 120)).toBeGreaterThan(0);
    });

    it("keeps a static light's rays until a tile changes", () => {
      const field = compute(makeRoom(), [lamp(100, 100, 60, { isStatic: true })]);
      expect(field.rayCache.size).toBe(1);
      field.compute([lamp(100, 100, 60, { isStatic: true })], OPEN, 5);
      expect(field.rayCache.size).toBe(1);
      field.room.setTile(5, 5, TILE.WALL);
      field.compute([], OPEN, 6);
      expect(field.rayCache.size).toBe(0);
    });

    it("shines out of a torch set in the wall", () => {
      const field = compute(makeRoom(), [lamp(168, 8, 80)]); // inside the north wall row
      expect(lit(field, 168, 24)).toBeGreaterThan(0.2);
    });

    it("keeps a light buried in thick wall to its own tile", () => {
      const room = makeRoom();
      for (let row = 0; row < room.rows; row++) {
        for (let col = 8; col < 13; col++) {
          room.setTile(col, row, TILE.WALL);
        }
      }
      const field = compute(room, [lamp(168, 120, 100)]);
      expect(lit(field, 120, 120)).toBe(0);
      expect(lit(field, 230, 120)).toBe(0);
    });

    it("mixes colors: a red light is redder than blue, and two lights add up capped at 1", () => {
      const room = makeRoom();
      const red = compute(room, [lamp(160, 120, 60, { color: [255, 0, 0] })]);
      const level = red.levelAt(162, 120);
      expect(level[0] - red.ambient[0]).toBeGreaterThan(level[2] - red.ambient[2]);
      const both = compute(room, [lamp(160, 120, 60, { intensity: 5 }), lamp(160, 120, 60, { intensity: 5 })]);
      expect(both.levelAt(160, 120)).toEqual([1, 1, 1]);
    });

    it("never drops below the minimum level, whatever the lights", () => {
      const dark = { darkness: 255, shade: [0, 0, 0] };
      const field = new LightField(makeRoom());
      field.compute([lamp(100, 100, 50, { intensity: 0.001 })], dark, 0);
      for (let x = 0; x < 320; x += 10) {
        for (let y = 0; y < 240; y += 10) {
          for (const v of field.levelAt(x, y)) {
            expect(v).toBeGreaterThanOrEqual(MIN_LIGHT_LEVEL);
          }
        }
      }
    });

    it("flicker only dims, within its amount", () => {
      const steady = compute(makeRoom(), [lamp(160, 120, 60)]);
      const top = lit(steady, 170, 120);
      for (let frame = 0; frame < 300; frame += 7) {
        const f = compute(makeRoom(), [lamp(160, 120, 60, { flicker: 0.3, seed: 4 })], frame);
        expect(lit(f, 170, 120)).toBeLessThanOrEqual(top + 1e-6);
      }
    });

    it("ignores lights with no radius or no intensity, and lights outside the room", () => {
      const field = compute(makeRoom(), [
        lamp(100, 100, 0), lamp(100, 100, 50, { intensity: 0 }), lamp(-5000, 9000, 60), lamp(NaN, NaN, 60), null
      ]);
      expect(lit(field, 100, 100)).toBe(0);
    });

    it("skips lights with broken numbers or no color", () => {
      const field = compute(makeRoom(), [
        lamp(100, 100, 50, { intensity: NaN }), lamp(100, 100, 50, { color: [NaN, 0, 0] }),
        lamp(100, 100, 50, { color: null }), lamp(Infinity, 100, 50)
      ]);
      expect(lit(field, 100, 100)).toBe(0);
      expect(field.cellWork).toBe(0);
    });

    it("works in the smallest room, one tile", () => {
      const room = new Room(0, 0, 16, 16);
      room.tileGrid = [[TILE.FLOOR]];
      const field = compute(room, [lamp(8, 8, 50)]);
      expect(lit(field, 8, 8)).toBeGreaterThan(0);
    });

    it("gives the ambient level for a point outside the room", () => {
      const field = compute(makeRoom(), [lamp(100, 100, 50)]);
      expect(field.levelAt(-30, 900)).toEqual(field.ambient);
    });

    it("limits the work per frame, however many lights and however big", () => {
      const lights = [];
      for (let i = 0; i < 200; i++) {
        lights.push(lamp((i * 37) % 320, (i * 53) % 240, 5000));
      }
      const field = compute(makeRoom(), lights);
      const side = Math.ceil((2 * MAX_LIGHT_RADIUS) / LIGHT_CELL) + 1;
      expect(field.cellWork).toBeLessThanOrEqual(MAX_LIGHTS * side * side);
      expect(field.cellWork).toBeLessThanOrEqual(MAX_LIGHTS * field.cols * field.rows);
    });

    it("keeps the brightest lights when there are too many", () => {
      const lights = [lamp(100, 100, 60, { intensity: 9 })];
      for (let i = 0; i < 100; i++) {
        lights.push(lamp(250, 200, 10, { intensity: 0.1 }));
      }
      const field = compute(makeRoom(), lights);
      expect(lit(field, 100, 100)).toBeGreaterThan(0.5);
    });

    it("fills pixel arrays in range, with a floor of the minimum level", () => {
      const field = compute(makeRoom(), [lamp(160, 120, 60)]);
      const levels = new Uint8ClampedArray(field.cols * field.rows * 4);
      const glow = new Uint8ClampedArray(field.cols * field.rows * 4);
      field.writeLevels(levels);
      field.writeGlow(glow, 0.3);
      for (let i = 0; i < levels.length; i += 4) {
        expect(levels[i]).toBeGreaterThanOrEqual(Math.floor(MIN_LIGHT_LEVEL * 255));
        expect(levels[i + 3]).toBe(255);
      }
      expect(glow[0]).toBe(0); // the corner is far from the light
      const middle = (30 * field.cols + 40) * 4;
      expect(glow[middle]).toBeGreaterThan(0);
    });
  });

  describe("collecting lights from a run", () => {
    function makeRun() {
      const room = makeRoom();
      room.area = AREA_THEMES.ember;
      room.decals = [];
      room.torches = [{ col: 5, row: 0 }];
      room.traps = [];
      room.getPlayerSpawn = () => ({ x: 40, y: 40 });
      const run = new Run({ start: room }, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance());
      return { room, run };
    }

    it("has the player and each torch, torches static and set below the wall", () => {
      const { room, run } = makeRun();
      const lights = collectLights(run, 0);
      expect(lights.length).toBe(2);
      const torch = lights.find((l) => l.isStatic);
      expect(torch.y).toBeGreaterThan(room.tileSize);
      expect(torch.color).toEqual(AREA_THEMES.ember.light);
    });

    it("lights a shot in its element's color and an enemy shot in red", () => {
      const { run } = makeRun();
      const shot = new Projectile(100, 100, new p5.Vector(1, 0));
      shot.element = "Ice";
      run.projectiles.push(shot);
      run.enemyProjectiles.push(new Projectile(200, 100, new p5.Vector(1, 0)));
      const lights = collectLights(run, 0);
      expect(lights.some((l) => l.color === getElementColor("Ice"))).toBe(true);
      expect(lights.some((l) => l.color[0] === 255 && l.color[1] === 90)).toBe(true);
    });

    it("lights a strike red while it warns and bright once it lands", () => {
      const { run } = makeRun();
      const strike = new LightningStrike(100, 100, 5, 10, 10, 16);
      run.enemyProjectiles.push(strike);
      const warning = collectLights(run, 0).filter((l) => l.r === 36);
      expect(warning.length).toBe(1);
      strike.age = 12;
      expect(collectLights(run, 0).some((l) => l.r === 130)).toBe(true);
    });

    it("lights an enemy winding up an attack, but not one standing still", () => {
      const { room, run } = makeRun();
      const enemy = new Enemy(100, 100);
      room.enemies.push(enemy);
      const before = collectLights(run, 0).length;
      enemy.state = "windup";
      expect(collectLights(run, 0).length).toBe(before + 1);
    });

    it("drops lights made from broken numbers", () => {
      const { run } = makeRun();
      const shot = new Projectile(100, 100, new p5.Vector(1, 0));
      shot.scale = NaN;
      run.projectiles.push(shot);
      run.effects.list.push({ kind: "blast", x: NaN, y: 5, age: 1 });
      expect(collectLights(run, 0).every(isUsableLight)).toBe(true);
    });

    it("lights blasts and sparks, fading as they age", () => {
      const { run } = makeRun();
      run.effects.add("blast", 100, 100);
      const fresh = collectLights(run, 0).find((l) => l.color[1] === 170).intensity;
      run.effects.list[0].age = 20;
      const old = collectLights(run, 0).find((l) => l.color[1] === 170).intensity;
      expect(old).toBeLessThan(fresh);
    });
  });
});
