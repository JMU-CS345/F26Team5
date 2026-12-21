# Barrow: cutscene system and the complete story (Seasons 1–4)

Planning document for Sprint 10 (`scrum/planning/sprint-10-planning.md`). Nothing here is implemented yet.

## Context

Season 1 of the Barrow story is merged (`docs/BARRY_STORY_PLAN.md`). It lives in:
- `src/model/story.js` and `src/model/story-lines.js`
- the four derived stages `contract → two-lives → loose-ends → finale`
- `storyProgress.flags` (save v6)

It is told only through NPC talk. There is no cutscene layer, and the story ends at the Archmage. The
user wants three things:
1. a cutscene engine that fits the MVC split and can be fully tested in headless Jasmine;
2. Act I turning points restaged as cutscenes;
3. Acts II–IV (Seasons 2–4) as an original, darkly comic fantasy continuation.

**Decisions already made (from the user):**
- **Acts II–IV happen after the main run is cleared, in the same world.** Each act's climax unlocks
  with the matching Chaos Spire floor (1, 2 or 3). The Monastery, the Feral Tavern, the Iron Keep and
  the Grand Playhouse are bespoke **story domains**, built like the Skull Domain. Season 1's
  mapping and lines are not changed.
- **File the work as Sprint 10.** Sprint 9 (HUD and debug-menu trim) is closed. **PRs #36 and #40
  are already merged into `main`**, so this design targets `main`: the new HUD (`HUD` in
  `ui-manager.js`) and the trimmed debug menu with **Unlock all**.
- **The Monastery climax is a fight, then a cutscene.** The player clears a hard wave room, and the
  cutscene shows only the silent aftermath. Violence stays implied, as in Season 1.

The sprint report is `scrum/planning/sprint-10-planning.md`. Implementation starts after this document merges.

---

## 1. Executive summary and creative direction

- **Tone** is the Season 1 house rule. It is dry, deadpan and polite about terrible things.
  Barrow says almost nothing; everyone else talks too much. Violence happens either in the player's
  own play or offscreen (a cut to black, one sound, the aftermath). No show lines are quoted, and
  every name is a fantasy rename.
- **Cutscenes are short and in-engine.** Each runs 10–40 seconds in the live room: letterbox bars,
  NPC sprites as actors, the existing dialogue box with a portrait plate, and camera pans, shakes,
  flashes and tints. Most are under 12 steps and no more than 6 dialogue pages. There are 4 title
  cards, one per act.
- **Engine principles:**
  1. **Pure model.** Scripts and engine are in `src/model/` with no p5 calls.
  2. **Triggers are checked conditions, not events.** A cutscene is due when its condition holds on
     `storyProgress` and its seen marker is not set. This matches the existing "derive the stage,
     no event system" rule.
  3. **Effects are applied together.** `setFlag`, `grantItem` and `enterDomain` are collected during
     playback. They are applied together, with the seen marker and `autosavePending`, only when the
     scene finishes or is skipped. Skipping can therefore never soft-lock the story, and a reload
     mid-scene can never grant an item twice.
  4. **Reuse what exists.** Dialogue goes through `DialogueBox`. Actors are `Npc` objects drawn by
     `drawNpcBody`. The portrait plate is `drawHudPartyFrame`. The world stops through the existing
     `halted` path in `run.update`.
- **New cast** (fantasy renames, consistent with Season 1):

| Role (show analogue) | In game | Notes |
|---|---|---|
| Bolivian leader (Cristobal) | **Corvallo** | charming new Bellvane warlord, runs the Monastery; Hank's uneasy ally |
| Ronny / Lily | **Rook the Unfelled** / **Lilt** | tavern brawler who will not stay down; his cursed acrobat niece |
| Jim Moss | **Inquisitor Joram Mossa** | Mossa's father, quiet and patient |
| Fuches as "The Raven" | **Guild-Baron Fench** | Fench, rebranded as a self-righteous baron |
| Barry's and Sally's aliases | **"Clem"** and **"Kestrel"** | their Act IV false names in the Outer Wastes |
| Sally's show | ***The Ashwife*** | Sella's guild play, which collapses in Act III |

