// The wishing (gacha) model, in the style of Genshin Impact: spend currency to pull a random reward,
// with "pity" so a long dry spell always ends. Model code: no p5 drawing calls, no saving, no menus.
// Everything is decided by the rng function passed in, so the same seed gives the same wishes.
// Load after items.js, item-catalog.js, weapon-gen.js and legendaries.js.
//
// Rarities (stars) map onto what the game already has:
//   5 stars: a handmade legendary weapon (LEGENDARIES, built by createLegendary).
//   4 stars: an epic generated weapon (makeGeneratedWeapon with the "epic" rarity, seeded by the rng).
//   3 stars: a potion from the item catalog (WISH_FILLER).
//
// The rules (the pity counters are shared by every banner, as in Genshin's character banners):
//   * A pull is a 5 star with WISH_RATES.five, until pity5 reaches SOFT_PITY_START_5 - 1. From the
//     74th pull since the last 5 star, the chance climbs by SOFT_PITY_STEP each pull, and the
//     HARD_PITY_5 th pull is a sure 5 star.
//   * Otherwise a pull is a 4 star with WISH_RATES.four, and the HARD_PITY_4 th pull since the last
//     4 star (or better) is a sure 4 star. A 5 star pull also counts toward that counter.
//   * On a banner with a featured 5 star, the first 5 star is the featured one only
//     FEATURED_CHANCE of the time. Losing that 50/50 makes the next 5 star on that banner the
//     featured one for sure. The standard banner has no 50/50.
//   * Ten pulls in a row always hold a 4 star or better. The 4 star hard pity already forces this
//     (pity4 never reaches 10 between pulls), so wishTen needs no extra rule, and the specs check it.

const WISH_COST = 160; // currency per pull
const WISH_RATES = Object.freeze({ five: 0.006, four: 0.051 }); // base chances; the rest is 3 stars
const HARD_PITY_5 = 90; // the 90th pull without a 5 star is one
const SOFT_PITY_START_5 = 74; // pulls from this one on get a growing chance
const SOFT_PITY_STEP = 0.06; // added per pull past the 73rd, so the 90th would be over 1 anyway
const HARD_PITY_4 = 10; // the 10th pull without a 4 star (or better) is one
const FEATURED_CHANCE = 0.5; // the 50/50
const WISH_TEN = 10; // pulls in a ten-pull
const WISH_HISTORY_CAP = 100; // wishes kept in the history
const RATE_UP_4_CHANCE = 0.5; // a 4 star on a rate-up banner comes from its rate-up bases this often

// The 3 star rewards: names in ITEM_CATALOG.
const WISH_FILLER = Object.freeze(["HealthPotion", "NormalPotion"]);

// Banners. featured5 is a legendary id (or null for no 50/50); rateUp4 lists WEAPON_BASES ids that
// show up more among the 4 stars.
const WISH_BANNERS = Object.freeze([
  Object.freeze({ id: "ember-rising", name: "Ember Rising", featured5: "emberbrand",
    rateUp4: Object.freeze(["sword", "staff"]) }),
  Object.freeze({ id: "frost-ascendant", name: "Frost Ascendant", featured5: "frostfang",
    rateUp4: Object.freeze(["dagger", "orb"]) }),
  Object.freeze({ id: "standard", name: "Wanderlust", featured5: null,
    rateUp4: Object.freeze([]) })
]);

// The banner with this id. Throws for an unknown one.
function getWishBanner(bannerId) {
  const banner = WISH_BANNERS.find((b) => b.id === bannerId);
  if (banner === undefined) {
    throw new RangeError("unknown wish banner: " + bannerId);
  }
  return banner;
}

// What a wish costs: whole pulls only.
function costFor(count) {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError("count must be a whole number of pulls, 0 or more");
  }
  return count * WISH_COST;
}

// True when this much currency pays for count pulls.
function canAfford(currency, count) {
  return typeof currency === "number" && currency >= costFor(count);
}

// The chance that the next pull is a 5 star when pity5 pulls in a row have missed.
function fiveStarChance(pity5) {
  const pull = pity5 + 1; // the pull about to happen
  if (pull >= HARD_PITY_5) {
    return 1;
  }
  if (pull < SOFT_PITY_START_5) {
    return WISH_RATES.five;
  }
  return Math.min(1, WISH_RATES.five + SOFT_PITY_STEP * (pull - (SOFT_PITY_START_5 - 1)));
}

function wholeCount(value, max) {
  return Number.isInteger(value) && value >= 0 && value <= max ? value : 0;
}

class WishState {
  constructor() {
    this.pity5 = 0; // pulls since the last 5 star
    this.pity4 = 0; // pulls since the last 4 star or better
    this.guaranteedFeatured = {}; // bannerId -> true when its next 5 star is the featured one
    this.totalWishes = 0;
    this.history = []; // the last WISH_HISTORY_CAP of { rarity, rewardId, bannerId, pull }
  }

  // Pulls left before the next 5 star is certain.
  pullsUntilHardPity(bannerId) {
    getWishBanner(bannerId);
    return HARD_PITY_5 - this.pity5;
  }

