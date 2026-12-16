// Cloud saves: keeps the browser's progress and the signed-in player's one cloud document in step.
// No DOM, no timers and no Firebase here, so Jasmine can drive it with a fake adapter. Load after
// settings.js, profile.js and save-game.js.
//
// localStorage stays the working copy: the game reads and writes it as it always has, and this only
// copies it. The rule is that differing progress is never overwritten without the player choosing,
// unless nothing is lost: one side is untouched since the two were last in step.
//
// The adapter (controller/firebase-adapter.js) is:
//   read(uid)                     the cloud document, or null. Rejects when offline.
//   write(uid, doc, expectedRev)  writes only while the cloud's rev is still expectedRev (null for
//                                 no document), and resolves to whether it wrote
//   remove(uid)                   deletes the document
//   signOut()
// The document is { rev, save, profile, settings, updatedAt }. save, profile and settings are the
// same JSON text the browser keeps; save is null when there is no saved game.
//
// What the browser remembers (CLOUD_SYNC_KEY):
//   uid, rev, hash, settingsHash   the account it was last in step with, and what both held then
//   detached     that account has signed out since, so later changes may be someone else's
//   generation   counts the times cloud data replaced the browser's, so other tabs reload
//   seenHash, changedAt            when the browser's progress last changed, to show the player

const CLOUD_SYNC_KEY = "mageQuest.cloudSync";
const CLOUD_BACKUP_KEY = "mageQuest.cloudBackup"; // the progress cloud data last replaced
// in characters; firestore.rules has the same limits
const CLOUD_LIMITS = Object.freeze({ save: 100000, profile: 4000, settings: 4000 });
const CLOUD_QUIET_MS = 3000; // upload once changes have stopped this long
const CLOUD_MAX_WAIT_MS = 15000; // or after this long, if they keep coming
const CLOUD_RETRY_MS = 30000; // how long after failing to reach the cloud to try again

