# Barrow — a fantasy *Barry* (Season 1) story arc for Mage Quest

## Context

The user wants a fantasy, darkly comic adaptation of *Barry* Season 1 to become Mage Quest's main
story, told through NPCs, staged dialogue and progression flags. Decisions made in planning:

- **Replace the current story.** The Aldric, Maren and Bram lore in `overworld-map.js` goes. The
  Barry arc becomes the main plot.
- **Base it on `origin/main`** (the fork `minhhaiquach/magequest`, Sprint 7). That base has the
  party, hotbar, cloud sync, save v5 and `Run.storyProgress`. The current checkout
  `fix/wyrm-loot-inside-room` tracks the class repo's main and is 32 commits behind. It has no cloud
  code and uses save v2.
- **Use fantasy renames.** The game deploys publicly on GitHub Pages. All dialogue is original, and
  no lines from the show are quoted.

| Show | In game (label shown) | Role |
|---|---|---|
| Barry Berkman | **Barrow** (the player, addressed by NPCs) | burned-out hired mage |
| Monroe Fuches | **Fench** | guild broker, handler |
| Gene Cousineau | **Cousinel** ("Master Cousinel" in dialogue) | acting-guild master |
| Sally Reed | **Sella** | ambitious apprentice player |
| NoHo Hank | **Hank** ("Hank of Nohollow") | polite rival lieutenant |
| Goran Pazar | **Pazzik** | syndicate boss |
| Janice Moss | **Mossa** ("Captain Mossa") | town-guard captain |
| Ryan Madison | Ryn Madder (offstage, never an NPC) | the original contract |
| the Bolivians | the Bellvane Brotherhood (offstage; their sorcerer is the Archmage) | rival syndicate |

---

## Phase 1 — Audit (facts on `origin/main` unless marked HEAD)

### 1.1 World, rooms and milestones
- **Regions:** `OVERWORLD_TEMPLATES` in `src/model/overworld-map.js`.
  - 0 `first-meadow` (town Thornvale): dungeon Mossy Cellars.
  - 1 `autumn-hollow`: dungeon Sunken Crypt.
  - 2 `ashen-peak`: dungeon Ember Vault.
  - Final room: `FinalRoom` in `src/model/final-room.js`. Its boss is `FINAL_BOSS_TYPE = "Archmage"`.
  - Each overworld's id is `"overworld-" + (index+1)`. House ids are `"house-" + template.id`.
- **Boss pools:** `DUNGEON_DEFINITIONS` in `src/model/dungeon-definitions.js`.
  - Stage 0: Ballrog, Guardener or MossWyrm.
  - Stage 1: DemonKnight or Ballrog.
  - Stage 2: DemonKnight, BrassWidow or MirrorSprite.
- **`Run.storyProgress = { bossesBeaten: [], mainRunCleared: false, spire: {} }`** (`src/model/run.js` L93).
  - `recordBossBeaten(region)` (L146) is called when the boss dies (L911) and again at the `>` door
    (`advance()`, L443).
  - `mainRunCleared` is set when the Archmage dies (L917). `completionPending` shows the completion
    screen once.
  - `unlockedRegions` and `waypoint` (L94-95) let the player travel back to earlier towns. Each
    region becomes unlocked in `enterRoom` (L329-349).
- **No event or hook system exists.** The story stage will therefore be *derived* from
  `storyProgress`. Nothing needs to subscribe to combat.

### 1.2 NPCs and dialogue
- **`class Npc`** is in `src/model/npc.js`. Its constructor is `(x, y, name, dialogue)`.
  - The dialogue is either a page list or `{ first, repeat }`.
  - `getDialoguePages()` returns the repeat lines once `talked` is true. `markTalked()` sets it.
  - `NPC_INTERACTION_DISTANCE = 36`. `findNearestNpc(npcs, player)` finds the closest NPC in range.
- **Factory:** `createNpcFromTemplate(def, x, y)` in `src/model/shop.js` makes a `Trainer` when
  `def.trainer` is set, a `Shopkeeper` when `def.shop` is set, and a plain `Npc` otherwise.
  - Template shape: `{ name, col, row, dialogue, shop?, trainer? }`.
  - `validateNpcList` (`src/model/house.js` L63) checks each NPC's floor tile, that no two share a
    tile, that none block a door or corridor, and runs `findDialogueProblems`.
- **`DialogueBox`** is in `src/model/dialogue.js`. The global is `activeDialogue`.
  - A page is a string or `{ id, text, choices:[{label, goto|action}] }`.
  - `DIALOGUE_ACTIONS = ["end","shop"]`.
  - `start(npc)` reads `npc.getDialoguePages()` and `npc.name`.
  - `finish()` calls `markTalked()`. `cancel()` (Esc) does not.
  - After a `goto` target with no choices, play falls through to the next page in the array.
  - `findDialogueProblems` reports unknown actions, missing labels, bad gotos and empty text.
  - `wrapDialogueText(text, maxWidth, measure)` does the word wrapping.
