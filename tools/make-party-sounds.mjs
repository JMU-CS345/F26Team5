// Synthesizes the sound of each party member's skill and burst into assets/audio, as 16-bit mono
// WAV files. The game only plays the files; it never runs this. The noise is seeded, so a run
// always writes the same bytes.
//
// Run it from anywhere with Node 18 or later. It needs no packages:
//   node tools/make-party-sounds.mjs          writes assets/audio/<name>-<skill|burst>.wav
//   node tools/make-party-sounds.mjs <dir>    writes to <dir>
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const RATE = 22050;
const PEAK = 0.7; // how loud the loudest sample is, so no sound stands out over the others
const TAU = Math.PI * 2;

// ---------- building blocks: each returns a function of time in seconds ----------

function noise(seed) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return (state / 2147483647) * 2 - 1;
  };
}

// A one pole low pass whose cutoff in hertz may change from sample to sample.
function lowPass() {
  let last = 0;
  return (sample, cutoff) => {
    last += (sample - last) * (1 - Math.exp(-TAU * cutoff / RATE));
    return last;
  };
}

// A tone whose pitch may change: the phase is carried on, so it never clicks.
function tone(shape = Math.sin) {
  let phase = 0;
  return (hertz) => {
    phase += TAU * hertz / RATE;
    return shape(phase);
  };
}

const square = (phase) => (Math.sin(phase) >= 0 ? 1 : -1);

// 0 to 1 over attack seconds, then dying away.
function envelope(t, attack, decay) {
  if (t < 0) return 0;
  return t < attack ? t / attack : Math.exp(-(t - attack) / decay);
}

// A sweep from one value to another over `over` seconds.
function glide(t, from, to, over) {
  return from * Math.pow(to / from, Math.min(1, t / over));
}

// ---------- the eight sounds ----------

