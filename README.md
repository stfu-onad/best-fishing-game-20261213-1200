# TIDELINE — Dawn Ledger Fishing

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/stfu-onad/best-fishing-game-20261213-1200/rank.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/stfu-onad/best-fishing-game-20261213-1200/reward.svg)](https://make.fun/c/best-fishing-game-20261213-1200)

One lake. One day, dawn to dusk. A ledger to fill.

Fish a hand-drawn canvas lake from a wooden dock as the sun crosses the sky and
the light turns from dawn gold to dusk copper. Aim your cast, charge the throw,
watch the bobber — and when it plunges, hook instantly for a perfect-catch
bonus. Then the real fight starts: hold to reel while keeping the line-tension
needle in the green. Too tight and the line snaps; too slack and the fish slips
away, especially when it surges.

Seven original species haunt different depths — Ember Minnow, Ledger Perch,
Glass Trout, Mud Lantern Catfish, Copper Pike, Paper Koi, and the 180-coin Moon
Eel that only bites when the lake forgets the sun. Every catch is weighed,
priced, counted in the Day Ledger, and sold on the spot. Spend the day's
earnings in the lakeside shop on a longer rod, braided line, a lucky lure and a
dawn cooler, stock Glow Worms and Silver Spoons for rarer mouths, and beat each
day's quota before dusk — then fish the next day for a higher one.

## How to play

- **Mouse / ← →** — aim the cast (dotted arc previews the landing spot)
- **Hold SPACE / mouse, release** — charge and cast (watch the wind)
- **SPACE / click the instant the bobber plunges** — hook (early = perfect ★)
- **Hold / release while reeling** — keep tension in the green, ease off on surges
- **1 / 2 / 3** — bait: Crumb, Glow Worm, Silver Spoon
- **B** — lakeside shop (upgrades + bait) · **L** — full Day Ledger
- **R** — reel in and recast · **P** — pause · **M** — mute

## Run it

Static files, no build step, no network. Serve the `game/` folder with any
static server, or use the bundled one:

```sh
node serve.ts        # then open http://localhost:8080
```

Add `?seed=N` for a reproducible lake. `main.ts` is the make.fun entry program:
it copies `game/` and `screenshots/` to `/output` and writes the judge dossier
with the vendored library in `vendor/makefun-game.ts`.
