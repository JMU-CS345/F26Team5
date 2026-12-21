describe("Screen menus", function () {
  it("lists Continue, New Run, Settings, Room Editor and Credits on the title screen", function () {
    const picked = [];
    const menu = buildTitleMenu({
      newRun: () => picked.push("new"),
      settings: () => picked.push("settings"),
      credits: () => picked.push("credits")
    });
    expect(menu.items.map((i) => i.label)).toEqual(["Continue", "New Run", "Settings", "Room Editor", "Credits"]);
    handleWidgetMenuKey(menu, 13);
    handleWidgetMenuKey(menu, 40);
    handleWidgetMenuKey(menu, 32);
    expect(picked).toEqual(["new", "settings"]);
    expect(handleWidgetMenuKey(menu, 81)).toBe(false);
  });

  it("greys out Continue when there is no save, and starts on it when there is", function () {
    const picked = [];
    const without = buildTitleMenu({ continueRun: () => picked.push("continue"), canContinue: false });
    expect(without.items[0].disabled).toBe(true);
    expect(without.getSelected().label).toBe("New Run");

    const withSave = buildTitleMenu({ continueRun: () => picked.push("continue"), canContinue: true });
    expect(withSave.getSelected().label).toBe("Continue");
    handleWidgetMenuKey(withSave, 13);
    expect(picked).toEqual(["continue"]);
  });

  it("resumes on Esc from the pause menu", function () {
    let resumed = 0;
    const menu = buildPauseMenu({ resume: () => resumed++ });
    expect(menu.items.map((i) => i.label))
      .toEqual(["Resume", "Save Game", "Settings", "Quit to Title"]);
    handleWidgetMenuKey(menu, 27);
    expect(resumed).toBe(1);
  });

  it("adds a Wish row to the pause menu when it is given a way to open it", function () {
    let opened = 0;
    const menu = buildPauseMenu({ resume: () => {}, wish: () => opened++ });
    expect(menu.items.map((i) => i.label))
      .toEqual(["Resume", "Save Game", "Wish", "Settings", "Quit to Title"]);
    menu.items[2].action();
    expect(opened).toBe(1);
  });

  it("greys out Save Game where the run cannot be saved, and skips over it", function () {
    let saved = 0;
    const cannot = buildPauseMenu({ resume: () => {}, save: () => saved++, canSave: false });
    expect(cannot.items[1].disabled).toBe(true);
    handleWidgetMenuKey(cannot, 40);
    expect(cannot.getSelected().label).toBe("Settings");

    const can = buildPauseMenu({ resume: () => {}, save: () => saved++, canSave: true });
    handleWidgetMenuKey(can, 40);
    handleWidgetMenuKey(can, 13);
    expect(saved).toBe(1);
  });

  it("changes settings in place, keeps volumes between 0 and 1 and reports each change", function () {
    const settings = { ...DEFAULT_SETTINGS };
    let changes = 0;
    const menu = buildSettingsMenu(settings, () => changes++, () => {});
    expect(menu.items[0].label).toBe("Controls: Twin-stick");
    menu.adjust(1);
    expect(settings.preset).toBe("classic");
    expect(menu.items[0].label).toBe("Controls: Classic");
    menu.move(1);
    for (let i = 0; i < 20; i++) {
      menu.adjust(1);
    }
    expect(settings.musicVolume).toBe(1);
    for (let i = 0; i < 20; i++) {
      menu.adjust(-1);
    }
    expect(settings.musicVolume).toBe(0);
    menu.move(1);
    menu.adjust(1);
    expect(menu.items[2].label).toBe("Sound volume: 80%");
    menu.move(1);
    menu.confirm();
    expect(settings.shake).toBe(false);
    expect(menu.items[3].label).toBe("Screen shake: Off");
    expect(changes).toBe(43);
  });

  describe("graphics rows", function () {
    function build(settings, onChange = () => {}) {
      return buildSettingsMenu(settings, onChange, () => {});
    }
    function row(menu, start) {
      for (const tab of menu.tabs) {
        const found = tab.menu.items.find((i) => i.label.startsWith(start));
        if (found) {
          return found;
        }
      }
      return undefined;
    }

    it("puts the graphics rows on their own tab, with Back on both tabs", function () {
      const menu = build({ ...DEFAULT_SETTINGS });
      expect(menu.tabs.map((t) => t.name)).toEqual(["General", "Graphics"]);
      const general = menu.tabs[0].menu.items.map((i) => i.label);
      expect(general[0]).toBe("Controls: Twin-stick");
      expect(general[general.length - 1]).toBe("Back");
      expect(general.some((l) => l.startsWith("Lighting"))).toBe(false);
      const labels = menu.tabs[1].menu.items.map((i) => i.label);
      expect(labels).toEqual([
        "Graphics preset: High",
        "Lighting: Full",
        "Glow & bloom: On",
        "Particles: On",
        "Back"
      ]);
    });

    it("switches tabs with Q, E and Tab, wrapping, and Back works on both", function () {
      let backs = 0;
      const menu = buildSettingsMenu({ ...DEFAULT_SETTINGS }, () => {}, () => backs++);
      expect(menu.tab).toBe(0);
      expect(handleWidgetMenuKey(menu, 69)).toBe(true);
      expect(menu.tab).toBe(1);
      handleWidgetMenuKey(menu, 9);
      expect(menu.tab).toBe(0);
      handleWidgetMenuKey(menu, 81);
      expect(menu.tab).toBe(1);
      handleWidgetMenuKey(menu, 27);
      handleWidgetMenuKey(menu, 81);
      handleWidgetMenuKey(menu, 27);
      expect(backs).toBe(2);
      menu.move(-1);
      expect(menu.getSelected().label).toBe("Back");
      menu.confirm();
      expect(backs).toBe(3);
    });

    it("ignores the tab keys on a menu without tabs", function () {
      const plain = new Menu([{ label: "A" }]);
      expect(handleWidgetMenuKey(plain, 69)).toBe(false);
      expect(handleWidgetMenuKey(plain, 9)).toBe(false);
    });

    it("opens on General again every time, with the rows where they were left", function () {
      const settings = { ...DEFAULT_SETTINGS };
      const first = build(settings);
      first.switchTab(1);
      first.adjust(1);
      const second = build(settings);
      expect(second.tab).toBe(0);
      expect(second.tabs[1].menu.items[0].label).toBe("Graphics preset: Low");
    });

    it("cycles lighting both ways and wraps at the ends", function () {
      const settings = { ...DEFAULT_SETTINGS };
      const lighting = row(build(settings), "Lighting");
      lighting.adjust(1);
      expect(settings.lighting).toBe("off");
      lighting.adjust(-1);
      expect(settings.lighting).toBe("full");
      lighting.adjust(-1);
      expect(settings.lighting).toBe("simple");
      lighting.action();
      expect(settings.lighting).toBe("full");
      expect(lighting.label).toBe("Lighting: Full");
    });

    it("recovers when lighting holds a value that is not in the list", function () {
      const settings = { ...DEFAULT_SETTINGS, lighting: "bogus" };
      const lighting = row(build(settings), "Lighting");
      lighting.adjust(1);
      expect(LIGHTING_MODES).toContain(settings.lighting);
    });

    it("toggles glow and particles with confirm, left and right", function () {
      const settings = { ...DEFAULT_SETTINGS };
      let changes = 0;
      const menu = build(settings, () => changes++);
      row(menu, "Glow").action();
      row(menu, "Particles").adjust(-1);
      expect(settings.glow).toBe(false);
      expect(settings.particles).toBe(false);
      expect(changes).toBe(2);
    });

    it("sets the three rows together from the preset row and wraps", function () {
      const settings = { ...DEFAULT_SETTINGS };
      const preset = row(build(settings), "Graphics preset");
      preset.adjust(1);
      expect(preset.label).toBe("Graphics preset: Low");
      expect(settings).toEqual({
        ...DEFAULT_SETTINGS,
        lighting: "off",
        glow: false,
        particles: false
      });
      preset.adjust(1);
      expect(preset.label).toBe("Graphics preset: Medium");
      preset.adjust(-1);
      preset.adjust(-1);
      expect(preset.label).toBe("Graphics preset: High");
    });

    it("shows Custom when a row diverges and leaves it from either side", function () {
      const settings = { ...DEFAULT_SETTINGS };
      const menu = build(settings);
      const preset = row(menu, "Graphics preset");
      row(menu, "Particles").action();
      expect(preset.label).toBe("Graphics preset: Custom");
      preset.adjust(1);
      expect(preset.label).toBe("Graphics preset: Low");
      row(menu, "Lighting").adjust(1);
      row(menu, "Lighting").adjust(1);
      expect(preset.label).toBe("Graphics preset: Custom");
      preset.adjust(-1);
      expect(preset.label).toBe("Graphics preset: High");
    });

    it("drives the rows with the menu keys", function () {
      const settings = { ...DEFAULT_SETTINGS };
      const menu = build(settings);
      handleWidgetMenuKey(menu, 69);
      expect(menu.getSelected().label).toBe("Graphics preset: High");
      handleWidgetMenuKey(menu, 40);
      expect(menu.getSelected().label).toBe("Lighting: Full");
      handleWidgetMenuKey(menu, 39);
      expect(settings.lighting).toBe("off");
      handleWidgetMenuKey(menu, 13);
      expect(settings.lighting).toBe("simple");
    });
  });
});
