# SUNFURROW build report

## Result

SUNFURROW is finished and handed in as an offline static canvas game. The entry loads
with no network request, uses no external library, and implements a full loop: till,
plant, water, grow through five stages, harvest, sell or fill villager orders, buy seeds,
expand the beds, advance the seasons, and win the 300¢ market goal.

## What was completed in this build

- Added a real score goal: **300¢ earned at market**. Selling or filling an order that
  crosses the target opens the Garden of the Year victory card with final stats, and the
  game lets the player keep gardening afterwards.
- Fixed growth so every crop passes through every visible stage. Tomato and flower now
  use four watered nights, carrot four, pumpkin six; no stage is skipped between nights.
- Fixed the simulation/renderer gap where particles were spawned but never stepped. Water
  droplets, soil puffs, sparkles, leaves and coins now move and fade in live play.
- Fixed Enter so it starts the game, confirms panels and dismisses the victory card; N
  still ends the day.
- Made harvesting a ripe crop clear a weed on the same bed instead of forcing a second
  click.
- Rebuilt the bottom HUD with disjoint sections: three tools, four seed cards with counts
  and prices, a harvest basket card, Sell, Shop and a live market-goal progress card.
- Added a Season Almanac and Garden Ledger to the right column so the screen has no large
  empty area. The almanac shows the current season, the crops that love it, and sell
  prices; the ledger shows crops growing, harvests, waterings, orders and earnings.
- Added a SUNFURROW wordmark and subtitle in the top sky.
- Rewrote the four deterministic shot scenes. Every scene unlocks all 24 beds, plants all
  of them at a mix of the five stages, puts the watering can in hand with visible pour
  droplets and splash particles, fills the seed and basket inventories, shows the season
  calendar, and sets the market goal near completion.

## Files

- `game/index.html` — the canvas and accessibility status line.
- `game/src/main.js` — boot, input loop, screens, shot staging.
- `game/src/world.js` — beds, crops, water, weeds, economy, goal, day/season cycle.
- `game/src/render.js` — all drawing: garden, plants, gardener, HUD, shop, victory.
- `game/src/ui.js` — HUD geometry and hit testing.
- `game/src/config.js`, `crops.js`, `seasons.js`, `random.js` — tuning and data.
- `game/src/particles.js`, `audio.js`, `shots.js` — feel, sound and deterministic scenes.
- `main.ts` — dossier hand-in entrypoint from the kit.
- `screenshots/` — four fresh 1280x720 JPEGs.
- `tests/game.test.mjs` — simulation, layout and artifact checks.

## Screenshot verification

All four screenshots are real canvas frames captured at **1280 x 720** by headless
Chromium (CDP `Page.captureScreenshot`, `file://` page, no network), then checked:

| Shot | Season | Stages present | Coins | Basket | Gear |
| --- | --- | --- | --- | --- | --- |
| `1-spring.jpg` | Spring, day 3 | 0, 1, 2, 3, 4 | 246 | 3 tomato, 2 carrot, 2 flower | watering can, pour pose |
| `2-summer.jpg` | Summer, day 10 | 0, 1, 2, 3, 4 | 264 | 4 tomato, 2 carrot, 1 flower | watering can, pour pose |
| `3-autumn.jpg` | Autumn, day 18 | 0, 1, 2, 3, 4 | 208 | 1 tomato, 3 carrot, 4 pumpkin | watering can, pour pose |
| `4-winter.jpg` | Winter, day 25 | 0, 1, 2, 3, 4 | 280 | 2 tomato, 4 carrot, 3 flower, 1 pumpkin | watering can, pour pose |

Visual QA was done by opening each JPEG, measuring the pixels in every HUD region,
checking ink coverage and local busyness maps, measuring rendered text widths against the
card widths, and asserting that no HUD rectangle intersects another HUD rectangle or any
bed. All four cards are filled; no overlap or empty panel was found.

## Dossier

```sh
rm -rf out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Exit code **0**, zero refusals. The dossier is **935,538 bytes** (limit 1.5 MiB) with
four screenshots, each under 256 KiB.

## Tests

```sh
node --test tests/*.test.mjs
```

Result: **8 tests, 8 pass, 0 fail**. Tests cover the garden grid, all growth stages,
plant/water/harvest loop, selling and the market goal, shop purchases, particle lifetimes,
HUD/bed non-overlap, and the four screenshot artifacts (JPEG magic, 1280x720, size cap).

## Notes

The build environment has no `npm` executable on PATH, so tests are run directly with
`node --test`. The headless browser is `/opt/meta-chromium/chrome`; because it requires
the Hatch WebGL domain policy, it is launched with the local policy file
`hatch-webgl-all-origins-v1` and `--allow-file-access-from-files` so the ES modules load
from `file://`. The final screenshots were captured from those exact files.