// JSON with every object's keys in order, so the same data always reads the same.
function canonicalText(value) {
  if (Array.isArray(value)) {
    return "[" + value.map(canonicalText).join(",") + "]";
  }
  if (value !== null && typeof value === "object") {
    return "{" + Object.keys(value).sort()
      .filter((key) => value[key] !== undefined)
      .map((key) => JSON.stringify(key) + ":" + canonicalText(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}

// A short fingerprint of a text (FNV-1a), with its length.
function hashText(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }
  return hash.toString(16) + ":" + text.length;
}

// A storage holding one value, so the game's own loaders can check a text from anywhere.
// Writes are dropped, so a loader that stores what it migrated still works.
function textStorage(text) {
  return { getItem: () => text, setItem: () => {}, removeItem: () => {} };
}

// The three texts the browser keeps, as { save, profile, settings }, each a string or null.
function readGameTexts(storage) {
  const read = (key) => {
    try {
      const text = storage.getItem(key);
      return typeof text === "string" ? text : null;
    } catch (error) {
      return null;
    }
  };
  return {
    save: read(SAVE_KEY),
    profile: read(PROFILE_STORAGE_KEY),
    settings: read(SETTINGS_KEY)
  };
}

// The profile a text holds, or null when it is not one this version can read.
function profileFromText(text) {
  if (text === null) {
    return new Profile();
  }
  try {
    const data = JSON.parse(text);
    if (!isPlainObject(data) || data.version > PROFILE_VERSION) {
      return null;
    }
    return Profile.fromJSON(data);
  } catch (error) {
    return null;
  }
}

// Checks three texts with the game's loaders and describes them. save, profile and settings come
// out cleaned (and migrated), ready to store. unreadable means a save or profile is there that
// this version cannot read, and it is then never uploaded or counted as nothing.
function inspectGame(texts) {
  const data = texts.save === null ? null : loadSave(textStorage(texts.save));
  const profile = profileFromText(texts.profile);
  const settings = loadSettings(textStorage(texts.settings));
  const unreadable = (texts.save !== null && data === null) || profile === null;
  const kept = profile === null ? new Profile().toJSON() : profile.toJSON();
  let progress = null;
  if (data !== null) {
    progress = { ...data };
    delete progress.updatedAt; // saying when is not progress
  }
  const level = Object.values(kept.statLevels).reduce((sum, n) => sum + n, 0);
  return {
    save: data === null ? null : JSON.stringify(data),
    profile: JSON.stringify(kept),
    settings: JSON.stringify(settings),
    unreadable,
    empty: !unreadable && data === null && kept.xp === 0 && level === 0 && kept.wins === 0,
    hash: unreadable ? "unreadable:" + hashText(String(texts.save) + texts.profile)
      : hashText(canonicalText({ save: progress, profile: kept })),
    settingsHash: hashText(canonicalText(settings)),
    // what the chooser shows
    hasSave: data !== null,
    savedAt: data !== null && data.updatedAt > 0 ? data.updatedAt : null, // 0 means not recorded
    bosses: data === null ? 0 : data.storyProgress.bossesBeaten.length,
    archmage: data !== null && data.storyProgress.mainRunCleared,
    gold: data === null ? 0 : data.gold,
    level,
    xp: kept.xp
  };
}

// A cloud document, checked like anything else from outside: null when there is none, and
// unreadable when it is not one this version wrote and can use.
function inspectCloudDoc(doc) {
  if (doc === null || doc === undefined) {
    return null;
  }
  const fits = (value, limit) => typeof value === "string" && value.length <= limit;
  const rev = Number.isSafeInteger(doc.rev) && doc.rev > 0 ? doc.rev : null;
  if (rev === null || !(doc.save === null || fits(doc.save, CLOUD_LIMITS.save))
      || !fits(doc.profile, CLOUD_LIMITS.profile) || !fits(doc.settings, CLOUD_LIMITS.settings)) {
    return { rev, unreadable: true, empty: false };
  }
  const game = inspectGame({ save: doc.save, profile: doc.profile, settings: doc.settings });
  game.rev = rev;
  if (game.savedAt === null && Number.isFinite(doc.updatedAt)) {
    game.savedAt = doc.updatedAt;
  }
  return game;
}

// What to do about the browser's game and the cloud's, given what the browser last agreed with an
// account (base, or null). Returns { action, reason }: action is "push" (upload the browser's),
// "pull" (take the cloud's), "synced" (the same already), "none" (nothing to do), "ask" (the player
// has to choose) or "blocked" (something here cannot be read).
function decideSync(local, cloud, base, uid) {
  const to = (action, reason = null) => ({ action, reason });
  const known = base !== null && base.uid === uid;
  const otherAccount = base !== null && Boolean(base.uid) && base.uid !== uid;
  if (cloud !== null && cloud.unreadable) {
    return to("blocked", "cloud-unreadable");
  }
  if (cloud === null) {
    if (local.unreadable) {
      return to("blocked", "local-unreadable");
    }
    if (local.empty) {
      return to("none");
    }
    if (known && base.rev !== null) {
      return to("ask", "deleted"); // it was there: deleting it is not undone without asking
    }
    return otherAccount ? to("ask", "other-account") : to("push");
  }
  if (local.hash === cloud.hash) {
    return to("synced");
  }
  if (local.empty && !known) {
    return to("pull");
  }
  if (!known) {
    if (otherAccount) {
      return to("ask", "other-account");
    }
    return cloud.empty && !local.unreadable ? to("push") : to("ask", "different");
  }
  if (local.unreadable) {
    return to("ask", "different");
  }
  const changedHere = local.hash !== base.hash;
  const changedThere = cloud.rev !== base.rev && cloud.hash !== base.hash;
  if (!changedHere) {
    if (!changedThere) {
      return to("push");
    }
    // a saved game is never dropped for an account without one unless the player says so
    return local.hasSave && !cloud.hasSave ? to("ask", "different") : to("pull");
  }
  if (changedThere) {
    return to("ask", "different");
  }
  return base.detached ? to("ask", "signed-out") : to("push");
}

// Which side's settings to keep when nobody was asked. Settings are not progress: whichever side
// changed them since the two were in step wins, and the browser in use wins a tie.
function pickSettings(local, cloud, base, uid, pulling) {
  const known = base !== null && base.uid === uid;
  if (!known) {
    return pulling ? "cloud" : "local";
  }
  const here = local.settingsHash !== base.settingsHash;
  return !here && cloud.settingsHash !== base.settingsHash ? "cloud" : "local";
}

class CloudSync {
  // storage is the browser's (localStorage). canApply() says whether cloud data may replace the
  // browser's now (not during a run), onApplied() reloads it into the game, and onUpdate() says
  // the status or question changed. now() is the clock in milliseconds.
  constructor({ storage, canApply = () => true, onApplied = () => {}, onUpdate = () => {},
    now = () => Date.now() }) {
    this.storage = storage;
    this.canApply = canApply;
    this.onApplied = onApplied;
    this.onUpdate = onUpdate;
    this.now = now;
    this.adapter = null;
    this.user = null; // { uid, name }, kept in memory only
    // guest, checking, synced, pending, offline, refused, waiting, asking, paused or blocked
    this.status = "guest";
    this.loaded = false; // the cloud's progress was taken since the last upload, to tell the player
    this.reason = null; // why it is asking or blocked
    this.question = null;
    this.generation = this.base().generation;
    this.queue = Promise.resolve();
    this.dirtySince = null;
    this.changedAt = null;
    this.lastHash = null;
    this.triedAt = 0;
    this.cache = null;
  }

  // What the browser remembers, always read fresh: other tabs write it too.
  base() {
    let data = null;
    try {
      data = JSON.parse(this.storage.getItem(CLOUD_SYNC_KEY));
    } catch (error) {
      data = null;
    }
    data = data !== null && typeof data === "object" ? data : {};
    data.generation = Number.isInteger(data.generation) ? data.generation : 0;
    return data;
  }

  writeBase(changes) {
    try {
      this.storage.setItem(CLOUD_SYNC_KEY, JSON.stringify({ ...this.base(), ...changes }));
    } catch (error) {
      // full or blocked: the next check compares the contents again
    }
  }

  // True when another tab has replaced the browser's data with the cloud's since this one started,
  // so whatever this tab holds in memory is out of date.
  isStale() {
    return this.base().generation !== this.generation;
  }

  local() {
    const texts = readGameTexts(this.storage);
    const c = this.cache;
    if (c === null || c.texts.save !== texts.save || c.texts.profile !== texts.profile
        || c.texts.settings !== texts.settings) {
      this.cache = { texts, game: inspectGame(texts) };
    }
    return this.cache.game;
  }

  // True when the browser holds something the signed-in account has not got.
  hasUnsaved() {
    if (this.user === null) {
      return false;
    }
    const base = this.base();
    const local = this.local();
    if (base.uid !== this.user.uid) {
      return !local.empty;
    }
    return local.hash !== base.hash || local.settingsHash !== base.settingsHash;
  }

  set(status, reason = null, question = null) {
    const changed = status !== this.status || reason !== this.reason || question !== this.question;
    this.status = status;
    this.reason = reason;
    this.question = question;
    if (changed) {
      this.onUpdate();
    }
  }

  // The account that is signed in now ({ uid, name }), or null. Returns the check it starts.
  setUser(user) {
    if (user === null) {
      if (this.base().uid) {
        this.writeBase({ detached: true });
      }
      this.user = null;
      this.loaded = false;
      this.dirtySince = null;
      this.set("guest");
      return Promise.resolve();
    }
    if (this.user !== null && this.user.uid === user.uid) {
      this.user = user;
      return Promise.resolve();
    }
    this.user = user;
    this.dismissed = null;
    this.dirtySince = null;
    this.set("checking");
    return this.sync();
  }

  // Runs one job at a time.
  run(job) {
    const next = this.queue.then(job);
    this.queue = next.catch(() => {});
    return next;
  }

  // Compares the two sides and does what can be done without asking. Never rejects.
  sync() {
    return this.run(() => this.check(null));
  }

  // The player's answer to the question: "browser" keeps the browser's progress, "cloud" takes the
  // cloud's (with no cloud document, it starts the account empty), "later" asks nothing more for
  // now and leaves both alone.
  answer(choice) {
    const asked = this.question;
    if (asked === null) {
      return Promise.resolve();
    }
    if (choice === "later") {
      this.dismissed = asked.key;
      this.set("paused");
      return Promise.resolve();
    }
    this.set("checking");
    return this.run(() => this.check({ choice, key: asked.key }));
  }

  // Brings the question back after "later".
  askAgain() {
    this.dismissed = null;
    return this.sync();
  }

  async check(answered) {
    const user = this.user;
    if (user === null || this.adapter === null || this.isStale()) {
      return;
    }
    this.triedAt = this.now();
    try {
      const doc = await this.adapter.read(user.uid);
      if (this.user !== user || this.isStale()) {
        return; // signed out or switched while waiting
      }
      const cloud = inspectCloudDoc(doc);
      const local = this.local();
      const stored = this.base();
      const base = stored.uid ? stored : null;
      let { action, reason } = decideSync(local, cloud, base, user.uid);
      const key = user.uid + "|" + local.hash + "|" + (cloud === null ? "none" : cloud.rev);
      let settingsFrom = cloud === null ? "local"
        : pickSettings(local, cloud, base, user.uid, action === "pull");

      // an answer counts only for the two things the player was shown
      if (action === "ask" && answered !== null && answered.key === key) {
        if (answered.choice === "browser" && !local.unreadable) {
          action = "push";
          settingsFrom = "local";
        } else if (answered.choice === "cloud") {
          action = "pull";
          settingsFrom = "cloud";
        }
      }

      if (action === "blocked") {
        this.set("blocked", reason);
      } else if (action === "ask") {
        if (this.dismissed === key) {
          this.set("paused");
        } else if (!this.canApply()) {
          this.set("waiting", reason);
        } else if (this.question === null || this.question.key !== key) {
          this.set("asking", reason,
            { key, reason, local: this.describe(local), cloud: this.describe(cloud) });
        }
      } else if (action === "pull") {
        this.pull(user, cloud, local, settingsFrom);
      } else if (action === "push" || (cloud !== null && settingsFrom === "local"
          && cloud.settingsHash !== local.settingsHash)) {
        await this.push(user, cloud, local, settingsFrom);
      } else if (cloud !== null) {
        if (cloud.settingsHash !== local.settingsHash) {
          if (!this.canApply()) {
            this.set("waiting");
            return;
          }
          this.replaceLocal({ settings: cloud.settings });
        }
        this.agree(user, cloud.rev, this.local());
      } else {
        this.agree(user, null, local); // nothing on either side yet
      }
    } catch (error) {
      if (this.user === user) {
        const refused = error !== null && typeof error === "object"
          && error.code === "permission-denied";
        this.set(refused ? "refused" : "offline");
      }
    }
  }

  // What the chooser shows about one side.
  describe(game) {
    if (game === null) {
      return null;
    }
    const { hasSave, unreadable, empty, savedAt, bosses, archmage, gold, level, xp } = game;
    const when = savedAt !== null || game.rev !== undefined ? savedAt
      : this.base().changedAt ?? null;
    return { hasSave, unreadable, empty, savedAt: when, bosses, archmage, gold, level, xp };
  }

  // Records that the browser and this revision of the cloud hold the same thing.
  agree(user, rev, local) {
    this.writeBase({ uid: user.uid, rev, hash: local.hash, settingsHash: local.settingsHash,
      detached: false });
    this.dirtySince = null;
    this.set("synced");
  }

  async push(user, cloud, local, settingsFrom) {
    const settings = settingsFrom === "cloud" ? cloud.settings : local.settings;
    if ((local.save !== null && local.save.length > CLOUD_LIMITS.save)
        || local.profile.length > CLOUD_LIMITS.profile) {
      this.set("blocked", "too-large");
      return;
    }
    // a new document starts at the time, so a deleted one's numbers never come round again
    const rev = cloud === null ? this.now() : cloud.rev + 1;
    const wrote = await this.adapter.write(user.uid,
      { rev, save: local.save, profile: local.profile, settings },
      cloud === null ? null : cloud.rev);
    if (this.user !== user || this.isStale()) {
      return;
    }
    if (wrote) {
      this.loaded = false;
    }
    if (!wrote) {
      // someone else wrote in between: look again, soon
      this.dirtySince = this.now();
      this.set("pending");
      return;
    }
    if (settings !== local.settings && this.canApply()) {
      this.replaceLocal({ settings });
    }
    const settingsHash = hashText(canonicalText(JSON.parse(settings)));
    this.agree(user, rev, { hash: local.hash, settingsHash });
  }

  pull(user, cloud, local, settingsFrom) {
    if (!this.canApply()) {
      this.set("waiting", "newer");
      return;
    }
    if (!local.empty) {
      this.backUp();
    }
    const settings = settingsFrom === "cloud" && cloud !== null ? cloud.settings : local.settings;
    const next = cloud === null
      ? { save: null, profile: JSON.stringify(new Profile().toJSON()) }
      : { save: cloud.save, profile: cloud.profile, settings };
    if (!this.replaceLocal(next)) {
      this.set("blocked", "storage-full");
      return;
    }
    this.loaded = cloud !== null;
    this.agree(user, cloud === null ? null : cloud.rev, this.local());
  }

  // Keeps what is about to be replaced, in case it was wanted after all.
  backUp() {
    try {
      const { save, profile } = readGameTexts(this.storage);
      this.storage.setItem(CLOUD_BACKUP_KEY, JSON.stringify({ at: this.now(), save, profile }));
    } catch (error) {
      // no room for a copy: the player still chose, or nothing had changed here
    }
  }

  // Writes texts over the browser's (null removes one, a missing key leaves it), all or nothing,
  // and tells the game and the other tabs. Returns false when storage refused.
  replaceLocal(texts) {
    const before = readGameTexts(this.storage);
    const keys = { save: SAVE_KEY, profile: PROFILE_STORAGE_KEY, settings: SETTINGS_KEY };
    const write = (name, text) => {
      if (text === null) {
        this.storage.removeItem(keys[name]);
      } else {
        this.storage.setItem(keys[name], text);
      }
    };
    try {
      for (const name of Object.keys(texts)) {
        write(name, texts[name]);
      }
    } catch (error) {
      for (const name of Object.keys(texts)) {
        try {
          write(name, before[name]);
        } catch (again) {
          // storage that refuses both ways
        }
      }
      return false;
    }
    // other tabs reload only over progress, not over a setting
    const progress = ["save", "profile"]
      .some((name) => name in texts && texts[name] !== before[name]);
    if (progress) {
      this.generation++;
      this.writeBase({ generation: this.generation });
      this.lastHash = null;
      this.writeBase({ seenHash: this.local().hash, changedAt: null });
    }
    this.onApplied();
    this.onUpdate();
    return true;
  }

  // Notes when the browser's progress last changed, for the chooser.
  noteChanges() {
    const hash = this.local().hash;
    if (hash === this.lastHash) {
      return;
    }
    this.lastHash = hash;
    this.changedAt = this.now();
    const seen = this.base().seenHash;
    if (seen !== hash) {
      this.writeBase(seen === undefined ? { seenHash: hash }
        : { seenHash: hash, changedAt: this.now() });
    }
  }

  // Call about once a second: uploads changes once they settle, and tries again after trouble.
  tick() {
    if (this.isStale()) {
      return Promise.resolve();
    }
    this.noteChanges();
    if (this.user === null || this.adapter === null) {
      return Promise.resolve();
    }
    const now = this.now();
    if (["offline", "refused", "blocked"].includes(this.status)) {
      return now - this.triedAt >= CLOUD_RETRY_MS ? this.sync() : Promise.resolve();
    }
    if (this.status === "waiting") {
      return this.canApply() ? this.sync() : Promise.resolve();
    }
    if (this.status !== "synced" && this.status !== "pending") {
      return Promise.resolve();
    }
    if (!this.hasUnsaved()) {
      this.dirtySince = null;
      return Promise.resolve();
    }
    if (this.dirtySince === null) {
      this.dirtySince = now;
      this.set("pending");
    }
    const settled = now - this.changedAt >= CLOUD_QUIET_MS;
    if ((settled || now - this.dirtySince >= CLOUD_MAX_WAIT_MS)
        && now - this.triedAt >= CLOUD_QUIET_MS) {
      return this.sync();
    }
    return Promise.resolve();
  }

  // Signs out, keeping the browser's progress for guest play. Resolves to false, still signed in,
  // when something has not reached the cloud and force is not set.
  async signOut(force = false) {
    if (!force) {
      if (this.status !== "paused") {
        await this.sync();
      }
      if (this.hasUnsaved()) {
        return false;
      }
    }
    await this.adapter.signOut();
    await this.setUser(null);
    return true;
  }

  // Deletes the cloud document and signs out, so nothing uploads it again. The browser keeps its
  // progress. Resolves to false when the cloud could not be reached.
  deleteCloudData() {
    return this.run(async () => {
      const user = this.user;
      if (user === null) {
        return false;
      }
      try {
        await this.adapter.remove(user.uid);
      } catch (error) {
        return false;
      }
      await this.adapter.signOut();
      await this.setUser(null);
      return true;
    });
  }

  // A line for the player about where their progress is.
  statusText() {
    if (this.user === null) {
      return "Playing as guest: progress stays in this browser.";
    }
    const texts = {
      checking: "checking the cloud...",
      synced: "saved to the cloud.",
      pending: "saving to the cloud...",
      offline: "offline, saved in this browser. It will upload later.",
      refused: "the cloud refused the request (are the Firestore rules published?).",
      waiting: "the cloud differs. Quit to the title screen to sort it out.",
      asking: "choose which progress to keep.",
      paused: "not syncing until you choose which progress to keep.",
      blocked: {
        "cloud-unreadable": "this version cannot read the cloud save. Reload for the newest game.",
        "local-unreadable": "this browser's save cannot be read, so it is not uploaded.",
        "too-large": "this save is too large to upload.",
        "storage-full": "this browser's storage is full."
      }[this.reason]
    };
    const loaded = this.status === "synced" && this.loaded;
    return "Signed in as " + this.user.name + ": "
      + (loaded ? "loaded your progress from the cloud." : texts[this.status]);
  }
}
