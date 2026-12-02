// The player's settings, kept in storage (localStorage in the game). No p5 calls.

const SETTINGS_KEY = "mageQuest.settings";
const DEFAULT_SETTINGS = Object.freeze({
  preset: "twinStick", // a key of KEY_PRESETS, the closest one to the original controls
  musicVolume: 0.5, // 0 to 1
  sfxVolume: 0.7, // 0 to 1
  shake: true,
  damageNumbers: true
});

// Always returns a full set of settings. Anything missing, broken or out of range is the default.
function loadSettings(storage) {
  const settings = { ...DEFAULT_SETTINGS };
  let saved;
  try {
    saved = JSON.parse(storage.getItem(SETTINGS_KEY));
  } catch (error) {
    return settings;
  }
  if (saved === null || typeof saved !== "object") {
    return settings;
  }
  if (saved.preset === "classic" || saved.preset === "twinStick") {
    settings.preset = saved.preset;
  }
  for (const name of ["musicVolume", "sfxVolume"]) {
    if (typeof saved[name] === "number" && saved[name] >= 0 && saved[name] <= 1) {
      settings[name] = saved[name];
    }
  }
  for (const name of ["shake", "damageNumbers"]) {
    if (typeof saved[name] === "boolean") {
      settings[name] = saved[name];
    }
  }
  return settings;
}

// Returns false when storage refused (full, or blocked by the browser).
function saveSettings(storage, settings) {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    return false;
  }
  return true;
}
