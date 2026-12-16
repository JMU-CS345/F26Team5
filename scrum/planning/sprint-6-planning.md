# Sprint Planning Report: Sprint 6

---

## 1. Meeting Details

**Date:** 12/16/2026

**Scrum Master:** Minhhai Quach

**Attendees:** Minhhai Quach (solo sprint on the fork, `minhhaiquach/F26Team5`)

**Absent:** None

---

## 2. Sprint Goal

A player explores a persistent world with a party of three mages, swaps between them to set off
Fire, Ice and Electric reactions, and keeps every bit of progress after a party wipe.

---

## 3. Capacity and Velocity

**Sprint dates:** 12/16/2026 to 12/23/2026

**Velocity last sprint (points completed):** Sprint 5 committed 8 points and has one task left
(the hand-played run on the deployed site).

**Average velocity so far:** Not comparable: Sprints 1 to 3 had five people.

**Known absences or reduced availability this sprint:** One person, over the holidays.

**Points committed this sprint:** 58 points across nine stories.

**Why this commitment is realistic:** It is far above the solo pace of Sprint 5. The work is done
with AI coding agents in small phased pull requests, so the sprint can stop after any merged story
and still ship a playable game. The core stories (S6-1 to S6-5) come first.

---

## 4. Committed Backlog Items

Each story's acceptance criteria are its bullet in Section 5.

| Issue # | User story | Estimate | Owner | Ready? |
|---------|------------|----------|-------|--------|
| S6-1 | As a player, I trigger Fire, Ice and Electric reactions | 8 | Minhhai | [X] |
| S6-2 | As a player, I keep my progress and can return to the overworld at any time | 8 | Minhhai | [X] |
| S6-3 | As a player, I am not offered the old learned skills | 3 | Minhhai | [X] |
| S6-4 | As a player, I control a party of three and swap between them | 13 | Minhhai | [X] |
| S6-5 | As a player, I cast an elemental skill and a burst charged by energy orbs | 8 | Minhhai | [X] |
| S6-6 | As a player, I level artifacts and earn set bonuses | 5 | Minhhai | [X] |
| S6-7 | As a player, I replay the Skull Domain for artifacts | 3 | Minhhai | [X] |
| S6-8 | As a player, I use a hotbar and a tabbed menu | 5 | Minhhai | [X] |
| S6-9 | As a player, I take on the Chaos Spire after the main run | 5 | Minhhai | [X] |

**Total points:** 58

**Notes:** Issues are turned off on the fork, so stories are tracked in this report only.

---

## 5. Task Breakdown

- [X] **S6-1:** Mind becomes Electric. Melt (2x), Reverse Melt (1.5x), Overload and Superconduct
  (with a party Physical buff) work on enemies and players, and have specs.
- [X] **S6-2:** A wipe returns the party to a waypoint with full HP and nothing lost. Regions stay
  open, the Archmage clear is remembered, and save and Continue restore it all.
- [X] **S6-3:** Dash, Drill, Flash, Mend and the chest skill choices are gone.
- [X] **S6-4:** Pyra (Fire, staff), Frost (Ice, melee) and Volt (Electric, staff). Keys 1, 2 and 3 swap them,
  a left-side HUD shows all three, and melee attacks deal Physical damage.
- [X] **S6-5:** E casts a skill whose hits drop energy orbs. Q casts a burst when energy is full.
- [X] **S6-6:** Four Ancient Skull artifacts per character, +0 to +20, with substats from ATK, DEF
  and HP (flat and percent) and 2-piece and 4-piece bonuses.
- [X] **S6-7:** A replayable domain in the overworld rewards artifacts.
- [X] **S6-8:** A bottom hotbar and a Tab/Esc menu with Inventory, Party, Map and System tabs.
- [X] **S6-9:** Three floors of timed chambers with one to three stars, unlocked by the main run.

Merged on 12/16 in PRs #6 to #16. Every story passes its specs in CI and was checked with a scripted
browser, not played by hand. Still open:

- [ ] Play the deployed build by hand, including the Archmage, the Skull Domain and Spire floors 2-3.
- [ ] Balance: Skull Domain rewards, Spire difficulty, no dodge since Dash was removed, and instant
  healing from the quick slots.

---

## 6. Work Distribution

| Member | Stories owned | Points |
|--------|---------------|--------|
| Minhhai | 9 | 58 |

This is a one-person sprint, so there is nothing to balance.

---

## 7. Stories Split or Deferred

The unique second boss for Dungeon 2 and the unique final boss sprites stay in the backlog.

---

## 8. Retrospective Follow-Through

There is no Sprint 5 retrospective yet, so this carries forward the Sprint 3 action items.

| Action item | How it shows up in this sprint |
|-------------|--------------------------------|
| Leave time to deploy and test GitHub Pages before the demo | Every merge to `main` deploys to the fork's Pages site |
| Assign PR reviewers and keep issue checklists updated | There is no second reviewer. CI must pass before each merge |

---

## 9. Risks and Dependencies

- S6-4 depends on S6-3. S6-5 depends on S6-1 and S6-4. S6-7 depends on S6-2 and S6-6.
- Version 1 saves cannot be loaded after S6-2.
- Removing Dash removes the player's dodge until the party's skills arrive.
- AI-written changes merge without a second human reviewer, so the owner must review them before
  the demo.

---

## 10. Checklist

- [X] Sprint goal written
- [X] Every committed story meets the Definition of Ready
- [X] Every story has an owner
- [ ] Board updated: n/a, issues are turned off on the fork and stories are tracked here
- [X] Commitment compared to velocity
- [X] Report committed to `scrum/planning/` via pull request