- **View:** `src/view/dialogue-view.js`, `DIALOGUE_BOX`.
  - The box is at most 576 px wide, with 544 px of text at 11 pt and a 13 px line height. It shows
    at least 3 lines and grows for longer pages. It is drawn at 640x360 under `WORLD_ZOOM`.
  - There are no portraits. The speaker shown is always `npc.name`.
  - House rule (`overworld-map.js` comment): keep a page to about 3 lines, roughly 85-95 characters
    per line. **The budget for this plan is 170 characters a page and 26 a choice label.**
- **Interaction:** `src/sketch.js`.
  - `interact()` (L358) calls `findNearestNpc`, then `activeDialogue.start(npc)`.
  - `advanceDialogue()` (L402): when the conversation ends, a `Shopkeeper` opens the shop and a
    `Trainer` opens training. Plain NPCs just close.
  - While a dialogue is open the world is halted.
- **Current story NPCs, all retired by this plan:**
  - Region 0: Wanderer, Scout and Gardener outdoors; Mage in "Mage's Cottage" (house id 1).
  - Region 1: Pilgrim outdoors; Healer in "Healer's Hut" (house id 1).
  - Region 2: Hermit outdoors; Lookout in "Watchtower" (house id 1); Patron in "Last Inn" (house id 2).
  - Topic tables: `STORY_BACK`, `STORY_WANDERER_TOPICS`, `STORY_MAGE_TOPICS`, `STORY_ELDER_TOPICS`
    and `STORY_HERMIT_TOPICS`. The Aldric, Maren and Bram text appears only in `overworld-map.js`.
- **Kept NPCs** (dialogue rewritten only where it mentions Aldric, Maren or Bram): Mentor (trainer,
  all regions), Trader, Customer, Elder, Harvester, Herbalist, Smith, Apprentice, Veteran,
  Traveler, Innkeeper and Quartermaster.
  - **Elder must stay.** `src/controller/debug-tools.js` (`toggleTopRightNpc`) spawns an "Elder", and
    `spec/debug-menu.spec.js` L271 tests it.

### 1.3 Art pipeline
- **Generator:** `tools/make-npc-art.mjs` (Node 18, no packages).
  - It makes 16x32 still sprites: `BASE` grid, then `makeSprite(BODY[name])`, then the `NPCS[name](s)`
    accessories, then `outline`, then `shade`. Each is written to `assets/npc/<kebab>.png`.
  - CLI: `node tools/make-npc-art.mjs [outDir] [previewSheet]`.
  - Kit signatures:
    - Hair: `hair.short/messy/long/sides(s,c)`. Faces: `beard(s,c,long)`, `mustache(s,c)`.
    - Hats: `hats.wizard/straw(s,c,band)`, `hats.helmet/scarf/bandana(s,c)`, `hats.fur(s,c,trim)`.
    - Clothes: `hood(s,c)`, `robe(s,c,shoes)`, `apron(s,c,long)`, `belt(s,c,buckle)`, `vest(s,c)`,
      `strap(s,c,toLeft)`, `cape(s,c)`, `tabard(s,c,trim)`, `pauldrons(s,c)`, `buttons(s,c)`,
      `trim(s,c)`, `redCross(s,c)`.
    - Items: `items.staff(s,wood,orb)`, `spear(s,wood,tip)`, `book(s,cover,page)`, `pouch(s,c)`,
      `satchel(s,strap,bag,leaf)`, `mug(s,foam,wood)`.
    - Tables: `SKIN.{light,fair,tan,brown,dark}`, `EYE.{dark,blue,green,brown}`.
- **Game side:** `NPC_ART` in `src/view/npc-art.js` is keyed by NPC name. The sprite path is
  `assets/npc/<kebab>.png`.
  - `spec/npc.spec.js` "only has entries for NPCs that exist" runs `validateNpcArt(allNpcNames())`.
    The art table and the templates must therefore change in the same PR.
  - A missing PNG draws a yellow box; it does not crash.

### 1.4 State and persistence
- **Save file:** `src/model/save-game.js`, `SAVE_KEY "mageQuest.save"`, `SAVE_VERSION = 5`.
  - `SAVE_MIGRATIONS` currently holds `{3, 4}` steps; `migrateSave` applies them in order.
  - `runToSave` (L246) writes `storyProgress` and `talked` (keys like `"overworld-1:Wanderer"`).
  - `isValidWorld` (L411) requires `storyProgress` to be an object with `bossesBeaten`,
    `mainRunCleared` and `spire`.
  - `runFromSave` (L463) copies `storyProgress` (L504-508). It ignores `talked` keys for NPCs that no
    longer exist (L519-524), so retiring NPC names breaks no saves.
- **Cloud:** `src/model/cloud-sync.js` stores the save, profile and settings JSON as text, and
  `firestore.rules` caps the save at 100 kB.
  - `inspectGame` reads `storyProgress.bossesBeaten.length` and `mainRunCleared` for its chooser.
  - A save from a newer game version counts as "unreadable", so the status becomes `blocked` and
    neither side is touched.
- **Profile:** `src/model/profile.js` v3 stores xp, statLevels and wins. It is not touched. The story
  lives per run in the save.

