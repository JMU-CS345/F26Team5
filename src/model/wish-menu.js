// The state of the wish screen: whether it is open, which banner tab is showing, whether the next
// pull is a single or a ten-pull, and the reveal of what the last pull gave. No p5 drawing calls,
// so Jasmine can test it without a canvas.
// Load after wish.js (WishState, WISH_BANNERS, costFor). The sketch opens it from the pause menu or
// with the Wish key. The screen reaches the player's stars and bag only through a "wallet":
//   { getStars(): number, spendStars(n): boolean, giveItem(item): void }
// so it does not depend on how the economy stores them.

// How many wishes each pull choice makes, in the order Up and Down step through them.
const WISH_PULL_CHOICES = Object.freeze([1, 10]);

// The pity the banners count up to for a 5 star, and for a 4 star. Used only when the state cannot
// say how many pulls are left itself (pullsUntilHardPity).
const WISH_HARD_PITY = 90;
const WISH_SOFT_PITY_4 = 10;

// The three parts of a wish: picking a banner and a pull (browse), flipping through the cards one
// at a time (reveal), and the whole haul laid out together (summary).
const WISH_PHASES = Object.freeze({ BROWSE: "browse", REVEAL: "reveal", SUMMARY: "summary" });

// A counter the state keeps once for the whole game or once for each banner (an object keyed by
// banner id), read for one banner.
function wishCounterFor(counter, bannerId) {
  if (counter !== null && typeof counter === "object") {
    return counter[bannerId] || 0;
  }
  return counter || 0;
}

class WishMenu {
  // wallet: see the top of the file. state: a WishState. options (all optional, for tests):
  // banners (default WISH_BANNERS), rng (a function giving 0 to 1, default Math.random), costFor
  // and canAfford (default the ones of wish.js).
  constructor(wallet, state, options = {}) {
    this.wallet = wallet;
    this.state = state;
    this.banners = options.banners || (typeof WISH_BANNERS !== "undefined" ? WISH_BANNERS : []);
    this.rng = options.rng || Math.random;
    this.costOf = options.costFor || ((count) => costFor(count));
    this.active = false;
    this.bannerIndex = 0;
    this.pullIndex = 0; // into WISH_PULL_CHOICES
    this.phase = WISH_PHASES.BROWSE;
    this.results = []; // what the last pull gave, in order
    this.revealed = 0; // how many of results have been flipped over
    this.message = "";
  }

  isActive() {
    return this.active;
  }

  // Opens the screen on the first banner and a single pull.
  open() {
    if (this.banners.length === 0) {
      return false;
    }
    this.active = true;
    this.bannerIndex = 0;
    this.pullIndex = 0;
    this._clearResults();
    this.message = "";
    return true;
  }

  close() {
    this.active = false;
    this._clearResults();
    this.message = "";
  }

  _clearResults() {
    this.phase = WISH_PHASES.BROWSE;
    this.results = [];
    this.revealed = 0;
  }

  isBrowsing() {
    return this.active && this.phase === WISH_PHASES.BROWSE;
  }

  isRevealing() {
    return this.active && this.phase === WISH_PHASES.REVEAL;
  }

  isSummary() {
    return this.active && this.phase === WISH_PHASES.SUMMARY;
  }

  getBanner() {
    return this.banners[this.bannerIndex] || null;
  }

  // The tabs along the top: [{ id, name, selected }].
  getBannerTabs() {
    return this.banners.map((banner, i) => ({
      id: banner.id, name: banner.name, selected: i === this.bannerIndex
    }));
  }

  // Shows the next (1) or previous (-1) banner, wrapping round. Only while browsing.
  switchBanner(step) {
    if (!this.isBrowsing()) {
      return false;
    }
    const count = this.banners.length;
    this.bannerIndex = (((this.bannerIndex + step) % count) + count) % count;
    this.message = "";
    return true;
  }

  // How many wishes the next pull makes: 1 or 10.
  getPullCount() {
    return WISH_PULL_CHOICES[this.pullIndex];
  }

