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
      .toEqual(["Resume", "Save Game", "Settings", "Restart Run", "Quit to Title"]);
    handleWidgetMenuKey(menu, 27);
    expect(resumed).toBe(1);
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
});
