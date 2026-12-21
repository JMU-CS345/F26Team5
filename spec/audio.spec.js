describe("GameAudio", function () {
  // Stands in for the browser's Audio. play() is refused when blocked is true.
  let made;
  let blocked;
  let settings;
  let audio;

  function fakeSound(path) {
    const sound = {
      path,
      volume: 1,
      loop: false,
      paused: true,
      plays: 0,
      play() {
        this.plays++;
        if (blocked) {
          return Promise.reject(new Error("blocked"));
        }
        this.paused = false;
        return Promise.resolve();
      },
      pause() {
        this.paused = true;
      }
    };
    made.push(sound);
    return sound;
  }

  beforeEach(function () {
    made = [];
    blocked = false;
    settings = { ...DEFAULT_SETTINGS };
    audio = new GameAudio(settings, fakeSound);
  });

  it("maps every event to a file", function () {
    for (const name of ["swing", "hit", "shoot", "hurt", "pickup", "chest", "menu"]) {
      expect(SFX[name]).toMatch(/^assets\/audio\/\w+\.ogg$/);
    }
  });

  it("plays effects and music at their own settings volume", function () {
    settings.sfxVolume = 0.3;
    settings.musicVolume = 0.6;
    audio.playSfx("hit");
    audio.playMusic();
    expect(made.map((s) => s.volume)).toEqual([0.3, 0.6]);
  });

  it("plays no effect at volume 0", function () {
    settings.sfxVolume = 0;
    expect(audio.playSfx("hit")).toBe(false);
    expect(made.length).toBe(0);
  });

  it("changes the music volume at once", function () {
    audio.playMusic();
    settings.musicVolume = 0;
    audio.applyVolume();
    expect(audio.music.volume).toBe(0);
  });

  it("ignores a sound name it does not have", function () {
    expect(audio.playSfx("trumpet")).toBe(false);
    expect(made.length).toBe(0);
  });

  it("handles blocked play, and starts the music on a later key press", async function () {
    blocked = true;
    audio.playSfx("hit");
    audio.playMusic();
    await Promise.resolve();
    expect(audio.music.paused).toBe(true);
    blocked = false;
    audio.retryMusic();
    expect(audio.music.paused).toBe(false);
  });

  it("does nothing when the browser cannot make or play audio", function () {
    const broken = new GameAudio(settings, () => {
      throw new Error("no audio");
    });
    expect(broken.playSfx("hit")).toBe(false);
    expect(broken.playMusic()).toBe(false);
    expect(() => broken.pauseMusic()).not.toThrow();
  });

  it("loops one music track, and pauses and resumes it", function () {
    audio.setMusicPlaying(true);
    audio.setMusicPlaying(true);
    expect(audio.music.loop).toBe(true);
    expect(audio.music.plays).toBe(1);
    audio.setMusicPlaying(false);
    expect(audio.music.paused).toBe(true);
    audio.retryMusic(); // a key press on the pause menu must not restart it
    expect(audio.music.paused).toBe(true);
    audio.setMusicPlaying(true);
    expect(audio.music.paused).toBe(false);
    expect(made.length).toBe(1);
  });

  it("keeps the run on hold in the settings opened from the game menu", function () {
    const game = new Game();
    game.openSettings();
    expect(game.isRunOnHold()).toBe(false);
    game.state = GAME_STATES.PLAYING;
    game.openMenu("system");
    expect(game.isRunOnHold()).toBe(true);
    game.openSettings();
    expect(game.isRunOnHold()).toBe(true);
  });
});

describe("Run sounds", function () {
  const none = new p5.Vector(0, 0);
  let run;

  beforeEach(function () {
    const room = new NormalRoom(0, 0, 640, 400);
    const dungeon = { start: room, rooms: [room] };
    room.getPlayerSpawn = () => ({ x: 300, y: 200 });
    room.getOverworldExitAt = () => false;
    room.getOnwardDoorAt = () => false;
    run = new Run(dungeon, "Tall", DEFAULT_APPEARANCE);
  });

  it("names a swing once, on the frame it starts", function () {
    useMember(run.player, "frost");
    run.update({ move: none, fire: none, melee: true });
    expect(run.sounds).toEqual(["swing"]);
    run.update({ move: none, fire: none, melee: true });
    expect(run.sounds).toEqual([]);
  });

  it("names a shot", function () {
    run.update({ move: none, fire: new p5.Vector(1, 0) });
    expect(run.sounds).toContain("shoot");
  });

  it("names a pickup", function () {
    run.room.items.push(new ItemDrop(run.player.pos.x, run.player.pos.y,
      createCatalogItem("HealthPotion")));
    run.update({ move: none, fire: none });
    expect(run.sounds).toContain("pickup");
  });

  it("names a hit and damage to the player", function () {
    run.recordHit(new NormalRoom(0, 0, 64, 64), 0, true);
    expect(run.sounds).toEqual([]);
    run.recordHit({ getCenter: () => new p5.Vector(0, 0) }, 1, true);
    expect(run.sounds).toEqual(["hit"]);
    run.enemyProjectiles.push({
      alive: true,
      damage: 1,
      vel: new p5.Vector(1, 0),
      z: 0,
      height: 8,
      update() {},
      getBounds: () => run.player.getBounds()
    });
    run.update({ move: none, fire: none });
    expect(run.sounds).toContain("hurt");
  });
});
