# Mage Quest: rules for Claude sessions

Plain JavaScript and p5.js, no build step. See `README.md` for how to run it and `CONSTITUTION.md` for how the team works.

## Parallel sessions
Several Claude sessions may work at once, each in its own git worktree on its own branch.

- One stream per branch and worktree. Stay inside the files your prompt says you own. If you need a change outside them, stop and tell the user instead of making it.
- Worktrees live in `.claude/worktrees/` (gitignored) or beside the repo (`../MQ-<name>`).
- Open one PR per stream into `main`. Rebase on `main` before pushing. Never push to `production` and never force-push.
- Commit in small steps with clear messages.

## Save format
- Only the stream whose prompt names it may bump `SAVE_VERSION` in `src/model/save-game.js`.
- Every bump adds a step to `SAVE_MIGRATIONS` and a spec that loads a save of the previous version.
- Document each new save field in the header comment of `save-game.js`.

## Code
- Files in `src/model/` are pure: no p5 drawing calls.
- Every new module needs a spec in `spec/` and a `<script>` tag in **both** `index.html` and `SpecRunner.html`, placed in load order next to the modules it depends on.
- In `run.js`, `sketch.js`, `index.html` and `SpecRunner.html`, add your lines and leave the rest alone: no reordering, no reformatting. This keeps rebase conflicts to adjacent additions.
- Art is made by the scripts in `tools/make-*.mjs`, never by hand-editing PNGs. Add credits to `assets/CREDITS.md`.

## Testing
Specs must pass headless before every PR (the command is in `README.md`):

```
google-chrome --headless=new --no-sandbox --disable-gpu --virtual-time-budget=15000 --dump-dom "file://$PWD/SpecRunner.html" > results.html
grep -o 'jasmine-overall-result[^>]*>[^<]*' results.html
```

Then run the game (`python3 -m http.server`, open http://localhost:8000) and check the feature you changed.
