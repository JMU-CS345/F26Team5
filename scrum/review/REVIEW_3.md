# Sprint Review Report: Sprint 3

**Commit demonstrated:** [`11939bd`](https://github.com/JMU-CS345/F26Team5/commit/11939bda992ae1ada67ca277b448f4f3059822b2), the head of `production` (the merge of release [PR #157](https://github.com/JMU-CS345/F26Team5/pull/157)), which GitHub Pages serves.

---

## 1. Meeting Details

**Date:** December 4, 2026

**Scrum Master:** Minhhai Quach

**Attendees:** Nicolas Reiser, Vincent Barr, Enzo Hins, Minhhai Quach, Prabesh Dhakal

**Absent:** None

**Deployed build reviewed:** https://jmu-cs345.github.io/F26Team5/

**Release PR into `production`:** [PR #157](https://github.com/JMU-CS345/F26Team5/pull/157)

Our first release, [PR #153](https://github.com/JMU-CS345/F26Team5/pull/153), was reverted in [PR #156](https://github.com/JMU-CS345/F26Team5/pull/156) because the live site showed a blank screen. The fix is in [PR #154](https://github.com/JMU-CS345/F26Team5/pull/154), and #157 released it.

---

## 2. Sprint Goal

**The goal we set:** A player can complete a full run: start from a title screen, pick a class with its own weapon and stats, travel the overworld through the dungeons, open chests for loot, beat the final wizard boss, and see a completion screen that returns them to the main menu.

**Did we meet it?** Yes. On GitHub Pages a player can go from the title screen through the overworld and the three dungeons, beat the Archmage, and reach the completion screen, which returns them to the main menu. 11 of our 12 committed stories are done. The one that isn't, #92 (credits screen), isn't needed to finish a run.

---

## 3. Committed Items: Done or Not Done

| Issue # | User story | Estimate | Owner | Done? | Demoed by |
|---------|------------|----------|-------|-------|-----------|
| [#14](https://github.com/JMU-CS345/F26Team5/issues/14) | Chest loot with a large item pool *(carryover)* | 5 | Enzo | Done | Team |
| [#7](https://github.com/JMU-CS345/F26Team5/issues/7) | Starting weapon and stats per class *(carryover)* | 3 | Vincent | Done | Team |
| No issue | Overworld sprites: town tiles, buildings and dungeon entrances | 3 | Vincent | Done | Team |
| [#24](https://github.com/JMU-CS345/F26Team5/issues/24) | Final wizard boss | 5 | Enzo | Done | Team |
| [#98](https://github.com/JMU-CS345/F26Team5/issues/98) | Hitbox model with once-per-swing hits | 3 | Enzo | Done | Team |
| [#28](https://github.com/JMU-CS345/F26Team5/issues/28) | Overworld between dungeons *(carryover)* | 3 | Vincent | Done | Team |
| [#30](https://github.com/JMU-CS345/F26Team5/issues/30) | Camera follows the player in large rooms | 3 | Vincent | Done | Team |
| [#148](https://github.com/JMU-CS345/F26Team5/issues/148) | Completion screen after the boss that returns to the main menu | 2 | Prabesh | Done | Team |
| [#92](https://github.com/JMU-CS345/F26Team5/issues/92) | Credits and attributions screen | 2 | Enzo | Not Done | — |
| [#87](https://github.com/JMU-CS345/F26Team5/issues/87) | Menu widget: model and view for keyboard menus | 3 | Enzo | Done | Team |
| [#88](https://github.com/JMU-CS345/F26Team5/issues/88) | Title screen with New Run, Settings and Credits | 3 | Enzo | Done | Team |
| [#90](https://github.com/JMU-CS345/F26Team5/issues/90) | Pause menu on Esc | 2 | Enzo | Done | Team |

#92 is Not Done. The credits screen works, but it doesn't name the instructor, which is one of its acceptance criteria.

The owner is the person whose PR finished the story, so several owners changed from the Sprint 3 plan. Enzo's [PR #141](https://github.com/JMU-CS345/F26Team5/pull/141) rewrote the planned menus, combat and loot branches into one branch, which finished stories planned for Nicolas and Minhhai. Vincent's overworld PR, [#140](https://github.com/JMU-CS345/F26Team5/pull/140), also finished #7 and #30. Enzo's [PR #143](https://github.com/JMU-CS345/F26Team5/pull/143) added the Archmage for #24, and Prabesh's [PR #149](https://github.com/JMU-CS345/F26Team5/pull/149) added the completion screen.

### Work added during the sprint

This work was not part of our 37-point commitment, so it is not counted in the metrics below.

| PR | What it added | Issues closed | Owner |
|----|---------------|---------------|-------|
| [#140](https://github.com/JMU-CS345/F26Team5/pull/140) | Elemental weapons, new enemies, and dungeon doors and pits | [#8](https://github.com/JMU-CS345/F26Team5/issues/8) | Vincent |
| [#146](https://github.com/JMU-CS345/F26Team5/pull/146) | NPC dialogue choices, solid NPCs and townsfolk sprites | [#145](https://github.com/JMU-CS345/F26Team5/issues/145) | Minhhai |
| [#147](https://github.com/JMU-CS345/F26Team5/pull/147) | Saving and loading in the overworld (single slot) | [#144](https://github.com/JMU-CS345/F26Team5/issues/144), [#18](https://github.com/JMU-CS345/F26Team5/issues/18) | Minhhai |
| [#142](https://github.com/JMU-CS345/F26Team5/pull/142) | Keep banked gold on death and lose half of dungeon gold | Part of [#21](https://github.com/JMU-CS345/F26Team5/issues/21) | Enzo |
| [#141](https://github.com/JMU-CS345/F26Team5/pull/141) | More menus, combat, loot, shops and audio | #89, #91, #93 to #97, #99, #100, #104 to #113, #115 to #117, #121, #127, #131 to #133 | Enzo |
| [#150](https://github.com/JMU-CS345/F26Team5/pull/150) | Victory portal after the final boss | None | Nicolas |
| [#151](https://github.com/JMU-CS345/F26Team5/pull/151) | Skills, jumping, locked chests and selling in shops | #9, #15, #16, #19 to #22 | Vincent |
| [#155](https://github.com/JMU-CS345/F26Team5/pull/155) | Fixed the mentor not showing level-up options | None | Vincent |

---

## 4. Metrics

| | Points |
|---|---:|
| Committed | 37 |
| Completed | 35 |
| Completion rate | 94.6% |

**Velocity history:**

| Sprint | Committed | Completed |
|--------|-----------|-----------|
| 1 | 16 | 16 |
| 2 | 45 | 34 |
| 3 | 37 | 35 |

We finished 35 of 37 points, up from 34 of 45 in Sprint 2, including the three stories carried over from Sprint 2 (#14, #7 and #28). Only #92 (2 points) carries over into Sprint 4.

**Burndown or board snapshot:**

```mermaid
%%{init: {"themeVariables": {"xyChart": {"plotColorPalette": "#9c9c9c, #257de0"}}}}%%
xychart-beta
    title "Sprint 3 burndown (story points remaining)"
    x-axis ["Nov 20", "Nov 21", "Nov 22", "Nov 23", "Nov 24", "Nov 25", "Nov 26", "Nov 27", "Nov 28", "Nov 29", "Nov 30", "Dec 1", "Dec 2", "Dec 3"]
    y-axis "Points remaining" 0 --> 40
    line [37, 34.2, 31.3, 28.5, 25.6, 22.8, 19.9, 17.1, 14.2, 11.4, 8.5, 5.7, 2.8, 0]
    line [37, 37, 37, 37, 37, 37, 37, 37, 37, 25, 25, 25, 9, 2]
```

The gray line is the ideal pace (37 points spread evenly over the sprint). The blue line is the points we had left at the end of each day. A story's points come off on the day the last PR it needed merged into `main` (Eastern time).

| Date | Points remaining | Finished that day |
|------|-----------------:|-------------------|
| Nov 20 | 37 | Sprint starts |
| Nov 29 | 25 | #7, #28, #30 and the overworld sprites ([PR #140](https://github.com/JMU-CS345/F26Team5/pull/140)) |
| Dec 2 | 9 | #14, #98, #87, #88 and #90 ([PR #141](https://github.com/JMU-CS345/F26Team5/pull/141)) |
| Dec 3 | 2 | #24 and #148 ([PR #143](https://github.com/JMU-CS345/F26Team5/pull/143) and [PR #149](https://github.com/JMU-CS345/F26Team5/pull/149)) |

The line stays flat for the first nine days because most of the work landed in a few large PRs near the end of the sprint. #24 comes off on Dec 3 rather than Dec 2: the Archmage merged late on Dec 2, but its completion-screen criterion needed #149. The 2 points left at the end are #92.

[GitHub Project board](https://github.com/orgs/JMU-CS345/projects/27/views/4)

---

## 5. Demo

We showed the stakeholder the game running on GitHub Pages. Each heading links to the story's acceptance criteria.

### [Issue #14](https://github.com/JMU-CS345/F26Team5/issues/14): Chest Loot with a Large Item Pool

- [x] Opening a chest or defeating a boss rolls an item randomly from the full loot pool.
- [x] Opening many chests gives different items.

### [Issue #7](https://github.com/JMU-CS345/F26Team5/issues/7): Starting Weapon and Stats per Class

- [x] Picking a class gives a weapon and starting stats that match that class.
- [x] Weapons from other classes can still be picked up and used.

### [Overworld Sprites](https://github.com/JMU-CS345/F26Team5/blob/main/scrum/planning/sprint-3-planning.md#new-issue-overworld-sprites-reviewer-vincent): Town Tiles, Buildings and Dungeon Entrances

This story never got its own issue, so the link goes to its task list in the Sprint 3 plan.

- [x] The overworld uses town tiles, houses with doors, and dungeon entrances.

### [Issue #24](https://github.com/JMU-CS345/F26Team5/issues/24): Final Wizard Boss

- [x] After clearing the three dungeons, entering the final room starts the fight with the Archmage.
- [x] Defeating the Archmage leads to the completion screen, which returns to the main menu.

### [Issue #98](https://github.com/JMU-CS345/F26Team5/issues/98): Hitbox Model with Once-per-Swing Hits

- [x] When a swing overlaps several enemies, each enemy is hit at most once, with damage and knockback.

### [Issue #28](https://github.com/JMU-CS345/F26Team5/issues/28): Overworld Between Dungeons

- [x] Walking into a dungeon entrance moves the player from the town into the dungeon.
- [x] Leaving a dungeon puts the player in the next town, which is the same in every run.

### [Issue #30](https://github.com/JMU-CS345/F26Team5/issues/30): Camera Follows the Player in Large Rooms

- [x] In a large room, the camera follows the player.
- [x] Enemies keep their place in the room and can move off-screen.

### [Issue #148](https://github.com/JMU-CS345/F26Team5/issues/148): Completion Screen After the Boss

- [x] Beating the final boss shows a victory screen with the player's class and the run's stats (rooms cleared, enemies killed, gold and best item).
- [x] Pressing Enter on the completion screen goes back to the title, and New Run starts a fresh run.

### [Issue #87](https://github.com/JMU-CS345/F26Team5/issues/87): Menu Widget

- [x] Menu selection wraps around and skips disabled items.
- [x] Enter runs the selected item, and Esc goes back.

### [Issue #88](https://github.com/JMU-CS345/F26Team5/issues/88): Title Screen

- [x] The game opens on a title screen with New Run, Settings and Credits.
- [x] New Run goes to character select.

### [Issue #90](https://github.com/JMU-CS345/F26Team5/issues/90): Pause Menu on Esc

- [x] Pressing Esc or leaving the window pauses everything, including enemies and shots.
- [x] The pause menu offers Resume, Settings, Restart Run and Quit to Title.

#92 is not included here because it is Not Done (see Section 6).

---

## 6. Incomplete Work

| Issue # | What remains | New estimate | Back in backlog? |
|---------|--------------|--------------|------------------|
| [#92](https://github.com/JMU-CS345/F26Team5/issues/92) | Add the instructor's name to the credits screen and its spec, then close the issue | 1 | [x] |

The rest of #92 already works: Credits opens from the title screen, lists the team, the course and every asset credit, scrolls, and Esc goes back. We re-estimated it from 2 points to 1 because only the instructor's name is left.

---

## 7. Stakeholder Feedback

We showed Prof. Riley the game on GitHub Pages. Prof. Riley said it looked good and that our last sprint should focus on fixing the small quirks in the game rather than adding new features.

---

## 8. Backlog Changes

**New stories added:** [#144](https://github.com/JMU-CS345/F26Team5/issues/144) (saving and loading) and [#145](https://github.com/JMU-CS345/F26Team5/issues/145) (NPC dialogue choices and townsfolk sprites) were added during the sprint. [#148](https://github.com/JMU-CS345/F26Team5/issues/148) (completion screen) was created for the story we committed to in planning.

**Priorities changed:** Following Prof. Riley's feedback, Sprint 4 is for fixing quirks and polishing what we have, not for new features. #92 comes first, since only the instructor's name is missing. The remaining feature stories, such as #17 (mini-bosses), #29 (cave rooms), #101 to #103 (dash, game feel and charged spin) and the art issues #119 to #130, move down the backlog.

**Stories removed:** None.

---

## 9. Quality

**CI status on `production`:** Passing. The tests ran on the #157 merge and passed, and GitHub Pages deployed. Release #153 passed CI but showed a blank screen on the live site, because GitHub Pages is case-sensitive and the code loaded `money.png` while the file is `Money.png`. We reverted it in #156, fixed the path in #154 with a spec that catches the wrong case on the Linux CI runner, and released again in #157.

**Number of specs:** 2117 Jasmine specs passing on the `production` build, with 0 failures (625 in Sprint 2).

**Known bugs in the deployed build:** The blank-screen bug is fixed. Only small gameplay quirks remain, and we will fix them in Sprint 4.

---

## 10. Checklist

- [x] Demo given from the deployed GitHub Pages build
- [x] Every committed item marked Done or Not Done
- [x] Metrics filled in
- [x] Product Owner feedback recorded
- [x] Backlog updated
- [ ] Report committed to `scrum/review/` via pull request
