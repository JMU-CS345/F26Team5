# Sprint Planning Report: Sprint 5

---

## 1. Meeting Details

**Date:** 12/14/2026

**Scrum Master:** Minhhai Quach

**Attendees:** Minhhai Quach (solo sprint on the fork, `minhhaiquach/F26Team5`)

**Absent:** None

---

## 2. Sprint Goal

The game is mine to keep building: a player can open a deployed copy from my fork, see a README and credits that name the original team and me, and walk through an overworld drawn with real grass and door art instead of plain shapes.

---

## 3. Capacity and Velocity

**Sprint dates:** 12/14/2026 to 12/21/2026

**Velocity last sprint (points completed):** Sprint 4 committed 13 points with five people. No Sprint 4 review exists yet, so the completed count is not known.

**Average velocity so far:** 30.5 over Sprints 1 to 3 (team of five). A solo sprint is not comparable, so this sprint sets a new baseline.

**Known absences or reduced availability this sprint:** One person, over the holidays.

**Points committed this sprint:** 8 points across three stories.

**Why this commitment is realistic:** The team averaged about 6 points per person per sprint. Eight points is a little above that, but all three stories are small, well understood changes (docs, loading art that already exists, and playtesting).

---

## 4. Committed Backlog Items

| Issue # | User story | Estimate | Owner | Ready? |
|---------|------------|----------|-------|--------|
| S5-1 (no GitHub issue) | Make it mine: README, title, credits and a GitHub Pages deploy from the fork | 3 | Minhhai | [X] |
| S5-2 (no GitHub issue) | Overworld sprites: load `Grass.png` and `HouseDoor.png` | 3 | Minhhai | [X] |
| S5-3 (no GitHub issue) | Playtest a full run and fix the top bugs | 2 | Minhhai | [X] |

**Total points:** 8

**Notes:** Issues are turned off on the fork, so stories are tracked in this report only. A unique second boss for Dungeon 2 (5 points) was skipped and moved to Sprint 6: Dungeon 2's `bossPool` only reuses the Demon Knight and Ballrog, but a new boss is too big for a solo week.

---

## 5. Task Breakdown

### S5-1: *Make it mine*

- [X] Write `README.md`: what the game is, how to run it, controls, and credit to the original class team
- [X] Update the game title in `index.html` and on the title screen
- [X] Add Minhhai and the original team to `src/model/credits-data.js` and `assets/CREDITS.md`
- [X] Check how the class repo deploys (`.github/workflows/`) and set up GitHub Pages on the fork the same way
- [X] Open the live URL and check it loads before the end of the sprint

### S5-2: *Overworld sprites*

- [X] Preload `assets/tiles/overworld/Grass.png` and `HouseDoor.png`, following `src/view/tile-art.js`
- [X] Draw them in `src/view/overworld-view.js`, keeping the plain-shape fallback when the art is missing
- [X] Write a spec for the fallback
- [X] Check the art stays pixel-crisp at 2x zoom
- [X] Self-review the change before merging

### S5-3: *Playtest and polish*

- [ ] Play one full run with each class on the deployed site, through all three dungeons and the Archmage
  - Done locally on 12/16 with a scripted player (invulnerable, some enemies force-killed). Still to do by hand on the deployed site.
- [X] Log the bugs and balance problems found in this report
- [X] Fix the top two or three, each with a spec
- [X] Self-review the fixes before merging

---

## 6. Work Distribution

| Member | Stories owned | Points |
|--------|---------------|--------|
| Minhhai | 3 | 8 |

This is a one-person sprint, so there is nothing to balance.

---

## 7. Stories Split or Deferred

Moved to Sprint 6: a unique second boss for Dungeon 2 (5 points), because it is too large for a solo week. The Sprint 4 items still unchecked (unique sprites for the final boss, and more than one mini-boss per dungeon) also stay in the backlog.

---

## 8. Retrospective Follow-Through

There is no Sprint 4 retrospective yet, so this carries forward the Sprint 3 action items.

| Action item | How it shows up in this sprint |
|-------------|--------------------------------|
| Leave time to deploy and test GitHub Pages before the demo | S5-1 sets up and checks the deploy early in the sprint, and S5-3 plays the deployed site |
| Assign PR reviewers and keep issue checklists updated | There is no second reviewer, so each change is self-reviewed with `/code-review` before merging, and the task lists in Section 5 are kept current |

---

## 9. Risks and Dependencies

- S5-3 depends on S5-1, because the playtest runs on the deployed site.
- GitHub Pages on a fork may need the workflow changed (repository name or branch).
- Playtesting may find more bugs than fit in the sprint, so only the top two or three are fixed and the rest go to the backlog.

---

## 10. Checklist

- [X] Sprint goal written
- [X] Every committed story meets the Definition of Ready
- [X] Every story has an owner
- [ ] Board updated: n/a, issues are turned off on the fork and stories are tracked here
- [X] Commitment compared to velocity
- [X] Report committed to `scrum/planning/` via pull request