const SOUNDS = {
  // A rush of flame outward: noise that opens and closes, over a low roar.
  "pyra-skill": { seconds: 0.55, make() {
    const hiss = noise(11);
    const filter = lowPass();
    const roar = tone();
    return (t) => filter(hiss(), 300 + 3000 * Math.sin(Math.PI * t / 0.55))
      * envelope(t, 0.06, 0.18) * 1.6
      + 0.35 * roar(glide(t, 180, 60, 0.5)) * envelope(t, 0.03, 0.2);
  } },
  // Something falling from a height: a whistle coming down over a growing rumble.
  "pyra-burst": { seconds: 0.75, make() {
    const hiss = noise(12);
    const filter = lowPass();
    const whistle = tone();
    return (t) => 0.5 * whistle(glide(t, 1600, 260, 0.66) * (1 + 0.02 * Math.sin(TAU * 22 * t)))
      * Math.min(1, t / 0.05) + 2.5 * filter(hiss(), 160) * Math.min(1, t / 0.66);
  } },
  // Ice forming: bright notes stepping down, with a breath of frost.
  "frost-skill": { seconds: 0.6, make() {
    const notes = [2637, 2093, 1760, 1397, 1047];
    const bells = notes.map(() => tone());
    const hiss = noise(21);
    const filter = lowPass();
    return (t) => {
      let out = 0;
      notes.forEach((hertz, i) => {
        const at = t - i * 0.055;
        out += 0.4 * bells[i](hertz) * envelope(at, 0.004, 0.09);
      });
      const white = hiss();
      return out + 0.25 * (white - filter(white, 4000)) * envelope(t, 0.02, 0.12);
    };
  } },
  // A frozen chord settling over the floor, cracking as it spreads.
  "frost-burst": { seconds: 1.3, make() {
    const chord = [523, 784, 1175, 1568, 2349].map((hertz) => ({ hertz, a: tone(), b: tone() }));
    const hiss = noise(22);
    const cracks = [0.02, 0.16, 0.27, 0.45, 0.6];
    return (t) => {
      let out = 0;
      for (const { hertz, a, b } of chord) {
        out += 0.16 * (a(hertz) + b(hertz * 1.006)) * envelope(t, 0.12, 0.42);
      }
      const white = hiss();
      for (const at of cracks) {
        out += 0.7 * white * envelope(t - at, 0.001, 0.012);
      }
      return out;
    };
  } },
  // A zap: a buzzing square wave whose pitch jumps about.
  "volt-skill": { seconds: 0.4, make() {
    const jump = noise(31);
    const buzz = tone(square);
    let hertz = 900;
    let next = 0;
    return (t) => {
      if (t >= next) {
        hertz = 700 + 900 * Math.abs(jump());
        next += 0.018;
      }
      return 0.45 * buzz(hertz * (1 - 0.6 * t)) * envelope(t, 0.005, 0.13);
    };
  } },
  // Thunder: a sharp crack, then a long rolling rumble.
  "volt-burst": { seconds: 1.4, make() {
    const hiss = noise(32);
    const filter = lowPass();
    const arc = tone(square);
    return (t) => {
      const white = hiss();
      const crack = white * envelope(t, 0.002, 0.05)
        + 0.6 * white * envelope(t - 0.11, 0.002, 0.04);
      const roll = 3.2 * filter(white, 130 + 60 * Math.sin(TAU * 5 * t)) * envelope(t, 0.08, 0.45)
        * (0.75 + 0.25 * Math.sin(TAU * 9 * t));
      return crack + roll + 0.12 * arc(110) * envelope(t, 0.01, 0.15);
    };
  } },
  // A wave rolling out: soft surf with bubbles rising through it.
  "marin-skill": { seconds: 0.65, make() {
    const hiss = noise(41);
    const filter = lowPass();
    const bubbles = [0.05, 0.14, 0.21, 0.31, 0.4].map((at, i) => ({ at, start: 260 + i * 70,
      voice: tone() }));
    return (t) => {
      let out = 2.2 * filter(hiss(), 700 + 900 * Math.sin(Math.PI * t / 0.65))
        * envelope(t, 0.14, 0.17);
      for (const { at, start, voice } of bubbles) {
        out += 0.4 * voice(glide(t - at, start, start * 2.6, 0.07)) * envelope(t - at, 0.008, 0.03);
      }
      return out;
    };
  } },
  // Rain setting in: a steady hiss full of single drops.
  "marin-burst": { seconds: 1.35, make() {
    const hiss = noise(42);
    const where = noise(43);
    const filter = lowPass();
    const drops = Array.from({ length: 22 }, (_, i) => ({
      at: 0.05 + i * 0.052 + 0.02 * where(), hertz: 900 + 800 * Math.abs(where()),
      voice: tone() }));
    return (t) => {
      const white = hiss();
      let out = 0.35 * (filter(white, 5000) - 0.6 * white * 0.3) * Math.min(1, t / 0.25)
        * Math.min(1, (1.35 - t) / 0.35);
      for (const { at, hertz, voice } of drops) {
        out += 0.3 * voice(glide(t - at, hertz, hertz * 1.8, 0.03))
          * envelope(t - at, 0.002, 0.018);
      }
      return out;
    };
  } }
};

// ---------- WAV out ----------

function render({ seconds, make }) {
  const sample = make();
  const count = Math.round(seconds * RATE);
  const values = Array.from({ length: count }, (_, i) => sample(i / RATE));
  const loudest = Math.max(...values.map(Math.abs));
  const fade = RATE * 0.02; // the last 20 ms go to silence, so nothing ends on a click
  return values.map((v, i) => (v / loudest) * PEAK * Math.min(1, i / 32, (count - 1 - i) / fade));
}

function wav(samples) {
  const out = Buffer.alloc(44 + samples.length * 2);
  out.write("RIFF", 0);
  out.writeUInt32LE(36 + samples.length * 2, 4);
  out.write("WAVEfmt ", 8);
  out.writeUInt32LE(16, 16); // size of the format block
  out.writeUInt16LE(1, 20); // PCM
  out.writeUInt16LE(1, 22); // one channel
  out.writeUInt32LE(RATE, 24);
  out.writeUInt32LE(RATE * 2, 28); // bytes a second
  out.writeUInt16LE(2, 32); // bytes a sample
  out.writeUInt16LE(16, 34); // bits a sample
  out.write("data", 36);
  out.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => out.writeInt16LE(Math.round(v * 32767), 44 + i * 2));
  return out;
}

const outDir = process.argv[2] || join(fileURLToPath(new URL("..", import.meta.url)),
  "assets/audio");
mkdirSync(outDir, { recursive: true });
for (const [name, sound] of Object.entries(SOUNDS)) {
  writeFileSync(join(outDir, name + ".wav"), wav(render(sound)));
  console.log("wrote " + name + ".wav, " + sound.seconds + " s");
}
