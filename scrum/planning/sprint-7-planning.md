# Sprint Planning Report: Sprint 7

---

## 1. Meeting Details

**Date:** 12/16/2026

**Scrum Master:** Minhhai Quach

**Attendees:** Minhhai Quach (solo sprint on the fork, `minhhaiquach/F26Team5`)

**Absent:** None

---

## 2. Sprint Goal

A player signs in with Google or plays as a guest, keeps their progress on any computer, and fights
with a team of three picked from four mages.

---

## 3. Capacity and Velocity

**Sprint dates:** 12/16/2026 to 12/23/2026

**Velocity last sprint (points completed):** Sprint 6 merged 58 points, written with AI agents and
not yet hand-played.

**Average velocity so far:** Not comparable: Sprints 1 to 3 had five people.

**Known absences or reduced availability this sprint:** One person, over the holidays.

**Points committed this sprint:** 31 points across five stories.

**Why this commitment is realistic:** It is about half of Sprint 6, which leaves time to play the
game by hand and fix what turns up.

---

## 4. Committed Backlog Items

Each story's acceptance criteria are its bullet in Section 5.

| Issue # | User story | Estimate | Owner | Ready? |
|---------|------------|----------|-------|--------|
| S7-1 | As a player, I keep my progress even if I quit inside a dungeon | 5 | Minhhai | [X] |
| S7-2 | As a player, I sign in and continue on another computer | 8 | Minhhai | [X] |
| S7-3 | As a player, I use a Water mage and pick three of four | 8 | Minhhai | [X] |
| S7-4 | As a player, I can dodge, and fights and rewards feel fair | 5 | Minhhai | [X] |
| S7-5 | As a player, each mage looks and sounds different | 5 | Minhhai | [X] |

**Total points:** 31

**Notes:** Issues are turned off on the fork, so stories are tracked in this report only. A new
region is deferred.

---

## 5. Task Breakdown

- [ ] **S7-1:** Kills, chests, pickups and artifact levels are saved where they happen. Version 3
  saves still load.
- [ ] **S7-2:** Google sign-in or guest. Differing saves are never overwritten without asking. A
  player can delete their cloud data.
- [ ] **S7-3:** Water sets off Vaporize, Freeze and Electro-Charged. The team is chosen in the
  overworld.
- [ ] **S7-4:** Shift dodges, potions have a cooldown, and domain and Spire numbers are retuned.
- [ ] **S7-5:** Four sprites, distinct skill and burst effects and sounds.

---

## 6. Work Distribution

| Member | Stories owned | Points |
|--------|---------------|--------|
| Minhhai | 5 | 31 |

This is a one-person sprint, so there is nothing to balance.

---

## 7. Stories Split or Deferred

A new region with quests, the unique second boss for Dungeon 2 and the final boss sprites stay in
the backlog.

---

## 8. Retrospective Follow-Through

There is no Sprint 6 retrospective yet, so this carries forward the Sprint 3 action items.

| Action item | How it shows up in this sprint |
|-------------|--------------------------------|
| Leave time to deploy and test GitHub Pages before the demo | Sign-in is tested on the live site as soon as it merges |
| Assign PR reviewers and keep issue checklists updated | There is no second reviewer. CI must pass before each merge |

---

## 9. Risks and Dependencies

- S7-2 needs a Firebase project that only the owner can create.
- Google sign-in cannot be scripted, so the owner tests it by hand.
- A public site with sign-ins may be subject to class rules; the owner checks with the instructor.

---

## 10. Checklist

- [X] Sprint goal written
- [X] Every committed story meets the Definition of Ready
- [X] Every story has an owner
- [ ] Board updated: n/a, issues are turned off on the fork and stories are tracked here
- [X] Commitment compared to velocity
- [X] Report committed to `scrum/planning/` via pull request
