# SUNFURROW v2 build report

## Result

SUNFURROW v2 is a finished, offline static canvas gardening game. It loads with no
network request, uses no external library, and implements a full year-long loop: till,
plant, water, grow through five visible stages, harvest with a combo, sell or fill
villager orders, buy seeds and tool upgrades, expand the beds, follow seasonal festivals
and weather, advance the calendar, and win the 300¢ Garden of the Year goal. A first-run
guide teaches the loop, and each season change writes a summary of what the garden did.

Version 2 began from the v1 entry that scored **rank 927 / 5501**. The rebuild keeps the
same deterministic `?shot=` contract and `node --test` suite, then deepens the garden,
the economy and the feel.

## What changed in v2

- **Richer layered garden**: raised planters now have front faces, corner pegs, bevels,
  wood grain, mounded soil, dew glints, frost caps and a gravel garden mat with flower
  borders, trees and a fence. Trees and hedges frame the beds; the beds stay the hero.
- **Continuous growth**: crops swell smoothly through the five painted stages with wind
  sway and a small stage pulse, instead of snapping only between day ticks.
- **Seasonal weather**: named forecasts and particles for every season — blossom petals,
  summer motes and butterflies, autumn leaves, winter snow, and an autumn first-frost
  mix of leaves and snow.
- **Day-night light**: `lighting.js` drives dawn, golden afternoon, violet dusk,
  starlight, a moon, a vignette and a warm lantern glow around the gardener.
- **Juice**: water splash, soil puffs, harvest pop rings, sparkle bursts, coin arcs into
  the purse, combo confetti, a floating combo meter, order-filled confetti and a full
  villager-portrait celebration card.
- **Seven crops** with distinct silhouettes and schedules: tomato, carrot, pumpkin,
  flower, corn, berry, sunflower.
- **Deeper loop**: tool upgrades (water, hoe, snip) with real capacities and bonuses,
  seven villager orders with portraits, seasonal festival perks, harvest combo bonus
  crops, a market goal tracker, a season report and an almanac/ledger.
- **Strong title screen**: layered stage-diorama beds showing seed through ripe crops,
  season medallions, feature chips, seed packets, basket, gardener and controls.
- **Tutorial overlay** for the first run, plus the complete How to play panel.

## Files

- `game/index.html` — the canvas and accessibility status line.
- `game/src/main.js` — boot, input loop, screens, tutorial, shot staging.
- `game/src/world.js` — beds, crops, water, weeds, economy, combo, orders, seasons,
  reports, goal and celebrations.
- `game/src/render.js` — garden, layered beds, plants, gardener, HUD, shop, overlays.
- `game/src/lighting.js` — day phases, tint washes, shadow strength and light labels.
- `game/src/growth.js` — continuous progress, sway and stage-pulse helpers.
- `game/src/weather.js` — deterministic seasonal forecasts and particle fields.
- `game/src/ui.js` — HUD geometry and hit testing.
- `game/src/config.js`, `crops.js`, `seasons.js`, `random.js` — tuning and data.
- `game/src/villagers.js`, `tools.js`, `events.js`, `tutorial.js` — villagers, upgrades,
  festivals and the first-run guide.
- `game/src/particles.js`, `audio.js`, `shots.js` — juice, sound and deterministic scenes.
- `tools/shoot.mjs` — native Chromium capture for the four deterministic shots.
- `main.ts` — dossier hand-in entrypoint from the kit.
- `screenshots/` — four fresh 1280 x 720 JPEGs.
- `tests/game.test.mjs` — simulation, visual-system, layout and artifact checks.

## Screenshot verification

All four screenshots are real canvas frames captured at **1280 x 720** by headless
Chromium (viewed at device scale 1, `file://` page, no network), then checked:

| Shot | Scene | Stage coverage | Coins | Basket | Gear |
| --- | --- | --- | --- | --- | --- |
| `1-title.jpg` | Title, day 3 | 0, 1, 2, 3, 4 in the stage diorama | 58 | seed packets + basket | watering can |
| `2-spring.jpg` | Spring, day 3 | 0, 1, 2, 3, 4 | 246 | 3 tomato, 2 carrot, 2 flower, 1 corn, 2 berry, 1 sunflower | copper can, combo ×1.5 |
| `3-summer-harvest.jpg` | Summer, day 10 | 0, 1, 2, 3, 4 | 264 | 5 tomato, 2 carrot, 1 flower, 2 pumpkin, 3 corn, 4 berry, 2 sunflower | golden snips, combo ×2.0 |
| `4-autumn-winter.jpg` | Autumn, day 21 | 0, 1, 2, 3, 4 | 208 | 2 tomato, 3 carrot, 1 flower, 4 pumpkin, 2 corn, 2 berry, 2 sunflower | cloud can, frost & leaves |

Visual QA was done by opening each JPEG, measuring pixels in every HUD region, checking
ink coverage and local busyness maps, auditing every rendered text run with canvas
`measureText` for frame and panel overflow, and asserting that no HUD rectangle
intersects another HUD rectangle or any bed. All cards are filled; no text run left the
1280 x 720 frame.

## Dossier

```sh
rm -rf out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Exit code **0**, zero refusals. The dossier is **1,203,913 bytes** (limit 1.5 MiB) with
four screenshots, each under 256 KiB. Two runs write byte-identical dossiers.

## Tests

```sh
node --test tests/*.test.mjs
```

Result: **20 tests, 20 pass, 0 fail**. Tests cover the garden grid, all growth stages,
plant/water/harvest loop, selling and the market goal, shop purchases, shop hit testing,
tool upgrades, harvest combos, villager orders and the celebration state, season reports,
seasonal events, weather, day light, continuous growth, day-boundary cleanup, particle
lifetimes, HUD/bed non-overlap, and the four screenshot artifacts (JPEG magic, 1280x720,
size cap).

## Notes

The build environment has no `npm` executable on PATH, so tests are run directly with
`node --test`. The headless browser is `/opt/meta-chromium/chrome`; because it requires
the Hatch WebGL domain policy, `tools/shoot.mjs` launches it with the local policy file
`hatch-webgl-all-origins-v1` and `--allow-file-access-from-files` so the ES modules load
from `file://`. The final screenshots were captured from those exact files.
