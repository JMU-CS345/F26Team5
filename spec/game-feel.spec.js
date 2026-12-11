describe("Game feel", function () {
  const on = { shake: true, damageNumbers: true };
  const off = { shake: false, damageNumbers: false };
  let feel;

  beforeEach(function () {
    feel = new GameFeel();
  });

  it("freezes for 3 frames after a melee hit", function () {
    feel.addHit(0, 0, 1, true);
    const frames = [1, 2, 3, 4].map(() => feel.consumeHitstop());
    expect(frames).toEqual([true, true, true, false]);
  });

  it("does not freeze for a shot", function () {
    feel.addHit(0, 0, 1, false);
    expect(feel.consumeHitstop()).toBe(false);
  });

  it("shakes and shows numbers that fade away", function () {
    spyOn(Math, "random").and.returnValue(1);
    feel.addHit(5, 6, 2, true);
    feel.update();
    expect(feel.getOffset(on).x).toBe(MELEE_SHAKE);
    expect(feel.getNumbers(on).length).toBe(1);
    for (let i = 0; i < DAMAGE_NUMBER_FRAMES; i++) {
      feel.update();
    }
    expect(feel.getOffset(on).x).toBe(0);
    expect(feel.getNumbers(on)).toEqual([]);
  });

  it("obeys the settings", function () {
    spyOn(Math, "random").and.returnValue(1);
    feel.addHit(5, 6, 2, true);
    feel.update();
    expect(feel.getOffset(off)).toEqual({ x: 0, y: 0 });
    expect(feel.getNumbers(off)).toEqual([]);
  });
});

describe("burn numbers", function () {
  it("shows a number for a burn tick, with no freeze or shake", function () {
    const feel = new GameFeel();
    feel.addNumber(10, 20, 0.5, "Fire");
    expect(feel.getNumbers({ damageNumbers: true })).toEqual([{ x: 10, y: 20, amount: 0.5, age: 0, element: "Fire" }]);
    expect(feel.consumeHitstop()).toBe(false);
    expect(feel.shake).toBe(0);
  });

  it("makes an enemy report what a burn took", function () {
    const enemy = createEnemy("Ghoul", 100, 100);
    enemy.statuses.apply("Fire");
    let total = 0;
    for (let i = 0; i < BURN_INTERVAL; i++) {
      enemy.update(new Player(0, 0, "Fire"), new NormalRoom(0, 0, 640, 400));
      total += enemy.burnTick;
    }
    expect(total).toBe(BURN_DAMAGE);
  });
});
