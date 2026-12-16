// Google sign-in and the player's Firestore document, through Firebase's compat scripts. They are
// only loaded when cloud-config.js holds a config, and the rest of the game never touches them.
// See CloudSync (model/cloud-sync.js) for what read, write and remove promise.

const FIREBASE_VERSION = "13.5.1";
const FIREBASE_SCRIPTS = Object.freeze(["app", "auth", "firestore"].map((name) =>
  "https://www.gstatic.com/firebasejs/" + FIREBASE_VERSION + "/firebase-" + name + "-compat.js"));

// True when the config has what sign-in and Firestore need.
function isCloudConfigured(config) {
  return config !== null && typeof config === "object"
    && ["apiKey", "authDomain", "projectId"].every((key) => typeof config[key] === "string"
      && config[key] !== "");
}

function loadScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = url;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove(); // so a later try asks again
      reject(new Error("could not load " + url));
    };
    document.head.appendChild(script);
  });
}

// An adapter over a loaded firebase namespace.
function makeFirebaseAdapter(firebase) {
  const auth = firebase.auth();
  const db = firebase.firestore();
  const userDoc = (uid) => db.collection("users").doc(uid);
  // from the server: a cached "no such document" while offline would look like a new account
  const fromServer = (uid) => userDoc(uid).get({ source: "server" });
  return {
    // calls back with { uid, name } or null, now and after every change. The name is only shown.
    onUser(callback) {
      auth.onAuthStateChanged((user) => callback(user === null ? null
        : { uid: user.uid, name: user.displayName || user.email || "Google account" }));
    },
    // must be called straight from a key press or click, or the browser blocks the popup
    signIn() {
      const provider = new firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" }); // for shared computers
      return auth.signInWithPopup(provider);
    },
    signOut() {
      return auth.signOut();
    },
    async read(uid) {
      const snapshot = await fromServer(uid);
      if (!snapshot.exists) {
        return null;
      }
      const { rev, save, profile, settings, updatedAt } = snapshot.data();
      return {
        rev, save, profile, settings,
        updatedAt: updatedAt && updatedAt.toMillis ? updatedAt.toMillis() : null
      };
    },
    // a transaction, never a plain set: those queue while offline and land on top of newer data
    write(uid, doc, expectedRev) {
      return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(userDoc(uid));
        const rev = snapshot.exists ? snapshot.data().rev : null;
        if (rev !== expectedRev) {
          return false;
        }
        transaction.set(userDoc(uid),
          { ...doc, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
        return true;
      });
    },
    async remove(uid) {
      await fromServer(uid); // rejects when offline, where delete() would wait without a word
      await userDoc(uid).delete();
    }
  };
}

// Loads the scripts, one after another, and starts Firebase with the config.
async function createFirebaseAdapter(config, load = loadScript,
  getFirebase = () => window.firebase) {
  for (const url of FIREBASE_SCRIPTS) {
    await load(url);
  }
  const firebase = getFirebase();
  if (firebase.apps.length === 0) {
    firebase.initializeApp(config);
  }
  return makeFirebaseAdapter(firebase);
}
