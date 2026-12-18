# Sprint Planning Report: Sprint 8

---

## 1. Meeting Details

**Date:** 12/18/2026 (the day the work merged; the planning date was not recorded)

**Scrum Master:** Minhhai Quach

**Attendees:** Minhhai Quach (solo sprint on the fork, `minhhaiquach/magequest`), working with AI
coding agents

**Absent:** None

---

## 2. Sprint Goal

The game has more pixel art, no unused art files, and better-looking art: overworld tiles, dungeon
dressing, townspeople and the party HUD are drawn from sprite sheets instead of plain shapes.

---

## 3. Capacity and Velocity

**Sprint dates:** Not recorded. All six pull requests merged on 12/18/2026.

**Velocity last sprint (points completed):** Not recorded. Sprint 7's report committed 31 points
across five stories.

**Average velocity so far:** Not comparable: Sprints 1 to 3 had five people.

**Known absences or reduced availability this sprint:** Not recorded.

**Points committed this sprint:** Not recorded. No story points were estimated for this sprint.

**Why this commitment is realistic:** Not recorded. The work was split into six phases, one pull
request each, so the sprint could stop after any merged phase and still leave a working game.

---

## 4. Committed Backlog Items

Each story's acceptance criteria are its bullet in Section 5.

| Issue # | User story | Estimate | Owner | Ready? |
|---------|------------|----------|-------|--------|
| S8-0 | As a maintainer, I want unused art removed and a shared pixel kit, so that new art is easy to make and unused art can't creep back | Not recorded | Minhhai | [X] |
| S8-1 | As a player, I see a drawn overworld: grass, forest, trees, rocks, houses and landmarks | Not recorded | Minhhai | [X] |
| S8-2 | As a player, I see drawn barrels, traps, shrines, torches and floor decals in dungeons | Not recorded | Minhhai | [X] |
| S8-3 | As a player, I can tell the townspeople apart, and they move while idle | Not recorded | Minhhai | [X] |
| S8-4 | As a player, I see drawn element icons, party cards and skill effects | Not recorded | Minhhai | [X] |
| S8-5 | As a teammate, I can find out how the art is made and who made it | Not recorded | Minhhai | [X] |

**Total points:** Not recorded

**Notes:** Issues are turned off on the fork, so stories are tracked in this report only. Stories
S8-0 to S8-5 correspond to the plan's phases P0 to P5. The plan drew the art with generator
scripts (`tools/make-*.mjs`) that draw pixel by pixel, and used no outside art packs. Enemy sprites
were out of scope: all 28 enemy types already had sheets.

---

## 5. Task Breakdown

- [X] **S8-0** (PR #27): 11 PNGs that nothing loaded are deleted (nine old NPC sprites, plus
  `item/gold-coin.png` and `item/potion.png`). Those NPCs are gone from `tools/make-npc-art.mjs`, and
  the remaining 18 sprites regenerate byte for byte. `tools/lib/pixel.mjs` is the shared kit (PNG
  read and write, grids, outline, palette reader, preview sheet). `tools/check-assets.mjs` fails when
  a PNG under `assets/` is not loaded from `src/` or `index.html`, and the Tests workflow runs it
  first. It was confirmed to flag a restored `healer.png` and `potion.png`. No game code changed.