---

## 2. Narrative beat sheet (Seasons 1–4)

**New derived stages** are appended to `STORY_STAGES` in `story.js`. They are never stored; each is
computed from flags, like the current four.

| Stage id | Condition (all derived) | Act |
|---|---|---|
| contract, two-lives, loose-ends, finale | unchanged | I |
| `monastery` | flag `act1-done` (which needs `bossesBeaten` to include 2 **and** `mainRunCleared`) | II |
| `reckoning` | flag `raid-done` | III |
| `exile` | flag `arrested`, not yet `keep-escaped` | IV-a |
| `curtain` | `keep-escaped` | IV-b |
| `legend` | `finale-done` | Epilogue |

**Unlock all** sets `mainRunCleared` but no flags, so it still does not move the story (see the
`debug-menu.spec.js` Unlock all block).

**Spire gate:** the floor's best stars, `storyProgress.spire[floor] ≥ 1`. The threshold is open
question 1.

| # | Act / beat | Fantasy location | Trigger | Type | Rewards / unlocks |
|---|---|---|---|---|---|
| A1-1 | Arriving at the acting guild | Thornvale, The Playhouse (house) | enter the Playhouse, stage `contract` | in-engine: pan across the stage to Cousinel, Sella emotes | none |
| A1-2 | First job gone wrong | Mossy Cellars boss room | `bossesBeaten` includes 0, in that dungeon, room clear | aftermath: Hank walks in on the bodies of "some of ours" | 150 gold |
| A1-3 | Opening night | The Playhouse | enter the Playhouse with `mainRunCleared` | in-engine curtain call: flash, bows | none |
| A1-4 | Mossa's fate | Thornvale road (region 0 outdoors) | flag `mossa-walk` (new choice on Mossa's cleared page) | walk-off: two actors leave, the camera holds on an empty road, cut to black, one sound, title card "ACT II" | sets `act1-done` → `monastery` |
| A2-1 | Going legit | The Playhouse | enter, stage `monastery` | in-engine: Cousinel mourns "a critic who stopped coming"; Barrow asks for a real part | none |
| A2-2 | Fench pushes back | Thornvale outdoors | region 0, after A2-1 seen | in-engine: Fench hints he knows about the captain, and that is leverage | none |
| A2-3 | Hank's uneasy alliance | Autumn Hollow, Pazzik's Parlour | enter the Parlour, stage `monastery` | in-engine: Hank and Corvallo agree on everything at length | unlocks the Feral Tavern job (Hank's dialogue `job` action) |
| A2-4 | The feral bounty | Feral Tavern (story domain) | enter the domain | arrival: Rook cracks his neck, Lilt on the rafters | none |
| A2-5 | The bounty aftermath | Feral Tavern | domain cleared (flag `feral-cleared`) | aftermath: Rook gets up *again* and limps off whistling | 1 existing legendary (picked in the PR) |
| A2-6 | Fench's betrayal | Ashen Peak, Last Inn | stage `monastery`, spire[1] ≥ 1 | in-engine: Fench says Hank is held at the Monastery; a cut shows him tipping off Corvallo | unlocks the Monastery job |
| A2-7 | **Monastery raid (climax)** | The Monastery (story domain) | the last wave cleared (flag `raid-cleared`) | aftermath: the music cuts, the camera pans the empty hall, Hank in the doorway, Barrow silent, title card "ACT III" | sets `raid-done` → `reckoning`; 400 gold |
| A3-1 | Faction war | Autumn Hollow outdoors | region 1, stage `reckoning` | in-engine: Hank's people and Bellvane remnants glare across the square, shake | none |
| A3-2 | *The Ashwife* collapses | The Playhouse | enter, stage `reckoning` | in-engine comedy: Sella fires the cast, then rehires them, then fires the lights | none |
| A3-3 | The staged final audition | The Playhouse | A3-2 seen, spire[2] ≥ 1 | tribunal: Cousinel "directs" Barrow's confession; Joram Mossa steps out of the wings | sets `tribunal-done` |
| A3-4 | **Arrest (climax)** | Thornvale outdoors, outside the Playhouse | `tribunal-done`, region 0 outdoors | the watch surrounds Barrow, he kneels (pose `down`), flash, fade, title card "THE IRON KEEP" | sets `arrested` → `exile`; `enterDomain: iron-keep` |
| A3-5 | Stinger | Iron Keep start room | arrival, stage `exile` | stinger: Fench in robes, trying on a baron's ring | none |
| A4-0 | Recaptured (repeatable) | any overworld | stage `exile`, not in the Keep | short: "The paperwork caught up with you." | `enterDomain: iron-keep` (stops a death or reload from leaving the player stuck outside) |
| A4-1 | Breakout | Iron Keep (story domain, dim, guard waves) | domain cleared | over the wall: wind, white flash | sets `keep-escaped` → `curtain`; teleport to Ashen Peak |
| A4-2 | **Time-skip** | the Outer Wastes (Ashen Peak outdoors, by the old Hermit tile) | arrival, stage `curtain` | desaturated, wind particles, title card "Some winters later", "Clem" and "Kestrel" at the cabin | sets `timeskip`; the region 2 look stays desaturated until the finale |
| A4-3 | Guild-Baron Fench | Thornvale outdoors | stage `curtain`, region 0 | in-engine: Fench gives a speech about "honest coin" to nobody | none |
| A4-4 | Hank's empire implodes | Pazzik's Parlour (now Hank's guildhall) | enter, `curtain` | in-engine: Hank alone with the fruit baskets; Corvallo's chair empty | none |
| A4-5 | Cousinel's ruined legacy | The Playhouse | enter, `curtain` | in-engine: the house is boarded up and Cousinel is writing a confession play | unlocks the Grand Playhouse job once A4-3 to A4-5 are seen and spire[3] ≥ 1 |
| A4-6 | Final curtain, arrival | Grand Playhouse (story domain, boss room) | enter | arrival: everyone in the seats, the lights go down | none |
| A4-7 | **Showdown** | Grand Playhouse | boss dead (reused boss, open question 3) | cut to black, one sound, Sella's voice: "Barrow?" | sets `finale-done` → `legend` |
| E-1 | **"The Legend of Barrow"** | The Playhouse, years later | stage `legend`, enter the Playhouse | a play within the game: actors stage Barrow as a noble hero to cheering seats, then credits roll (`game` credits screen) | an existing legendary, and the credits |

**Stage-based NPC presence.** An NPC template can carry `stages: [...]`:
- Mossa is gone after `finale`.
- Corvallo appears in `monastery` and `reckoning`, at the Parlour.
- Joram Mossa appears in `reckoning`.
- Sella moves to the Wastes cabin in `curtain`.

Each NPC keeps its own fixed tile, and `validateNpcList` still runs.

---

## 3. File-by-file module plan

Every new file goes in `index.html`, in `SpecRunner.html` (after `dialogue.js` and `story.js`, before
`run.js`) and in `FILES_ADDED_BY_UPDATES` (`sketch.js` ~L457).

### Model (pure, no p5)
- **`src/model/cutscene-engine.js`**
  - `CUTSCENE_STEP_TYPES` lists the step types: presentation steps (`cameraPan`, `moveActor`,
    `setPose`, `dialogue`, `emote`, `flash`, `shake`, `tint`, `wait`, `sfx`, `title`), effect steps
    (`setFlag`, `grantItem`, `enterDomain`, `teleport`) and the control step `branch`.
  - `class CutscenePlayer` has `start(script, run)`, `update(frames = 1)`, `advance()`,
    `moveChoice()`, `requestSkip()` and `isActive()`.
  - `view()` returns a plain snapshot: `{ letterbox 0..1, camera {x,y}|null, actors[], tint, flash,
    shake, title, skipPrompt, dialogue }`.
  - `takeResult()` returns `{ id, effects[], seen }`.
  - The engine owns a `DialogueBox`. `dialogue` steps call `start(speakerStub, pages)`, where the stub
    is `{ name, markTalked(){} }`. The stub reuses the typewriter, choices, raised flags and wrapping.
  - On skip, the engine walks the rest of the script without waiting. Each `branch` is resolved
    against the current flags, and each choice uses its `skipDefault`. Every effect on that path is
    collected.
  - `commitCutscene(run, result)` applies the effects in order, then `addSeenCutscene` and
    `run.autosavePending = true`. It is idempotent: if the id is already seen, it does nothing.
  - `findCutsceneProblems(script)` checks step types, actors (in `NPC_ART` or `"Barrow"`), page
    lengths (≤170 characters, labels ≤26), the flag pattern, catalog item ids, `STORY_DOMAINS` keys,
    `next` ids, and that every choice has a `skipDefault`.
- **`src/model/cutscene-data.js`** holds `CUTSCENES`, frozen and keyed by id: `{ id, act, trigger,
  repeatable?, next?, steps }`.
- **`src/model/cutscene-triggers.js`**
  - `isCutsceneSafePoint(state)` takes `{ playing, dialogue, shop, training, debugOpen, dead,
    wiped, liveEnemies }`.
  - `findDueCutscene(run, state, table = CUTSCENES)` returns the first unseen script whose
    `trigger` matches. A trigger is `{ stage?, flagsAll?, flagsNone?, bossesAll?, spire?: {floor,
    stars}, place?: {kind: overworld|house|dungeon|domain, region?, house?, domain?, room?} }`.
- **`src/model/story.js`** (extended)
  - appends the five stages to `STORY_STAGES`, plus their branches in `storyStageOf`;
  - `STORY_FLAG_LIMIT` goes from 64 to 192;
  - adds `isValidSeenCutscenes`, `addSeenCutscene` and `hasSeenCutscene`;
  - adds `storyJumpToAct(progress, act)` for debug, which writes the exact bosses, flags and seen
    list each act needs;
  - adds `isNpcPresent(template, stage)`;
  - `storyPagesFor` falls back to the **latest earlier stage** with an entry, never the template's
    contract lines. This fixes "Fench offers the Ryn job in Act IV".
- **`src/model/story-lines.js`** gets entries for every story NPC for each new stage. Mossa's
  finale `cleared` page gets the choice `{label:"Walk with her.", action:"end", flag:"mossa-walk"}`.
- **`src/model/story-domain.js`**
  - `STORY_DOMAINS` defines `feral-tavern`, `monastery`, `iron-keep` and `grand-playhouse`: their
    waves (existing enemy types), tint, `clearFlag` and an optional boss.
  - `createStoryDomain(id, sx, sy)` follows the pattern of `createSkullDomain`
    (`src/model/skull-domain.js`). Rooms extend `WaveRoom`, and `onClear` raises `clearFlag`.
  - Story domains are not in `lastingRooms`. A save from inside one records the overworld spot
    (`runToSave` L229), so climaxes fire again from the `*-cleared` flags and never rely on state
    inside the domain.
- **`src/model/run.js`**
  - `storyProgress` gets `seenCutscenes: []`;
  - adds `enterStoryDomain(id)`, which mirrors `enterDomain` and sets `overworldReturn` to the
    player's spot;
  - adds `inStoryDomain(id?)`;
  - room NPCs are filtered with `isNpcPresent`.
- **`src/model/dialogue.js`**
  - `DIALOGUE_ACTIONS` gets `"job"`; a choice can carry `job: "<domain id>"`;
  - adds `takeJob()`;
  - `findDialogueProblems` checks job ids.
- **`src/model/save-game.js`** moves to **v7** (see the schema notes in section 4).
- **`src/model/atmosphere.js`** has `storyAtmosphere(stage, place)`, which returns `{ saturation,
  tint, wind }` (for example, region 2 in `curtain` is desaturated with wind).

### View
- **`src/view/cutscene-art.js`** (pure lookups, tested):
  - `CUTSCENE_LAYOUT` holds the bar height (72 px at 1280x720), the plate size and the skip-hint spot;
  - `letterboxRects(t, w, h)`;
  - `portraitCrop(name)` crops the top 16x16 of the NPC's 16x32 frame;
  - `portraitFallback(name)` returns a palette color and initial for the flat look.
- **`src/view/cutscene-view.js`**
  - `drawCutsceneWorldFx(view)`: tint, flash and wind, drawn after `drawLighting` inside the zoomed
    world;
  - `drawCutsceneOverlay(view, keys)`: bars, the title card, the portrait plate through
    `drawHudPartyFrame` plus the scaled `npcSprites[name]` crop (or the flat circle with an initial
    if the sprite is missing), and the skip hint "[Esc] Skip".
  - Dialogue reuses `drawDialogueBox`, with a new optional `bottomInset` argument in
    `dialogueBoxRect`, so the box sits above the bottom bar.
- **The time-skip look must stay cheap.** Never call p5 `filter()`. Draw one `fillRect` with
  `globalCompositeOperation = "saturation"` (gray at alpha) for desaturation, plus one cached
  vignette `p5.Graphics` built once per canvas size. Both run through the same light-pass hook, so
  the persistent `storyAtmosphere` look and the cutscene `tint` share one code path.
- **`sketch.js` → `drawRunHud`** returns early while `activeCutscene.isActive()`. The whole new HUD
  is hidden without the cutscene layer reading any `HUD` constant, so `hud-contract.spec.js` is
  untouched.
- **`updateCamera`** follows `view().camera` when it is set, else the player. The camera pan
  easing is in the model.

### Controller
- **`src/controller/cutscene-input.js`** (the repo names these `*-input.js`, like `shop-input.js`):
  - `getCutsceneAction(action, keyCode, mouse)` returns `advance`, `skip`, `choiceUp`,
    `choiceDown` or `null`;
  - `advance` is F (interact), Space, Enter or a left click;
  - `skip` is Esc: the first press shows "Esc again to skip" for 120 frames, and the second
    confirms;
  - it works in both the twin-stick and classic presets (`key-bindings.js`).
- **`sketch.js` hooks:**
  - `halted` (~L684) adds `|| activeCutscene.isActive()`. `run.update` returns early, so enemy AI,
    waves, elemental ticks, status timers and cooldowns all stop with no extra code.
  - In the draw loop, if no overlay is open and `isCutsceneSafePoint`, call `findDueCutscene`, then
    `start`. After `update`, if the scene finished, call `commitCutscene`, then
    `resumeInputBlocked = true`, then `autosave()`, and chain to `next` if it has one.
  - `keyPressed`: a cutscene guard sits next to the dialogue guard (~L1051), ahead of party swap,
    quick slots, interact, jump and dodge. The debug toggle (F4 or `) and **Tab** keep working.
    Tab opens the game menu, and the cutscene simply freezes, because the draw takes the
    `isMenuOpen` branch. A Save Game made then holds the state from before the scene, so the scene
    plays again.
  - `mousePressed`: a click advances the cutscene. `areClicksBlocked` (~L1215) also blocks clicks
    while a cutscene runs.
- **`src/controller/debug-menu.js`** gets a **Story** category, built from tables like Enemies:
  - "Play: <id>" for each `CUTSCENES` key (preview: `commit` is skipped and the label says so);
  - "Jump to Act II / III / IV / Curtain / Legend" through `storyJumpToAct`;
  - "Reset seen cutscenes".

  `debugMenu.activate({ run, dialogue, cutscene: activeCutscene })`. Unlock all is unchanged.

### Tools and art (no hand-edited PNGs)
- New NPC sprites for Corvallo, Joram Mossa, Rook and Lilt are added as `NPCS`/`BODY` entries in the
  existing `tools/make-npc-art.mjs` (kit: `hair.*`, `hats.*`, `cape`, `tabard`, `items.*`). The
  generated `assets/npc/*.png` and the `NPC_ART` entries change in the **same PR** as their
  templates (the "only has entries for NPCs that exist" spec). Add them to `assets/CREDITS.md`.
- Portraits are crops of those same sprites, and the plate is the existing HUD party frame, so **no
  new generator is needed**. `node tools/check-assets.mjs` must pass.

### Spec (new or extended; no `fakeStorage`, use a local `makeStorage`)
- `spec/cutscene-engine.spec.js`:
  - the state machine goes idle → playing → done;
  - each step type, `wait` timing and camera easing;
  - dialogue advances through the inner `DialogueBox`;
  - a skip request times out, and a second Esc confirms;
  - **skip applies every effect on the resolved branch path**, including `enterDomain`;
  - `commitCutscene` is idempotent: a second commit grants nothing;
  - effects are not applied before the scene finishes;
  - the debug preview applies nothing.
- `spec/cutscene-data.spec.js`:
  - every script passes `findCutsceneProblems`;
  - every trigger stage exists;
  - every `next` resolves, with no cycles;
  - **progression integrity**: starting from a fresh `storyProgress`, simulate each act's gate
    (the boss, spire stars, domain clear flags, the `mossa-walk` choice) and commit each due
    cutscene in turn until `legend`. Every stage must be left by at least one reachable cutscene,
    so there are no dead ends.
- `spec/cutscene-triggers.spec.js`:
  - a safe point is refused while dialogue, a shop, training or the debug menu is open, while the
    player is dead or wiped, or while enemies are alive;
  - a seen scene does not replay; a repeatable one does;
  - **a boss and the player die on the same frame**: there is no fire while wiped, then it fires at
    the next safe point after respawn;
  - a party swap on the trigger frame does not matter, because the trigger reads `storyProgress`;
  - Unlock all makes no Act II scene due.
- `spec/cutscene-view.spec.js` covers the pure `cutscene-art.js` functions: letterbox rects at
  1280x720, the 0/1 ends, the portrait crop and the fallback for an unknown name.
- `spec/cutscene-input.spec.js` checks the mapping in both presets and that Tab is not swallowed.
- `spec/story-domain.spec.js`: every id builds, `onClear` raises its flag, and the enemy types
  exist.
- Extend these existing specs:
  - `story.spec.js`: the new stages, `storyJumpToAct`, the fallback to an earlier stage, and
    `isNpcPresent`;
  - `story-lines.spec.js`: every story NPC present in a stage has an entry, and the length budgets;
  - `npc.spec.js`: the art table and templates;
  - `save-game.spec.js`: v6→v7, round trip, a bad `seenCutscenes` value rejected, 192 flags
    accepted and 193 rejected, and updating the tests that hard-code `version: 6`;
  - `debug-menu.spec.js`: the Story category entries match the `CUTSCENES` keys, and Jump to Act
    sets the right stage;
  - `npc.spec.js` `DialogueBox`: the `job` action and `findDialogueProblems` on job ids.

---

## 4. Data schema example

```js
// src/model/cutscene-data.js (excerpt)
const CUTSCENES = Object.freeze({
  "a2-monastery-raid": {
    id: "a2-monastery-raid",
    act: 2,
    trigger: { flagsAll: ["raid-cleared"], place: { kind: "domain", domain: "monastery" } },
    steps: [
      { type: "sfx", name: "music-stop" },
      { type: "tint", color: [40, 30, 50], alpha: 90, frames: 30 },
      { type: "wait", frames: 45 },
      { type: "cameraPan", to: { col: 20, row: 6 }, frames: 120 },
      { type: "moveActor", actor: "Hank", from: { col: 20, row: 1 }, to: { col: 20, row: 4 }, frames: 60 },
      { type: "emote", actor: "Hank", glyph: "...", frames: 60 },
      { type: "dialogue", speaker: "Hank", pages: [
        "Barrow? Okay. Wow. So that's... everyone. That was everyone.",
        { id: "ask", text: "Courtesy question: are we still friends? Please say yes. Please nod.",
          choices: [
            { label: "(Nod.)", goto: "nod", flag: "hank-spared", skipDefault: true },
            { label: "(Say nothing.)", goto: "quiet", flag: "hank-cold" }
          ] },
        { id: "nod", text: "Great. Love that. I'm going to walk backwards now. Out of respect.",
          choices: [{ label: "...", action: "end" }] },
        { id: "quiet", text: "Cool. Cool cool cool. I'll see myself out. Through the window." }
      ] },
      { type: "branch", ifFlag: "hank-cold", then: [{ type: "shake", frames: 12, power: 2 }] },
      { type: "title", text: "ACT III — THE RECKONING", frames: 150 },
      { type: "setFlag", flag: "raid-done" },
      { type: "grantItem", gold: 400 }
    ]
  }
});
```

**Save schema, v7:**

| Change | Detail |
|---|---|
| `storyProgress.seenCutscenes` | a list of ids, pattern `STORY_FLAG_PATTERN`, at most 64 |
| `STORY_FLAG_LIMIT` | 64 → 192 |
| Migration | `SAVE_MIGRATIONS[6] = d => ({...d, version: 7, storyProgress: {...d.storyProgress, seenCutscenes: []}})` |
| `isValidWorld` | also checks `seenCutscenes` |
| `runToSave` and `runFromSave` | copy `seenCutscenes` |

**Why v7 and not extra keys in v6:**
- **Flag budget.** Today's worst case is about 28 flags (6 NPCs × 4 `met:` stages + 4 choice
  flags). Nine NPCs × 9 stages plus about 12 new flags passes 64.
- **Raising the limit inside v6 has no clean failure.** A v6 client rejects a save with more than
  64 flags (`loadSave` → `null`), which is the same outcome as a newer version but with no reason
  given.
- **Adding the key inside v6 loses data silently.** A v6 client would load the save, drop
  `seenCutscenes`, and save it back.
- **The bump makes old tabs fail loudly.** With v7, an older tab hits `migrateSave` → `null` →
  `unreadable` → cloud sync `blocked`, and nothing is overwritten (`cloud-sync.js` L151-183).

**Cost:** a v7 save is about 10 kB at most, well under the 100 kB Firestore cap.

---

## 5. Vertical-slice PR roadmap (Fibonacci points)

Each PR goes from its own `feature/*` branch to `main`, and each must pass CI (`check-assets` and
Jasmine).

| PR | Slice | Contents | Points |
|---|---|---|---|
| 1 | **Engine core** | `cutscene-engine.js`, `cutscene-triggers.js`, `cutscene-data.js` with A1-1 only, `cutscene-input.js`, `cutscene-art.js`/`cutscene-view.js` (bars, plate, skip hint, dialogue inset), the sketch hooks (halted, keys, clicks, HUD early return, camera), save v7 with `seenCutscenes`, the debug **Story** category (Play and Reset), and specs | 8 |
| 2 | **Act I** | A1-2 to A1-4, Mossa's `mossa-walk` choice, the `title` step, the 150-gold grant through `grantItem`, and the progression spec up to `act1-done` | 5 |
| 3 | **Story infrastructure** (no new content shown) | the five stages, the fallback to an earlier stage, `isNpcPresent` with template `stages`, `story-domain.js` and `run.enterStoryDomain`, the dialogue `job` action, `atmosphere.js` with the saturation overlay, debug Jump to Act, and specs | 8 |
| 4 | **Act II** | Corvallo, Rook and Lilt art (make-npc-art), the `monastery`-stage lines for every story NPC, the Feral Tavern and Monastery domains, A2-1 to A2-7 | 8 |
| 5 | **Act III** | Joram Mossa's art and template, the `reckoning` lines, A3-1 to A3-5, the arrest's `enterDomain` into the Iron Keep (domain stub) | 5 |
| 6 | **Act IV and the epilogue** | the Iron Keep waves and dim tint, A4-0 to A4-7, the time-skip atmosphere and wind, Sella's cabin presence, the Grand Playhouse boss domain, E-1, the credits hand-off, and the full progression spec up to `legend` | 13 (split 6a: Keep and time-skip, 5; 6b: finale and epilogue, 8) |
| — | Docs | `docs/BARROW_CUTSCENES_AND_ENDGAME_PLAN.md` and `scrum/planning/sprint-10-planning.md` | 1 |

**Total: 48 points.**
- **Sprint 10 commitment:** PRs 1–3 plus the docs, 22 points. This is the first sprint with
  estimates, so it is a calibration sprint.
- **Sprint 11:** PRs 4–6, 26 points.

### Risks and mitigations

| Risk | Mitigation |
|---|---|
| A party swap on the trigger frame | Triggers read `storyProgress` only. The swap key is behind the cutscene guard. |
| The player dies as the boss dies | `bossesBeaten` and the `*-cleared` flags are recorded at the kill. `isCutsceneSafePoint` refuses while wiped, and the scene fires after respawn (spec). |
| Reload or Save Game during a scene | Effects are only applied at commit, so the scene replays and nothing is granted twice. |
| A death or reload inside the Iron Keep | A4-0 sends the player back in. Story domains are rebuilt fresh. |
| Firebase conflict across tabs | v7 makes old tabs `blocked`. A newer cloud copy with more `seenCutscenes` is chosen through the existing ask flow. |
| Small or mobile viewports | Bars are drawn on the fixed 1280x720 canvas, so they scale with `fitToWindow`. The dialogue inset keeps the box clear of the bars. |
| Frame rate in the time-skip | One composite `fillRect`, a cached vignette, and at most 40 wind streaks. No `filter()`. Check the FPS by hand in region 2. |
| An NPC stage with no lines falls back to contract lines | The fallback to an earlier stage, plus the "every present NPC has an entry" spec. |
| The spire stars gate blocks weaker players | The threshold is a single constant (open question 1). |
| A domain or NPC art change without its template | The PR rule: art, `NPC_ART` and templates in one PR. |

---

## 6. Open questions (to settle before PR 3)

1. **Spire gate.** Is "≥1 star on floor N" right, or should Acts II–IV not need the Spire at all and
   use story-domain clears only?
2. **Reward weight.** Should rewards be gold and one existing legendary each in A2-5 and E-1 (the
   plan as written), or cosmetic only, so balance is untouched?
3. **Finale boss.** Should the Grand Playhouse reuse the Brass Widow rig, reskinned by name as "the
   Guild-Baron's Clockwork Patron", or is a new boss in scope for Sprint 11?
4. **New names.** Approve or rename Corvallo, Rook the Unfelled, Lilt, Inquisitor Joram Mossa,
   Guild-Baron Fench, "Clem" and "Kestrel", and *The Ashwife*.
5. **Seen cutscenes on replay.** When a new run starts, should seen cutscenes reset (they are
   per-run like the story, which is the plan) or carry over in the profile, so a returning player
   can skip them all automatically?

---

## Verification

- **Specs:** open `SpecRunner.html` with headless Chrome. Run in chunks on this Mac, and keep
  `custom-rooms.spec.js` in the same chunk as the profile, riley and cloud-sync specs. CI runs the
  full suite. Run `node tools/check-assets.mjs`.
- **Manual (each PR):**
  1. On a new run, enter the Playhouse. A1-1 plays, the HUD is hidden, and enemies, timers and
     music are on hold.
  2. Esc, then Esc again, skips the scene. Its flags are set and the scene does not replay.
  3. Tab in the middle of a scene opens the menu. Close it and the scene resumes.
  4. Twin-stick: a click advances. Classic preset: F, Space and Enter advance.
  5. Debug: Story, then "Play: a2-monastery-raid", previews without effects. "Jump to Act III" puts
     the stage at `reckoning`, and Unlock all still leaves it at `contract`.
  6. Die while killing the Mossy Cellars boss. A1-2 plays after respawn, at the next safe point.
  7. Save in a house during Act II, reload, and Continue. The seen list and flags persist. With
     cloud sign-in on two browsers, the v7 save syncs and an old tab shows `blocked`.
  8. In Act IV, region 2 is desaturated with wind and holds the frame rate. The finale ends in E-1
     and then the credits.
