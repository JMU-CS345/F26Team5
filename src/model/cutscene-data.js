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
  },

  // ---- Act II: the Monastery and the Feral Guild (stage "monastery") ----

  // Barrow tries to go legit.
  "a2-going-legit": {
    id: "a2-going-legit",
    act: 2,
    trigger: { stage: "monastery", place: { kind: "house", region: 0, house: "1" } },
    steps: [
      { type: "tint", color: [40, 30, 20], alpha: 40, frames: 30 },
      { type: "cameraPan", to: { col: 8, row: 4 }, frames: 60 },
      { type: "emote", actor: "Cousinel", glyph: "...", frames: 50 },
      {
        type: "dialogue",
        speaker: "Cousinel",
        pages: [
          "A real part, Barrow? Not a lead, not a corpse? You have grown so modest I hardly recognize your suffering.",
          {
            id: "ask",
            text: "I have a part for you. A small one. You will be Third Gentleman, and you will carry a tray.",
            choices: [
              { label: "I'll carry the tray.", goto: "yes", flag: "legit-tray", skipDefault: true },
              { label: "I wanted lines.", goto: "no", flag: "legit-lines" }
            ]
          },
          {
            id: "yes",
            text: "Splendid. Hold it as if you are hiding something. You already know how.",
            choices: [{ label: "...", action: "end" }]
          },
          { id: "no", text: "Lines are for people with nothing to hide. Take the tray." }
        ]
      },
      { type: "cameraPan", to: { col: 3, row: 6 }, frames: 50 },
      { type: "emote", actor: "Sella", glyph: "?", frames: 45 },
      {
        type: "dialogue",
        speaker: "Sella",
        pages: ["He gets a tray. I get a monologue. We are both being punished, and only one of us knows it."]
      },
      { type: "cameraPan", to: "player", frames: 45 },
      { type: "tint", color: [40, 30, 20], alpha: 0, frames: 20 }
    ]
  },

  // Fench has been thinking about the captain.
  "a2-fench-leverage": {
    id: "a2-fench-leverage",
    act: 2,
    trigger: { stage: "monastery", seenAll: ["a2-going-legit"], place: { kind: "overworld", region: 0 } },
    steps: [
      { type: "tint", color: [20, 25, 40], alpha: 45, frames: 30 },
      { type: "cameraPan", to: { col: 46, row: 58 }, frames: 90 },
      { type: "emote", actor: "Fench", glyph: "...", frames: 50 },
      {
        type: "dialogue",
        speaker: "Fench",
        pages: [
          "Barrow, my boy. A tray. I saw. Very convincing. I almost believed a man could change.",
          "Captain Mossa went for a walk and did not come back. I know a lot about walks. I am a very discreet man.",
          "Discretion costs, though. One job. A tavern, a brawler, some friends of Hank. Then my discretion becomes a hobby."
        ]
      },
      { type: "cameraPan", to: "player", frames: 60 },
      { type: "tint", color: [20, 25, 40], alpha: 0, frames: 20 }
    ]
  },

  // Hank and Corvallo, agreeing at length.
  "a2-alliance": {
    id: "a2-alliance",
    act: 2,
    trigger: { stage: "monastery", place: { kind: "house", region: 1, house: "1" } },
    steps: [
      { type: "tint", color: [60, 30, 40], alpha: 40, frames: 30 },
      { type: "cameraPan", to: { col: 4, row: 4 }, frames: 60 },
      { type: "moveActor", actor: "Hank", from: { col: 6, row: 9 }, to: { col: 5, row: 5 }, frames: 80 },
      {
        type: "dialogue",
        speaker: "Corvallo",
        pages: [
          "Hank is a delight. He agrees with everything I say, and then with the opposite, and I never feel lied to.",
          "The Monastery and the clan are partners now. Partners is a lovely word. It has 'part' in it. I do so like parts."
        ]
      },
      {
        type: "dialogue",
        speaker: "Hank",
        pages: [
          "Corvallo and I have so much in common! We love contracts. We love peace. We love, um. Leverage.",
          "I'm only worried he will notice I'm worried. Anyway! A tavern job, if you're free. No pressure. Some pressure."
        ]
      },
      { type: "moveActor", actor: "Hank", to: { col: 6, row: 9 }, frames: 70 },
      { type: "cameraPan", to: "player", frames: 50 },
      { type: "tint", color: [60, 30, 40], alpha: 0, frames: 20 }
    ]
  },

  // Rook and Lilt, before the waves.
  "a2-tavern-arrival": {
    id: "a2-tavern-arrival",
    act: 2,
    trigger: { flagsNone: ["feral-cleared"], place: { kind: "domain", domain: "feral-tavern" } },
    steps: [
      { type: "tint", color: [60, 35, 15], alpha: 50, frames: 20 },
      { type: "moveActor", actor: "Rook", from: { dx: 8, dy: -4 }, to: { dx: 3, dy: -2 }, frames: 80 },
      { type: "moveActor", actor: "Lilt", from: { dx: -8, dy: -6 }, to: { dx: -3, dy: -3 }, frames: 70 },
      { type: "emote", actor: "Rook", glyph: "*crack*", frames: 50 },
      {
        type: "dialogue",
        speaker: "Rook",
        pages: [
          "A bounty, is it? Third this week. They keep sending thinner ones.",
          "I would explain that I cannot be killed, but it works better as a surprise."
        ]
      },
      {
        type: "dialogue",
        speaker: "Lilt",
        pages: ["Uncle says nothing can fell him. I'd like to test that. For science. And for the rent."]
      },
      { type: "moveActor", actor: "Rook", to: { dx: 12, dy: -6 }, frames: 60 },
      { type: "moveActor", actor: "Lilt", to: { dx: -12, dy: -8 }, frames: 60 },
      { type: "tint", color: [60, 35, 15], alpha: 0, frames: 20 }
    ]
  },

  // The tavern is quiet. Rook gets up again.
  "a2-tavern-aftermath": {
    id: "a2-tavern-aftermath",
    act: 2,
    trigger: { flagsAll: ["feral-cleared"], place: { kind: "domain", domain: "feral-tavern" } },
    steps: [
      { type: "tint", color: [60, 35, 15], alpha: 50, frames: 20 },
      { type: "setPose", actor: "Rook", pose: "down" },
      { type: "moveActor", actor: "Rook", from: { dx: 3, dy: -2 }, to: { dx: 3, dy: -2 }, frames: 10 },
      { type: "moveActor", actor: "Lilt", from: { dx: -9, dy: -4 }, to: { dx: -2, dy: -2 }, frames: 70 },
      { type: "wait", frames: 40 },
      { type: "setPose", actor: "Rook", pose: "idle" },
      { type: "emote", actor: "Rook", glyph: "Ow.", frames: 50 },
      {
        type: "dialogue",
        speaker: "Rook",
        pages: [
          "Ow. Again. Oh, that one was good. I felt that one in my teeth.",
          "That makes ten. I counted. Lilt is counting for the paperwork. Lilt, how many was that?"
        ]
      },
      {
        type: "dialogue",
        speaker: "Lilt",
        pages: ["Ten. He is limping the right way, this time. Take the money, Barrow, and the sword. Uncle wants it gone."]
      },
      { type: "grantItem", gold: 250 },
      { type: "grantItem", legendary: "emberbrand" },
      { type: "moveActor", actor: "Rook", to: { dx: 12, dy: -6 }, frames: 90 },
      { type: "moveActor", actor: "Lilt", to: { dx: -12, dy: -6 }, frames: 70 },
      { type: "tint", color: [60, 35, 15], alpha: 0, frames: 20 }
    ]
  },

  // Fench sends Barrow after Hank, and tells someone else first.
  "a2-fench-betrayal": {
    id: "a2-fench-betrayal",
    act: 2,
    trigger: {
      stage: "monastery",
      flagsNone: ["monastery-open"],
      spire: STORY_SPIRE_GATE.monastery,
      place: { kind: "house", region: 2, house: "2" }
    },
    steps: [
      { type: "tint", color: [30, 20, 30], alpha: 50, frames: 30 },
      { type: "moveActor", actor: "Fench", from: { dx: -6, dy: 3 }, to: { dx: -2, dy: 0 }, frames: 80 },
      { type: "emote", actor: "Fench", glyph: "!", frames: 40 },
      {
        type: "dialogue",
        speaker: "Fench",
        pages: [
          "Barrow! Hank is held up at the Monastery. Corvallo's people have him, very politely. Politely is the worst way.",
          "I would go myself, but I'm a pebble. Pebbles don't raid. Go and bring him back."
        ]
      },
      { type: "moveActor", actor: "Fench", to: { dx: -8, dy: 4 }, frames: 70 },
      {
        type: "dialogue",
        speaker: "Fench",
        pages: [
          "*to the fireplace* He took it. Yes, Corvallo. He's on his way. Remember our arrangement. Ten percent."
        ]
      },
      { type: "setFlag", flag: "monastery-open" },
      { type: "tint", color: [30, 20, 30], alpha: 0, frames: 20 }
    ]
  },

  // The raid. The room is quiet, and so is Barrow.
  "a2-monastery-raid": {
    id: "a2-monastery-raid",
    act: 2,
    trigger: { flagsAll: ["raid-cleared"], flagsNone: ["raid-done"], place: { kind: "domain", domain: "monastery" } },
    steps: [
      { type: "tint", color: [30, 25, 45], alpha: 100, frames: 30 },
      { type: "wait", frames: 60 },
      { type: "cameraPan", to: { col: 15, row: 9 }, frames: 120 },
      { type: "moveActor", actor: "Hank", from: { col: 15, row: 17 }, to: { col: 15, row: 12 }, frames: 90 },
      { type: "emote", actor: "Hank", glyph: "...", frames: 60 },
      {
        type: "dialogue",
        speaker: "Hank",
        pages: [
          "Barrow? Okay. Wow. So that is... everyone. That was everyone.",
          {
            id: "ask",
            text: "Courtesy question: are we still friends? Please say yes. Please nod.",
            choices: [
              { label: "(Nod.)", goto: "nod", flag: "hank-spared", skipDefault: true },
              { label: "(Say nothing.)", goto: "quiet", flag: "hank-cold" }
            ]
          },
          {
            id: "nod",
            text: "Great. Love that. I'm going to walk backwards now. Out of respect.",
            choices: [{ label: "...", action: "end" }]
          },
          { id: "quiet", text: "Cool. Cool cool cool. I'll see myself out. Through the window." }
        ]
      },
      { type: "branch", ifFlag: "hank-cold", then: [{ type: "shake", frames: 12, power: 2 }] },
      { type: "moveActor", actor: "Hank", to: { col: 15, row: 17 }, frames: 90 },
      { type: "tint", color: [0, 0, 0], alpha: 255, frames: 60 },
      { type: "title", text: "ACT III: THE RECKONING", frames: 150 },
      { type: "setFlag", flag: "raid-done" },
      { type: "grantItem", gold: 400 },
      { type: "tint", color: [0, 0, 0], alpha: 0, frames: 30 },
      { type: "wait", frames: 30 }
    ]
  }
});
