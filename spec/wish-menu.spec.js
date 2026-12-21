// The wish screen's state, with a small fake WishState and wallet so it needs no wish.js.

// A WishState stand-in: each wish is a 3 star, except every third which is a 5 star.
class FakeWishState {
  constructor() {
    this.pity5 = 37;
    this.pity4 = 3;
    this.guaranteedFeatured = false;
    this.calls = [];
  }

  wish(bannerId) {
    this.calls.push(["wish", bannerId]);
    return { rarity: 3, reward: { name: "Plain" }, featured: false };
  }

  wishTen(bannerId) {
    this.calls.push(["wishTen", bannerId]);
    const out = [];
    for (let i = 0; i < 10; i++) {
      out.push({ rarity: i === 4 ? 5 : 3, reward: { name: "Item " + i }, featured: false });
    }
    return out;
  }

  pullsUntilHardPity() {
    return 90 - this.pity5;
  }
}

function makeWishWalletOf(stars) {
  const wallet = {
    stars,
    given: [],
    getStars: () => wallet.stars,
    spendStars: (n) => {
      if (wallet.stars < n) {
        return false;
      }
      wallet.stars -= n;
      return true;
    },
    giveItem: (item) => wallet.given.push(item)
  };
  return wallet;
}

describe("WishMenu", function () {
  const banners = [
    { id: "standard", name: "Wanderer", description: "Always on." },
    { id: "featured", name: "Event", description: "A featured mage." }
  ];
  let wallet;
  let state;
  let menu;

  beforeEach(function () {
    wallet = makeWishWalletOf(2000);
    state = new FakeWishState();
    menu = new WishMenu(wallet, state, { banners, costFor: (n) => 160 * n, rng: () => 0.5 });
    menu.open();
  });

  it("starts closed, opens on the first banner and a single wish, and closes", function () {
    const fresh = new WishMenu(wallet, state, { banners });
    expect(fresh.isActive()).toBe(false);
    expect(fresh.open()).toBe(true);
    expect(fresh.getBanner().id).toBe("standard");
    expect(fresh.getPullCount()).toBe(1);
    fresh.close();
    expect(fresh.isActive()).toBe(false);
  });

  it("will not open with no banners", function () {
    expect(new WishMenu(wallet, state, { banners: [] }).open()).toBe(false);
  });

  it("switches banners, wrapping round, and marks the selected tab", function () {
    menu.switchBanner(1);
    expect(menu.getBanner().id).toBe("featured");
    expect(menu.getBannerTabs().map((t) => t.selected)).toEqual([false, true]);
    menu.switchBanner(1);
    expect(menu.getBanner().id).toBe("standard");
    menu.switchBanner(-1);
    expect(menu.getBanner().id).toBe("featured");
  });

  it("toggles between a single wish and ten", function () {
    expect(menu.getCost()).toBe(160);
    menu.switchPull(1);
    expect(menu.getPullCount()).toBe(10);
    expect(menu.getCost()).toBe(1600);
    menu.switchPull(1);
    expect(menu.getPullCount()).toBe(1);
  });

  it("describes the pity of the shown banner", function () {
    const pity = menu.getPityInfo();
    expect(pity.text).toBe("Pity 37/90");
    expect(pity.guaranteed).toBe(false);
    state.guaranteedFeatured = true;
    expect(menu.getPityInfo().guaranteedText).toBe("Guaranteed featured next 5\u2605");
  });

  it("reads per-banner pity kept as an object", function () {
    state.pity5 = { standard: 5, featured: 60 };
    state.guaranteedFeatured = { standard: false, featured: true };
    menu.switchBanner(1);
    const pity = menu.getPityInfo();
    expect(pity.pity5).toBe(60);
    expect(pity.guaranteed).toBe(true);
  });

  describe("pulling", function () {
    it("spends stars, gives the reward to the wallet and starts the reveal", function () {
      const results = menu.pull();
      expect(results.length).toBe(1);
      expect(wallet.stars).toBe(1840);
      expect(wallet.given.length).toBe(1);
      expect(state.calls).toEqual([["wish", "standard"]]);
      expect(menu.isRevealing()).toBe(true);
    });

    it("makes a ten-pull on the chosen banner and gives all ten rewards", function () {
      menu.switchBanner(1);
      menu.switchPull(1);
      expect(menu.pull().length).toBe(10);
      expect(wallet.stars).toBe(400);
      expect(wallet.given.length).toBe(10);
      expect(state.calls).toEqual([["wishTen", "featured"]]);
      expect(menu.getBestRarity()).toBe(5);
    });

    it("refuses without enough stars, with a message, and changes nothing", function () {
      wallet.stars = 100;
      expect(menu.pull()).toBeNull();
      expect(menu.message).toContain("Not enough stars");
      expect(menu.message).toContain("160");
      expect(wallet.stars).toBe(100);
      expect(state.calls).toEqual([]);
      expect(menu.isBrowsing()).toBe(true);
    });

    it("does not pull while a reveal is going on", function () {
      menu.pull();
      expect(menu.pull()).toBeNull();
      expect(wallet.given.length).toBe(1);
    });

    it("does not switch banner or pull choice during a reveal", function () {
      menu.pull();
      expect(menu.switchBanner(1)).toBe(false);
      expect(menu.switchPull(1)).toBe(false);
    });
  });

  describe("reveal", function () {
    beforeEach(function () {
      menu.switchPull(1);
      menu.pull();
    });

    it("shows one card at a time, then the summary, then browsing again", function () {
      expect(menu.getRevealedResults().length).toBe(1);
      menu.advance();
      expect(menu.getRevealedResults().length).toBe(2);
      for (let i = 0; i < 8; i++) {
        menu.advance();
      }
      expect(menu.isRevealing()).toBe(true);
      expect(menu.getRevealedResults().length).toBe(10);
      menu.advance();
      expect(menu.isSummary()).toBe(true);
      expect(menu.getRevealedResults().length).toBe(10);
      menu.advance();
      expect(menu.isBrowsing()).toBe(true);
      expect(menu.getRevealedResults()).toEqual([]);
    });

    it("skips straight to the summary", function () {
      expect(menu.skip()).toBe(true);
      expect(menu.isSummary()).toBe(true);
      expect(menu.skip()).toBe(false);
    });

    it("goes back one step at a time: skip, summary, close", function () {
      menu.back();
      expect(menu.isSummary()).toBe(true);
      menu.back();
      expect(menu.isBrowsing()).toBe(true);
      expect(menu.isActive()).toBe(true);
      menu.back();
      expect(menu.isActive()).toBe(false);
    });

    it("keeps the pulled items after the reveal is skipped", function () {
      menu.skip();
      expect(wallet.given.length).toBe(10);
    });
  });
});
