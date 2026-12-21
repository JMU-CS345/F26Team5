// Ties cloud saves (model/cloud-sync.js) to the game: the account rows on the title and settings
// screens, the chooser between two saves, and the timers. With no Firebase config none of it starts
// and every function here gives nothing, so the game is as it is without accounts.

const CLOUD_HOLD_MS = 6000; // how long Continue and New Run wait for a signed-in account's check
const CLOUD_REFRESH_MS = 10000; // the least time between checks on coming back to the tab

let cloud = null; // the CloudSync, once started
let cloudPhase = "off"; // off, unavailable (file://), loading, unreachable or ready
let cloudMessage = ""; // why the last sign-in or delete did not work
let cloudHoldUntil = 0;
let cloudSignOutAsked = false; // Sign out was pressed once with progress not yet uploaded
let cloudDeleteAsked = false; // Delete was pressed once
let cloudPrompt = null; // { question, menu } while the chooser is up
let cloudGame = null; // { canApply, onApplied, refresh } from the sketch

// Starts cloud saves when there is a config, or with the adapter given (for trying it out).
// game is { canApply, onApplied, refresh }: refresh redraws menus after the account changes.
function startCloud(game, adapter = null) {
  const config = typeof CLOUD_CONFIG === "undefined" ? null : CLOUD_CONFIG;
  const storage = getBrowserStorage();
  if (storage === null || (adapter === null && !isCloudConfigured(config))) {
    return;
  }
  if (adapter === null && window.location.protocol === "file:") {
    cloudPhase = "unavailable";
    game.refresh();
    return;
  }
  cloudGame = game;
  cloud = new CloudSync({
    storage,
    canApply: game.canApply,
    onApplied: game.onApplied,
    onUpdate: () => {
      if (cloud.status !== "checking") {
        cloudHoldUntil = 0;
      }
      game.refresh();
    }
  });
  // an account was in step with this browser, so it is probably still signed in
  const base = cloud.base();
  cloudHoldUntil = base.uid && !base.detached ? Date.now() + CLOUD_HOLD_MS : 0;
  watchCloudPage();
  if (adapter !== null) {
    attachCloudAdapter(adapter);
  } else {
    connectCloud(config);
  }
}

function connectCloud(config) {
  cloudPhase = "loading";
  cloudGame.refresh();
  createFirebaseAdapter(config).then(attachCloudAdapter, (error) => {
    console.warn("Cloud saves are unavailable for now:", error.message);
    cloudPhase = "unreachable";
    cloudHoldUntil = 0;
    cloudGame.refresh();
    window.addEventListener("online", () => connectCloud(config), { once: true });
  });
}

function attachCloudAdapter(adapter) {
  cloud.adapter = adapter;
  cloudPhase = "ready";
  adapter.onUser((user) => {
    cloudSignOutAsked = false;
    cloudMessage = "";
    if (user === null) {
      cloudHoldUntil = 0;
    }
    cloud.setUser(user);
    cloudGame.refresh();
  });
  cloudGame.refresh();
}

function watchCloudPage() {
  setInterval(() => {
    cloud.tick();
    if (cloudHoldUntil !== 0 && Date.now() >= cloudHoldUntil) {
      cloudHoldUntil = 0;
      cloudGame.refresh();
    }
    reloadIfStale();
  }, 1000);
  // another tab took the cloud's data: what this one holds is old, and must not be saved over it
  window.addEventListener("storage", reloadIfStale);
  const comeBack = () => {
    if (cloud.user !== null && Date.now() - cloud.triedAt >= CLOUD_REFRESH_MS) {
      cloud.sync();
    }
  };
  window.addEventListener("focus", comeBack);
  window.addEventListener("online", comeBack);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      comeBack();
    } else if (cloud.hasUnsaved() && (cloud.status === "synced" || cloud.status === "pending")) {
      cloud.sync(); // a last try before the tab may close
    }
  });
}

