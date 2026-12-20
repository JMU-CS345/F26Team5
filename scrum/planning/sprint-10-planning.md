# Sprint Planning Report: Sprint 10

---

## 1. Meeting Details

**Date:** 12/20/2026

**Scrum Master:** Minhhai Quach

**Attendees:** Minhhai Quach (solo sprint on the fork, `minhhaiquach/magequest`), working with AI
coding agents

**Absent:** None

---

## 2. Sprint Goal

A player sees the Barrow story as short in-engine cutscenes: the engine can play, skip and save
them safely, the Season 1 turning points are staged, and the infrastructure for Acts II to IV
(new story stages, story domains, stage-aware NPCs) is in place.

---

## 3. Capacity and Velocity

**Sprint dates:** Not recorded.

**Velocity last sprint (points completed):** Not recorded. Sprint 9 had no estimates.

**Average velocity so far:** Not comparable: Sprints 1 to 3 had five people, and Sprints 8 and 9
had no estimates.

**Known absences or reduced availability this sprint:** Not recorded.

**Points committed this sprint:** 22 (S10-1 to S10-4).

**Why this commitment is realistic:** There is no velocity to compare against, so this is a
calibration sprint. The work is split so each PR merges on its own, and the last story (S10-4) is
documentation only. If PR 3 slips, nothing visible to the player is lost, because it adds no
content. Actual points done will become the baseline for Sprint 11 (26 points planned, S10-5 to
S10-7).

---

## 4. Committed Backlog Items

