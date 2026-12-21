// What keys do on the wish screen.

describe("wish input", function () {
  describe("getWishAction", function () {
    it("maps the banner, pull, confirm, skip and close keys", function () {
      expect(getWishAction("a", 65)).toEqual({ type: "banner", step: -1 });
      expect(getWishAction("", 39)).toEqual({ type: "banner", step: 1 });
      expect(getWishAction("w", 87)).toEqual({ type: "pull", step: -1 });
      expect(getWishAction("", 40)).toEqual({ type: "pull", step: 1 });
      expect(getWishAction(" ", 32)).toEqual({ type: "confirm" });
      expect(getWishAction("Enter", 13)).toEqual({ type: "confirm" });
      expect(getWishAction("Tab", 9)).toEqual({ type: "skip" });
      expect(getWishAction("Escape", 27)).toEqual({ type: "close" });
      expect(getWishAction("x", 88)).toEqual({ type: "close" });
    });

    it("ignores other keys", function () {
      expect(getWishAction("q", 81)).toBeNull();
      expect(getWishAction(undefined, 0)).toBeNull();
    });
  });

  describe("performWishAction", function () {
    let menu;
    let stars;

    beforeEach(function () {
      stars = 2000;
      const wallet = {
        getStars: () => stars,
        spendStars: (n) => { stars -= n; return true; },
        giveItem: () => {}
      };
      const state = {
        pity5: 0,
        pity4: 0,
        guaranteedFeatured: false,
        wish: () => ({ rarity: 3, reward: { name: "x" }, featured: false }),
        wishTen: () => Array.from({ length: 10 }, () => ({ rarity: 3, reward: { name: "x" }, featured: false }))
      };
      menu = new WishMenu(wallet, state, {
        banners: [{ id: "a", name: "A" }, { id: "b", name: "B" }],
        costFor: (n) => 160 * n
      });
      menu.open();
    });

    it("returns false for no action", function () {
      expect(performWishAction(menu, null)).toBe(false);
    });

    it("switches banner and pull choice", function () {
      performWishAction(menu, getWishAction("", 39));
      expect(menu.getBanner().id).toBe("b");
      performWishAction(menu, getWishAction("", 40));
      expect(menu.getPullCount()).toBe(10);
    });

    it("confirm pulls while browsing and then moves the reveal on", function () {
      expect(performWishAction(menu, { type: "confirm" })).toBe(true);
      expect(menu.isRevealing()).toBe(true);
      expect(stars).toBe(1840);
      performWishAction(menu, { type: "confirm" });
      expect(menu.isSummary()).toBe(true);
      performWishAction(menu, { type: "confirm" });
      expect(menu.isBrowsing()).toBe(true);
    });

    it("skip jumps to the summary and does nothing while browsing", function () {
      performWishAction(menu, { type: "skip" });
      expect(menu.isBrowsing()).toBe(true);
      menu.switchPull(1);
      menu.pull();
      performWishAction(menu, { type: "skip" });
      expect(menu.isSummary()).toBe(true);
    });

    it("close leaves the screen from the browse view", function () {
      performWishAction(menu, { type: "close" });
      expect(menu.isActive()).toBe(false);
    });
  });
});