  // One pull on a banner. Returns { rarity (3, 4 or 5), reward (a new item), rewardId, featured,
  // wasGuaranteed, pityAtPull }. pityAtPull counts the pulls since the last 5 star, this one included.
  wish(bannerId, rng) {
    const banner = getWishBanner(bannerId);
    const pityAtPull = this.pity5 + 1;
    const p5 = fiveStarChance(this.pity5);
    const roll = rng();
    let rarity = 3;
    if (roll < p5) {
      rarity = 5;
    } else if (this.pity4 + 1 >= HARD_PITY_4 || roll < p5 + WISH_RATES.four) {
      rarity = 4;
    }
    let result;
    if (rarity === 5) {
      result = this.rollFive(banner, rng);
    } else if (rarity === 4) {
      result = this.rollFour(banner, rng);
    } else {
      const name = pick(WISH_FILLER, rng);
      result = { reward: createCatalogItem(name), rewardId: name, featured: false, wasGuaranteed: false };
    }
    // Counters: a 5 star resets pity5 and (like Genshin) still counts toward pity4.
    this.totalWishes++;
    this.pity5 = rarity === 5 ? 0 : this.pity5 + 1;
    this.pity4 = rarity >= 4 && rarity !== 5 ? 0 : this.pity4 + 1;
    this.history.push({ rarity, rewardId: result.rewardId, bannerId, pull: this.totalWishes });
    if (this.history.length > WISH_HISTORY_CAP) {
      this.history.splice(0, this.history.length - WISH_HISTORY_CAP);
    }
    return { rarity, pityAtPull, ...result };
  }

  // The 5 star part of a pull: the 50/50 and the guarantee after losing it.
  rollFive(banner, rng) {
    let featured = false;
    let wasGuaranteed = false;
    if (banner.featured5 !== null) {
      wasGuaranteed = this.guaranteedFeatured[banner.id] === true;
      featured = wasGuaranteed || rng() < FEATURED_CHANCE;
      if (featured) {
        delete this.guaranteedFeatured[banner.id];
      } else {
        this.guaranteedFeatured[banner.id] = true;
      }
    }
    let id = banner.featured5;
    if (!featured) {
      // Anything but the featured one (the standard banner has none, so anything).
      const pool = LEGENDARIES.filter((l) => l.id !== banner.featured5);
      id = pick(pool, rng).id;
    }
    return { reward: createLegendary(id), rewardId: id, featured, wasGuaranteed };
  }

  // The 4 star part of a pull: an epic weapon, leaning toward the banner's rate-up bases.
  rollFour(banner, rng) {
    let bases = WEAPON_BASES;
    let featured = false;
    if (banner.rateUp4.length > 0 && rng() < RATE_UP_4_CHANCE) {
      bases = WEAPON_BASES.filter((b) => banner.rateUp4.includes(b.id));
      featured = true;
    }
    const base = pick(bases, rng);
    const epic = RARITIES.find((r) => r.id === "epic");
    return { reward: makeGeneratedWeapon(rng, base, epic), rewardId: "epic-" + base.id,
      featured, wasGuaranteed: false };
  }

  // Ten pulls in a row: an array of ten wish results. Pity carries from pull to pull.
  wishTen(bannerId, rng) {
    getWishBanner(bannerId);
    const results = [];
    for (let i = 0; i < WISH_TEN; i++) {
      results.push(this.wish(bannerId, rng));
    }
    return results;
  }

  // A plain JSON object for saving (the caller does the actual saving).
  toSave() {
    return {
      pity5: this.pity5,
      pity4: this.pity4,
      guaranteedFeatured: { ...this.guaranteedFeatured },
      totalWishes: this.totalWishes,
      history: this.history.map((h) => ({ ...h }))
    };
  }

  // The state saved by toSave. Missing or garbage fields fall back to a fresh value.
  static fromSave(data) {
    const state = new WishState();
    if (data === null || typeof data !== "object" || Array.isArray(data)) {
      return state;
    }
    state.pity5 = wholeCount(data.pity5, HARD_PITY_5 - 1);
    state.pity4 = wholeCount(data.pity4, HARD_PITY_4 - 1);
    state.totalWishes = wholeCount(data.totalWishes, Number.MAX_SAFE_INTEGER);
    if (data.guaranteedFeatured !== null && typeof data.guaranteedFeatured === "object") {
      for (const banner of WISH_BANNERS) {
        if (banner.featured5 !== null && data.guaranteedFeatured[banner.id] === true) {
          state.guaranteedFeatured[banner.id] = true;
        }
      }
    }
    if (Array.isArray(data.history)) {
      for (const h of data.history) {
        if (h !== null && typeof h === "object" && [3, 4, 5].includes(h.rarity)
          && typeof h.rewardId === "string" && typeof h.bannerId === "string"
          && Number.isInteger(h.pull)) {
          state.history.push({ rarity: h.rarity, rewardId: h.rewardId, bannerId: h.bannerId, pull: h.pull });
        }
      }
      state.history = state.history.slice(-WISH_HISTORY_CAP);
    }
    return state;
  }
}
