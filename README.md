# SUNFURROW v3

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/jihoonbaee/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/jihoonbaee/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

**SUNFURROW** is a complete, offline, keyboard-and-mouse gardening game. It runs from
its own static files in a desktop browser with no network request and no build step.
Version 3 is the final-round entry: everything from v2, deepened with soil and compost,
crop quality, a living market, villager hearts, gifts and quests, a real calendar and
festival days, achievements, a day-summary screen, localStorage save/load and settings.

![Sunfurrow board: a working garden with compost, quality harvests and villager orders](screenshots/1-board.jpg)

## A year in the garden

- **24 raised beds** in a 6 x 4 grid, with two more rows to unlock in the shop.
- **Seven crops** — tomato, carrot, pumpkin, flower, corn, berry and sunflower — each with
  its own seed price, sell price, silhouette, growth habit and favourite seasons.
- **Soil, water and compost.** Water soaks a bed for two to four nights. Compost (tool 4)
  raises a bed's fertility to 1–3; fertile soil grows crops faster, suppresses weeds and
  rolls better-quality harvests. Harvesting uses up some of that richness.
- **Crop quality tiers.** Every pick rolls Common, Silver (×1.65) or Gold (×2.5), driven
  by soil fertility, the crop's loved season, the harvest combo and the snips level.
- **A living market.** Each crop's price drifts every day, one crop is hot, and the
  journal keeps a seven-day trend line. Festival days add +20% to every sale.
- **Villagers with hearts.** Seven portrait characters give orders. Deliver orders to gain
  hearts; gifting a villager their favourite crop raises two hearts at once. Hearts make
  their future orders pay more.
- **Village quests.** Each quest asks for two crops across the day; finishing it pays a
  bonus, a heart and a place in the journal. A fresh quest arrives with the morning.
- **Seasonal calendar and festivals.** Click the calendar or press C. Every season has a
  festival on day 4 with bunting, confetti and a market boost. The journal shows the whole
  year at a glance, weather, perks and the next festival.
- **The Journal** (J) has five tabs: Calendar, Village, Market, Awards and Settings. Every
  HUD panel opens the relevant page, so nothing on screen is a dead button.
- **Twelve achievements** with toast pop-ups and a full Awards page: first seed, first
  harvest, 10 harvests, a 6 pick combo, compost, first order, three hearts, a gold crop,
  all seven crops, a festival, the 300¢ goal and a full year.
- **A real day-summary screen.** Sleep shows earnings, harvests, orders, planted beds,
  watered and composted beds, gifts, the hot crop, quest progress, new achievements and
  tomorrow's season/festival. Click or press Enter for the next day.
- **Save/load in localStorage.** The year autosaves after each day and every purchase; the
  Settings tab can save, load, or start a new garden. Sound, reduced motion, hover hints
  and autosave all toggle there.
- **Seasonal weather and day-night light**: spring petals, summer motes and butterflies,
  autumn leaves, winter snow, a first-frost mix, dawn, golden afternoon, violet dusk,
  starlight, moon, lantern glow and night fireflies.
- **Juice everywhere**: water splashes, soil puffs, harvest pops, quality sparkles, heart
  puffs, coin arcs to the purse, combo confetti, order celebration cards, festival bunting
  and confetti, and achievement toasts.
- **First-run guide** and a complete **How to play** panel.

## Controls

| Action | Control |
| --- | --- |
| Walk | WASD or arrow keys |
| Water | tool 1, click a bed |
| Till / weed | tool 2, click a bed |
| Harvest | tool 3, click a ripe crop |
| Compost | tool 4, click a tilled bed |
| Plant | click a seed card, then click a tilled bed |
| Journal | J, or click the calendar / coins / order / ledger / gear |
| Calendar / Village / Market / Settings | C / V / K / O |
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

Use `?shot=board`, `?shot=midgame`, `?shot=festival` or `?shot=summary` to reproduce the
four screenshots deterministically. `?seed=N` fixes the random garden details in play.

## Screenshots

| Board | Mid-game |
| --- | --- |
| ![Board](screenshots/1-board.jpg) | ![Mid-game](screenshots/2-midgame.jpg) |
| **Festival** | **Day summary** |
| ![Festival](screenshots/3-festival.jpg) | ![Day summary](screenshots/4-summary.jpg) |

All four are real frames of the game canvas captured at 1280 x 720 by headless Chromium
(`node tools/shoot.mjs`), saved as JPEG under the 256 KiB dossier cap.

## Tests

```sh
node --test tests/*.test.mjs
```

The 31 tests cover the 24-bed garden, every growth stage, planting, watering, harvesting,
selling, the market goal, the shop, compost and soil fertility, tool upgrades, harvest
combos, crop quality, the daily market and hot crop, villager orders and celebrations,
gifts, hearts, quests, achievements, the calendar/festival days, the day summary, the
journal and settings hit testing, save/load round-tripping, weather, day light,
continuous growth, day-boundary cleanup, particle lifetimes, the HUD layout, and the four
1280x720 JPEG screenshots.
