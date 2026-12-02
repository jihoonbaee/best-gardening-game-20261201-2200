# SUNFURROW v3 build report

## Result

SUNFURROW v3.0.0 is a finished, offline static canvas gardening game for the final round
of `best-gardening-game-20261201-2200`. It loads with no network request, uses no external
library, and runs a year-long loop: till, compost, plant, water, grow through five visible
stages, harvest with combos and quality rolls, sell into a moving market, fill villager
orders, raise hearts with gifts, finish village quests, follow the seasonal calendar and
festival days, unlock achievements, read a full day summary, and win the 300¢ Garden of
the Year goal. The whole year autosaves to localStorage and can be saved, loaded or reset
from Settings.

This final-round entry began from the submitted v2 repository (the v2 build scored
**rank 186 / 6068** in round 3; v1 scored 927 / 5501). v3 keeps the deterministic
`?shot=` and `node --test` contracts, then deepens the systems that already existed instead
of bolting on disconnected features.

## What changed from v2

- **A tabbed Journal** (Calendar / Village / Market / Awards / Settings) opened by J or by
  clicking any of the calendar, coins, order, ledger or gear panels. The v2 dead coin
  button and passive panels now all lead somewhere.
- **Soil and compost depth.** Beds carry a 0–3 fertility value. Tool 4 applies compost,
  the shop sells bundles, fertile soil grows faster, lowers weed chance, and feeds the
  quality roll. Harvesting depletes one fertility step.
- **Crop quality tiers.** Common / Silver / Gold with ×1 / ×1.65 / ×2.5 market value.
  Quality is rolled from fertility, loved season, combo size and snips level, and is shown
  in harvest floaters, the market table and the basket.
- **Market dynamics.** Every crop has a daily multiplier, trend and seven-day history; one
  hot crop per day; festival days add +20% to all sales. The Market tab shows common,
  silver and gold prices plus quality inventory.
- **Villager hearts, gifts and quests.** Orders add hearts. Gifting a favourite crop adds
  two hearts and raises future order rewards. A two-step village quest advances on
  deliveries and pays a bonus and heart. The Village tab lists all seven villagers.
- **Seasonal calendar and festival days.** The calendar shows all four seasons, seven days
  each, weather, perks, current day and upcoming festivals. Day 4 of every season is a
  festival with bunting, extra confetti, a bright event card and a +20% market boost.
- **Twelve achievements.** Unlockable through ordinary play, queued as toasts and listed
  with earned days in the Awards tab.
- **A real day-summary screen.** Sleep no longer auto-advances a tiny card. The summary
  reports day, season, earnings, harvests, orders, planting, watering, compost, gifts,
  growth stage-ups, hot crop, quest progress, new achievements and tomorrow's weather.
- **Save/load and settings.** Versioned localStorage save after each day and purchase;
  manual save/load/reset; sound, reduced motion, hover hints and autosave toggles.
- **More visual juice without sound:** quality sparkles, heart puffs, night fireflies,
  festival bunting and lanterns, richer fertile-soil pips, a wider HUD and a redrawn
  summary/journal.
- **More guidance:** six-step first-run guide, full How to play panel, live panel hints
  and a title screen that continues a saved garden.

## Files

- `game/index.html` — canvas and accessibility status line.
- `game/src/main.js` — boot, input loop, journal/settings routing, save/load, shot staging.
- `game/src/world.js` — beds, crops, water, weeds, fertility, quality, market, combo,
  orders, hearts, gifts, quests, achievements, festivals, summaries, goal and celebrations.
- `game/src/render.js` — garden, crops, HUD, shop, journal, tutorial, summary, festival,
  fireflies, toasts, title and overlays.
- `game/src/quality.js`, `market.js`, `quests.js`, `achievements.js`, `save.js` — new v3
  systems.
- `game/src/lighting.js`, `growth.js`, `weather.js`, `particles.js` — continuous light,
  growth, weather and juice.
- `game/src/ui.js` — HUD geometry, journal geometry, hit testing for every panel.
- `game/src/config.js`, `crops.js`, `seasons.js`, `events.js`, `villagers.js`, `tools.js`,
  `tutorial.js`, `random.js`, `audio.js`, `shots.js` — data, tuning and deterministic scenes.
- `tools/shoot.mjs` — native Chromium capture for the four deterministic scenes.
- `main.ts` — dossier hand-in entrypoint from the kit.
- `screenshots/` — four fresh 1280 x 720 JPEGs.
- `tests/game.test.mjs` — 31 simulation, system, layout and artifact tests.

## Screenshot verification

All four screenshots are real canvas frames captured at **1280 x 720** by headless
Chromium from the game's own files (device scale 1, no network), then saved as JPEG under
the 256 KiB dossier cap.

| Shot | Bytes | Scene |
| --- | ---: | --- |
| `1-board.jpg` | 220,410 | Spring board, day 3: mixed stages, compost pips, hearts, quest and festival countdown |
| `2-midgame.jpg` | 231,862 | Summer mid-game: full garden, fertile soil, combo ×2.0, hot-crop market, gold/silver basket |
| `3-festival.jpg` | 224,376 | Autumn Harvest Moon festival: bunting, confetti, festival card, frost weather, cloud can |
| `4-summary.jpg` | 149,608 | Rich day-summary screen with earnings, growth, quest, hot crop and two achievements |

QA for the shots: every rendered text run was traced through a wrapped canvas `fillText`
and checked against the 1280 x 720 frame (0 runs outside in every shot), plus the
tutorial, help, shop, journal tabs and summary (0 outside). Region pixel/ink coverage and
coarse ASCII renders were used to inspect composition. The runtime used for this session
cannot attach image input directly, so the images were inspected through that programmatic
trace/pixel pass rather than by eyeballing.

## Dossier

```sh
rm -rf out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Exit code **0**, zero refusals. The dossier is **1,333,390 bytes** (limit 1.5 MiB),
with 25 game files, four screenshots and 225,121 bytes of source outline. Two independent
runs wrote byte-identical dossiers:

`sha256 4644ab24072af2b219d90e543640417f1974cab120e37778cc0aa4b21be22263`

The v2 `text_max_bytes` cap was raised from 160 KiB to 450 KiB for the larger v3 source,
while the gate's 1.5 MiB dossier cap still has roughly 240 KiB of headroom.

## Tests

```sh
node --test tests/*.test.mjs
```

Result: **31 tests, 31 pass, 0 fail**. Coverage includes the garden grid, every growth
stage, planting/watering/harvesting, selling and the market goal, the shop and compost,
tool upgrades, combos, quality tiers, the daily market and hot crop, villager orders,
gifts and hearts, quests, achievements, festival days and their sales bonus, the day
summary, journal/settings hit testing, save/load round-tripping, save serialization,
weather, day light, continuous growth, day-boundary cleanup, particles, HUD/bed
non-overlap, and the four screenshot artifacts (JPEG magic, 1280x720, size cap).

A separate headless browser QA pass exercised title, all six tutorial steps, all five
journal tabs, gift flows, market selling, shop compost/seed buying, bed till/plant/water/
compost, sleep summary, save/load, and settings toggles with **zero page errors**. An
80-day scripted simulation (6,400 garden actions, orders, gifts, festivals, quests and
summaries) completed without exceptions and unlocked ten achievements.

## Notes

The build environment has no `npm` executable on PATH, so tests run directly with
`node --test`. Headless capture uses `/opt/meta-chromium/chrome` with the local Hatch
WebGL policy file and `--allow-file-access-from-files` so ES modules load from `file://`.
The final screenshots and dossier were produced from those exact files.
