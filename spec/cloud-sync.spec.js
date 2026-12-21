// Cloud saves, with a fake adapter: nothing here touches Firebase or the network.

// A cloud holding one document for each account, that can be switched off.
function fakeCloud() {
  const cloud = {
    docs: {},
    offline: false,
    signedOut: 0,
    writes: 0,
    check() {
      if (cloud.offline) {
        throw Object.assign(new Error("offline"), { code: "unavailable" });
      }
    },
    async read(uid) {
      cloud.check();
      return cloud.docs[uid] ? { ...cloud.docs[uid] } : null;
    },
    async write(uid, doc, expectedRev) {
      cloud.check();
      if ((cloud.docs[uid] ? cloud.docs[uid].rev : null) !== expectedRev) {
        return false;
      }
      cloud.writes++;
      cloud.docs[uid] = { ...doc, updatedAt: 5000 };
      return true;
    },
    async remove(uid) {
      cloud.check();
      delete cloud.docs[uid];
    },
    async signOut() {
      cloud.signedOut++;
    }
  };
  return cloud;
}

function browserStorage(initial = {}) {
  const storage = fakeStorage(initial);
  storage.removeItem = (key) => {
    delete storage.data[key];
  };
  return storage;
}

describe("Cloud sync", function () {
  const ann = { uid: "ann", name: "Ann" };
  const bob = { uid: "bob", name: "Bob" };
  let server;
  let clock;

  // A save with this much gold, so two saves are easy to tell apart.
  function saveText(gold) {
    const overworlds = createOverworlds(320, 160);
    const run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), overworlds, () => null);
    const data = runToSave(run);
    data.gold = gold;
    return JSON.stringify(data);
  }

  function goldIn(text) {
    return text === null || text === undefined ? null : JSON.parse(text).gold;
  }

  // One browser: its storage and a CloudSync on the fake cloud.
  function browser(storage = browserStorage()) {
    const it = { storage, title: true, applied: 0 };
    it.sync = new CloudSync({
      storage,
      canApply: () => it.title,
      onApplied: () => it.applied++,
      now: () => clock
    });
    it.sync.adapter = server;
    it.play = (gold) => storage.setItem(SAVE_KEY, saveText(gold));
    it.gold = () => goldIn(storage.getItem(SAVE_KEY));
    it.signIn = (user = ann) => it.sync.setUser(user);
    it.signOut = () => it.sync.setUser(null);
    return it;
  }

  const cloudGold = (uid = "ann") => goldIn(server.docs[uid] && server.docs[uid].save);

  // ann has played gold 10 on one browser, and it is in the cloud.
  async function syncedBrowser() {
    const first = browser();
    first.play(10);
    await first.signIn();
    return first;
  }

  // Both browsers were in step, then each played on.
  async function forked() {
    const one = await syncedBrowser();
    const two = browser();
    await two.signIn();
    one.play(20);
    await one.sync.sync();
    two.play(30);
    await two.sync.sync();
    return { one, two };
  }

  beforeEach(function () {
    server = fakeCloud();
    clock = 1000000;
  });

  it("uploads a guest's progress to an empty account, without name or email", async function () {
    const a = await syncedBrowser();
    expect(a.sync.status).toBe("synced");
    expect(cloudGold()).toBe(10);
    expect(Object.keys(server.docs.ann).sort())
      .toEqual(["profile", "rev", "save", "settings", "updatedAt"]);
    expect(JSON.stringify(server.docs.ann)).not.toContain("Ann");
    expect(a.storage.getItem(CLOUD_SYNC_KEY)).not.toContain("Ann");
  });

  it("uploads nothing for a browser with no progress", async function () {
    const a = browser();
    await a.signIn();
    expect(server.writes).toBe(0);
    a.play(4);
    await a.sync.sync();
    expect(cloudGold()).toBe(4);
  });

  it("gives a new browser the account's progress", async function () {
    await syncedBrowser();
    const b = browser();
    await b.signIn();
    expect(b.gold()).toBe(10);
    expect(b.applied).toBe(1);
    expect(b.sync.statusText()).toContain("loaded your progress");
    expect(server.writes).toBe(1);
  });

  it("takes newer progress into a browser that has not changed, keeping a copy", async function () {
    const a = await syncedBrowser();
    const b = browser();
    await b.signIn();
    b.play(50);
    await b.sync.sync();
    await a.sync.sync();
    expect(a.gold()).toBe(50);
    expect(goldIn(JSON.parse(a.storage.getItem(CLOUD_BACKUP_KEY)).save)).toBe(10);
  });

  it("asks when both changed, and touches neither until answered", async function () {
    const { two } = await forked();
    expect(two.sync.status).toBe("asking");
    expect(two.sync.question.reason).toBe("different");
    expect(two.sync.question.local.gold).toBe(30);
    expect(two.sync.question.cloud.gold).toBe(20);
    expect(two.gold()).toBe(30);
    expect(cloudGold()).toBe(20);
  });

  it("keeps the browser's progress when asked to", async function () {
    const { two } = await forked();
    await two.sync.answer("browser");
    expect(cloudGold()).toBe(30);
    expect(two.gold()).toBe(30);
    expect(two.sync.status).toBe("synced");
  });

  it("keeps the account's progress when asked to", async function () {
    const { two } = await forked();
    await two.sync.answer("cloud");
    expect(two.gold()).toBe(20);
    expect(cloudGold()).toBe(20);
    expect(two.sync.status).toBe("synced");
  });

  it("asks again if the cloud moved while the player was choosing", async function () {
    const { one, two } = await forked();
    one.play(99);
    await one.sync.sync();
    await two.sync.answer("browser");
    expect(cloudGold()).toBe(99);
    expect(two.gold()).toBe(30);
    expect(two.sync.question.cloud.gold).toBe(99);
  });

  it("stops asking after 'later', without syncing, until asked again", async function () {
    const { two } = await forked();
    await two.sync.answer("later");
    await two.sync.sync();
    expect(two.sync.status).toBe("paused");
    expect(two.sync.question).toBeNull();
    expect(cloudGold()).toBe(20);
    await two.sync.askAgain();
    expect(two.sync.status).toBe("asking");
  });

  it("asks before a first upload over an account that already has progress", async function () {
    await syncedBrowser();
    const b = browser();
    b.play(70);
    await b.signIn();
    expect(b.sync.question.reason).toBe("different");
    expect(cloudGold()).toBe(10);
  });

  it("replaces nothing during a run, and asks or loads at the title", async function () {
    const a = await syncedBrowser();
    const b = browser();
    await b.signIn();
    b.play(50);
    await b.sync.sync();
    a.title = false;
    await a.sync.sync();
    expect(a.sync.status).toBe("waiting");
    expect(a.gold()).toBe(10);
    a.title = true;
    await a.sync.tick();
    expect(a.gold()).toBe(50);
  });

  it("never lets an out of date browser upload over newer progress", async function () {
    const a = await syncedBrowser();
    const b = browser();
    await b.signIn();
    b.play(50);
    await b.sync.sync();
    a.title = false;
    a.play(11);
    await a.sync.sync();
    expect(cloudGold()).toBe(50);
    expect(a.gold()).toBe(11);
    expect(a.sync.status).toBe("waiting");
  });

  it("looks again when the cloud changes between reading and writing", async function () {
    const a = await syncedBrowser();
    const realWrite = server.write;
    server.write = async (uid, doc, expected) => {
      server.write = realWrite;
      server.docs.ann = { ...server.docs.ann, rev: expected + 1, save: saveText(60) };
      return realWrite(uid, doc, expected);
    };
    a.play(20);
    await a.sync.sync();
    expect(cloudGold()).toBe(60);
    expect(a.sync.status).toBe("pending");
    await a.sync.sync();
    expect(a.sync.status).toBe("asking");
  });

  describe("signing out and switching accounts", function () {
    it("keeps the browser's progress on sign-out", async function () {
      const a = await syncedBrowser();
      expect(await a.sync.signOut()).toBe(true);
      expect(server.signedOut).toBe(1);
      expect(a.gold()).toBe(10);
      expect(a.sync.status).toBe("guest");
    });

    it("warns before signing out with progress not uploaded", async function () {
      const a = await syncedBrowser();
      server.offline = true;
      a.play(12);
      expect(await a.sync.signOut()).toBe(false);
      expect(server.signedOut).toBe(0);
      expect(await a.sync.signOut(true)).toBe(true);
      expect(a.gold()).toBe(12);
    });

    it("asks before uploading what was played after signing out", async function () {
      const a = await syncedBrowser();
      await a.signOut();
      a.play(1);
      await a.signIn();
      expect(a.sync.question.reason).toBe("signed-out");
      expect(cloudGold()).toBe(10);
    });

    it("never moves one account's progress into another without asking", async function () {
      const a = await syncedBrowser();
      await a.signOut();
      await a.signIn(bob);
      expect(a.sync.question.reason).toBe("other-account");
      expect(a.sync.question.cloud).toBeNull();
      expect(server.docs.bob).toBeUndefined();
      await a.sync.answer("cloud"); // start this account fresh
      expect(a.gold()).toBeNull();
      expect(server.docs.bob).toBeUndefined();
      a.play(2);
      await a.sync.sync();
      expect(cloudGold("bob")).toBe(2);
      expect(cloudGold("ann")).toBe(10);
    });

    it("asks before another account's progress replaces this one's", async function () {
      const b = browser();
      b.play(80);
      await b.signIn(bob);
      const a = await syncedBrowser();
      await a.signOut();
      await a.signIn(bob);
      expect(a.sync.question.reason).toBe("other-account");
      expect(a.gold()).toBe(10);
      expect(cloudGold("bob")).toBe(80);
    });

    it("tells other tabs their memory is out of date once progress is replaced", async function () {
      const a = await syncedBrowser();
      const otherTab = browser(a.storage);
      const b = browser();
      await b.signIn();
      b.play(50);
      await b.sync.sync();
      expect(otherTab.sync.isStale()).toBe(false);
      await a.sync.sync();
      expect(a.sync.isStale()).toBe(false);
      expect(otherTab.sync.isStale()).toBe(true);
      otherTab.play(10);
      await otherTab.signIn();
      expect(cloudGold()).toBe(50);
    });
  });

  describe("offline", function () {
    it("keeps the browser's copy and uploads it later", async function () {
      const a = await syncedBrowser();
      server.offline = true;
      a.play(15);
      await a.sync.sync();
      expect(a.sync.status).toBe("offline");
      expect(a.gold()).toBe(15);
      server.offline = false;
      clock += CLOUD_RETRY_MS;
      await a.sync.tick();
      expect(cloudGold()).toBe(15);
      expect(a.sync.status).toBe("synced");
    });

    it("says so when the rules refuse", async function () {
      server.read = async () => {
        throw Object.assign(new Error("no"), { code: "permission-denied" });
      };
      const a = browser();
      await a.signIn();
      expect(a.sync.status).toBe("refused");
    });
  });

  it("uploads once changes settle, or at least every so often", async function () {
    const a = await syncedBrowser();
    a.play(11);
    await a.sync.tick();
    expect(a.sync.status).toBe("pending");
    expect(cloudGold()).toBe(10);
    clock += CLOUD_QUIET_MS;
    await a.sync.tick();
    expect(cloudGold()).toBe(11);
    for (let gold = 100; clock < 1000000 + CLOUD_QUIET_MS + CLOUD_MAX_WAIT_MS + 2000; gold++) {
      clock += 1000;
      a.play(gold); // never quiet
      await a.sync.tick();
    }
    expect(cloudGold()).toBeGreaterThanOrEqual(100);
    expect(server.writes).toBe(3);
  });

  describe("deleting cloud data", function () {
    it("deletes the document, signs out and keeps the browser's progress", async function () {
      const a = await syncedBrowser();
      expect(await a.sync.deleteCloudData()).toBe(true);
      expect(server.docs.ann).toBeUndefined();
      expect(server.signedOut).toBe(1);
      expect(a.sync.user).toBeNull();
      expect(a.gold()).toBe(10);
    });

    it("is not undone by this or another browser without asking", async function () {
      const a = await syncedBrowser();
      const b = browser();
      await b.signIn();
      await a.sync.deleteCloudData();
      await b.sync.sync();
      expect(b.sync.question.reason).toBe("deleted");
      await a.signIn();
      expect(a.sync.question.reason).toBe("deleted");
      expect(server.docs.ann).toBeUndefined();
      await a.sync.answer("browser");
      expect(cloudGold()).toBe(10);
    });

    it("says when it could not", async function () {
      const a = await syncedBrowser();
      server.offline = true;
      expect(await a.sync.deleteCloudData()).toBe(false);
      expect(a.sync.user).toEqual(ann);
    });
  });

  it("takes a version 3 save from the cloud, converted", async function () {
    const a = await syncedBrowser();
    const old = JSON.parse(saveText(33));
    old.version = 3;
    for (const key of ["updatedAt", "openedChests", "takenKeys", "loot", "completionPending"]) {
      delete old[key];
    }
    delete old.party.team; // no team and no Marin back then
    old.party.members = old.party.members.filter((member) => member.id !== "marin");
    const rev = server.docs.ann.rev + 1;
    server.docs.ann = { ...server.docs.ann, rev, save: JSON.stringify(old) };
    await a.sync.sync();
    expect(a.gold()).toBe(33);
    expect(JSON.parse(a.storage.getItem(SAVE_KEY)).version).toBe(SAVE_VERSION);
  });

  describe("cloud data is not trusted", function () {
    const bad = {
      "not JSON": { save: "{nope" },
      "a save the game cannot load": { save: "{\"version\":99}" },
      "too long": { save: "x".repeat(CLOUD_LIMITS.save + 1) },
      "not text": { save: { gold: 5 } },
      "a bad rev": { rev: "7" },
      "a profile from a newer version": { profile: "{\"version\":99}" }
    };
    for (const [what, change] of Object.entries(bad)) {
      it("leaves both sides alone for " + what, async function () {
        const a = await syncedBrowser();
        server.docs.ann = { ...server.docs.ann, rev: server.docs.ann.rev + 1, ...change };
        const doc = { ...server.docs.ann };
        await a.sync.sync();
        a.play(12);
        await a.sync.sync();
        expect(a.sync.status).toBe("blocked");
        expect(a.sync.reason).toBe("cloud-unreadable");
        expect(server.docs.ann).toEqual(doc);
        expect(a.gold()).toBe(12);
      });
    }

    it("drops fields a profile does not have", async function () {
      const a = await syncedBrowser();
      server.docs.ann = { ...server.docs.ann, rev: server.docs.ann.rev + 1,
        profile: "{\"version\":3,\"xp\":9,\"evil\":true,\"statLevels\":{\"atk\":-4}}" };
      await a.sync.sync();
      const stored = a.storage.getItem(PROFILE_STORAGE_KEY);
      expect(JSON.parse(stored).xp).toBe(9);
      expect(stored).not.toContain("evil");
      expect(stored).not.toContain("-4");
    });

    it("never uploads a local save it cannot read", async function () {
      const a = await syncedBrowser();
      a.storage.setItem(SAVE_KEY, "{\"version\":99}");
      await a.sync.sync();
      expect(cloudGold()).toBe(10);
      expect(a.storage.getItem(SAVE_KEY)).toBe("{\"version\":99}");
    });
  });

  it("leaves the browser as it was when storage is full", async function () {
    await syncedBrowser();
    const b = browser();
    const realSet = b.storage.setItem;
    b.storage.setItem = (key, value) => {
      if (key === PROFILE_STORAGE_KEY) {
        throw new Error("QuotaExceededError");
      }
      realSet(key, value);
    };
    await b.signIn();
    expect(b.gold()).toBeNull();
    expect(b.sync.reason).toBe("storage-full");
  });

  it("does not count a save's time of saving as progress", function () {
    const data = JSON.parse(saveText(5));
    const at = (updatedAt) => inspectGame(
      { save: JSON.stringify({ ...data, updatedAt }), profile: null, settings: null });
    expect(at(1).hash).toBe(at(2).hash);
    expect(at(2).savedAt).toBe(2);
    expect(at(0).savedAt).toBeNull(); // a converted save has no time to show
  });

  describe("settings", function () {
    const withVolume = (volume) => JSON.stringify({ ...DEFAULT_SETTINGS, musicVolume: volume });

    it("follow the side that changed them, without asking", async function () {
      const a = await syncedBrowser();
      const b = browser();
      await b.signIn();
      b.storage.setItem(SETTINGS_KEY, withVolume(0.2));
      await b.sync.sync();
      await a.sync.sync();
      expect(a.sync.question).toBeNull();
      expect(JSON.parse(a.storage.getItem(SETTINGS_KEY)).musicVolume).toBe(0.2);
      expect(a.sync.isStale()).toBe(false);
    });
  });
});