| Issue # | User story | Estimate | Owner | Ready? |
|---------|------------|----------|-------|--------|
| S10-1 | As a player, I see a cutscene play with letterbox bars and a portrait dialogue box, the world and HUD stand still, and I can skip it without losing story progress (engine, input, view, save v7) | 8 | Minhhai | [X] |
| S10-2 | As a player, the Season 1 turning points (the first job gone wrong, opening night, Mossa's walk) play as cutscenes | 5 | Minhhai | [X] |
| S10-3 | As a developer, the story has stages beyond `finale`, story domains, stage-aware NPCs and a debug "Jump to Act" menu, so Acts II to IV can be added as content | 8 | Minhhai | [X] |
| S10-4 | As the team, the cutscene and endgame design is written down (`docs/BARROW_CUTSCENES_AND_ENDGAME_PLAN.md`) and Sprint 10 is planned | 1 | Minhhai | [X] |
| S10-5 | *(Sprint 11)* As a player, Act II plays: the Feral Tavern and the Monastery raid | 8 | Minhhai | [ ] |
| S10-6 | *(Sprint 11)* As a player, Act III plays: the collapse of *The Ashwife*, the tribunal and the arrest | 5 | Minhhai | [ ] |
| S10-7 | *(Sprint 11)* As a player, Act IV plays: the Iron Keep, the time-skip, the finale and "The Legend of Barrow" | 13 | Minhhai | [ ] |

**Total points:** 22 committed this sprint, 26 planned for Sprint 11.

**Notes:** Issues are turned off on the fork, so stories are tracked in this report only.
S10-5 to S10-7 are listed so the whole arc is visible; they are not committed. The design, the beat
sheet and the open questions are in `docs/BARROW_CUTSCENES_AND_ENDGAME_PLAN.md`. Questions 1 to 4
there must be answered before S10-3 (spire gate, rewards, finale boss, names).

---

## 5. Task Breakdown

### S10-1: Cutscene engine core (PR 1, 8 points)

- [ ] `src/model/cutscene-engine.js`: `CutscenePlayer`, step types, skip that collects effects,
  `commitCutscene`, `findCutsceneProblems`
- [ ] `src/model/cutscene-data.js` with the first scene (arriving at the Playhouse)
- [ ] `src/model/cutscene-triggers.js`: `isCutsceneSafePoint`, `findDueCutscene`
- [ ] `src/controller/cutscene-input.js`: advance (F, Space, Enter, click), skip (Esc twice), both
  key presets, Tab still works
- [ ] `src/view/cutscene-art.js` and `cutscene-view.js`: bars, portrait plate with flat fallback,
  skip hint, dialogue inset
- [ ] `sketch.js` hooks: `halted`, key and click guards, HUD early return, camera follow
- [ ] Save v7: `seenCutscenes`, migration, validation, `STORY_FLAG_LIMIT` to 192
- [ ] Debug menu **Story** category: Play and Reset
- [ ] Specs: engine, triggers, view lookups, input, save v7
- [ ] Add every new file to `index.html`, `SpecRunner.html` and `FILES_ADDED_BY_UPDATES`
- [ ] Review the PR and check CI

### S10-2: Act I cutscenes (PR 2, 5 points)

- [ ] Scripts for the first job gone wrong, opening night and Mossa's walk, with the `title` step
- [ ] New choice flag `mossa-walk` on Mossa's cleared page
- [ ] 150 gold through `grantItem`
- [ ] Progression spec up to `act1-done`
- [ ] Play it by hand, including dying as the Cellars boss dies
- [ ] Review the PR and check CI

### S10-3: Story infrastructure (PR 3, 8 points)

- [ ] Five new stages in `story.js`, and the fall back to the latest earlier stage in
  `storyPagesFor`
- [ ] `isNpcPresent` and `stages` on NPC templates
- [ ] `src/model/story-domain.js` and `run.enterStoryDomain`
- [ ] Dialogue `job` action
- [ ] `src/model/atmosphere.js` and the saturation overlay in the light pass
- [ ] Debug menu "Jump to Act" through `storyJumpToAct`
- [ ] Specs: stages, fallback, domains, `job`, Unlock all still does not move the story
- [ ] Review the PR and check CI

### S10-4: Documentation (1 point)

- [X] `docs/BARROW_CUTSCENES_AND_ENDGAME_PLAN.md`
- [X] This report
- [ ] Merge through a pull request

---

## 6. Work Distribution

| Member | Stories owned | Points |
|--------|---------------|--------|
| Minhhai | 4 | 22 |

This is a one-person sprint, so there is nothing to balance.

---

## 7. Stories Split or Deferred

- The Act IV story (13 points) is split into the Iron Keep and time-skip (5) and the finale and
  epilogue (8) when it is taken in Sprint 11.
- Acts II to IV content (S10-5 to S10-7) is deferred to Sprint 11, because the engine and the
  infrastructure have to land first.

---

## 8. Retrospective Follow-Through

There is no retrospective for Sprints 4 to 9 yet.

| Action item | How it shows up in this sprint |
|-------------|--------------------------------|
| Estimate stories (Sprint 8 and 9 had no points) | Every story here has a point estimate, and the actual points done will be recorded in the review |
| Leave time to deploy and test GitHub Pages | Still open. Each PR has a manual check list in the design document, and the deployed build is played before the review |

---

## 9. Risks and Dependencies

- S10-2 and S10-3 depend on S10-1 (the engine and save v7). S10-3's content depends on the open
  questions in the design document.
- Save v7 makes tabs on the older version read the save as unreadable, so cloud sync is blocked
  there (nothing is overwritten). Reload open tabs after the deploy. Do not revert the version bump
  once it is deployed.
- A cutscene that fires at the wrong moment (a party swap, a death on the same frame as a boss kill,
  a reload mid-scene) could skip or repeat story. The triggers read saved story state only, and the
  effects apply only when a scene ends, so a replay is safe. Specs cover each case.
- Frame rate: the time-skip look is Sprint 11 work, but its cheap overlay path is added in S10-3.
  It needs a hand check in the browser.
- Only a human playing the deployed build can confirm how the scenes feel.

---

## 10. Checklist

- [X] Sprint goal written
- [X] Every committed story meets the Definition of Ready
- [X] Every story has an owner
- [ ] Board updated: n/a, issues are turned off on the fork and stories are tracked here
- [ ] Commitment compared to velocity: not possible, no earlier estimates exist (calibration sprint)
- [ ] Report committed to `scrum/planning/` via pull request