### 1.5 Tests
- **CI:** `.github/workflows/tests.yml` runs headless Chrome `--dump-dom SpecRunner.html` and greps
  for `jasmine-passed`.
- **Script order:** a new model file goes in `index.html` *and* `SpecRunner.html`, after
  `dialogue.js` and `overworld-map.js` and before `run.js`. It is also added to
  `FILES_ADDED_BY_UPDATES` in `src/sketch.js` (L451).
- **Spec style:** see `spec/npc.spec.js` (`describe("DialogueBox")`) and `spec/save-game.spec.js`
  (local `makeStorage`, `makeRun`, `saveAndLoad`; migration tests around L699-717).
- **Chunked runs on this Mac:**
  - `fakeStorage` is declared in both `spec/profile.spec.js` and `spec/custom-rooms.spec.js`, and
    the last one loaded wins. Keep `custom-rooms.spec.js` in the same chunk as the Riley,
    cloud-sync and profile specs.
  - New specs must **not** use `fakeStorage`. Use a local `makeStorage`, as `save-game.spec.js` does.

---

## Phase 2 — Narrative and character bible

**Tone:** dry, deadpan and grounded. The comedy comes from people who are polite about terrible
things. Violence happens offscreen and is only ever implied. Barrow says little; the NPCs talk too
much.

**Premise:** Barrow is a war-mage who came home with nothing to do but the one thing he is good at.
Fench, his late father's friend and his broker, hands him "one last job": the Kessek clan, Pazzik's
people, want a troupe player named Ryn Madder gone. Barrow follows Ryn into Master Cousinel's
playhouse in Thornvale. Someone tells him he has *presence*, and he wants that life instead.

**Cast**

| NPC | Wants | Arc |
|---|---|---|
| Fench | his cut | warm, then pushy, then sells Barrow to the Bellvanes, then acts as if nothing happened |
| Cousinel | an audience | self-absorbed; his advice lands by accident |
| Sella | her own break | supports Barrow when it costs her nothing; honesty changes how she treats him |
| Hank | everyone to get along, and Pazzik's job | cheerful warnings, "courtesy" tips, ends up running the clan |
| Pazzik | respect, and Ryn dead | gruff; Barrow is a tool to him; offstage "retirement" in Act 3 |
| Mossa | the truth about the cellars | friendly questions at first, then the questions that matter |

**Acts, mapped to the real milestones** (stage derived from `storyProgress`)

| Stage id | Condition | Beat |
|---|---|---|
| `contract` | `!bossesBeaten.includes(0)` | **Act 1, The Contract.** Fench offers the job. Barrow meets the troupe. Hank says hello. The Kessek crew is said to be holed up in the Mossy Cellars. |
| `two-lives` | has 0, not 1 | **Act 2, Two Lives.** The cellars are cleared and Ryn "left town". Cousinel casts Barrow. Sella's choice. Pazzik summons Barrow to the Hollow for the Crypt job, a strike on the Bellvanes. |
| `loose-ends` | has 1, not 2 | **Act 3, Loose Ends.** The Crypt is cleared and the Bellvanes want blood. Hank warns Barrow. Fench is suddenly hard to find. Mossa starts asking about the cellars. Pazzik "retires" offstage. |
| `finale` | has 2 | **Finale, Starting... Now.** The Vault is cleared. Fench sold Barrow to the Bellvane sorcerer (the Archmage in the final room). Opening night. After the win (`mainRunCleared`) the epilogue lines play, ending on Mossa's cliffhanger. |

**Story NPC placement.** Each one reuses a retired NPC's tile, so the tiles are known-good. Same-name
NPCs in other regions are allowed; Mentor already does this.

| Region | Slot (name, tile) | New NPC |
|---|---|---|
| 0 outdoors | Wanderer (46,58) | Fench |
| 0 outdoors | Scout (52,22) (by the cellars) | Hank |
| 0 outdoors | Gardener (38,58) | Mossa |
| 0 house 1 "Mage's Cottage" → **"The Playhouse"** | Mage (8,4) | Cousinel |
| 0 house 1 | new tile, chosen in Step 4 and validated by `validateNpcList` | Sella |
| 1 outdoors | Pilgrim (62,30) | Fench |
| 1 house 1 "Healer's Hut" → **"Pazzik's Parlour"** | Healer (8,4) | Pazzik |
| 2 outdoors | Hermit (74,66) | Fench |
| 2 house 2 "Last Inn" | Patron (13,8) | Hank |
| 2 house 1 "Watchtower" | Lookout (5,3) | Mossa |

**Flags** (strings in `storyProgress.flags`)
- Set by choices: `contract-taken`, `contract-balked`, `sella-truth`, `sella-lie`.
- Set when a conversation is read to the end: `met:<Name>:<stage>`. These choose between the first
  and repeat lines for each stage.
- Derived, never stored: `cleared`, which is `mainRunCleared`.

The story never gates progress. Dungeons open the same as today.

### Dialogue (ready to paste; `{first, repeat}`, with `variants` where flags matter)

Pages are ≤170 characters, labels ≤26. "→" means a `goto` to that page id. "[flag]" means the
choice sets that flag.