  // Steps between a single pull and a ten-pull (Up and Down). Only while browsing.
  switchPull(step) {
    if (!this.isBrowsing()) {
      return false;
    }
    const count = WISH_PULL_CHOICES.length;
    this.pullIndex = (((this.pullIndex + step) % count) + count) % count;
    this.message = "";
    return true;
  }

  getStars() {
    return this.wallet.getStars();
  }

  // What the next pull costs.
  getCost() {
    return this.costOf(this.getPullCount());
  }

  canAffordPull() {
    return this.getStars() >= this.getCost();
  }

  // The pity facts the screen shows for the current banner:
  // { pity5, hardPity, text: "Pity 37/90", guaranteed, guaranteedText, pity4, pity4Text }.
  getPityInfo() {
    const banner = this.getBanner();
    const id = banner === null ? null : banner.id;
    const pity5 = wishCounterFor(this.state.pity5, id);
    let hardPity = WISH_HARD_PITY;
    if (typeof this.state.pullsUntilHardPity === "function" && id !== null) {
      hardPity = pity5 + this.state.pullsUntilHardPity(id);
    }
    const pity4 = wishCounterFor(this.state.pity4, id);
    const guaranteed = wishCounterFor(this.state.guaranteedFeatured, id) ? true : false;
    return {
      pity5,
      hardPity,
      text: "Pity " + pity5 + "/" + hardPity,
      guaranteed,
      guaranteedText: guaranteed ? "Guaranteed featured next 5\u2605" : "50/50 for the featured 5\u2605",
      pity4,
      pity4Text: "4\u2605 pity " + pity4 + "/" + WISH_SOFT_PITY_4
    };
  }

  // Makes the chosen pull. It costs stars, hands each reward to the wallet and starts the reveal.
  // Returns the results, or null (with a message) when it could not be made.
  pull() {
    if (!this.isBrowsing() || this.getBanner() === null) {
      return null;
    }
    const count = this.getPullCount();
    const cost = this.getCost();
    if (this.getStars() < cost || !this.wallet.spendStars(cost)) {
      this.message = "Not enough stars. " + count + " wish" + (count === 1 ? "" : "es")
        + " cost" + (count === 1 ? "s " : " ") + cost + ", you have " + this.getStars() + ".";
      return null;
    }
    const id = this.getBanner().id;
    const results = count === 1
      ? [this.state.wish(id, this.rng)]
      : this.state.wishTen(id, this.rng);
    for (const result of results) {
      this.wallet.giveItem(result.reward);
    }
    this.results = results;
    this.revealed = 0;
    this.phase = WISH_PHASES.REVEAL;
    this.message = "";
    return results;
  }

  // The card being flipped now, or null.
  getCurrentResult() {
    return this.isRevealing() ? this.results[this.revealed] || null : null;
  }

  // The cards flipped so far (all of them in the summary).
  getRevealedResults() {
    return this.isBrowsing() ? [] : this.results.slice(0, this.isSummary() ? this.results.length : this.revealed + 1);
  }

  // The best rarity in the last pull (3 when there was none), which colours the reveal.
  getBestRarity() {
    return this.results.reduce((best, r) => Math.max(best, r.rarity), 3);
  }

  // Moves the reveal on: to the next card, and after the last one to the summary. In the summary
  // it goes back to browsing. Returns false while browsing (nothing to move on).
  advance() {
    if (this.isRevealing()) {
      if (this.revealed + 1 >= this.results.length) {
        this.phase = WISH_PHASES.SUMMARY;
      } else {
        this.revealed++;
      }
      return true;
    }
    if (this.isSummary()) {
      this._clearResults();
      return true;
    }
    return false;
  }

  // Jumps from the middle of a reveal to the summary. Returns false outside a reveal.
  skip() {
    if (!this.isRevealing()) {
      return false;
    }
    this.phase = WISH_PHASES.SUMMARY;
    return true;
  }

  // What the Escape key does: skips a reveal, leaves a summary, and closes from the browse view.
  back() {
    if (this.isRevealing()) {
      return this.skip();
    }
    if (this.isSummary()) {
      return this.advance();
    }
    this.close();
    return true;
  }
}