function reloadIfStale() {
  if (cloud.isStale()) {
    window.location.reload();
  }
}

// True while Continue and New Run should wait to hear from the cloud.
function isCloudHolding() {
  return cloudHoldUntil > Date.now();
}

function cloudSignIn() {
  cloudMessage = "";
  cloud.adapter.signIn().catch((error) => {
    const texts = {
      "auth/popup-blocked": "The browser blocked the sign-in window. Allow popups and try again.",
      "auth/popup-closed-by-user": "Sign-in was cancelled.",
      "auth/cancelled-popup-request": "Sign-in was cancelled.",
      "auth/unauthorized-domain": "This site is not on the Firebase authorized domains list.",
      "auth/network-request-failed": "Could not reach Google. Check the connection."
    };
    const why = error.code || error.message;
    cloudMessage = texts[error.code] || "Sign-in did not work (" + why + ").";
    cloudGame.refresh();
  });
}

function cloudSignOut() {
  cloudMessage = "";
  const force = cloudSignOutAsked;
  cloud.signOut(force).then((done) => {
    cloudSignOutAsked = !done;
    cloudMessage = done ? "" : "Not everything is in the cloud yet. It stays in this browser.";
    cloudGame.refresh();
  }, () => {
    cloudMessage = "Could not sign out.";
    cloudGame.refresh();
  });
}

// The rows the title menu gets for the account (see buildTitleMenu).
function getAccountRows() {
  if (cloudPhase === "off") {
    return [];
  }
  const waiting = { unavailable: "web version only", loading: "loading", unreachable: "offline" };
  if (cloudPhase !== "ready") {
    return [{ label: "Sign in with Google (" + waiting[cloudPhase] + ")", disabled: true }];
  }
  if (cloud.user === null) {
    return [{ label: "Sign in with Google", action: cloudSignIn }];
  }
  const rows = [];
  if (cloud.status === "paused") {
    rows.push({ label: "Choose which progress to keep", action: () => cloud.askAgain() });
  }
  rows.push({ label: cloudSignOutAsked ? "Sign out anyway" : "Sign out", action: cloudSignOut });
  return rows;
}

// Rows for the settings screen's General tab.
function getCloudSettingsRows() {
  cloudDeleteAsked = false;
  if (cloudPhase !== "ready" || cloud.user === null) {
    return [];
  }
  let done = null;
  return [{
    get label() {
      if (done !== null) {
        return done;
      }
      return cloudDeleteAsked ? "Press again to delete your cloud data" : "Delete my cloud data";
    },
    action: () => {
      if (done !== null) {
        return;
      }
      if (!cloudDeleteAsked) {
        cloudDeleteAsked = true;
        return;
      }
      done = "Deleting...";
      cloud.deleteCloudData().then((ok) => {
        done = ok ? "Cloud data deleted, signed out" : "Could not delete (offline?)";
      });
    }
  }];
}

// The line under the title menu, or "" without cloud saves.
function getCloudStatusLine() {
  if (cloudPhase === "off") {
    return "";
  }
  if (cloudMessage !== "") {
    return cloudMessage;
  }
  if (cloudPhase !== "ready") {
    return "Playing as guest: progress stays in this browser.";
  }
  return cloud.statusText();
}

// The chooser's menu while the title screen has a question to ask, or null.
function getCloudPrompt() {
  const question = cloud === null ? null : cloud.question;
  if (question === null) {
    cloudPrompt = null;
  } else if (cloudPrompt === null || cloudPrompt.question !== question) {
    cloudPrompt = {
      question,
      menu: buildCloudMenu(question, (choice) => cloud.answer(choice), cloudSignOutNow)
    };
  }
  return cloudPrompt;
}

// Sign out from the chooser: nothing is uploaded or replaced.
function cloudSignOutNow() {
  cloudSignOutAsked = true;
  cloudSignOut();
}
