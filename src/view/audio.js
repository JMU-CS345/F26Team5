// Sound effects and the music loop, with HTML audio so they also work from a file:// page. No p5
// drawing calls. Load after settings.js.

// The file of each sound the game makes.
const SFX = Object.freeze({
  swing: "assets/audio/swing.ogg",
  hit: "assets/audio/hit.ogg",
  shoot: "assets/audio/shoot.ogg",
  hurt: "assets/audio/hurt.ogg",
  pickup: "assets/audio/pickup.ogg",
  chest: "assets/audio/chest.ogg",
  menu: "assets/audio/menu.ogg",
  pyra_skill: "assets/audio/pyra-skill.wav",
  pyra_burst: "assets/audio/pyra-burst.wav",
  frost_skill: "assets/audio/frost-skill.wav",
  frost_burst: "assets/audio/frost-burst.wav",
  volt_skill: "assets/audio/volt-skill.wav",
  volt_burst: "assets/audio/volt-burst.wav",
  marin_skill: "assets/audio/marin-skill.wav",
  marin_burst: "assets/audio/marin-burst.wav",
  widow_armor_block: "assets/audio/widow_armor_block.wav",
  widow_claw_break: "assets/audio/widow_claw_break.wav",
  widow_crush: "assets/audio/widow_crush.wav",
  widow_dash: "assets/audio/widow_dash.wav",
  widow_dash_windup: "assets/audio/widow_dash_windup.wav",
  widow_death: "assets/audio/widow_death.wav",
  widow_fire_windup: "assets/audio/widow_fire_windup.wav",
  widow_furnace_explosion: "assets/audio/widow_furnace_explosion.wav",
  widow_grab: "assets/audio/widow_grab.wav",
  widow_grapple_launch: "assets/audio/widow_grapple_launch.wav",
  widow_mechanical_footstep: "assets/audio/widow_mechanical_footstep.wav",
  widow_meltdown: "assets/audio/widow_meltdown.wav",
  widow_retract: "assets/audio/widow_retract.wav",
  widow_startup: "assets/audio/widow_startup.wav",
  widow_steam: "assets/audio/widow_steam.wav",
  widow_swing: "assets/audio/widow_swing.wav",
  widow_wall_impact: "assets/audio/widow_wall_impact.wav"
});
const SFX_GAIN = Object.freeze({widow_mechanical_footstep: .32, widow_steam: .20, widow_armor_block: .55, widow_fire_windup: .55, widow_dash_windup: .55});
const MUSIC_FILE = "assets/audio/music.wav";

class GameAudio {
  // settings is read each time, so a changed volume counts at once. Specs pass their own
  // createSound to stand in for the browser's audio.
  constructor(settings, createSound = (path) => new Audio(path)) {
    this.settings = settings;
    this.createSound = createSound;
    this.music = null;
    this.musicWanted = false; // true while the music should be playing, even if it is blocked
  }

  // Plays a sound by its name in SFX. Returns false when there is nothing to play.
  playSfx(name) {
    const path = SFX[name];
    if (path === undefined || this.settings.sfxVolume <= 0) {
      return false;
    }
    // a new one each time, so a sound can overlap itself
    const sound = this.load(path, this.settings.sfxVolume * (SFX_GAIN[name] ?? 1));
    return this.start(sound);
  }

  // Starts the loop, or carries on from where it was paused.
  playMusic() {
    this.musicWanted = true;
    if (this.music === null) {
      this.music = this.load(MUSIC_FILE, this.settings.musicVolume);
      if (this.music !== null) {
        this.music.loop = true;
      }
    }
    return this.start(this.music);
  }

  pauseMusic() {
    this.musicWanted = false;
    if (this.music !== null) {
      this.music.pause();
    }
  }

  // Call as often as you like: it only acts when the answer changes.
  setMusicPlaying(playing) {
    if (playing && !this.musicWanted) {
      this.playMusic();
    } else if (!playing && this.musicWanted) {
      this.pauseMusic();
    }
  }

  // Browsers block sound until the player has pressed a key, so call this on a key press.
  retryMusic() {
    if (this.musicWanted && (this.music === null || this.music.paused)) {
      this.playMusic();
    }
  }

  // Puts a changed music volume to use.
  applyVolume() {
    if (this.music !== null) {
      this.music.volume = this.settings.musicVolume;
    }
  }

  // A sound ready to play, or null when the browser cannot make one.
  load(path, volume) {
    try {
      const sound = this.createSound(path);
      sound.volume = volume;
      return sound;
    } catch (error) {
      return null;
    }
  }

  // Plays a sound, and does nothing when audio is blocked.
  start(sound) {
    if (sound === null) {
      return false;
    }
    try {
      const result = sound.play();
      if (result) {
        result.catch(() => {});
      }
    } catch (error) {
      return false;
    }
    return true;
  }
}
