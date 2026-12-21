// The Wish screen and the World Map screen as models: the rows, what they do and the text around
// them. No p5 drawing calls, so Jasmine can test them (the drawing is view/wish-view.js). Load after
// menu.js, gacha.js and exploration.js.

const WISH_ANIM_FRAMES = 60; // the pull animation, counted in frames of the draw loop, never in time
const WISH_HISTORY_SHOWN = 12;

// A short line for a result: "Emberbrand (new)", "Pyra - constellation 2", "Frostfang - 80 shards back".
function describeWishResult(result) {
  if (result.refund) {
    return result.name + " (duplicate: " + result.refund + " shards back)";
  }
  if (result.kind === "character") {
    return result.dup ? result.name + " (constellation " + result.constellation + ")"
      : result.name + " (new character)";
  }
  return result.name;
}

class WishScreen {
  // run holds the gacha state; rng is a function giving 0 <= n < 1 (createRng); close leaves.
  constructor(run, rng, close) {
    this.run = run;
    this.rng = rng;
    this.close = close;
    this.view = "main"; // "main", "rates" or "history"
    this.results = []; // the last pull, shown after the animation
    this.animFrame = WISH_ANIM_FRAMES; // WISH_ANIM_FRAMES means no animation is running
    this.message = "";
    this.menus = {};
    this.menus.main = this.buildMain();
    this.menus.rates = this.buildBack();
    this.menus.history = this.buildBack();
  }

  get state() {
    return this.run.gacha;
  }

  get menu() {
    return this.menus[this.view];
  }

  get animating() {
    return this.animFrame < WISH_ANIM_FRAMES;
  }

  // One frame of the animation. Returns true while it is still going.
  tick() {
    if (this.animating) {
      this.animFrame++;
    }
    return this.animating;
  }

  skipAnimation() {
    this.animFrame = WISH_ANIM_FRAMES;
  }

  buildMain() {
    const self = this;
    return new Menu([
      { get label() { return "Wish x1  (" + WISH_COST + " Star Shards)"; },
        get disabled() { return self.state.shards < WISH_COST; },
        action: () => this.pull(1) },
      { get label() { return "Wish x10  (" + WISH_COST * 10 + " Star Shards)"; },
        get disabled() { return self.state.shards < WISH_COST * 10; },
        action: () => this.pull(10) },
      { label: "Drop rates", action: () => this.show("rates") },
      { label: "Wish history", action: () => this.show("history") },
      { label: "Back", action: () => this.close() }
    ], () => this.close());
  }

  buildBack() {
    return new Menu([{ label: "Back", action: () => this.show("main") }], () => this.show("main"));
  }

  show(view) {
    this.view = view;
    this.menu.selected = 0;
  }

  // Makes the wishes and hands the prizes to the run. Returns the results, or null when there are
  // not enough Star Shards.
  pull(count) {
    const owns = (id) => wishOwnsCharacter(this.run, id);
    const banner = WISH_BANNERS[0];
    const results = count === 10 ? wishTenPull(this.rng, this.state, banner, owns)
      : [wishPull(this.rng, this.state, banner, owns)];
    if (results === null || results[0] === null) {
      this.message = "Not enough Star Shards.";
      return null;
    }
    for (const result of results) {
      deliverWish(this.run, result);
    }
    this.run.autosavePending = true;
    this.results = results;
    this.animFrame = 0;
    this.message = "";
    return results;
  }

  // The best tier among the last results (3 when there are none).
  bestStars() {
    return this.results.reduce((best, r) => Math.max(best, r.stars), 3);
  }

  // The status lines: Star Shards and the pity counters.
  infoLines() {
    const s = this.state;
    return [
      "Star Shards: " + s.shards,
      "Wishes since your last Legendary: " + s.pity + " / " + WISH_PITY_HARD
        + "  (guaranteed within " + winsToGuarantee(s) + ")",
      "Rare or better guaranteed every " + WISH_FOUR_STAR_PITY + " wishes (" + s.pity4 + " so far)"
    ];
  }