#### Fench (all regions)
- **contract / first**
  1. "Barrow! Look at you. Same face as your father, less drinking. Mostly."
  2. *id `ask`* "Kessek clan's got a job. A troupe player, Ryn Madder, crossed Pazzik's wife. One job, good coin, then you rest."
     - "Fine. One job." [contract-taken] → `yes`
     - "I'm done, Fench." [contract-balked] → `no`
  3. *id `yes`* "That's my boy. Ryn hides in Cousinel's playhouse. Kessek muscle's in the cellars if you need a hand. You won't."
  4. *id `no`* "Done? You're a war-mage, kid. What else is there? Basket weaving?"
  5. "Think it over in the cellars. Pazzik's people are already down there. Awkward if they find you first."
- **contract / repeat:** "Clock's ticking, kid. Pazzik's not a patient man. He's barely a man."
- **two-lives / first**
  1. "Ryn's gone, the cellars are quiet, and Pazzik's thrilled. Where'd Ryn go? Don't tell me. Ever."
  2. "Next one's bigger. Pazzik wants the Bellvanes hit in the Sunken Crypt. He's in the Hollow. Go say hi."
  3. "And quit with the play. Mages who 'find themselves' end up found. In a ditch."
- **two-lives / repeat:** "Hollow. Pazzik. Crypt. I'm writing it on your hand next time."
- **loose-ends / first**
  1. "Barrow, buddy. Bellvanes are upset. Not at me. I'm small. I'm a pebble."
  2. "Lay low in the Vault for a while. Ashen Peak. Clean air, no questions. Trust me."
- **loose-ends / repeat:** "I'm not avoiding you. I'm avoiding everybody. You're just in everybody."
- **finale / first** (variant `contract-balked` replaces page 1 with: "You told me you were done. I listened! I'm a listener. The Bellvanes are talkers.")
  1. "Okay. Yes. I told the Bellvanes where you'd be. In my defense, they asked very nicely."
  2. "Their sorcerer's waiting past the Vault. Win, and we never discuss this. Lose, and same, really."
- **finale / repeat:** "Break a leg. Not literally. Them, literally."
- **finale + cleared:** "You made it? Great! I always believed in you. Ask anyone. Don't ask anyone."

#### Cousinel (region 0, The Playhouse)
- **contract / first**
  1. "Ah. A stranger, lurking. Good. Lurking is the first honest thing most people do on a stage."
  2. *id `ask`* "You're here for the class, yes? Ryn Madder? Oh, Ryn is late. Ryn is always late. Sit."
     - "I'm just looking for Ryn." → `ryn`
     - "Teach me." → `teach`
  3. *id `ryn`* "Everyone is looking for Ryn. Ryn is looking for Ryn. Sit anyway."
  4. *id `teach`* "Close your eyes. Think of the worst thing you've done. Now hide it. Now hide that you're hiding it."
  5. "...That was frighteningly good. Who ARE you? No, don't tell me. Mystery is a gift."
- **contract / repeat:** "Back again? The stage remembers you, Barrow. I remember you. The stage is me."
- **two-lives / first**
  1. "Ryn has left us. For the coast, they say. Tragic. Unprofessional. I'm recasting tonight."
  2. "You, Barrow. You have a stillness. Like a man waiting to hear if he's been caught."
  3. "The lead is yours. Don't thank me. Thank the void inside you. I can see it from here."
- **two-lives / repeat:** "Rehearse. Feel. Eat something. You look like a man who forgets to eat."
- **loose-ends / first**
  1. "A guard captain came to watch class. Mossa. She took notes. Critics always take notes."
  2. "Never mind her. Pain is fuel, Barrow. Burn it on stage, not in your private life."
- **loose-ends / repeat:** "Whatever it is you're carrying, carry it downstage. Into the light."
- **finale / first**
  1. "Opening night. The seats are sold. Two are guards. One is crying already. That's my mother."
  2. "Whatever's out past the Vault, come back for curtain. The show starts when you walk in."
- **finale / repeat:** "Places, Barrow. Places."
- **finale + cleared:** "You were magnificent. Haunted. Bloodied. A bit late. Exactly like I taught you."

#### Sella (region 0, The Playhouse)
- **contract / first**
  1. "New? Great. Rule one: don't upstage me. Rule two: there is no rule two. Rule one again."
  2. "I'm Sella. I'm going to be the face on every playbill from here to the sea. You're... fine."
- **contract / repeat:** "Watch me in the scene work. Learn something. Not too much."
- **two-lives / first**
  1. "So you got the lead. Cool. I'm fine. I'm SO fine. Run lines with me after?"
  2. *id `ask`* "Real question. What did you do, before? You walk in like you're counting exits."
     - "I was a soldier. And... worse." [sella-truth] → `truth`
     - "I sell lamp oil." [sella-lie] → `lie`
  3. *id `truth`* "Okay. Wow. That's... actually so useful for the scene. Thank you for trusting me."
  4. *id `lie`* "Lamp oil. Sure. Very mysterious lamp oil. Keep your secrets, Barrow."
