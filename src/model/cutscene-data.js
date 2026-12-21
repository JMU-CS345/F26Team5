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
      { type: "grantItem", gold: 150, shards: 80 },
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
      { type: "grantItem", gold: 250, shards: 120 },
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
      { type: "grantItem", gold: 400, shards: 160 },
      { type: "tint", color: [0, 0, 0], alpha: 0, frames: 30 },
      { type: "wait", frames: 30 }
    ]
  },

  // ---- Act III: the Reckoning (stage "reckoning") ----

  // The clan and the Monastery stare across the square.
  "a3-faction-war": {
    id: "a3-faction-war",
    act: 3,
    trigger: { stage: "reckoning", place: { kind: "overworld", region: 1 } },
    steps: [
      { type: "tint", color: [50, 25, 25], alpha: 55, frames: 30 },
      { type: "moveActor", actor: "Hank", from: { dx: -12, dy: -2 }, to: { dx: -5, dy: -2 }, frames: 80 },
      { type: "moveActor", actor: "Corvallo", from: { dx: 12, dy: -2 }, to: { dx: 5, dy: -2 }, frames: 80 },
      { type: "shake", frames: 20, power: 1 },
      { type: "emote", actor: "Hank", glyph: "...", frames: 50 },
      {
        type: "dialogue",
        speaker: "Hank",
        pages: [
          "Okay. Everyone. Calm down. Put the torches down. Put them down gently. Nobody has to light anything today."
        ]
      },
      {
        type: "dialogue",
        speaker: "Corvallo",
        pages: [
          "Hank, my friend, you speak of lighting things as if it were a threat. I find it comforting. It is just a Tuesday.",
          "Come back to the Monastery. We will argue it out in a room with no exits. Very civilized."
        ]
      },
      { type: "moveActor", actor: "Hank", to: { dx: -14, dy: -2 }, frames: 60 },
      { type: "moveActor", actor: "Corvallo", to: { dx: 14, dy: -2 }, frames: 60 },
      { type: "tint", color: [50, 25, 25], alpha: 0, frames: 20 }
    ]
  },

  // The Ashwife falls apart, in the order Sella announces it.
  "a3-ashwife-collapse": {
    id: "a3-ashwife-collapse",
    act: 3,
    trigger: { stage: "reckoning", place: { kind: "house", region: 0, house: "1" } },
    steps: [
      { type: "tint", color: [60, 30, 10], alpha: 50, frames: 30 },
      { type: "cameraPan", to: { col: 3, row: 6 }, frames: 60 },
      { type: "emote", actor: "Sella", glyph: "!!", frames: 50 },
      {
        type: "dialogue",
        speaker: "Sella",
        pages: [
          "You are all fired! The cast! The crew! The lights! You, the lights, I mean the actual lights. Out!",
          "Wait. Come back. Not you. The lights. The lights are fine. I'll hire the lights. I'll hire all of you."
        ]
      },
      { type: "shake", frames: 18, power: 2 },
      { type: "cameraPan", to: { col: 8, row: 4 }, frames: 60 },
      { type: "emote", actor: "Cousinel", glyph: "...", frames: 50 },
      {
        type: "dialogue",
        speaker: "Cousinel",
        pages: [
          "She will make a great artist. She has the two essential qualities: ego, and a fire extinguisher she does not use.",
          "I once cried at a funeral for the wrong man. I am familiar with disasters. This one is very lively."
        ]
      },
      { type: "cameraPan", to: "player", frames: 45 },
      { type: "tint", color: [60, 30, 10], alpha: 0, frames: 20 }
    ]
  },

  // The staged "final audition". Joram steps out of the wings.
  "a3-final-audition": {
    id: "a3-final-audition",
    act: 3,
    trigger: {
      stage: "reckoning",
      seenAll: ["a3-ashwife-collapse"],
      flagsNone: ["tribunal-done"],
      spire: STORY_SPIRE_GATE.reckoning,
      place: { kind: "house", region: 0, house: "1" }
    },
    steps: [
      { type: "tint", color: [20, 20, 35], alpha: 70, frames: 40 },
      { type: "cameraPan", to: { col: 8, row: 4 }, frames: 60 },
      { type: "emote", actor: "Cousinel", glyph: "*", frames: 50 },
      {
        type: "dialogue",
        speaker: "Cousinel",
        pages: [
          "Barrow. A final audition. A small one, in front of a small, very quiet panel. Please do not look at the exits.",
          {
            id: "ask",
            text: "Tell the room what you did. Do not act. Do the opposite of acting. Just be a man at a window.",
            choices: [
              { label: "I did it all.", goto: "all", flag: "confessed-all", skipDefault: true },
              { label: "I did nothing.", goto: "none", flag: "confessed-none" }
            ]
          },
          {
            id: "all",
            text: "Perfect. Heartbreaking. Entirely true. I wept, and I am not even in the scene.",
            choices: [{ label: "...", action: "end" }]
          },
          { id: "none", text: "Beautiful. A lie so complete it is almost a gift. The panel is not moved, but I am." }
        ]
      },
      { type: "moveActor", actor: "Joram", from: { dx: 0, dy: 7 }, to: { dx: 0, dy: 2 }, frames: 100 },
      { type: "emote", actor: "Joram", glyph: "...", frames: 60 },
      {
        type: "dialogue",
        speaker: "Joram",
        pages: [
          "Thank you. That was moving. It was also, by my notes, wrong in four places. I have all four written down.",
          "I am an Inquisitor, Barrow. Cousinel gave me a lovely seat. I do wish he had told you which one."
        ]
      },
      { type: "setFlag", flag: "tribunal-done" },
      { type: "tint", color: [20, 20, 35], alpha: 0, frames: 20 }
    ]
  },

  // The arrest. The captain comes back with her father, and with the notebook.
  "a3-arrest": {
    id: "a3-arrest",
    act: 3,
    trigger: { stage: "reckoning", flagsAll: ["tribunal-done"], flagsNone: ["arrested"], place: { kind: "overworld", region: 0 } },
    steps: [
      { type: "tint", color: [15, 20, 35], alpha: 80, frames: 40 },
      { type: "moveActor", actor: "Joram", from: { dx: 8, dy: 0 }, to: { dx: 3, dy: 0 }, frames: 90 },
      { type: "moveActor", actor: "Mossa", from: { dx: -9, dy: 0 }, to: { dx: -3, dy: 0 }, frames: 90 },
      { type: "emote", actor: "Mossa", glyph: "...", frames: 50 },
      {
        type: "dialogue",
        speaker: "Mossa",
        pages: [
          "You walked with me, Barrow. You answered everything. I wrote every word down, and every word was true.",
          "I wanted it to be a lie. I want you to know that. I wanted it to be a very good lie."
        ]
      },
      {
        type: "dialogue",
        speaker: "Joram",
        pages: [
          "Come along. Quietly, or loudly. The cell is the same, and so is the paperwork.",
          "My daughter's notebook is a fine one. It is the only reason this is gentle."
        ]
      },
      { type: "shake", frames: 14, power: 3 },
      { type: "flash", frames: 20 },
      { type: "tint", color: [0, 0, 0], alpha: 255, frames: 50 },
      { type: "title", text: "THE IRON KEEP", frames: 150 },
      { type: "setFlag", flag: "arrested" },
      { type: "enterDomain", domain: "iron-keep" },
      { type: "tint", color: [0, 0, 0], alpha: 0, frames: 30 },
      { type: "wait", frames: 20 }
    ]
  },

  // The Keep's first quiet moment: somewhere else, Fench is measuring a ring.
  "a3-keep-stinger": {
    id: "a3-keep-stinger",
    act: 3,
    trigger: { stage: "exile", flagsNone: ["keep-cleared"], place: { kind: "domain", domain: "iron-keep" } },
    steps: [
      { type: "tint", color: [30, 35, 45], alpha: 70, frames: 30 },
      { type: "moveActor", actor: "Fench", from: { dx: -9, dy: -4 }, to: { dx: -4, dy: -2 }, frames: 90 },
      { type: "emote", actor: "Fench", glyph: "hm", frames: 50 },
      {
        type: "dialogue",
        speaker: "Fench",
        pages: [
          "*in grand new robes, to nobody* Too small. Everything is too small. I will need larger rings. And a title to go on them."
        ]
      },
      { type: "moveActor", actor: "Fench", to: { dx: -12, dy: -5 }, frames: 70 },
      { type: "tint", color: [30, 35, 45], alpha: 0, frames: 20 }
    ]
  },

  // ---- Act IV opens: the Iron Keep (stage "exile") ----

  // Out of the Keep without a clear? The paperwork catches up with you, every time.
  "a4-recaptured": {
    id: "a4-recaptured",
    act: 4,
    repeatable: true,
    trigger: { stage: "exile", place: { kind: "overworld" } },
    steps: [
      { type: "tint", color: [15, 20, 35], alpha: 70, frames: 30 },
      {
        type: "dialogue",
        speaker: "Joram",
        pages: ["The paperwork caught up with you, Barrow. It always does. It is the one thing in this world that never runs."]
      },
      { type: "flash", frames: 15 },
      { type: "enterDomain", domain: "iron-keep" },
      { type: "tint", color: [15, 20, 35], alpha: 0, frames: 20 }
    ]
  },

  // The wall, the wind, and the long way down.
  "a4-breakout": {
    id: "a4-breakout",
    act: 4,
    trigger: { flagsAll: ["keep-cleared"], flagsNone: ["keep-escaped"], place: { kind: "domain", domain: "iron-keep" } },
    steps: [
      { type: "tint", color: [200, 210, 230], alpha: 90, frames: 30 },
      { type: "wait", frames: 40 },
      { type: "shake", frames: 24, power: 2 },
      { type: "flash", frames: 30 },
      { type: "tint", color: [0, 0, 0], alpha: 255, frames: 60 },
      { type: "title", text: "ACT IV: THE EXILE", frames: 150 },
      { type: "setFlag", flag: "keep-escaped" },
      { type: "teleport", region: 2 },
      { type: "tint", color: [0, 0, 0], alpha: 0, frames: 40 },
      { type: "wait", frames: 20 }
    ]
  },

  // ---- Act IV: the Final Curtain (stage "curtain") ----

  // Winters later, in the outer wastes. Two false names and a kettle.
  "a4-timeskip": {
    id: "a4-timeskip",
    act: 4,
    trigger: { stage: "curtain", flagsNone: ["timeskip"], place: { kind: "overworld", region: 2 } },
    steps: [
      { type: "tint", color: [30, 30, 40], alpha: 140, frames: 20 },
      { type: "title", text: "SOME WINTERS LATER", frames: 170 },
      { type: "tint", color: [200, 200, 215], alpha: 30, frames: 40 },
      { type: "moveActor", actor: "Sella", from: { dx: -8, dy: -2 }, to: { dx: -2, dy: -1 }, frames: 90 },
      {
        type: "dialogue",
        speaker: "Sella",
        pages: [
          "Clem. The kettle. You are staring at the door again.",
          "Nobody is coming. We have a cabin, a goat and two false names. It is the most boring thing I have ever done, and I hate how much I like it.",
          "Kestrel is a ridiculous name, by the way. Whose idea was Kestrel? Oh. Mine."
        ]
      },
      { type: "moveActor", actor: "Sella", to: { dx: -9, dy: -2 }, frames: 80 },
      { type: "setFlag", flag: "timeskip" },
      { type: "tint", color: [200, 200, 215], alpha: 0, frames: 30 }
    ]
  },

  // The baron's speech, to a street that is not listening.
  "a4-baron-fench": {
    id: "a4-baron-fench",
    act: 4,
    trigger: { stage: "curtain", seenAll: ["a4-timeskip"], place: { kind: "overworld", region: 0 } },
    steps: [
      { type: "tint", color: [60, 45, 15], alpha: 40, frames: 30 },
      { type: "cameraPan", to: { col: 46, row: 58 }, frames: 90 },
      { type: "emote", actor: "Fench", glyph: "!", frames: 50 },
      {
        type: "dialogue",
        speaker: "Fench",
        pages: [
          "Citizens! Honest coin! I stand before you a humble baron of the new Guild, a man cleansed by the scandal that ruined better men!",
          "Some of you remember me as a pebble. I am now a boulder with a pension. Applause is optional. It will be noted."
        ]
      },
      { type: "cameraPan", to: "player", frames: 60 },
      { type: "tint", color: [60, 45, 15], alpha: 0, frames: 20 }
    ]
  },

  // Hank's empire, in the room where it began.
  "a4-hank-empire": {
    id: "a4-hank-empire",
    act: 4,
    trigger: { stage: "curtain", place: { kind: "house", region: 1, house: "1" } },
    steps: [
      { type: "tint", color: [40, 30, 20], alpha: 60, frames: 30 },
      { type: "cameraPan", to: { col: 6, row: 5 }, frames: 60 },
      { type: "moveActor", actor: "Hank", from: { col: 6, row: 9 }, to: { col: 6, row: 5 }, frames: 90 },
      { type: "emote", actor: "Hank", glyph: "...", frames: 60 },
      {
        type: "dialogue",
        speaker: "Hank",
        pages: [
          "It's gone. The clan, the Monastery, the Reorganization. All of it. I have forty fruit baskets and no one to give them to.",
          "I'm so sorry about everything. I mean it. Also, please: would you like a fruit basket? Please say yes."
        ]
      },
      { type: "cameraPan", to: "player", frames: 50 },
      { type: "tint", color: [40, 30, 20], alpha: 0, frames: 20 }
    ]
  },

  // The Playhouse, boarded for the winter.
  "a4-cousinel-ruin": {
    id: "a4-cousinel-ruin",
    act: 4,
    trigger: { stage: "curtain", place: { kind: "house", region: 0, house: "1" } },
    steps: [
      { type: "tint", color: [25, 25, 35], alpha: 80, frames: 30 },
      { type: "cameraPan", to: { col: 8, row: 4 }, frames: 70 },
      { type: "emote", actor: "Cousinel", glyph: "...", frames: 60 },
      {
        type: "dialogue",
        speaker: "Cousinel",
        pages: [
          "The Playhouse is boarded up for the winter, and for the scandal. I am writing a confession play. I play all the parts.",
          "A baron has taken the Grand Playhouse for opening night. He asked for you by name. I fear it is not a compliment."
        ]
      },
      { type: "cameraPan", to: "player", frames: 50 },
      { type: "tint", color: [25, 25, 35], alpha: 0, frames: 20 }
    ]
  },

  // The invitation arrives once everyone has been seen, and the third Spire floor is done.
  "a4-summons": {
    id: "a4-summons",
    act: 4,
    trigger: {
      stage: "curtain",
      seenAll: ["a4-baron-fench", "a4-hank-empire", "a4-cousinel-ruin"],
      flagsNone: ["playhouse-open"],
      spire: STORY_SPIRE_GATE.curtain,
      place: { kind: "overworld" }
    },
    steps: [
      { type: "tint", color: [60, 45, 20], alpha: 40, frames: 20 },
      { type: "moveActor", actor: "Cousinel", from: { dx: 9, dy: 0 }, to: { dx: 3, dy: 0 }, frames: 90 },
      {
        type: "dialogue",
        speaker: "Cousinel",
        pages: [
          "A letter, Barrow. Gilt edge. It smells like ambition and a new hat. The baron expects you at the Grand Playhouse.",
          "Come to the Playhouse when you are ready, and I will open the way. Do wear something dark. It is that kind of night."
        ]
      },
      { type: "moveActor", actor: "Cousinel", to: { dx: 12, dy: 0 }, frames: 70 },
      { type: "setFlag", flag: "playhouse-open" },
      { type: "tint", color: [60, 45, 20], alpha: 0, frames: 20 }
    ]
  },

  // The Grand Playhouse, before the waves: the baron in the royal box.
  "a4-grand-arrival": {
    id: "a4-grand-arrival",
    act: 4,
    trigger: { flagsNone: ["playhouse-cleared"], place: { kind: "domain", domain: "grand-playhouse" } },
    steps: [
      { type: "tint", color: [70, 20, 30], alpha: 70, frames: 30 },
      { type: "moveActor", actor: "Fench", from: { dx: 4, dy: -9 }, to: { dx: 2, dy: -5 }, frames: 90 },
      { type: "emote", actor: "Fench", glyph: "!", frames: 40 },
      {
        type: "dialogue",
        speaker: "Fench",
        pages: [
          "Barrow! My oldest friend, my newest nemesis. The house is full and the critics are very kind. Do try not to ruin it.",
          "Tonight, justice. Tonight, honest coin. Tonight, an ending, and I would so like to be on the right side of it."
        ]
      },
      { type: "moveActor", actor: "Fench", to: { dx: 4, dy: -12 }, frames: 70 },
      { type: "tint", color: [70, 20, 30], alpha: 0, frames: 20 }
    ]
  },

  // The Grand Playhouse is quiet. Someone says his name.
  "a4-showdown": {
    id: "a4-showdown",
    act: 4,
    trigger: { flagsAll: ["playhouse-cleared"], flagsNone: ["finale-done"], place: { kind: "domain", domain: "grand-playhouse" } },
    steps: [
      { type: "tint", color: [0, 0, 0], alpha: 255, frames: 40 },
      { type: "wait", frames: 90 },
      { type: "moveActor", actor: "Sella", from: { dx: -6, dy: 4 }, to: { dx: -2, dy: 1 }, frames: 80 },
      {
        type: "dialogue",
        speaker: "Sella",
        pages: ["Barrow?"]
      },
      { type: "setFlag", flag: "finale-done" },
      { type: "teleport", region: 0 },
      { type: "tint", color: [0, 0, 0], alpha: 0, frames: 60 },
      { type: "wait", frames: 20 }
    ]
  },

  // The Legend of Barrow: a play in which he is tall, kind and never hid a thing.
  "e1-legend": {
    id: "e1-legend",
    act: 5,
    trigger: { stage: "legend", flagsNone: ["legend-seen"], place: { kind: "house", region: 0, house: "1" } },
    steps: [
      { type: "tint", color: [90, 60, 20], alpha: 50, frames: 30 },
      { type: "flash", frames: 20 },
      { type: "title", text: "THE LEGEND OF BARROW", frames: 170 },
      { type: "cameraPan", to: { col: 8, row: 4 }, frames: 60 },
      { type: "emote", actor: "Cousinel", glyph: "!", frames: 50 },
      {
        type: "dialogue",
        speaker: "Cousinel",
        pages: [
          "Gather, gather! Tonight, the true story of Barrow, a noble hero who saved Thornvale from a great and terrible wickedness!",
          "He loved his town. He loved a kind captain. He loved his friends, who were many, and who all, for the record, loved him."
        ]
      },
      { type: "cameraPan", to: { col: 3, row: 6 }, frames: 50 },
      { type: "emote", actor: "Sella", glyph: "<3", frames: 50 },
      {
        type: "dialogue",
        speaker: "Sella",
        pages: [
          "In the play he is tall. He never once hid anything under a napkin. They save that for the second act."
        ]
      },
      { type: "moveActor", actor: "Fench", from: { dx: 7, dy: 2 }, to: { dx: 3, dy: 0 }, frames: 80 },
      {
        type: "dialogue",
        speaker: "Fench",
        pages: ["I was his dearest friend, and a pillar of the Guild. I am played by a handsome man. It is the great honor of my life."]
      },
      { type: "moveActor", actor: "Fench", to: { dx: 9, dy: 2 }, frames: 60 },
      { type: "cameraPan", to: { col: 8, row: 4 }, frames: 50 },
      {
        type: "dialogue",
        speaker: "Cousinel",
        pages: [
          "And the audience wept, and rose, and applauded, and went home to sleep soundly. Which, if you think about it, is the saddest part."
        ]
      },
      { type: "tint", color: [0, 0, 0], alpha: 255, frames: 60 },
      { type: "title", text: "THE END", frames: 150 },
      { type: "setFlag", flag: "legend-seen" },
      { type: "grantItem", legendary: "gravemaul" },
      { type: "credits" }
    ]
  }
});