  // The lines of the rates screen: openly, every chance and every pity rule.
  rateLines() {
    const lines = getWishRateLines().map((l) => l.label + " (" + l.stars + " star): " + l.percent);
    lines.push("Legendary chance rises from wish " + WISH_PITY_SOFT + " and is certain on wish "
      + WISH_PITY_HARD + ".");
    lines.push("A Legendary is one of: "
      + WISH_BANNERS[0].fiveStar.map((e) => e.name).join(", ") + " (equal chances).");
    lines.push("Rare: " + WISH_BANNERS[0].fourStar + ".  Common: " + WISH_BANNERS[0].threeStar + ".");
    lines.push("A duplicate character adds a constellation (up to " + WISH_MAX_CONSTELLATION
      + "), then gives " + WISH_DUPLICATE_REFUND + " shards back. A duplicate weapon gives "
      + WISH_DUPLICATE_REFUND + " shards back.");
    lines.push("Star Shards are earned in the game only. They cannot be bought.");
    return lines;
  }

  // The newest wishes first, WISH_HISTORY_SHOWN of them.
  historyLines() {
    const log = this.state.log.slice().reverse().slice(0, WISH_HISTORY_SHOWN);
    if (log.length === 0) {
      return ["No wishes yet."];
    }
    return log.map((e) => "#" + e.n + "  " + e.stars + "*  " + e.name + (e.dup ? " (duplicate)" : ""));
  }

  // The lines for the animation's results, one per wish.
  resultLines() {
    return this.results.map(describeWishResult);
  }
}

// Fraction (0 to 1) of an overworld's fog chunks seen.
function exploredFraction(state, region) {
  const t = OVERWORLD_TEMPLATES[region];
  const total = fogColumns(t.rows[0].length) * Math.ceil(t.rows.length / FOG_CHUNK);
  return (state.revealed[region] || []).length / total;
}

// What the map screen draws for one region: its size, which fog chunks are seen, the landmarks that
// are known (shrines and towers once their chunk is seen, chests only once opened) and the player.
function getWorldMapView(run, region) {
  const template = OVERWORLD_TEMPLATES[region];
  const cols = template.rows[0].length;
  const rows = template.rows.length;
  const state = run.exploration;
  const landmarks = getLandmarks(region)
    .filter((l) => state.found.includes(l.id)
      || (l.kind !== "chest" && isRevealed(state, region, l.col, l.row, cols)))
    .map((l) => ({
      id: l.id, kind: l.kind, name: l.name, col: l.col, row: l.row, found: state.found.includes(l.id)
    }));
  let player = null;
  if (run.stage === region && run.inOverworld()) {
    const c = run.player.getCenter();
    player = { col: Math.floor((c.x - run.overworld.x) / TILE_SIZE), row: Math.floor((c.y - run.overworld.y) / TILE_SIZE) };
  }
  return {
    region, cols, rows, chunk: FOG_CHUNK, revealed: state.revealed[region].slice(), landmarks, player,
    percent: Math.round(exploredFraction(state, region) * 100),
    found: getLandmarks(region).filter((l) => state.found.includes(l.id)).length,
    total: getLandmarks(region).length
  };
}

class WorldMapScreen {
  // run is the Run; close(travelled) leaves the screen.
  constructor(run, close) {
    this.run = run;
    this.close = close;
    this.region = run.stage; // the overworld being looked at
    this.message = "";
    this.menu = this.buildMenu();
  }

  // The unlocked regions, in order.
  get regions() {
    return this.run.overworlds.map((o, i) => i).filter((i) => this.run.unlockedRegions.includes(i));
  }

  get view() {
    return getWorldMapView(this.run, this.region);
  }

  get regionName() {
    return this.run.overworlds[this.region].getDisplayName();
  }

  // Looks at the next (1) or previous (-1) unlocked region.
  stepRegion(step) {
    const list = this.regions;
    const at = list.indexOf(this.region);
    this.region = list[(at + step + list.length) % list.length];
    this.menu = this.buildMenu();
  }

  buildMenu() {
    const targets = getFastTravelTargets(this.run).filter((t) => t.region === this.region);
    const canTravel = this.run.inOverworld() && !this.run.player.isDead();
    const rows = [{
      get label() { return "Region: " + this.screen.regionName; },
      screen: this,
      action: () => this.stepRegion(1),
      adjust: (step) => this.stepRegion(step)
    }];
    for (const target of targets) {
      rows.push({
        label: "Fast travel: " + target.name,
        disabled: !canTravel,
        action: () => {
          if (this.run.fastTravelTo(target.id)) {
            this.close(true);
          } else {
            this.message = "Cannot travel from here.";
          }
        }
      });
    }
    rows.push({ label: "Back", action: () => this.close(false) });
    return new Menu(rows, () => this.close(false));
  }
}
