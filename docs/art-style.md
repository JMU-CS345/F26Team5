# Art style

All new art should look like one 16-bit game.

## Grid and view

Sprites and tiles sit on a 16x16 pixel grid. A tall character may be 16x32, with its feet in the
bottom 16x16. The view is 3/4 top-down: you see the tops of things and their south faces. Draw at
one art pixel per game pixel and scale only by whole numbers inside the art.

## Outline and shading

Give characters, enemies and items a one-pixel dark outline (`night` or `black`) so they read
against any floor. Shade each material with four tones: highlight, base, shadow and outline. Light
comes from the top left.

## Palette

The shared colors live in `src/view/palette.js`, 32 named values taken from the fills the game
already used. Code that draws shapes or text uses a name, for example `fill(PALETTE.white)` or
`fill(...PALETTE.black, 190)`. Add a color only when none of the existing ones will do, and add it to
the palette file.

The title, pause, settings, credits, shop, chest and weapon compare drawing code uses the palette.
Older views and the sprite sheets keep their own colors.

## Scaling

The canvas runs at `pixelDensity(1)` with smoothing off, and the page uses
`image-rendering: pixelated`, so scaling to the window keeps hard pixel edges. The scale is not
limited to whole steps, because that would shrink the game on a 1080p screen.

## Making new art

Most sprites and tiles are drawn pixel by pixel by a script in `tools/`, so they can be changed and
redrawn without an image editor. The game never runs these scripts; it only loads the PNGs they
write. Run one from anywhere with Node 18 or later, no packages needed:

```
node tools/make-overworld-art.mjs                 writes assets/tiles/overworld/*.png
node tools/make-overworld-art.mjs <dir> [sheet]   writes to <dir>, and a 6x preview to [sheet]
```

| Script | Writes | Where the pieces sit |
|---|---|---|
| `make-overworld-art.mjs` | `assets/tiles/overworld/` (grass, forest and trees, rocks, houses, house insides, landmarks) | `src/view/overworld-art.js` |
| `make-dressing-art.mjs` | `assets/object/Dressing.png` (barrels, traps, shrines, torches, floor decals) | `src/view/dressing-art.js` |
| `make-npc-art.mjs` | `assets/npc/*.png` (two idle frames each) | `src/view/npc-art.js` |
| `make-ui-art.mjs` | `assets/ui/` (element icons, HUD frames) and `assets/effects/particles.png` | `src/view/ui-art.js` |
| `make-hud-party-art.mjs` | `assets/ui/hud-party.png` (party list slot frames, health bar frame and fills, key badges) | `src/view/hud-party-art.js` |
| `make-hud-icons-art.mjs` | `assets/ui/hud-icons.png` (round menu icons, minimap ring) | `src/view/hud-icons-art.js` |
| `make-hud-buttons-art.mjs` | `assets/ui/hud-buttons.png` (round corner buttons, strip slots, key tab) | `src/view/hud-buttons-art.js` |
| `make-party-art.mjs` | `assets/player/party/*.png` | `src/view/player-art.js` |
| `make-mummy-art.mjs`, `make-wyrm-body-art.mjs` | the Mummy and Moss Wyrm sheets | `src/view/enemy-art.js` |

To change a piece, edit its script, run it with a `<dir>` and a preview path, and look at the
preview before writing into `assets/`. If a piece moves on its sheet, change the matching lookup
file in `src/view/` too: those files draw nothing, so Jasmine tests them.

The shared drawing kit is `tools/lib/pixel.mjs` (PNG reading and writing, grids, outline, the
palette reader and the preview sheet). `node tools/check-assets.mjs` fails when a PNG in `assets/`
is not loaded from `src/` or `index.html`, so unused art gets deleted instead of piling up; the
Tests workflow runs it.