- **two-lives / repeat** (variant `sella-truth`): "Use the soldier stuff tonight. But, like, quietly. It's MY monologue."
- **two-lives / repeat** (variant `sella-lie` / default): "How's the lamp oil business? Booming?"
- **loose-ends / first** (variant `sella-truth`)
  1. "That guard captain asked me about you. I said you were a soldier. Was that... bad?"
  2. "I didn't say the 'worse' part. I don't even know the worse part. Do I want to?"
- **loose-ends / first** (default)
  1. "A guard captain asked about you. I said lamp oil. She laughed. That's not great, right?"
- **loose-ends / repeat:** "Whatever it is, sort it out before opening. I'm not losing my scene partner."
- **finale / first:** "Opening night. If you vanish on me, Barrow, I swear I'll make it into a better play."
- **finale / repeat:** "Go. Do whatever it is. Come back."
- **finale + cleared:** "You came back! You're bleeding a bit. Use it. Use ALL of it."

#### Hank (region 0 by the cellars; region 2, Last Inn)
- **contract / first**
  1. "Hello! Hank, of Nohollow. I work for Mister Pazzik. Big fan of yours already. Huge."
  2. "The cellars are full of very bad things. Not ours! Mostly. Please don't stab the ones in red."
- **contract / repeat:** "Courtesy tip: the moss is slippery. So are some of the people. Ha! Anyway, stay safe."
- **two-lives / first**
  1. "Barrow! The cellars! Wow! Mister Pazzik was so happy he almost made a face."
  2. "He wants to see you in the Hollow. It's a good meeting. A nice meeting. Bring nothing sharp."
- **two-lives / repeat:** "You're like family now. Kessek family. Which is a lot of paperwork, but worth it."
- **loose-ends / first**
  1. "Okay. Little bit of bad news. The Bellvanes know it was you. They have a list. You're on it."
  2. "Also Mister Pazzik has... retired. Very suddenly. I'm running things now! Isn't that nice?"
  3. "Courtesy warning: don't go where Fench tells you to go. Just, as a friend. A worried friend."
- **loose-ends / repeat:** "If anyone asks, we never met. If no one asks, we're best friends. Love that for us."
- **finale / first**
  1. "So. Fench. Yeah. The Bellvane sorcerer's waiting for you. I'd send a fruit basket, but..."
  2. "Please don't die. It would be so bad for business, and also, sad. Mostly business. A little sad."
- **finale / repeat:** "Rooting for you! Quietly. From very far away."
- **finale + cleared:** "You did it! The Bellvanes are... gone? Wow. Big fan. Bigger than before. Worried, but big."

#### Pazzik (region 1, Pazzik's Parlour)
- **contract / first**
  1. "You are Fench's boy. Small. I expected big. Fine. Small is quiet."
  2. "Ryn Madder. Make him disappear. Then we talk about real work."
- **contract / repeat:** "Why are you still here? Ryn is still breathing. I can hear it from here."
- **two-lives / first**
  1. "Ryn is gone. Good. My wife is sad. Also good."
  2. "Now the Bellvanes. They sit in the Sunken Crypt like they own it. Remind them they don't."
  3. "Do this, and you're family. Refuse, and you're also family. The other kind."
- **two-lives / repeat:** "Crypt. Bellvanes. Go. I am not a man who repeats. I just repeated. Go."
- **loose-ends / first:** (Pazzik is "retired") The parlour is quiet. A chair is tipped over. Someone left a very polite thank-you note.
  - Implementation: the speaker is "Pazzik", but the page reads as narration. Use the single page:
    "*The parlour is empty. A chair lies on its side. A note on the table says: 'Thank you for your service! - H.'*"
- **finale / first** and **finale + cleared:** the same empty-parlour page: "*Someone has started using the parlour as storage. There are many fruit baskets.*"

#### Mossa (region 0 outdoors; region 2, Watchtower)
- **contract / first**
  1. "Captain Mossa, Thornvale watch. Don't mind me. I just like to know who's new in town."
  2. "Playhouse, is it? Good for you. Everyone needs a hobby. Mine's paperwork."
- **contract / repeat:** "Evening. Keep out of the cellars. Bad lot down there."
- **two-lives / first**
  1. "A troupe player named Ryn Madder went missing around when the cellars went quiet. Funny."
  2. "You take Cousinel's class, right? You ever meet Ryn? No? Course not."
- **two-lives / repeat:** "Just routine. I ask everybody. I'll ask everybody again later, too."
- **loose-ends / first**
  1. "Whoever cleared the cellars and the Crypt fights like a soldier. A trained one. Like a war-mage."
  2. "Cousinel says you're a natural. At acting. I've been wondering what else you're a natural at."
- **loose-ends / repeat:** "I'll be at opening night. Front row. I love the theatre."
- **finale / first** (variant `sella-truth`): "Your friend Sella says you were a soldier. Honest girl. I like honest. Do you?"
- **finale / first** (default): "Lamp oil, I heard. Funny. Nobody in Thornvale has ever bought lamp oil from you."
- **finale / repeat:** "Go do what you've got to do. I'll be right here when you're done."
- **finale + cleared**
  1. "Great show, Barrow. Really. I think I finally understand you."
  2. "Walk with me. Somewhere quiet. I've got questions, and you've got... a lot of answers."
  3. "*Starting... now.*"