- [X] **S8-1** (PR #29): `tools/make-overworld-art.mjs` writes six sheets in
  `assets/tiles/overworld/`: `Grass.png` (the meadow row kept, plus autumn and ashen rows),
  `Forest.png` (forest edge and trees per area), `Rock.png`, `House.png`, `HouseInside.png` and
  `Landmarks.png` (cave mouth, dig pit, spire rift, waypoint, start-room steps).
  `src/view/overworld-view.js` draws every tile from them, with one flat square as the fallback for
  a missing sheet. `src/view/overworld-art.js` holds the piece positions and draws nothing, tested by
  `spec/overworld-art.spec.js`; `spec/overworld-view.spec.js` was rewritten.
- [X] **S8-2** (PR #28): `tools/make-dressing-art.mjs` writes `assets/object/Dressing.png`: barrel,
  powder keg, trap tiles (idle, warn glow, spikes, two fire frames), shrine pedestal and four
  crystals, torch flicker frames per area (mossy, crypt, ember) and 10 floor decals.
  `src/view/dressing-art.js` holds the positions and draws nothing; `dressing-view.js` draws from the
  sheet and falls back to flat shapes if it fails to load. The shrine bob, warn pulse (as a tint),
  keg blast, embers and prompts stay in code. Specs are in `spec/dressing-art.spec.js`.
- [X] **S8-3** (PR #30): `tools/make-npc-art.mjs` is rewritten around body templates (slim, stocky,
  tall, robed, elder, dress, plus kid and bulk variants). The six Barrow-story cast members have
  hand-tuned silhouettes. Each of the 18 NPC PNGs is a 32x32 sheet of two 16x32 idle frames.
  `src/view/npc-art.js` gained `frames` and `frameTime` on entries, validation and a pure
  `getNpcFrame`; `npc-view.js` draws the current frame with a per-name phase. Specs were added to
  `spec/npc.spec.js`.
- [X] **S8-4** (PR #31): `tools/make-ui-art.mjs` writes `assets/ui/elements.png` (flame, snow
  crystal, bolt and waves at 16 and 8 px), `assets/ui/hud.png` (9-slice party card, lit card tinted
  per element, hotbar slot and lit slot) and `assets/effects/particles.png` (flame tongues, ice
  shards, sparks, glows, water drops, foam). `src/view/ui-art.js` (pure lookups) and
  `ui-sprite-view.js` (loader and draw helpers that return false if a sheet failed to load, so the
  old shape drawing stays as the fallback) feed the party HUD, portraits and the ability and
  projectile effects. `drawBolt` stays procedural with a glow sprite at each end. Specs are in
  `spec/ui-art.spec.js`.
- [X] **S8-5** (PR #32): `docs/art-style.md` has a "Making new art" section listing each generator
  script, what it writes and where its lookup file sits, plus the shared kit and the `check-assets`
  CI step. `assets/CREDITS.md` has one row for the overworld sheets. Docs only.

All six PRs merged on 12/18 into `main`. After the merges, `node tools/check-assets.mjs` reports
that every PNG under `assets/` is used. The full Jasmine suite was run locally in chunks on merged
`main`: 3,760 specs, 0 failures.

Differences from the plan:

- Trees are 16x16 (canopy over trunk) instead of 16x32, so they match tile collision.
- The waypoint crystal has one frame instead of two to four glow frames, because tiles are drawn
  once into a cached picture.
- Floor decals are 12x12 instead of 8x8.
- There is no separate gallery page (`tools/art-gallery.html`). The art was checked by screenshotting
  the real game in headless Chrome, which runs the actual view code.
- Party portraits are cropped from sprites rather than drawn as new portrait art, and they still use
  the composite player sprite.

Not verified:

- The projectile trail and water-shot sprites were not checked in a browser when the phases merged. They were checked afterwards in the running game with one synthetic shot of each element (Fire, Ice, Electric, Water) on the overworld: each drew as its sprite and the console showed no errors. Real combat was not played.

Still open:

- [ ] Play the deployed GitHub Pages build by hand to check the new art in motion: idle NPCs, torch
  flicker, trap frames, shrines, the party HUD and skill effects. This needs a human.
- [x] Check the projectile trail and water-shot sprites in a running game. Done with synthetic shots, not real combat.

---

## 6. Work Distribution

| Member | Stories owned | Points |
|--------|---------------|--------|
| Minhhai | 6 | Not recorded |

This is a one-person sprint, so there is nothing to balance. The original team is listed in
`assets/CREDITS.md`.

---

## 7. Stories Split or Deferred

The plan's P5 gallery page was dropped and replaced by screenshots of the real game (see Section 5).
No other stories were split or deferred. Enemy art, menus and the snowfall backdrop were never part of
the sprint.

---

## 8. Retrospective Follow-Through

There is no retrospective for Sprints 6 or 7 yet, so this carries forward the Sprint 3 action items.

| Action item | How it shows up in this sprint |
|-------------|--------------------------------|
| Leave time to deploy and test GitHub Pages before the demo | Still open: the deployed build has not been hand-played for the new art |
| Assign PR reviewers and keep issue checklists updated | There is no second reviewer. CI (the `Tests` workflow, now including `check-assets`) runs on each PR |

---

## 9. Risks and Dependencies

- S8-1 to S8-4 depend on the shared pixel kit from S8-0.
- Art that is drawn once into a cached picture cannot animate, which is why the waypoint crystal has
  one frame.
- Only a human playing the deployed build can confirm how the art looks in motion.

---

## 10. Checklist

- [X] Sprint goal written
- [X] Every committed story meets the Definition of Ready
- [X] Every story has an owner
- [ ] Board updated: n/a, issues are turned off on the fork and stories are tracked here
- [ ] Commitment compared to velocity: not done, no estimates were made
- [X] Report committed to `scrum/planning/` via pull request