describe("Cloud menus", function () {
  const side = { hasSave: true, unreadable: false, savedAt: null, bosses: 2, archmage: false,
    gold: 7, level: 3, xp: 40 };

  it("shows date, bosses and level for each side", function () {
    expect(getCloudSideLines(side))
      .toEqual(["Date unknown", "Bosses beaten: 2", "Stat levels: 3   XP: 40", "Gold: 7"]);
    expect(getCloudSideLines({ ...side, savedAt: 0 })[0]).toBe(new Date(0).toLocaleString());
    expect(getCloudSideLines(null)).toEqual(["Nothing saved yet"]);
  });

  it("starts the chooser on the harmless row, and Esc is the same", function () {
    const answers = [];
    const menu = buildCloudMenu({ reason: "different", local: side, cloud: side },
      (choice) => answers.push(choice), () => answers.push("out"));
    expect(menu.items.map((i) => i.label)).toEqual(["Decide later", "Keep this browser's progress",
      "Keep your account's progress", "Sign out"]);
    menu.confirm();
    menu.back();
    expect(answers).toEqual(["later", "later"]);
  });

  it("offers to start another account fresh", function () {
    const menu = buildCloudMenu({ reason: "other-account", local: side, cloud: null }, () => {},
      () => {});
    expect(menu.items.map((i) => i.label)).toContain("Start this account fresh");
  });

  it("adds account rows and holds Continue and New Run only when told to", function () {
    const menu = buildTitleMenu({ canContinue: true, busy: true,
      accountRows: [{ label: "Sign out" }] });
    expect(menu.items[0].disabled).toBe(true);
    expect(menu.items[1].disabled).toBe(true);
    expect(menu.items[5].label).toBe("Sign out");
    const settingsMenu = buildSettingsMenu({ ...DEFAULT_SETTINGS }, () => {}, () => {},
      [{ label: "Delete my cloud data" }]);
    expect(settingsMenu.items[settingsMenu.items.length - 2].label).toBe("Delete my cloud data");
  });
});

