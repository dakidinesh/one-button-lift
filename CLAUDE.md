# Project notes for One Button Lift

Plain HTML, CSS and JavaScript. No framework, no build, no third-party assets except two bundled OFL fonts in `game/fonts/` (Bungee for display, Fredoka for text); sounds are synthesised, art is CSS, inline SVG and emoji. Keep it that way unless asked.

## Files
| File | What it holds |
|---|---|
| `game/logic.js` | Floors, level generator, judging, bosses, daily, difficulty. No DOM, so Node can test it. |
| `game/ui.js` | Screen, input, sound, saving, menus, modes, story lines, lift design list. |
| `game/fx.js` | Particles, ripples, confetti. Decorative only. |
| `game/style.css` | Layout, animations, the ten lift themes. |
| `test/logic.test.js` | Plays every floor of all 1,000 levels at human speed. |
| `tools/autoplay.browser.js` | Paste into the browser console: `await __play([1, 2, 500])`. |

Put only tests in `test/`: `node --test` runs every `.js` file there.

## How the game is put together
- A level is a list of floors. `floorsIn(i)` gives its length; level indexes start at 0.
- `FLOORS` holds the 30 hand-made floors in play order. Later floors come from `order()`, seeded by floor number, so they are the same for every player.
- Each floor is `{ text, time, rule, hint, ... }`. Rule types: `count`, `window`, `hold`, `holdUntil`, `alt` (small red button), `pattern`, `sweep`.
- `judge(floor)` takes `press`, `release` and `tick` and returns `'pass'`, `'fail'` or `null`.
- `soften()` adds time and slack: double at level 1, 1.5 at level 100, gone by level 300 (`easeFor`). `difficulty()` is 0 up to level 100, then rises to level 1000.
- Retry: levels 1 to 3 restart on the failed floor; later levels restart the level, or the last 10-floor checkpoint.

## Things that break easily
- Moving a hand-made floor: move the matching `STORY` line in `ui.js` too.
- A bag question and the floor where that passenger gets in must be in the same level (floors 6 and 11, 13 and 18). A test checks this.
- A house rule (umbrella, moth) lasts one level: the level must announce it before using it (`rulesFor`). Daily and Overtime always use both and list them on their menu. A test checks this.
- A generated floor must not ask about the previous floor right after a checkpoint.
- The clock and input must start as soon as an instruction is visible. A delay here once swallowed taps.
- Saved progress is in `localStorage` under `one-button-lift-levels`. Keep old saves loading: add fields with defaults.
- The main button is brass or another theme colour, never red, so "press the red button" stays clear.

## What the owner has asked for
- Commits and pull requests carry only the owner's name: commit as `dakidinesh <52737143+dakidinesh@users.noreply.github.com>`, with no `Co-Authored-By`, session link or "Generated with" line.
- Very easy for the first 100 levels, then difficulty rising gradually. Friends found the first version too hard early on.
- A rage-bait feel, but no fake "LEVEL COMPLETE" screen (removed on request).
- A failure should say what the right answer was.
- The game is inspired by the genre of one-button trick games (such as *Pressing Under Pressure* by Donitz). Keep names, art, puzzles and text original.

## Not done yet
- Android app (APK). Needs a JDK, the Android SDK and a wrapper such as Capacitor.
- App icon, music, privacy policy, ads.
- "One Button Lift" is a working name; check it isn't taken before a store release.
- Ideas not built: zones with music, unlockable skins, badges, secret floors, pass-the-phone duel.

## Google Play, when the time comes (checked December 2026; re-check)
- New personal developer accounts need 12 testers opted in for 14 days in a row before public release.
- New apps must target API level 36 or higher.
