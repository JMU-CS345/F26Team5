// Specs for Starlight: the wallet, what each source pays and how it reaches a Run.
describe("WishWallet", function () {
  it("starts empty and adds whole numbers", function () {
    const wallet = new WishWallet();
    expect(wallet.balance).toBe(0);
    expect(wallet.add(10.9)).toBe(10);
    expect(wallet.balance).toBe(10);
  });

  it("ignores bad amounts and never goes negative", function () {
    const wallet = new WishWallet(5);
    for (const bad of [-3, NaN, Infinity, "7", null, undefined]) {
      expect(wallet.add(bad)).toBe(0);
    }
    expect(wallet.balance).toBe(5);
    expect(new WishWallet(-9).balance).toBe(0);
    expect(new WishWallet("a").balance).toBe(0);
  });

  it("caps the balance at STARLIGHT_MAX", function () {
    const wallet = new WishWallet(STARLIGHT_MAX - 1);
    expect(wallet.add(100)).toBe(1);
    expect(wallet.balance).toBe(STARLIGHT_MAX);
  });

  it("spends only what it has", function () {
    const wallet = new WishWallet(160);
    expect(wallet.spend(161)).toBe(false);
    expect(wallet.balance).toBe(160);
    expect(wallet.spend(-1)).toBe(false);
    expect(wallet.spend(1.5)).toBe(false);
    expect(wallet.spend(160)).toBe(true);
    expect(wallet.balance).toBe(0);
    expect(wallet.spend(1)).toBe(false);
  });

  it("pays a one-time bonus once", function () {
    const wallet = new WishWallet();
    expect(wallet.addOnce("a", 50)).toBe(true);
    expect(wallet.addOnce("a", 50)).toBe(false);
    expect(wallet.balance).toBe(50);
  });

  it("round-trips through JSON and survives garbage", function () {
    const wallet = new WishWallet(300);
    wallet.addOnce("boss:X", 10);
    const copy = WishWallet.fromSave(JSON.parse(JSON.stringify(wallet.toSave())));
    expect(copy.balance).toBe(310);
    expect(copy.claimed).toEqual(["boss:X"]);
    for (const bad of [undefined, null, 4, "s", [], { starlight: {}, claimed: "no" }]) {
      const fresh = WishWallet.fromSave(bad);
      expect(fresh.balance).toBe(0);
      expect(fresh.claimed).toEqual([]);
    }
  });
});

describe("Starlight sources", function () {
  function makeRun() {
    return new Run(null, PLAYER_MODEL_NAMES[0], undefined, createOverworlds(320, 160));
  }

  it("pays a kill by the enemy's power, within the limits", function () {
    const jelly = new Enemy(0, 0, "Jelly");
    const paid = starlightForEnemy(jelly);
    expect(paid).toBeGreaterThanOrEqual(STARLIGHT_PER_KILL_MIN);
    expect(paid).toBeLessThanOrEqual(STARLIGHT_PER_KILL_MAX);
    const boss = new Enemy(0, 0, "DemonKnight");
    expect(starlightForEnemy(boss)).toBeGreaterThanOrEqual(paid);
  });

  it("pays a boss bonus on the first kill only", function () {
    const run = makeRun();
    const boss = new Enemy(0, 0, "DemonKnight");
    const first = awardStarlightForKill(run, boss);
    expect(first).toBe(starlightForEnemy(boss) + STARLIGHT_PER_BOSS);
    expect(awardStarlightForKill(run, boss)).toBe(starlightForEnemy(boss));
  });

  it("pays for a chest and for a new cutscene once", function () {
    const run = makeRun();
    expect(awardStarlightForChest(run)).toBe(STARLIGHT_PER_CHEST);
    expect(awardStarlightForCutscene(run, "intro")).toBe(STARLIGHT_PER_CUTSCENE);
    expect(awardStarlightForCutscene(run, "intro")).toBe(0);
    expect(run.getStarlight()).toBe(STARLIGHT_PER_CHEST + STARLIGHT_PER_CUTSCENE);
  });

  it("spendStarlight takes Starlight and asks for a save", function () {
    const run = makeRun();
    run.wishWallet.add(200);
    run.autosavePending = false;
    expect(run.spendStarlight(500)).toBe(false);
    expect(run.autosavePending).toBe(false);
    expect(run.spendStarlight(160)).toBe(true);
    expect(run.getStarlight()).toBe(40);
    expect(run.autosavePending).toBe(true);
  });
});
