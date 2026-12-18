# HUD redesign

The in-game HUD is laid out like a modern action RPG's, in our own pixel-art style with our own
icons and the palette in `src/view/palette.js` (see `art-style.md`). Only the layout is borrowed.
Everything below is on the fixed 1280x720 canvas, and where each piece sits is in `HUD` in
`src/model/ui-manager.js` (with `hudTopIcons()`, `hudPartySlots()`, `hudStripBoxes()` and
`isInHudCircle()`), checked by `spec/hud-contract.spec.js`. Do not move a piece without changing that
contract and its spec.

| Piece | Where | Shows |
|---|---|---|
| Minimap | round, top left (`HUD.minimap`) | what is around the player: the room's tiles, enemies, NPCs, doors and the waypoint, and the dungeon's rooms. The area name sits under it. |
| Gold and XP | under the minimap (`HUD.stats`) | the two counters that used to sit across the top |
| Menu icons | row of round icons, top right (`hudTopIcons()`) | Inventory, Party, Map and System, each opening the game menu on that tab. They replace the old "Menu [Tab]" button. |
| Party list | right edge (`hudPartySlots()`) | one slot per member: number key, portrait, name, a small health bar. The active member is lit and the others dimmed. Replaces the party cards on the left. |
| Health bar | bottom center (`HUD.healthBar`) | the active member's name, health, and the XP total (the game has XP but no levels) |
| Strip | over the health bar (`hudStripBoxes()`) | the weapon slot and the quick slots |
| Corner buttons | bottom right (`HUD.corner`) | round Skill (E), Burst (Q, the biggest) and Dodge (Shift), each with its key and a cooldown sweep |

Rules for every piece:
- Drawing only goes in `src/view/`. Positions and hit tests go in `src/model/ui-manager.js` or a pure
  file the specs can load, so Jasmine can test them without a canvas.
- Pixel art comes from a script in `tools/` that writes a PNG (see `art-style.md`), loaded the way
  `src/view/ui-sprite-view.js` loads its sheets, with a plain-shape fallback so the game never
  crashes if a sheet fails to load. `node tools/check-assets.mjs` must pass.
- Everything the old HUD did must still work: the key hints, cooldown sweeps, potion cooldown, the
  hotbar making way for dialogue, shops and training, and clicks (menu icons, party members, quick
  slots) while the mouse is not blocked (`areClicksBlocked`).
