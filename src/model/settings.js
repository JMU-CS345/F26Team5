// The player's settings, kept in storage (localStorage in the game). No p5 calls.

const SETTINGS_KEY = "mageQuest.settings";
const DEFAULT_SETTINGS = Object.freeze({
  preset: "twinStick", // a key of KEY_PRESETS, the closest one to the original controls
  musicVolume: 0.5, // 0 to 1
  sfxVolume: 0.7, // 0 to 1
  shake: true,
  damageNumbers: true,
  lighting: "full", // "off", "simple" or "full"
  glow: true, // bloom and glows
  particles: true // embers, hit sparks, shot trails
});

const LIGHTING_MODES = Object.freeze(["off", "simple", "full"]);

// The graphics preset rows set these together. Custom is not stored, it is what shows when the rows
// match none of them.
const GRAPHICS_PRESETS = Object.freeze({
  Low: Object.freeze({ lighting: "off", glow: false, particles: false }),
  Medium: Object.freeze({ lighting: "simple", glow: true, particles: false }),
  High: Object.freeze({ lighting: "full", glow: true, particles: true })
});
const GRAPHICS_PRESET_NAMES = Object.freeze(["Low", "Medium", "High"]);

function getGraphicsPreset(settings) {
  for (const name of GRAPHICS_PRESET_NAMES) {
    const preset = GRAPHICS_PRESETS[name];
    if (
      settings.lighting === preset.lighting &&
      settings.glow === preset.glow &&
      settings.particles === preset.particles
    ) {
      return name;
    }
  }
  return "Custom";
}

function applyGraphicsPreset(settings, name) {
  const preset = GRAPHICS_PRESETS[name];
  if (!preset) {
    return false;
  }
  Object.assign(settings, preset);
  return true;
}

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
  if (LIGHTING_MODES.includes(saved.lighting)) {
    settings.lighting = saved.lighting;
  }
  for (const name of ["shake", "damageNumbers", "glow", "particles"]) {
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
