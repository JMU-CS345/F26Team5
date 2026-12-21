// How the wider roster looks: a palette and three choices per character, which
// tools/make-party-art.mjs (with tools/party-looks.mjs) turns into assets/player/party/<id>-tall.png
// and <id>-short.png. The first four (Pyra, Frost, Volt, Marin) are drawn by hand there and are not
// listed. Plain data, no dependencies, so the tool can read it without the rest of the game.
//   hair    "short", "long", "spiky" or "bun"
//   hat     "none", "pointed", "hood", "band" or "feather"
//   outfit  "none", "cape", "pauldrons" or "scarf"
// Add a row here, add the character to CHARACTER_DEFS and CHARACTER_ABILITIES, add the two sheet
// paths to PLAYER_ART (player-art.js), then run: node tools/make-party-art.mjs

const CHARACTER_LOOKS = Object.freeze({
  zephra: Object.freeze({
    hair: "long", hat: "feather", outfit: "scarf",
    palette: Object.freeze({ hair: "#2f9d8a", hairLight: "#6fd9c0", accent: "#f2e6b0", accentDark: "#c7b66a",
      cloth: "#2f9d8a", clothDark: "#1f6e62", trim: "#f2e6b0" })
  }),
  aerin: Object.freeze({
    hair: "short", hat: "band", outfit: "cape",
    palette: Object.freeze({ hair: "#cfe8e0", hairLight: "#f4fffb", accent: "#3fbf9f", accentDark: "#24826b",
      cloth: "#9fdcc8", clothDark: "#5fa890", trim: "#fcfcfc" })
  }),
  terrak: Object.freeze({
    hair: "short", hat: "none", outfit: "pauldrons",
    palette: Object.freeze({ hair: "#5a3a1c", hairLight: "#8a5e30", accent: "#d9a441", accentDark: "#9a6f1f",
      cloth: "#b88a3a", clothDark: "#7a5a20", trim: "#f0d078" })
  }),
  onyxa: Object.freeze({
    hair: "bun", hat: "pointed", outfit: "none",
    palette: Object.freeze({ hair: "#2a2438", hairLight: "#5a5078", accent: "#d9a441", accentDark: "#9a6f1f",
      cloth: "#7a5a2c", clothDark: "#4a3418", trim: "#f0d078" })
  }),
  ashka: Object.freeze({
    hair: "spiky", hat: "band", outfit: "pauldrons",
    palette: Object.freeze({ hair: "#8c1c10", hairLight: "#e8502c", accent: "#fcc800", accentDark: "#b88a00",
      cloth: "#5a1a14", clothDark: "#380e0a", trim: "#fcc800" })
  }),
  nivara: Object.freeze({
    hair: "long", hat: "hood", outfit: "cape",
    palette: Object.freeze({ hair: "#dff4ff", hairLight: "#ffffff", accent: "#6cc8f0", accentDark: "#3a8cb8",
      cloth: "#4a78c0", clothDark: "#2c4c8c", trim: "#dff4ff" })
  }),
  brontel: Object.freeze({
    hair: "spiky", hat: "none", outfit: "scarf",
    palette: Object.freeze({ hair: "#f2d23c", hairLight: "#fff6a8", accent: "#7a4cd8", accentDark: "#4a2c98",
      cloth: "#7a4cd8", clothDark: "#4a2c98", trim: "#f2d23c" })
  }),
  merrow: Object.freeze({
    hair: "bun", hat: "feather", outfit: "none",
    palette: Object.freeze({ hair: "#1c3c78", hairLight: "#4a78c8", accent: "#f0f8ff", accentDark: "#9ab8dc",
      cloth: "#2a5cc0", clothDark: "#1c3c78", trim: "#f0f8ff" })
  })
});
