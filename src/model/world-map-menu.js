// The World Map screen as a model: the region being looked at, the fast travel rows and what the
// map draws. No p5 drawing calls, so Jasmine can test it (the drawing is view/world-map-view.js).
// Load after menu.js and exploration.js.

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