describe("Firebase adapter", function () {
  it("is used only with a config that has what it needs, and starts nothing by itself", function () {
    expect(isCloudConfigured(null)).toBe(false);
    expect(isCloudConfigured({ apiKey: "a", authDomain: "b" })).toBe(false);
    expect(isCloudConfigured({ apiKey: "a", authDomain: "b", projectId: "c" })).toBe(true);
    expect(getAccountRows()).toEqual([]);
    expect(getCloudStatusLine()).toBe("");
  });

  // Just enough of the compat namespace, holding one document.
  function fakeFirebase(initial) {
    const state = { doc: initial, config: null, apps: [], gets: [] };
    const snapshot = () => ({ exists: state.doc !== null, data: () => state.doc });
    const ref = {
      get: async (options) => {
        state.gets.push(options);
        return snapshot();
      }
    };
    const firebase = {
      apps: state.apps,
      initializeApp: (config) => state.apps.push(config),
      auth: () => ({}),
      firestore: () => ({
        collection: () => ({ doc: () => ref }),
        runTransaction: (job) => job({
          get: async () => snapshot(),
          set: (target, doc) => {
            state.doc = doc;
          }
        })
      })
    };
    firebase.firestore.FieldValue = { serverTimestamp: () => "now" };
    return { state, firebase };
  }

  it("loads the pinned compat scripts in order and starts the app", async function () {
    const { state, firebase } = fakeFirebase(null);
    const loaded = [];
    const load = async (url) => loaded.push(url);
    await createFirebaseAdapter({ projectId: "p" }, load, () => firebase);
    expect(loaded).toEqual(["app", "auth", "firestore"].map((name) =>
      "https://www.gstatic.com/firebasejs/13.5.1/firebase-" + name + "-compat.js"));
    expect(state.apps).toEqual([{ projectId: "p" }]);
  });

  it("reads from the server and writes only over the revision expected", async function () {
    const { state, firebase } = fakeFirebase({ rev: 4, save: null, profile: "p", settings: "s",
      updatedAt: { toMillis: () => 77 } });
    const adapter = makeFirebaseAdapter(firebase);
    expect((await adapter.read("u")).updatedAt).toBe(77);
    expect(state.gets).toEqual([{ source: "server" }]);
    expect(await adapter.write("u", { rev: 4 }, 3)).toBe(false);
    expect(await adapter.write("u", { rev: 1 }, null)).toBe(false);
    expect(await adapter.write("u", { rev: 5 }, 4)).toBe(true);
    expect(state.doc).toEqual({ rev: 5, updatedAt: "now" });
  });
});
