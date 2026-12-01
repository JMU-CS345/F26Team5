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
