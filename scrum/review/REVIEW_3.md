# Sprint Review Report: Sprint 3

**Commit demonstrated:** [`11939bd`](https://github.com/JMU-CS345/F26Team5/commit/11939bda992ae1ada67ca277b448f4f3059822b2), the head of `production` (the merge of release [PR #157](https://github.com/JMU-CS345/F26Team5/pull/157)), which GitHub Pages serves.

---

## 1. Meeting Details

**Date:** December 4, 2026

**Scrum Master:** Minhhai Quach

**Attendees:** Nicolas Reiser, Vincent Barr, Enzo Hins, Minhhai Quach, Prabesh Dhakal

**Absent:** None

**Deployed build reviewed:** https://jmu-cs345.github.io/F26Team5/

**Release PR into `production`:** [PR #157](https://github.com/JMU-CS345/F26Team5/pull/157), merged at 2:01 PM on December 4, before the review began.

Our first release, [PR #153](https://github.com/JMU-CS345/F26Team5/pull/153), was reverted in [PR #156](https://github.com/JMU-CS345/F26Team5/pull/156) because the live site showed a blank screen. The fix is in [PR #154](https://github.com/JMU-CS345/F26Team5/pull/154), and #157 released it.

**Presenter:** Vincent Barr (Product Owner) gave the whole demo, including the stories other teammates built.

---

## 2. Sprint Goal

**The goal we set:** A player can complete a full run: start from a title screen, pick a class with its own weapon and stats, travel the overworld through the dungeons, open chests for loot, beat the final wizard boss, and see a completion screen that returns them to the main menu.

**Did we meet it?** Partly. Everything in the goal works on GitHub Pages: a player can go from the title screen through the overworld and the three dungeons, beat the Archmage, and reach the completion screen, which returns them to the main menu. But the final boss story (#24) is Not Done by our Definition of Done, because its issue was still open at the review, so we can't call the goal fully met.

9 of our 12 committed stories are Done (27 of 37 points). The other two Not Done stories, the overworld sprites and #92 (credits screen), aren't needed to finish a run.

---

## 3. Committed Items: Done or Not Done

| Issue # | User story | Estimate | Owner | Done? | Demoed by |
|---------|------------|----------|-------|-------|-----------|
| [#14](https://github.com/JMU-CS345/F26Team5/issues/14) | Chest loot with a large item pool *(carryover)* | 5 | Enzo | Done | Vincent |
| [#7](https://github.com/JMU-CS345/F26Team5/issues/7) | Starting weapon and stats per class *(carryover)* | 3 | Vincent | Done | Vincent |
| No issue | Overworld sprites: town tiles, buildings and dungeon entrances | 3 | Vincent | Not Done | — |
| [#24](https://github.com/JMU-CS345/F26Team5/issues/24) | Final wizard boss | 5 | Enzo | Not Done | Vincent |
| [#98](https://github.com/JMU-CS345/F26Team5/issues/98) | Hitbox model with once-per-swing hits | 3 | Enzo | Done | Vincent |
| [#28](https://github.com/JMU-CS345/F26Team5/issues/28) | Overworld between dungeons *(carryover)* | 3 | Vincent | Done | Vincent |
| [#30](https://github.com/JMU-CS345/F26Team5/issues/30) | Camera follows the player in large rooms | 3 | Vincent | Done | Vincent |
| [#148](https://github.com/JMU-CS345/F26Team5/issues/148) | Completion screen after the boss that returns to the main menu | 2 | Prabesh | Done | Vincent |
| [#92](https://github.com/JMU-CS345/F26Team5/issues/92) | Credits and attributions screen | 2 | Enzo | Not Done | — |
| [#87](https://github.com/JMU-CS345/F26Team5/issues/87) | Menu widget: model and view for keyboard menus | 3 | Enzo | Done | Vincent |
| [#88](https://github.com/JMU-CS345/F26Team5/issues/88) | Title screen with New Run, Settings and Credits | 3 | Enzo | Done | Vincent |
| [#90](https://github.com/JMU-CS345/F26Team5/issues/90) | Pause menu on Esc | 2 | Enzo | Done | Vincent |

Three stories are Not Done:

- **#24 (final wizard boss):** Both acceptance criteria passed in the demo, but the issue was still open at the review. [PR #143](https://github.com/JMU-CS345/F26Team5/pull/143) added the Archmage without linking #24, and our Definition of Done requires the issue to be closed.
- **Overworld sprites:** The story never got an issue, and the work isn't finished. The overworld draws its grass, houses and dungeon entrances with plain shapes ([`src/view/overworld-view.js`](https://github.com/JMU-CS345/F26Team5/blob/main/src/view/overworld-view.js)). Vincent drew `Grass.png` and `HouseDoor.png` on November 21, but nothing loads them yet.
- **#92 (credits screen):** The screen works, but it doesn't name the instructor, which is one of its acceptance criteria.

The owner is the person whose PR did the story's work, so 7 of the 12 owners changed from the Sprint 3 plan. Enzo's [PR #141](https://github.com/JMU-CS345/F26Team5/pull/141) rewrote the planned menus, combat and loot branches into one branch. That finished #14, #87, #88 and #90, planned for Nicolas and Minhhai, and built most of #92, planned for Prabesh. Vincent's overworld PR, [#140](https://github.com/JMU-CS345/F26Team5/pull/140), also finished #7 and #30, and Vincent drew the overworld sprites, which were planned for Nicolas. Enzo's PR #143 added the Archmage for #24, and Prabesh's [PR #149](https://github.com/JMU-CS345/F26Team5/pull/149) added the completion screen.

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
| Completed | 27 |
| Completion rate | 73.0% |

**Velocity history:**

| Sprint | Committed | Completed |
|--------|-----------|-----------|
| 1 | 16 | 16 |
| 2 | 45 | 34 |
| 3 | 37 | 27 |

We finished 27 of 37 points (73%), compared with 34 of 45 (76%) in Sprint 2. All three stories carried over from Sprint 2 (#14, #7 and #28) are Done. Three stories carry over into Sprint 4: #24 (5 points), the overworld sprites (3) and #92 (2).

**Burndown or board snapshot:**

```mermaid
%%{init: {"themeVariables": {"xyChart": {"plotColorPalette": "#9c9c9c, #257de0"}}}}%%
xychart-beta
    title "Sprint 3 burndown (story points remaining)"
    x-axis ["Nov 20", "Nov 21", "Nov 22", "Nov 23", "Nov 24", "Nov 25", "Nov 26", "Nov 27", "Nov 28", "Nov 29", "Nov 30", "Dec 1", "Dec 2", "Dec 3"]
    y-axis "Points remaining" 0 --> 40
    line [37, 34.2, 31.3, 28.5, 25.6, 22.8, 19.9, 17.1, 14.2, 11.4, 8.5, 5.7, 2.8, 0]
    line [37, 37, 37, 37, 37, 37, 37, 37, 37, 28, 28, 28, 12, 10]
```

The gray line is the ideal pace (37 points spread evenly over the sprint). The blue line is the points we had left at the end of each day. A story's points come off on the day the last PR it needed merged into `main` (Eastern time). Points for a Not Done story never come off.

| Date | Points remaining | Finished that day |
|------|-----------------:|-------------------|
| Nov 20 | 37 | Sprint starts |
| Nov 29 | 28 | #7, #28 and #30 ([PR #140](https://github.com/JMU-CS345/F26Team5/pull/140)) |
| Dec 2 | 12 | #14, #98, #87, #88 and #90 ([PR #141](https://github.com/JMU-CS345/F26Team5/pull/141)) |
| Dec 3 | 10 | #148 ([PR #149](https://github.com/JMU-CS345/F26Team5/pull/149)) |

The line stays flat for the first nine days because most of the work landed in a few large PRs near the end of the sprint. The 10 points left at the end are #24 (5), the overworld sprites (3) and #92 (2). #24's code merged on December 2 and 3 (#143 and #149), but its points stay on the chart because its issue was never closed.

[GitHub Project board](https://github.com/orgs/JMU-CS345/projects/27/views/4)

---

## 5. Demo

Vincent showed the stakeholder the game running on GitHub Pages and walked through each story's acceptance criteria. Each heading links to the story's acceptance criteria.

### [Issue #14](https://github.com/JMU-CS345/F26Team5/issues/14): Chest Loot with a Large Item Pool

- [x] Opening a chest or defeating a boss rolls an item randomly from the full loot pool.
- [x] Opening many chests gives different items.

### [Issue #7](https://github.com/JMU-CS345/F26Team5/issues/7): Starting Weapon and Stats per Class

- [x] Picking a class gives a weapon and starting stats that match that class.
- [x] Weapons from other classes can still be picked up and used.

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

### [Issue #24](https://github.com/JMU-CS345/F26Team5/issues/24): Final Wizard Boss *(Not Done)*

We showed #24 because the run ends with it. Both criteria passed, but the story is Not Done because its issue was still open (see Section 3).

- [x] After clearing the three dungeons, entering the final room starts the fight with the Archmage.
- [x] Defeating the Archmage leads to the completion screen, which returns to the main menu.

The overworld sprites and #92 are not included here because they are Not Done (see Section 6).

---

## 6. Incomplete Work

| Issue # | What remains | New estimate | Back in backlog? |
|---------|--------------|--------------|------------------|
| [#24](https://github.com/JMU-CS345/F26Team5/issues/24) | Close the issue, linking PR #143 (the Archmage) and PR #149 (the completion screen) | 0 (was 5) | [x] |
| No issue yet | Overworld sprites: draw sprites for the house walls and roofs and the dungeon entrances, load them in `overworld-view.js` along with `Grass.png` and `HouseDoor.png`, and write specs that they load and map to the right tiles | 2 (was 3) | [ ] |
| [#92](https://github.com/JMU-CS345/F26Team5/issues/92) | Add the instructor's name to the credits screen and its spec, then close the issue | 1 (was 2) | [x] |

We re-estimated each story by the work that is left:

- **#24, from 5 to 0 points.** The boss fight works and passed both criteria in the demo. Only closing the issue is left, so we won't count its points again in Sprint 4.
- **Overworld sprites, from 3 to 2 points.** Vincent has drawn the grass and house-door tiles. The rest of the sprites, the code that loads them, and the specs are left.
- **#92, from 2 to 1 point.** The rest already works: Credits opens from the title screen, lists the team, the course and every asset credit, scrolls, and Esc goes back. Only the instructor's name is missing.

---

## 7. Stakeholder Feedback

We showed Prof. Riley the game on GitHub Pages. Prof. Riley said it looked good and that our last sprint should focus on fixing the small quirks in the game rather than adding new features.

---

## 8. Backlog Changes

**New stories added:** [#144](https://github.com/JMU-CS345/F26Team5/issues/144) (saving and loading) and [#145](https://github.com/JMU-CS345/F26Team5/issues/145) (NPC dialogue choices and townsfolk sprites) were added during the sprint. [#148](https://github.com/JMU-CS345/F26Team5/issues/148) (completion screen) was created for the story we committed to in planning. The overworld sprites story is getting its own issue so it can go back into the backlog (Section 6).

**Priorities changed:** Following Prof. Riley's feedback, Sprint 4 is for fixing quirks and polishing what we have, not for new features. The three Not Done stories come first: #24 only needs its issue closed, #92 only needs the instructor's name, and the overworld sprites replace placeholder shapes with art we already started, which is polish rather than a new feature. The remaining feature stories, such as #17 (mini-bosses), #29 (cave rooms), #101 to #103 (dash, game feel and charged spin) and the art issues #119 to #130, move down the backlog.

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
