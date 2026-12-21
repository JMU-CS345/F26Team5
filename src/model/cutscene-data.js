// The cutscene scripts, by id. The engine that plays them is cutscene-engine.js and the rules for
// when one is due are in cutscene-triggers.js; the full design is docs/BARROW_CUTSCENES_AND_ENDGAME_PLAN.md.
//
// A script is { id, act, trigger, repeatable?, next?, steps }.
//   trigger  { stage?, flagsAll?, flagsNone?, bossesAll?, spire?: { floor, stars }, seenAll?, place? }
//            place is { kind: "overworld" | "house" | "dungeon" | "domain", region?, house?, domain? }
//   next     the id of a scene to play straight after this one
// Pages stay within 170 characters and choice labels within 26, and every page with several
// choices marks one skipDefault (the choice a skip takes). Dialogue is original, in the same dry
// tone as story-lines.js.

const CUTSCENES = Object.freeze({
  "a1-playhouse-arrival": {
    id: "a1-playhouse-arrival",
    act: 1,
    trigger: { stage: "contract", place: { kind: "house", region: 0, house: "1" } },
    steps: [
      { type: "tint", color: [30, 20, 40], alpha: 50, frames: 30 },
      { type: "cameraPan", to: { col: 8, row: 4 }, frames: 60 },
      { type: "emote", actor: "Cousinel", glyph: "!", frames: 50 },
      {
        type: "dialogue",
        speaker: "Cousinel",
        pages: [
          "Ah. The door opens and the room holds its breath. Do you know why? Because I am in it.",
          "Sit. Watch. Do not, under any circumstances, applaud before I have finished."
        ]
      },
      { type: "cameraPan", to: { col: 3, row: 6 }, frames: 50 },
      { type: "emote", actor: "Sella", glyph: "...", frames: 45 },
      {
        type: "dialogue",
        speaker: "Sella",
        pages: [
          "Don't look at me. Look at the stage. Preferably at the part where I am standing."
        ]
      },
      { type: "cameraPan", to: "player", frames: 45 },
      { type: "tint", color: [30, 20, 40], alpha: 0, frames: 20 }
    ]
  },

  // The Mossy Cellars boss is dead and the room is quiet. Hank walks in and pays.
  "a1-cellars-aftermath": {
    id: "a1-cellars-aftermath",
    act: 1,
    trigger: { bossesAll: [0], place: { kind: "dungeon", region: 0 } },
    steps: [
      { type: "tint", color: [20, 20, 30], alpha: 70, frames: 30 },
      { type: "moveActor", actor: "Hank", from: { dx: -8, dy: 0 }, to: { dx: -2, dy: 0 }, frames: 100 },
      { type: "emote", actor: "Hank", glyph: "...", frames: 50 },
      {
        type: "dialogue",
        speaker: "Hank",
        pages: [
          "Mm. Very quiet in here now. Somebody was thorough. Some of those were ours, I think, but who's counting?",
          "Mister Pazzik will be thrilled. I'll tell him you were efficient. I'll leave out the 'enthusiastic'."
        ]
      },
      { type: "grantItem", gold: 150 },
      { type: "moveActor", actor: "Hank", to: { dx: -9, dy: 0 }, frames: 90 },
      { type: "tint", color: [20, 20, 30], alpha: 0, frames: 20 }
    ]
  },

  // The Archmage is dead; the Playhouse is full for opening night.
  "a1-opening-night": {
    id: "a1-opening-night",
    act: 1,
    trigger: { flagsAll: ["cleared"], place: { kind: "house", region: 0, house: "1" } },
    steps: [
      { type: "tint", color: [70, 45, 10], alpha: 45, frames: 20 },
      { type: "flash", frames: 20 },
      { type: "cameraPan", to: { col: 8, row: 4 }, frames: 60 },
      { type: "emote", actor: "Cousinel", glyph: "!", frames: 50 },
      {
        type: "dialogue",
        speaker: "Cousinel",
        pages: [
          "Curtain call, Barrow. Do not bow. Stand there and let them wonder what you did.",
          "Applause is only the sound of strangers agreeing not to ask."
        ]
      },
      { type: "cameraPan", to: { col: 3, row: 6 }, frames: 50 },
      { type: "emote", actor: "Sella", glyph: "!", frames: 45 },
      {
        type: "dialogue",
        speaker: "Sella",
        pages: [
          "I would be furious if that weren't the best thing I have ever seen. Do not tell anyone I said that."
        ]
      },
      { type: "cameraPan", to: "player", frames: 45 },
      { type: "flash", frames: 15 },
      { type: "tint", color: [70, 45, 10], alpha: 0, frames: 20 }
    ]
  },

  // Mossa asked for a walk, and Barrow went. Act I ends on an empty road.
  "a1-mossa-walk": {
    id: "a1-mossa-walk",
    act: 1,
    trigger: { flagsAll: ["mossa-walk"], flagsNone: ["act1-done"] },
    steps: [
      { type: "tint", color: [10, 15, 30], alpha: 60, frames: 30 },
      {
        type: "dialogue",
        speaker: "Mossa",
        pages: [
          "Good. Walk slowly. I like to hear people think.",
          "Take your time with the answers. We have a long road, and I brought a very large notebook."
        ]
      },
      { type: "moveActor", actor: "Mossa", to: { dx: 9, dy: 0 }, frames: 140 },
      { type: "wait", frames: 40 },
      { type: "tint", color: [0, 0, 0], alpha: 255, frames: 60 },
      { type: "title", text: "ACT II", frames: 150 },
      { type: "setFlag", flag: "act1-done" },
      { type: "tint", color: [0, 0, 0], alpha: 0, frames: 30 },
      { type: "wait", frames: 30 }
    ]
  }
});
