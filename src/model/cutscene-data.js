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
  }
});
