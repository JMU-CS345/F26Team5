// The Firebase web config for Google sign-in and cloud saves. While this is null the game is guest
// only: it shows no sign-in and requests nothing from Firebase.
//
// To turn cloud saves on, replace null with the config object of a web app from the Firebase
// console (Project settings > General > Your apps > SDK setup and configuration > Config):
//
//   const CLOUD_CONFIG = {
//     apiKey: "...",
//     authDomain: "your-project.firebaseapp.com",
//     projectId: "your-project",
//     appId: "..."
//   };
//
// These values are public by design. firestore.rules (at the top level) is what protects the data,
// so publish it in the console too (Firestore Database > Rules). Also turn on Authentication >
// Sign-in method > Google, and add the host the game is served from (such as name.github.io) under
// Authentication > Settings > Authorized domains. Sign-in does not work from a file:// page.
const CLOUD_CONFIG = null;
