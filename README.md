# One Button Lift

A one-button trick game. You operate a strange elevator and follow orders that try to catch you out.

**Play:** https://dakidinesh.github.io/one-button-lift/

## What's in it
- 1,000 levels that get longer (5 floors in level 1, 33 by level 1000). The first 30 floors are hand-made, the rest generated.
- Very easy for the first 100 levels. A boss on every 10th floor, skips, stars, house rules that override orders for the rest of that level.
- A Daily Shift (same 10 floors for everyone, with a streak) and an endless Overtime mode.
- Ten lift designs that change with each level, a falling-lift scene and other animations.

## Run it
No build step and no dependencies.

```bash
python3 -m http.server 8765 --bind 127.0.0.1 -d game
```

Then open http://127.0.0.1:8765. Run the tests with `node --test`.

## Publish
Push to `main`. GitHub Actions runs the tests, then publishes the `game/` folder to GitHub Pages.

For itch.io, zip the contents of `game/` and upload it as an HTML game.

## Working on it
Design decisions, file layout and pitfalls are in [CLAUDE.md](CLAUDE.md).
