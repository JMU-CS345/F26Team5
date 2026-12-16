// The menus of the title, pause and settings screens, and the keys that drive them. No p5 drawing
// calls, so Jasmine can test it. Load this after menu.js and settings.js.

const VOLUME_STEP = 0.1;

// actions is { continueRun, canContinue, newRun, settings, editor, credits }. Continue loads the saved
// game, and is greyed out unless canContinue is true.
function buildTitleMenu(actions) {
  return new Menu([
    { label: "Continue", action: actions.continueRun, disabled: actions.canContinue !== true },
    { label: "New Run", action: actions.newRun },
    { label: "Settings", action: actions.settings },
    { label: "Room Editor", action: actions.editor },
    { label: "Credits", action: actions.credits }
  ]);
}

// actions is { resume, save, canSave, settings, quit }. Save Game is greyed out unless
// canSave is true (see canSaveRun in save-game.js). Back resumes.
function buildPauseMenu(actions) {
  return new Menu([
    { label: "Resume", action: actions.resume },
    { label: "Save Game", action: actions.save, disabled: actions.canSave !== true },
    { label: "Settings", action: actions.settings },
    { label: "Quit to Title", action: actions.quit }
  ], actions.resume);
}

// The waypoint's menu: a row for each region (see Run.getRegions), greyed out when it is locked or
// is where the player already stands. travel(index) goes there; close leaves the menu.
function buildTravelMenu(regions, travel, close) {
  const rows = regions.map((region) => {
    let label = region.name;
    if (!region.unlocked) {
      label += " (locked)";
    } else if (region.current) {
      label += " (you are here)";
    }
    return { label, action: () => travel(region.index), disabled: !region.unlocked || region.current };
  });
  return new Menu([...rows, { label: "Stay", action: close }], close);
}

// The Chaos Spire's floors with the best stars of each (stars is one total per floor), then Leave.
// climb(floor) starts one; floors count from 1.
function buildSpireMenu(stars, climb, close) {
  const rows = stars.map((best, i) => ({
    label: "Floor " + (i + 1) + "   " + best + "/" + SPIRE_MAX_STARS + " stars",
    action: () => climb(i + 1)
  }));
  const menu = new Menu([...rows, { label: "Leave", action: close }], close);
  menu.heading = "Chaos Spire";
  menu.hint = "Up/Down: choose   Enter: climb   Esc: leave";
  return menu;
}

// A settings row. Left, right and confirm all change it, and the label shows the new value.
function settingsRow(label, change, onChange) {
  const adjust = (step) => {
    change(step);
    onChange();
  };
  return {
    get label() {
      return label();
    },
    action: () => adjust(1),
    adjust
  };
}

function volumeRow(settings, name, title, onChange) {
  return settingsRow(
    () => title + ": " + Math.round(settings[name] * 100) + "%",
    (step) => {
      // rounded to a tenth so repeated steps do not drift
      const next = Math.round((settings[name] + step * VOLUME_STEP) * 10) / 10;
      settings[name] = Math.min(1, Math.max(0, next));
    },
    onChange
  );
}

function toggleRow(settings, name, title, onChange) {
  return settingsRow(
    () => {
      if (settings[name]) {
        return title + ": On";
      }
      return title + ": Off";
    },
    () => {
      settings[name] = !settings[name];
    },
    onChange
  );
}

// A row that steps through a list of values, wrapping at both ends.
function choiceRow(settings, name, title, values, labels, onChange) {
  return settingsRow(
    () => title + ": " + labels[values.indexOf(settings[name])],
    (step) => {
      const at = values.indexOf(settings[name]);
      settings[name] = values[(at + step + values.length) % values.length];
    },
    onChange
  );
}

// Low, Medium and High set the three graphics rows together. From Custom, right goes to Low and
// left to High.
function graphicsPresetRow(settings, onChange) {
  return settingsRow(
    () => "Graphics preset: " + getGraphicsPreset(settings),
    (step) => {
      const at = GRAPHICS_PRESET_NAMES.indexOf(getGraphicsPreset(settings));
      const count = GRAPHICS_PRESET_NAMES.length;
      let next = (at + step + count) % count;
      if (at === -1 && step < 0) {
        next = count - 1;
      } else if (at === -1) {
        next = 0;
      }
      applyGraphicsPreset(settings, GRAPHICS_PRESET_NAMES[next]);
    },
    onChange
  );
}

// Changes settings in place, then calls onChange so the sketch can save and apply them. A new menu
// opens on the General tab. Q, E or Tab switch tabs.
function buildSettingsMenu(settings, onChange, onBack) {
  const names = { classic: "Classic", twinStick: "Twin-stick" };
  const controls = settingsRow(
    () => "Controls: " + names[settings.preset],
    () => {
      // there are two presets, so either direction swaps to the other
      if (settings.preset === "classic") {
        settings.preset = "twinStick";
      } else {
        settings.preset = "classic";
      }
    },
    onChange
  );
  const back = { label: "Back", action: onBack };
  const general = new Menu([
    controls,
    volumeRow(settings, "musicVolume", "Music volume", onChange),
    volumeRow(settings, "sfxVolume", "Sound volume", onChange),
    toggleRow(settings, "shake", "Screen shake", onChange),
    toggleRow(settings, "damageNumbers", "Damage numbers", onChange),
    back
  ], onBack);
  const graphics = new Menu([
    graphicsPresetRow(settings, onChange),
    choiceRow(settings, "lighting", "Lighting", LIGHTING_MODES, ["Off", "Simple", "Full"], onChange),
    toggleRow(settings, "glow", "Glow & bloom", onChange),
    toggleRow(settings, "particles", "Particles", onChange),
    back
  ], onBack);
  return new TabbedMenu([
    { name: "General", menu: general },
    { name: "Graphics", menu: graphics }
  ]);
}

// localStorage, or null when the browser blocks it (it can for a file:// page). loadSettings and
// saveSettings both cope with null.
function getBrowserStorage() {
  try {
    return window.localStorage;
  } catch (error) {
    return null;
  }
}

// A key on a menu: W/S or Up/Down move, A/D or Left/Right adjust, Enter or Space confirm, Esc or
// Backspace go back. Returns true when the key was one of those.
function handleWidgetMenuKey(menu, keyCode) {
  if (keyCode === 38 || keyCode === 87) {
    menu.move(-1);
  } else if (keyCode === 40 || keyCode === 83) {
    menu.move(1);
  } else if (keyCode === 37 || keyCode === 65) {
    menu.adjust(-1);
  } else if (keyCode === 39 || keyCode === 68) {
    menu.adjust(1);
  } else if (keyCode === 13 || keyCode === 32) {
    menu.confirm();
  } else if (menu.switchTab && (keyCode === 81 || keyCode === 69 || keyCode === 9)) {
    // Q goes to the previous tab, E and Tab to the next
    if (keyCode === 81) {
      menu.switchTab(-1);
    } else {
      menu.switchTab(1);
    }
  } else if (keyCode === 27 || keyCode === 8) {
    menu.back();
  } else {
    return false;
  }
  return true;
}
