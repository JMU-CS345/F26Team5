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
  menu: "assets/audio/menu.ogg"
});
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
    const sound = this.load(path, this.settings.sfxVolume);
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
