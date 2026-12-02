# SUNFURROW

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/jihoonbaee/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/jihoonbaee/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

**SUNFURROW** is a complete, offline, keyboard-and-mouse gardening game. It runs from
its own static files in a desktop browser with no network request and no build step.

![Sunfurrow in spring: a full garden, watering can in hand, seed and harvest inventories, and the season calendar](screenshots/1-spring.jpg)

## The garden

- 24 raised beds in a 6 x 4 grid, with two more rows to unlock through the shop.
- Four crops to grow: tomato, carrot, pumpkin and flower. Each has its own seed cost,
  sell price and growth schedule.
- Five visible growth stages: seed, sprout, growing, mature and harvestable.
- Watering soaks a bed for two nights; tilled, watered beds grow overnight. Weeds can
  appear in the morning and must be cleared.
- Crops grow faster and sell for more in the season they love. The calendar tracks the
  day, the season and the full spring-to-winter year.
- A villager order each morning pays a bonus for the requested produce.
- Sell the harvest basket at market, fill orders, buy seeds, and expand the garden.
- The market goal is **300¢ earned**. Reach it to win **Garden of the Year**; the
  victory card shows crops picked, orders filled and market earnings.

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

Use `?shot=spring`, `?shot=summer`, `?shot=autumn` or `?shot=winter` to reproduce the
four screenshots deterministically. `?seed=N` fixes the random garden details in play.

## Tests

```sh
node --test tests/*.test.mjs
```

The tests cover the 24-bed garden, every growth stage, planting, watering, harvesting,
selling, the market goal, the shop, particle lifetimes, the HUD layout (no panel or bed
overlap), and the four 1280x720 JPEG screenshots.

## Screenshots

| Spring | Summer |
| --- | --- |
| ![Spring](screenshots/1-spring.jpg) | ![Summer](screenshots/2-summer.jpg) |
| **Autumn** | **Winter** |
| ![Autumn](screenshots/3-autumn.jpg) | ![Winter](screenshots/4-winter.jpg) |

All four are real frames of the game canvas captured at 1280 x 720 by headless Chromium.
