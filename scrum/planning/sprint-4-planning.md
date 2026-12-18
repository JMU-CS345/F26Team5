# Sprint Planning Report: Sprint _

---

## 1. Meeting Details

**Date:** 12/7/2026

**Scrum Master:** Vincent Barr

**Attendees:** Enzo Hins, Prabesh Dhakal, Vincent Barr, Minhhai Quach, Nicolas Reiser

**Absent:** None reported

---

## 2. Sprint Goal

Our core game mechanics are complete, so all we need to do is add more enemies and minibosses, and add sprites to objects in-game that do not have them.

---

## 3. Capacity and Velocity

**Sprint dates:** 12/7/2026 to 12/14/2026

**Velocity last sprint (points completed):** 11 out of 11

**Average velocity so far:** 30.5 (16 + 34 + 11 / 3)

**Known absences or reduced availability this sprint:** None!

**Points committed this sprint:** 13 points across three issues.

**Why this commitment is realistic:** We already finished a lot of our issues, our only issues remaining are polish and additional "excitement" features!

---

## 4. Committed Backlog Items

| Issue # | User story | Estimate | Owner | Ready? |
|---------|------------|----------|-------|--------|
|https://github.com/JMU-CS345/F26Team5/issues/24|Final wizard boss|3|Vincent|[X]|
|https://github.com/JMU-CS345/F26Team5/issues/17|Mini-boss at the end of each dungeon|5|All of us will add any additional minibosses we want|[X]|
|https://github.com/JMU-CS345/F26Team5/issues/29|Free-form cave rooms|5|Enzo|[X]|

**Total points:** 13

**Notes:** We aim to have at least six minibosses in the game, two per dungeon.

---

## 5. Task Breakdown

### Issue #24: *Final wizard boss*

- [X] Add the final boss' logic
- [ ] Add unique sprites for the final boss
  - Not done: `ENEMY_ART.Archmage` in `src/view/enemy-art.js` still draws the Shadow Wizard sheet at 2x scale. Still in the backlog.
- [X] Defeating the final boss completes the game
- [X] Write behavior specs
- [X] Open PR and address review

### Issue #17: *Mini-boss at the end of each dungeon*

- [X] Boss room at the end of each dungeon
- [ ] More than one mini-boss per dungeon, each with unique attack patterns
  - Partly done: every dungeon's `bossPool` in `src/model/dungeon-definitions.js` has two or three bosses (Ballrog, Guardener and Moss Wyrm; Demon Knight and Ballrog; Demon Knight, Brass Widow and Mirror Sprite), six distinct types in all, five with their own spec (`ballrog`, `guardener`, `moss-wyrm`, `brass-widow`, `mirror-sprite`) and `spec/boss-pool.spec.js` checking every pool has more than one. Dungeon 2 only reuses the Demon Knight and Ballrog, so its unique second boss is still in the backlog.
- [X] Defeating a mini-boss allows the player to enter the next overworld
- [X] Write behavior and spawning specs
- [X] Open PR and address review

### Issue #29: *Free-form cave rooms*

- [X] Cave rooms are an offshoot of regular rooms that are randomly generated each time
- [X] They should not overlap with regular rooms when the dungeon generates
- [X] Write generation specs
- [X] Open PR and address review

---

## 6. Work Distribution

| Member | Stories owned | Points |
|--------|---------------|--------|
|Vincent|2|8|
|Enzo|2|10|
|Nick|1|5|
|Minhhai|1|5|
|Prabesh|1|5|

The work is slightly imbalanced, but less imbalanced than other sprints, since everyone will work on the miniboss issue.

---

## 7. Stories Split or Deferred

We did not split any stories or move any stories to the backlog. However, we ended up scrapping the "set bonuses per gear" issue since it doesn't work with how armor is generated in-game.

As we work, we will likely come up with more features to add.

---

## 8. Retrospective Follow-Through

| Action item | How it shows up in this sprint |
|-------------|--------------------------------|
|Assign PR reviewers and keep issue checklists updated (Enzo and Vincent)|Section 9 lists the dependencies, but there is only one.|
|Leave time to deploy and test GitHub Pages before the demo (Minhhai)|Section 5 has a deploy-and-test task before the sprint review.|

---

## 9. Risks and Dependencies

Any additional adjustments made to the dungeon generation logic will depend on the addition free-form cave rooms since they're an integral part of each dungeon.

---

## 10. Checklist

- [X] Sprint goal written
- [X] Every committed story meets the Definition of Ready
- [X] Every story has an owner
- [X] Board updated: committed stories in the sprint, tasks created
- [X] Commitment compared to velocity
- [X] Report committed to `scrum/planning/` via pull request
