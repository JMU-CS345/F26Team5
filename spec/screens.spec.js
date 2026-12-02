describe("Screen menus", function () {
  it("lists New Run, Settings and Credits on the title screen", function () {
    const picked = [];
    const menu = buildTitleMenu({
      newRun: () => picked.push("new"),
      settings: () => picked.push("settings"),
      credits: () => picked.push("credits")
    });
    expect(menu.items.map((i) => i.label)).toEqual(["New Run", "Settings", "Credits"]);
    handleWidgetMenuKey(menu, 13);
    handleWidgetMenuKey(menu, 40);
    handleWidgetMenuKey(menu, 32);
    expect(picked).toEqual(["new", "settings"]);
    expect(handleWidgetMenuKey(menu, 81)).toBe(false);
  });

  it("resumes on Esc from the pause menu", function () {
    let resumed = 0;
    const menu = buildPauseMenu({ resume: () => resumed++ });
    expect(menu.items.map((i) => i.label))
      .toEqual(["Resume", "Settings", "Restart Run", "Quit to Title"]);
    handleWidgetMenuKey(menu, 27);
    expect(resumed).toBe(1);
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
