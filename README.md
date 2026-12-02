# SUNFURROW

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/jihoonbaee/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/jihoonbaee/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

**SUNFURROW** is a complete, offline, keyboard-and-mouse gardening game. It runs from
its own static files in a desktop browser with no network request and no build step.

![Sunfurrow title screen: a year of crops, seasons and village life](screenshots/1-title.jpg)

## The garden

- **24 raised beds** in a 6 x 4 grid, with two more rows to unlock through the shop.
- **Seven crops** — tomato, carrot, pumpkin, flower, corn, berry and sunflower — each with
  its own seed price, sell price, silhouette, growth habit and favourite seasons.
- **Five painted growth stages** (seed, sprout, growing, mature, harvestable) plus
  continuous in-between growth, so plants visibly swell and sway between nights.
- **Layered beds and a living garden**: raised wooden planters with front faces, corner
  pegs, mounded soil, dew, weeds, frost caps, a gravel garden mat, trees, fence and
  flower border.
- **Water and soil carry between days.** Watering soaks a bed for two to four nights; a
  watered, weed-free bed grows overnight. Weeds can appear in the morning.
- **Season choice matters.** Each crop grows faster and sells for more in the seasons it
  loves; the calendar tracks the day, season and full spring-to-winter year.
- **Villager orders** arrive each morning from seven portrait characters, paying a bonus
  for the requested produce.
- **Tool upgrades**: tin → copper → cloud watering cans, wood → steel → sun hoes, and
  garden → silver → golden snips.
- **Harvest combos** build when ripe crops are picked within five seconds. Combos pay
  extra crops, a floating multiplier meter and confetti at each breakpoint.
- **Seasonal festivals** give real perks: flower bonuses at the Blossom Fair, richer
  orders at Sunfair, pumpkin bonuses at Harvest Moon and lantern-night order gifts.
- **Weather for every season**: spring petals, summer sun motes and butterflies, autumn
  leaves, winter snow, and a first-frost mix of leaves and snow.
- **Day-night light**: a pink dawn, warm afternoon, violet dusk, moon and stars, with a
  warm lantern glow around the gardener after dark.
- **Juice everywhere**: water splashes, soil puffs, harvest pops, sparkles, coin arcs to
  the purse, a villager portrait celebration when an order is filled, and a confetti win.
- **Goal tracker and season summary**: fill the 300¢ market goal for Garden of the Year,
  then keep gardening; each season change writes a report of earnings, harvests, orders
  and best combo.
- **First-run guide** and a full **How to play** panel.

## Controls

| Action | Control |
| --- | --- |
| Walk | WASD or arrow keys |
| Water | tool 1, click a bed |
| Till / weed | tool 2, click a bed |
| Harvest | tool 3, click a ripe crop |
| Plant | click a seed card, then click a tilled bed |
| Sleep / end day | Sleep button or N |
| Shop | Shop button or M / B |
| Help | H |
| Start / confirm / close | Enter, Space or click |

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

The game is plain files under `game/`. The entrypoint `main.ts` copies `game/` and
`screenshots/` to `MAKEFUN_OUTPUT_DIR` and writes `dossier.json`:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Use `?shot=title`, `?shot=spring`, `?shot=summer-harvest` or `?shot=autumn-winter` to
reproduce the four screenshots deterministically. `?seed=N` fixes the random garden
details in play.

## Screenshots

| Title | Spring |
| --- | --- |
| ![Title](screenshots/1-title.jpg) | ![Spring](screenshots/2-spring.jpg) |
| **Summer harvest** | **Autumn / winter** |
| ![Summer harvest](screenshots/3-summer-harvest.jpg) | ![Autumn and winter](screenshots/4-autumn-winter.jpg) |

All four are real frames of the game canvas captured at 1280 x 720 by headless Chromium
(`node tools/shoot.mjs`), saved as JPEG under the 256 KiB dossier cap.

## Tests

```sh
node --test tests/*.test.mjs
```

The 20 tests cover the 24-bed garden, every growth stage, planting, watering, harvesting,
selling, the market goal, the shop, tool upgrades, harvest combos, villager orders and
their celebration, season reports, seasonal events, weather, day light, continuous
growth, day-boundary cleanup, shop hit testing, particle lifetimes, the HUD layout (no
panel or bed overlap), and the four 1280x720 JPEG screenshots.
