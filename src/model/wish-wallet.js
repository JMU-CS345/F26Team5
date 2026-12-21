// Starlight: the currency wishes cost (WISH_COST per pull, see wish.js). Enemies, chests, bosses
// and story moments pay it out; the wishing screen spends it. Model code: no p5 drawing calls.
// Load after money.js (enemyPower). Run holds one WishWallet (run.wishWallet) and the save keeps it
// (see "wish" in save-game.js).

// Every number that decides how fast Starlight comes in. WISH_COST is 160, so with about six
// kills a room these pay roughly one wish for every two rooms, a chest is half a wish, and a
// first boss kill is ten wishes.
const STARLIGHT_PER_POWER = 1.5; // a kill pays the enemy's power (money.js enemyPower) times this
const STARLIGHT_PER_KILL_MIN = 4; // and never less than this
const STARLIGHT_PER_KILL_MAX = 60; // nor more than this, so a huge boss body is not a jackpot
const STARLIGHT_PER_CHEST = 80;
const STARLIGHT_PER_BOSS = 1600; // the first kill of each kind of boss only
const STARLIGHT_PER_CUTSCENE = 80; // the first time a story cutscene is seen
const STARLIGHT_MAX = 999999; // the most a wallet holds, so the HUD and the save stay sane

class WishWallet {
  constructor(balance = 0) {
    this.balance = WishWallet.clean(balance);
    // Keys of the one-time bonuses already paid ("boss:DemonKnight", "cutscene:intro"), so a
    // boss fought again or a cutscene replayed pays nothing. Saved with the balance.
    this.claimed = [];
  }

  // A whole number from 0 to STARLIGHT_MAX; anything else (NaN, negative, text) is 0.
  static clean(n) {
    return Number.isFinite(n) ? Math.min(STARLIGHT_MAX, Math.max(0, Math.floor(n))) : 0;
  }

  // Adds n (a whole number of 1 or more; anything else adds nothing). Returns what was added.
  add(n) {
    const amount = WishWallet.clean(n);
    const before = this.balance;
    this.balance = Math.min(STARLIGHT_MAX, this.balance + amount);
    return this.balance - before;
  }

  // Takes n out when there is enough and returns true; otherwise changes nothing and returns false.
  spend(n) {
    if (!Number.isInteger(n) || n < 0 || n > this.balance) {
      return false;
    }
    this.balance -= n;
    return true;
  }

  // Pays amount once for key: false (and nothing paid) if key was already claimed.
  addOnce(key, amount) {
    if (this.claimed.includes(key)) {
      return false;
    }
    this.claimed.push(key);
    this.add(amount);
    return true;
  }

  toSave() {
    return { starlight: this.balance, claimed: this.claimed.slice() };
  }

  // A wallet from a saved object. Never throws: bad fields give an empty wallet or list.
  static fromSave(data) {
    const wallet = new WishWallet(data !== null && typeof data === "object" ? data.starlight : 0);
    if (data !== null && typeof data === "object" && Array.isArray(data.claimed)) {
      wallet.claimed = data.claimed.filter((k) => typeof k === "string" && k.length <= 80).slice(0, 500);
    }
    return wallet;
  }
}

// What one dead enemy pays, from its power (not summoned or self-destructed: the caller skips those).
function starlightForEnemy(enemy) {
  const raw = Math.round(enemyPower(enemy.type, enemy.maxHealth) * STARLIGHT_PER_POWER);
  return Math.min(STARLIGHT_PER_KILL_MAX, Math.max(STARLIGHT_PER_KILL_MIN, raw));
}

// The hooks Run calls. Each returns the Starlight paid (0 when nothing was).
function awardStarlightForKill(run, enemy) {
  const paid = run.wishWallet.add(starlightForEnemy(enemy));
  if (enemy.type.boss) {
    return paid + awardStarlightForBoss(run, enemy);
  }
  return paid;
}

function awardStarlightForBoss(run, enemy) {
  const key = "boss:" + (enemy.typeName || enemy.type.name || "boss");
  return run.wishWallet.addOnce(key, STARLIGHT_PER_BOSS) ? STARLIGHT_PER_BOSS : 0;
}

function awardStarlightForChest(run) {
  return run.wishWallet.add(STARLIGHT_PER_CHEST);
}

function awardStarlightForCutscene(run, id) {
  return run.wishWallet.addOnce("cutscene:" + id, STARLIGHT_PER_CUTSCENE) ? STARLIGHT_PER_CUTSCENE : 0;
}