#### Kept NPCs: rewrites only (lore lines that mention Aldric, Maren or Bram)
- **Elder** (Elder's Hut) replaces `STORY_ELDER_TOPICS` with:
  - "Thornvale's been loud lately. A troupe, a broker, Kessek thugs in the cellars. Used to be just goats."
  - Repeat: "Cousinel's play opens soon. Everyone's going. Even the goats, if I'm honest."
- **Innkeeper:** replace the red-scarf lad line with "A polite fellow named Hank pays for everyone's drinks. Nobody knows why. Nobody asks."
- **Customer, Apprentice, Veteran, Traveler, Harvester, Herbalist, Mentor:** in Step 4, grep each
  for `Aldric|Maren|Bram|seal|ward`. Swap any hit for a neutral town line. Example for a Mentor
  repeat line: "Train hard. Whatever you're running from, run from it faster."

---

## Phase 3 — Implementation spec (PR-sized steps)

### Step 0: workspace (protects today's uncommitted work)
- `git -C /Users/minhhai/cs345 worktree add ../cs345-barry -b feature/barry-story origin/main`
- Never stash, switch branches or check out in `/Users/minhhai/cs345`. Its uncommitted lighting,
  `enemy.js`, `beginNewRun()`, HP/energy bar and debug-menu edits stay untouched.
- Copy `docs/BARRY_STORY_PLAN.md` into the worktree with Step 1's commit.

### Step 1: story model (no behavior change)
- New `src/model/story.js`, pure with no p5 calls:
  ```js
  const STORY_STAGES = Object.freeze(["contract", "two-lives", "loose-ends", "finale"]);
  const STORY_FLAG_PATTERN = /^[A-Za-z0-9:-]{1,40}$/;
  const STORY_FLAG_LIMIT = 64;
  function storyStageOf(storyProgress)            // -> stage id, by the table in Phase 2
  function storyFlagsOf(storyProgress)            // -> Set: stored flags plus "cleared" if mainRunCleared
  function isValidStoryFlags(value)               // array, ≤ LIMIT, each matches PATTERN, no duplicates
  function addStoryFlag(storyProgress, flag)      // pushes once; returns false if invalid or full
  function pickStoryDialogue(entry, flags, stage, name) // -> pages array, or null
  ```
  - An entry is `{ first, repeat?, variants?: [{ flag, first?, repeat? }], cleared?: pages }`.
  - Resolution order:
    1. `cleared` if the flags include "cleared".
    2. The first variant whose `flag` is held. Its `first` or `repeat` replaces the base one.
    3. `repeat` if `met:<name>:<stage>` is held, otherwise `first`.
- Load order: after `src/model/dialogue.js` in `index.html` and `SpecRunner.html`, and in
  `FILES_ADDED_BY_UPDATES`.
- New `spec/story.spec.js`, added to SpecRunner after `npc.spec.js`. See the test matrix.

### Step 2: persistence (save v6)
- `run.js` L93: `storyProgress = { bossesBeaten: [], mainRunCleared: false, spire: {}, flags: [] }`.
- `save-game.js`:
  - Set `SAVE_VERSION = 6`, and update the version comment.
  - Add `SAVE_MIGRATIONS[5] = (d) => ({ ...d, version: 6, storyProgress: { ...d.storyProgress, flags: [] } })`.
  - `isValidWorld` also requires `isValidStoryFlags(story.flags)`.
  - `runToSave` copies `flags`.
  - `runFromSave` (L504-508) copies `flags: [...story.flags]`.
- `cloud-sync.js` needs no code change.
- Specs in `save-game.spec.js`:
  - a v5 save loads with `flags: []`;
  - flags round-trip;
  - bad flags are rejected;
  - update any test that hard-codes `version: 5`. grep `version: 5` and `SAVE_VERSION`.

### Step 3: dialogue plumbing
- `dialogue.js`:
  - `start(npc, pages = npc.getDialoguePages())`, so existing callers are unchanged.
  - A choice may carry `flag: "<id>"`. `choose()` pushes it to `this.raisedFlags` before its
    `goto` or `action`.
  - Add `takeRaisedFlags()`, which returns the list and clears it.
  - `finish()` keeps the list. `cancel()` clears it: Esc forfeits the choice, the same way it
    forfeits "met".
  - Add `this.completed`, true after `finish`, so the sketch can tell a finish from a cancel.
  - `findDialogueProblems` reports a `flag` that does not match `STORY_FLAG_PATTERN`.
- `sketch.js`:
  - `interact()`: `const pages = storyPagesFor(npc, run); activeDialogue.start(npc, pages ?? undefined);`
  - `advanceDialogue()`: after `takeAction()`, if the speaker `isStoryNpc`, call
    `recordStoryTalk(run, speaker, activeDialogue.takeRaisedFlags())`.
  - `recordStoryTalk` adds the raised flags and `met:<name>:<stage>`, then sets
    `run.autosavePending = true`.
- Put `storyPagesFor(npc, run)`, `isStoryNpc(npc)` and `recordStoryTalk(run, npc, flags)` in
  `story.js`. They read `STORY_LINES` (Step 5), which is `undefined`-safe until then.
- Specs in `npc.spec.js` under `describe("DialogueBox")`:
  - the `pages` override;
  - a flag is raised on choose;
  - a flag is cleared on cancel;
  - `findDialogueProblems` rejects a bad flag.

### Step 4: roster swap (templates, art and `NPC_ART` together)
- **`overworld-map.js`:**
  - Delete the `STORY_*_TOPICS` tables. Keep `STORY_BACK` only if something still uses it.
  - Rename the house entries "Mage's Cottage" → "The Playhouse" and "Healer's Hut" → "Pazzik's Parlour".
  - Replace the retired NPCs per the placement table. Each one's static `dialogue` is its
    **contract / first and repeat** lines, as a fallback before Step 5.
  - Add Sella to the Playhouse on a floor tile that `validateNpcList` accepts. Check the house
    layout and pick a tile two or more away from the door and from Cousinel.
  - Rewrite the kept NPCs' lore lines as in Phase 2.
- **`tools/make-npc-art.mjs`:** add `NPCS` and `BODY` entries:
  - **Fench:** `BODY [SKIN.fair, EYE.brown, "#7a6a3a", "#4a3a2a", "#2a1a10"]`. Accessories:
    `hair.messy(s,"#6a4a2a"); mustache(s,"#5a3a1a"); vest(s,"#5a4a2a"); belt(s,"#2a1a10","#c8a040"); items.pouch(s,"#8a5a2a");`
  - **Cousinel:** `BODY [SKIN.light, EYE.blue, "#6a2a8a", "#3a2a4a", "#2a1a10"]`. Accessories:
    `hair.sides(s,"#c8c8c8"); beard(s,"#c8c8c8"); hats.scarf(s,"#c83c3c"); cape(s,"#4a1a6a"); items.book(s,"#8a2a2a","#f0e8d0");`
  - **Sella:** `BODY [SKIN.tan, EYE.green, "#c84a4a", "#3a3a5a", "#2a1a10"]`. Accessories:
    `hair.long(s,"#d8a040"); belt(s,"#2a1a10","#c8a040"); items.book(s,"#2a4a8a","#f0e8d0");`
  - **Hank:** `BODY [SKIN.fair, EYE.blue, "#6ac8b8", "#e8e0d0", "#3a2a1a"]`. Accessories:
    `hair.short(s,"#e0c070"); vest(s,"#2a6a7a"); items.satchel(s,"#4a3a2a","#8a6a3a","#6ac860");`
  - **Pazzik:** `BODY [SKIN.light, EYE.dark, "#3a2a2a", "#2a2a2a", "#1a1a1a"]`. Accessories:
    `hats.fur(s,"#3a2a1a","#8a7a6a"); beard(s,"#1a1a1a",true); cape(s,"#6a1a1a"); pauldrons(s,"#5a5a6a");`
  - **Mossa:** `BODY [SKIN.brown, EYE.dark, "#3a5a8a", "#2a2a3a", "#1a1a1a"]`. Accessories:
    `hats.helmet(s,"#8a8a9a"); tabard(s,"#2a4a8a","#c8a040"); items.spear(s,"#6a4a2a","#c8c8d8");`
  - First run `node tools/make-npc-art.mjs <scratch> <scratch>/sheet.png` and check the preview.
  - Then run `node tools/make-npc-art.mjs` to write `assets/npc/{fench,cousinel,sella,hank,pazzik,mossa}.png`.
- **`src/view/npc-art.js`:**
  - Add `Fench, Cousinel, Sella, Hank, Pazzik, Mossa: {}`.
  - **Remove** Wanderer, Scout, Gardener, Mage, Healer, Pilgrim, Hermit, Patron and Lookout. Keep
    their PNGs and remove them only in a later cleanup PR, so rollback stays a one-file revert.
- **`assets/CREDITS.md`:** add the six sprites to the generated line.
- Run `spec/npc.spec.js` ("only has entries for NPCs that exist"), `overworld.spec.js` and
  `debug-menu.spec.js` (Elder).

### Step 5: story lines and wiring
- New `src/model/story-lines.js`, loaded after `story.js`:
  `const STORY_LINES = Object.freeze({ Fench: { contract: {...}, "two-lives": {...}, ... }, ... })`.
  It holds the Phase 2 text, typed as page arrays and choice objects using `id`, `goto`, `flag`
  and `action: "end"`.
- `isStoryNpc(npc)` is `npc.name in STORY_LINES`.
- Spec: run every entry through `findDialogueProblems` and check the length budgets.

### Step 6 (optional): polish
- In `debug-menu.js`, add "Story: set stage" entries that set `bossesBeaten` and `flags` on the run.
  Keep them clear of today's Guardener entry on the other branch.
- Optionally, swap `COMPLETION_THEMES` lines in `src/model/completion.js` for one Barrow epilogue line.

### Risks and rollback
| Risk | Mitigation |
|---|---|
| Today's uncommitted HEAD work (HP/energy bar, `beginNewRun`, lighting) is on the older base | The worktree keeps it apart. `origin/main` already has a party HUD, hotbar and energy orbs, so the HUD change likely needs redesigning there and is out of scope. `origin/main`'s creator is MODEL→CUSTOMIZE; the story never depends on it. |
| v6 saves look "unreadable" to tabs still on v5, so cloud sync `blocked` | Expected and safe: nothing is overwritten. Ship Steps 2-5 in one deploy and reload open tabs. |
| `talked` keys for retired names | Already ignored by `runFromSave`, so no migration is needed. |
| Specs that use the retired names (`Hermit` in `overworld.spec.js`, `Elder` in several) | They use their own inline templates or `new Npc`, so they are unaffected. Elder is kept. |
| A boss killed in a debug arena calls `recordBossBeaten` and moves the story | Acceptable for debug. Note it in the debug menu label. |
| Boss-loot commits (loot kept in the room) | Story code never touches `Run.update` loot, so there is no overlap. |
| Player never goes back to Thornvale | The story is optional. Waypoints allow the return, and dungeon progress is never gated. |
| IP | Fantasy renames, all-original lines, no show quotes. |
| Rollback | Steps 4-5 revert cleanly. **Do not revert Step 2 after deploy:** a v5 client cannot read v6 saves. Leave v6 and `flags` in place even if the content is pulled. |

### Test matrix
**`spec/story.spec.js`**
- `storyStageOf` gives `contract` for `[]`, `two-lives` for `[0]`, `loose-ends` for `[0,1]`, and
  `finale` for `[0,1,2]`. It does not depend on order (`[1,0]` is `loose-ends`).
- `storyFlagsOf` adds `cleared` only when `mainRunCleared` is true.
- `isValidStoryFlags`:
  - rejects a non-array, a bad pattern, duplicates, and 65 entries;
  - accepts `[]` and `["met:Fench:contract"]`.
- `addStoryFlag` is idempotent and refuses invalid flags.
- `pickStoryDialogue`:
  - first lines, then repeat lines once `met:` is held;
  - a variant overrides base lines;
  - `cleared` overrides everything;
  - a missing stage gives null.

**`spec/npc.spec.js` and `spec/save-game.spec.js`**
- `DialogueBox.start(npc, pages)` override.
- A flag raised on choose comes back from `takeRaisedFlags` after finish, and is empty after cancel.
- `findDialogueProblems` rejects `flag: "Bad Flag!"`.
- A v5 save migrates to v6 with `flags: []`.
- Flags survive `saveAndLoad`.
- A v6 save with a bad `flags` value fails `loadSave`.

**`spec/story-lines.spec.js`**
- Every `STORY_LINES` name has `NPC_ART` and exists in some template.
- Every stage entry passes `findDialogueProblems`.
- Every page's text is ≤170 characters and every label ≤26.
- Using `wrapDialogueText(text, 544, s => s.length * 6)`, every page fits in ≤3 lines.
- Every flag a choice sets is one of the four known choice flags.

**Run**
- In the worktree, chunk the specs with the CDP launcher.
- Keep `custom-rooms.spec.js` in the same chunk as profile, riley and cloud-sync.
- CI does the full run.

**Manual browser checks**
1. Start a new run. Talk to Fench → "Fine. One job." Talk again → repeat line.
2. In the Playhouse, Cousinel's choices both work and Sella stands on a sensible tile.
3. Clear the Mossy Cellars boss and return by waypoint. Cousinel, Sella and Fench show the
   `two-lives` lines. Pick Sella's truth option.
4. Save in a house, reload and Continue. The flags persist (Sella's repeat variant).
5. In the Hollow, the Pazzik parlour lines show. After the Crypt boss, the empty-parlour page shows.
6. At Ashen Peak, Hank at the inn has the loose-ends warning, and Mossa in the Watchtower gives the
   variant that matches the Sella choice.
7. Beat the Archmage, then talk to Mossa. The epilogue ends on "*Starting... now.*"
8. Esc out of a choice conversation, talk again, and the first lines replay with no flag set.
9. With cloud configured, sign in on two browsers and confirm the v6 save syncs.

## Handoff checklist (for the fresh session)
1. [ ] Copy this plan to `/Users/minhhai/cs345/docs/BARRY_STORY_PLAN.md`, untracked, nothing else touched.
2. [ ] Step 0: add the worktree `../cs345-barry` on `feature/barry-story` from `origin/main`.
3. [ ] Step 1: `story.js` + `story.spec.js` + script tags + `FILES_ADDED_BY_UPDATES`. Then specs, then PR.
4. [ ] Step 2: save v6 + migration + validation + specs. Then PR.
5. [ ] Step 3: DialogueBox `pages`, flags and `completed`, plus the sketch hooks and specs. Then PR.
6. [ ] Step 4: roster swap + art generation + `NPC_ART` + lore rewrites. Then specs, then PR.
7. [ ] Step 5: `story-lines.js` + `story-lines.spec.js`. Then the manual checks, then PR.
8. [ ] Step 6 (optional): debug stage setter, completion line.
