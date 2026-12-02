// Specs for the death penalty: banked gold survives, gold from a dungeon trip is half lost.
describe("death penalty", function () {
  let run;
  let overworld;
  let dungeon;

  const idle = { move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) };

  beforeEach(function () {
    overworld = new Overworld(0, 0, { screenX: 320, screenY: 160 });
    dungeon = generateDungeon({ seed: 3, roomCount: 8, screenX: 320, screenY: 160 });
    run = new Run(null, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance(), overworld, () => dungeon);
  });

  it("starts a run with the banked gold in the bag", function () {
    const next = new Run(null, "Fire", PLAYER_MODEL_NAMES[0], makeAppearance(), overworld, null, null, 120);
    expect(next.player.inventory.gold).toBe(120);
    expect(next.bankedGold).toBe(120);
  });

  it("banks gold picked up in the overworld straight away", function () {
    run.player.inventory.add(new Gold(), 40);
    run.update(idle);
    expect(run.bankedGold).toBe(40);
    expect(run.goldAfterDeath()).toBe(40);
  });

  it("loses half the gold picked up in a dungeon, and none of the bank", function () {
    run.player.inventory.add(new Gold(), 100);
    run.update(idle);
    run.enterDungeon(overworld.entrances[0]);
    run.player.inventory.add(new Gold(), 51);
    run.update(idle);
    expect(run.bankedGold).toBe(100);
    expect(run.goldAfterDeath()).toBe(125); // 100 banked + 25 of the 51
  });

  it("banks the dungeon gold once the player walks back out", function () {
    run.enterDungeon(overworld.entrances[0]);
    run.player.inventory.add(new Gold(), 60);
    run.leaveDungeon();
    run.update(idle);
    expect(run.goldAfterDeath()).toBe(60);
  });

  it("banks gold in a house too, and follows it down when it is spent", function () {
    run.enterHouse(overworld.houses[0]);
    run.player.inventory.add(new Gold(), 30);
    run.update(idle);
    expect(run.bankedGold).toBe(30);
    run.player.inventory.remove("gold", 20);
    run.update(idle);
    expect(run.bankedGold).toBe(10);
  });

  it("never gives back more than the player carries", function () {
    run.bankedGold = 500;
    expect(run.goldAfterDeath()).toBe(0);
  });
});
