# Mage Quest

A top-down action RPG for the browser, written in plain JavaScript with [p5.js](https://p5js.org/). Pick a player model and a mage class, fight through dungeons full of enemies and bosses, collect weapons, armor, skills and money, and talk to the townsfolk in between.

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
| Melee | none | J |
| Strafe | none | Shift |
| Jump | Space | Space |
| Use skill | E | E |
| Next skill | Shift | R |
| Switch weapon | Q | Q |
| Interact / open | F | F |
| Inventory | I | I |
| Pause | Esc | Esc |

Menus use the arrow keys, Enter and Esc.

## Credits

Mage Quest was built by JMU CS345 Fall 2026 Team 5: Enzo Hins, Prabesh Dhakal, Vincent Barr, Minhhai Quach and Nicolas Reiser. This fork is continued by Minhhai Quach. Third-party art and sound credits are in `assets/CREDITS.md` and on the in-game credits screen.
