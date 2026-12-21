# Mage Quest

A top-down action RPG for the browser, written in plain JavaScript with [p5.js](https://p5js.org/). Pick a player model and a look, then lead a party of three through dungeons full of enemies and bosses, collect weapons, relics and money, and talk to the townsfolk in between.

## The party

Pyra (Fire, staff), Frost (Ice, sword), Volt (Electric, staff) and Marin (Water, staff) share the bag and the gold. Three of the four are on the team, picked on the menu's Party tab while out in the overworld. One is out at a time; each keeps their own health, weapon and relics. Swapping has a one second cooldown, a downed member is replaced at once, and the party wipes only when the whole team is down. Sword hits are Physical; staff shots carry the caster's element.

Two elements on the same enemy react. Fire and Ice melt, Fire and Electric overload, Ice and Electric superconduct. Water vaporizes with Fire (more damage), freezes with Ice (a sword blow shatters the ice) and with Electric leaves the enemy charged, taking damage that arcs to its neighbors.

## The Skull Domain

The dig pit just north-east of the first waypoint leads to three rooms of waves and a chest of one or two relics. It is new on every visit. Relics level up to +20 for gold from the inventory (click the relic, or press U on it).

## Run it

No build step and no dependencies to install.

- Open `index.html` in a browser, or
- serve the folder, e.g. `python3 -m http.server` and visit http://localhost:8000.

### Specs

Open `SpecRunner.html` in a browser to run the Jasmine specs. To run them headless, as CI does (see `.github/workflows/tests.yml`):

```
google-chrome --headless=new --no-sandbox --disable-gpu --virtual-time-budget=15000 --dump-dom "file://$PWD/SpecRunner.html" > results.html
grep -o 'jasmine-overall-result[^>]*>[^<]*' results.html
```

## Controls

The default preset is twin-stick. Keys can be rebound in the settings.

| Action | Twin-stick (default) | Classic |
|---|---|---|
| Move | W A S D | W A S D |
| Shoot | Arrow keys (aim and fire) | K (the way you face) |
| Melee (attack the way you face) | none | J |
| Strafe | none | L |
| Jump | Space | Space |
| Dodge | Shift | Shift |
| Swap character | 1, 2, 3 | 1, 2, 3 |
| Elemental skill | E | E |
| Elemental burst (needs energy) | Q | Q |
| Interact / open | F | F |
| Quick slots (consumables) | 4, 5, 6 | 4, 5, 6 |
| Menu (inventory tab) | Tab | Tab |
| Menu (system tab: save, settings, quit) | Esc | Esc |

Menus use the arrow keys, Enter and Esc. In the game menu, Q and E change tab.

## Credits

Mage Quest was built by JMU CS345 Fall 2026 Team 5: Enzo Hins, Prabesh Dhakal, Vincent Barr, Minhhai Quach and Nicolas Reiser. This fork is continued by Minhhai Quach. Third-party art and sound credits are in `assets/CREDITS.md` and on the in-game credits screen.
