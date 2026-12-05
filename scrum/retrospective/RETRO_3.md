# Sprint Retrospective Report: Sprint 3

---

## 1. Meeting Details

**Date:** December 4, 2026

**Facilitator:** Minhhai Quach

**Attendees:** Nicolas Reiser, Vincent Barr, Enzo Hins, Minhhai Quach, Prabesh Dhakal

**Absent:** None

---

## 2. Last Sprint's Action Items

These are the three action items from our [Sprint 2 retrospective](https://github.com/JMU-CS345/F26Team5/blob/main/scrum/retrospective/RETRO_2.md). We checked each one against the measure we wrote for it.

| Action item | Owner | Done? | Did it help? |
|-------------|-------|-------|--------------|
| List dependencies during planning and work on the foundation first. **Measure:** the sprint plan shows which issues depend on others, and larger features are broken into smaller tasks. | Nicolas | **Partly.** Section 9 of the [Sprint 3 plan](https://github.com/JMU-CS345/F26Team5/blob/main/scrum/planning/sprint-3-planning.md) lists 5 dependencies. But [#28](https://github.com/JMU-CS345/F26Team5/issues/28) (overworld) was never split into smaller tasks (it has 0 sub-issues), and the [#87](https://github.com/JMU-CS345/F26Team5/issues/87) menu widget, the foundation for #88 and #90, merged on day 13 in the same PR as both ([#141](https://github.com/JMU-CS345/F26Team5/pull/141)). | **Partly.** The boss chain worked as planned: [#149](https://github.com/JMU-CS345/F26Team5/pull/149) started the completion screen from the `run.hasWon()` hook in [#143](https://github.com/JMU-CS345/F26Team5/pull/143), and [#150](https://github.com/JMU-CS345/F26Team5/pull/150) added the portal by changing that hook, without touching #149's model or view. But the foundations landed late (the overworld on day 10, the menu widget on day 13), so the work that depended on them was squeezed into the last four days. |
| Assign PR reviewers and keep issue checklists updated. **Measure:** PRs have their assigned review, and closed issues have their tasks checked off. | Enzo and Vincent | **No.** The reviewer named in the plan approved 1 of the 12 committed stories (#28, approved by Enzo in [#140](https://github.com/JMU-CS345/F26Team5/pull/140)). All 4 PRs that requested specific reviewers (#140, #149, #151, #155) were approved by someone else. None of the 9 closed committed issues had task checkboxes, because the task lists only lived in the planning report, and [#144](https://github.com/JMU-CS345/F26Team5/issues/144) was closed with all 13 of its boxes unchecked. | **No.** This is the third retrospective in a row with a review action item, and the approval counts in Section 4 look like Sprint 1's: one person gave most of the approvals and one gave none. |
| Leave time to deploy and test GitHub Pages before the demo. **Measure:** we test the deployed version before presenting it to the stakeholder. | Minhhai | **Partly.** We tested the live site right after release [#153](https://github.com/JMU-CS345/F26Team5/pull/153) and found a blank screen. The fix, [#154](https://github.com/JMU-CS345/F26Team5/pull/154), was opened 7 minutes after #153 merged. But we released on review day (12:23 PM, December 4), not ahead of it, so we had no time to spare. | **Yes.** CI had passed 25 of 25 runs, so checking the live site was the only thing that caught the blank screen before the demo. It also showed us that the release has to happen earlier, which is our root cause in Section 5. |

---

## 3. The Sprint in Numbers

**Points committed / completed:** 37 / 27

**PRs merged:** 9 during the sprint (November 20 to December 3), plus 7 on review day, December 4: #151, #154, #155 and #158 into `main`, and #153, #156 and #157 into `production`.

**CI runs failed / total:** 0 / 15 Tests runs during the sprint, and 0 / 25 counting review day. All 3 GitHub Pages deploys succeeded.

**Stories carried over:** 3: [#24](https://github.com/JMU-CS345/F26Team5/issues/24) (final boss, 5 points), the overworld sprites (3) and [#92](https://github.com/JMU-CS345/F26Team5/issues/92) (credits screen, 2). See Section 3 of the [Sprint 3 review](https://github.com/JMU-CS345/F26Team5/blob/main/scrum/review/REVIEW_3.md).

8 of the 9 PRs merged during the sprint landed in its last five days (November 29 to December 3), and 7 more merged on review day. That timing comes up in most of the observations below.

---

## 4. Observations

### What went well

- Nothing merged on a red build. All 25 Tests runs from November 20 to December 4 passed, and the suite grew from 625 specs to 2117. [#147](https://github.com/JMU-CS345/F26Team5/pull/147) put three bugs in on purpose to prove its specs catch them. (Enzo)
- The dependency we listed in planning, from the final boss to the completion screen, worked. [#143](https://github.com/JMU-CS345/F26Team5/pull/143) (Enzo) added the `run.hasWon()` hook, [#149](https://github.com/JMU-CS345/F26Team5/pull/149) (Prabesh) started the completion screen from it, and [#150](https://github.com/JMU-CS345/F26Team5/pull/150) (Nicolas) added the portal by changing what `hasWon()` means, without touching #149's model or view. Three people's PRs merged within 22 hours of each other (December 2 at 11:07 PM to December 3 at 8:45 PM). (Prabesh)
- Stacking [#147](https://github.com/JMU-CS345/F26Team5/pull/147) (save and load) on [#146](https://github.com/JMU-CS345/F26Team5/pull/146) (NPC dialogue) kept #147's review to its own 1,005 changed lines instead of 2,815. The two merged 35 minutes apart on December 3. (Minhhai)
- Every feature PR from #140 to #151 noted its AI use, as our constitution asks, and 7 of the 9 had a How to test section. The two without one were also the two largest PRs, [#140](https://github.com/JMU-CS345/F26Team5/pull/140) and [#151](https://github.com/JMU-CS345/F26Team5/pull/151). (Nicolas)
- Checking the live site right after the release worked. [#154](https://github.com/JMU-CS345/F26Team5/pull/154) was opened 7 minutes after #153 merged, and it came with a spec that fails on the Linux CI runner if the file name's case is wrong again, following our "every bug fix has a test" rule. (Vincent)

### What did not go well

- No committed story merged in the first 9 of our 14 days. The first feature PR, [#140](https://github.com/JMU-CS345/F26Team5/pull/140), opened on November 26 (day 7, the start of Thanksgiving break), and all 27 completed points merged between November 29 and December 3. (Vincent)
- 7 of the 10 PRs merged into `main` from November 20 to the first release (#153) were over our ~300-line limit: #140 (22,118 changed lines in 108 files), #151 (8,530 lines, 83 files), [#141](https://github.com/JMU-CS345/F26Team5/pull/141) (5,346 lines, 107 files, closing 33 issues), #146 (1,810), #147 (1,005), #149 (551) and #143 (529). (Enzo)
- Reviews were either too fast or too slow. #151 (8,530 lines) was approved 1 minute 53 seconds after it opened, and [#139](https://github.com/JMU-CS345/F26Team5/pull/139) (223 lines) after 53 seconds, both against Retro 1's goal that no PR over 100 lines gets approved in under 10 minutes. #140 waited 3.4 days for review (November 26 to 29), over our 24-hour turnaround. (Vincent)
- Approvals were uneven. Of the 15 PRs merged from November 20 through the final release, Minhhai approved 9, Vincent 3, Enzo 2, Nicolas 1 and Prabesh 0. Our constitution says everyone reviews at least one PR per sprint and nobody reviews more than twice as many as another. (Minhhai)
- The plan's owners didn't hold. 7 of the 12 committed stories ended up with someone other than their planned owner. Nicolas was planned for #14, #7 and the overworld sprites (11 points) and Minhhai for #87, #88 and #90 (8 points). Others did all six, while Nicolas and Minhhai built unplanned work (#150, #146 and #147). Enzo also built most of #92, which was planned for Prabesh. #87, #88 and #90 were still assigned to Enzo on GitHub, which the plan's risk list flagged but nobody changed. 33 issues outside the plan were also closed during the sprint, and 8 more on review day. (Nicolas)
- The board didn't show what was happening, and it cost us 8 points. None of the 9 closed committed issues had task checkboxes, since the task lists only lived in the planning report, and [#144](https://github.com/JMU-CS345/F26Team5/issues/144) was closed with all 13 of its boxes unchecked. [#24](https://github.com/JMU-CS345/F26Team5/issues/24) was still open at the review because #143 never linked it, so it is Not Done even though both of its criteria passed in the demo. The overworld sprites story never got an issue, so nobody noticed it wasn't finished: the overworld still draws plain shapes, and Vincent's `Grass.png` and `HouseDoor.png` from November 21 aren't loaded. [#148](https://github.com/JMU-CS345/F26Team5/issues/148) (completion screen) was only created on December 3, the last day. (Prabesh)
- We released on review day. `production` had no release between November 17 ([#78](https://github.com/JMU-CS345/F26Team5/pull/78)) and December 4. The first release PR, [#152](https://github.com/JMU-CS345/F26Team5/pull/152) (11:56 AM), conflicted because #78 had been squash-merged. [#153](https://github.com/JMU-CS345/F26Team5/pull/153) replaced it at 12:23 PM and showed a blank screen, and the fixed release, [#157](https://github.com/JMU-CS345/F26Team5/pull/157), merged at 2:01 PM. (Minhhai)

### What puzzled us or what we want to try

- CI passed 25 of 25 runs, and it runs on Linux, which is case-sensitive like GitHub Pages, yet the blank screen still got through. No spec loaded the money sprite sheet until #154. We want to try a spec that loads every asset path the game uses. (Enzo)
- This sprint, `production` went 17 days without a release (November 17 to December 4). We want to try releasing in the middle of the sprint, not only at the end, so the live build gets checked more than once. (Vincent)

---

## 5. Root Cause

**Problem:** Release #153 merged at 12:23 PM on review day, and the live site showed a blank screen. It took until 2:01 PM, more than an hour and a half, to revert, fix and release again.

**Why?** The game only broke on GitHub Pages. The code loaded `assets/item/money.png`, but the file is `Money.png`. GitHub Pages is case-sensitive and macOS isn't, and no spec loaded that file, so the game worked locally and in all 25 CI runs.

**Why?** The wrong path came in with #140 (merged November 29) and sat on `main` for five days without anyone running it on GitHub Pages, because `production` had no release between November 17 and December 4.

**Why?** We waited to release until every feature was in. All 27 completed points merged between November 29 and December 3, and #151 merged at 10:36 AM on review day, less than two hours before the release.

**Why?** Our own rules put the release at the end. Section 7 of our [constitution](https://github.com/JMU-CS345/F26Team5/blob/main/CONSTITUTION.md#7-deployment) said the release PR is opened "after each sprint review", and the Sprint 3 plan had one deploy task, "before the demo". Nothing told us to release during the sprint.

**Root cause:** Our release rule allows only one release per sprint, at the very end, so the live build is tested for the first time on review day with no time left to fix what we find. We can change that rule: release in the middle of the sprint and again at least a day before the review (Section 7 below), and check the live site after each release (Section 6).

---

## 6. Action Items for Next Sprint

| Action item | Owner | How we will know it worked |
|-------------|-------|----------------------------|
| Release `main` to `production` in the middle of Sprint 4 and again at least one day before the Sprint 4 review, and check the live site after each release. | Minhhai | The final Sprint 4 release PR merges at least 24 hours before the review, and no fix or revert goes into `production` on review day. |
| Add a spec that loads every asset path the game uses and fails if a file is missing or its name's case doesn't match. | Enzo | The spec runs in CI before the first Sprint 4 release, and no missing-asset bug reaches the live site in Sprint 4. |
| The reviewer named in the planning report approves each PR, and nobody approves a PR over 300 lines within 10 minutes of it opening. | Nicolas | At the Sprint 4 retrospective, every member has approved at least one PR, and no PR over 300 lines was approved in under 10 minutes. |

---

## 7. Constitution Changes

**Proposed change:** Two changes to [CONSTITUTION.md](https://github.com/JMU-CS345/F26Team5/blob/main/CONSTITUTION.md), both from this sprint's blank screen:

1. **Deployment, "What triggers a deploy."** The old rule, a release PR "opened by the Scrum Master after each sprint review", is our root cause (Section 5). The new rule: a release PR at least twice per sprint, once in the middle and once at least one day before the review, with the last one merged at least 24 hours before the review.
2. **Assets, "File naming."** The old rule, "all lowercase, hyphens, no spaces", wasn't working: `Money.png`, the file behind the blank screen, breaks it, and so do more than 30 other files in `assets/`, because nothing checked it. The new rule keeps lowercase for new assets and adds that every path the code loads must match the file's exact case, checked by a spec that loads every asset path (action item 2). We are not renaming the existing files in our last sprint, because a rename could cause the same bug.

**Pull request:** [PR #159](https://github.com/JMU-CS345/F26Team5/pull/159). Section 9 of the constitution says it needs a majority vote in Discord before it merges.

**If no change is needed, why not?** We also looked at the two rules we broke most this sprint, and we are keeping both:

- **PR size (~300 lines).** 7 of 10 PRs were over it. The limit isn't the problem; our stories weren't split (Sprint 2's first action item was only partly done), so one PR carried many stories. #141 closed 33 issues. Raising the limit would only make PRs like #151 (8,530 lines, approved in under 2 minutes) allowed.
- **Who reviews what (the reviewer named in the plan).** The named reviewer approved 1 of 12 stories, and this broke for the same reason. #141 finished five committed stories (#14, #98, #87, #88 and #90) whose planned reviewers were Prabesh, Nicolas and Vincent, so no single named reviewer fit it. Smaller PRs make the rule workable again, and action item 3 checks it at the Sprint 4 retrospective.

The rest of our rules worked this sprint. "Nothing merges while CI is red" held for all 25 runs, the Definition of Done's "works in the deployed build" is why we checked the live site and caught the blank screen, and "every bug fix has a test" was followed in #154.

---

## 8. Checklist

- [x] Every member contributed observations
- [x] Last sprint's action items reviewed
- [x] A root cause identified
- [x] Action items have owners and success measures (Sprint 4: n/a)
- [ ] Action items added to the board or next planning report (Sprint 4: n/a)
- [x] Constitution change proposed through a pull request, or the reason none is needed explained (Sprint 4: n/a)
- [ ] Report committed to `scrum/retrospective/` via pull request by 11:59 p.m. on the day of the retrospective
