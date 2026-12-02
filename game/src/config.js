// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so nothing below depends on the screen size. Keep the
// balancing knobs here so the simulation and the drawing both read from one source of truth.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 40 updates a second whatever the display's rate. */
export const STEP = 1 / 40;

/** How many real seconds one in-game day lasts before the day ends on its own. */
export const DAY_SECONDS = 52;

/** Real seconds the day-end summary and the next-morning banner stay on screen. */
export const SUMMARY_SECONDS = 3.4;
export const BANNER_SECONDS = 2.2;

// ---- The garden grid: 6 beds across, 4 beds down. ----
export const GRID = { cols: 6, rows: 4 };
export const BED = { width: 150, height: 116 };
export const GAP = { x: 12, y: 12 };
export const GARDEN = { x: 56, y: 108 };

// The beds are unlocked in rows from the top: rows beyond `unlockedRows` are overgrown and can be
// bought as the garden expands.
export const START_UNLOCKED_ROWS = 2;
export const EXPANSIONS = [
  { row: 3, cost: 45, title: 'Unlock the third row' },
  { row: 4, cost: 90, title: 'Unlock the back row' },
];

/** The player's little gardener: walk speed and starting spot. */
export const PLAYER = {
  speed: 300,
  radius: 18,
  start: { x: 48, y: 380 },
};

// ---- Coins, baskets and the shop ----
export const START_COINS = 25;
export const START_SEEDS = { tomato: 4, carrot: 4, pumpkin: 2, flower: 4 };
export const EXPANSION_KEY = 'sunfurrow.expansion';

/** The water can holds one bedful per click; the moisture a bed holds when soaked. */
export const WATER_CAPACITY = 2;

/** The village market goal: earn this many coins from sales and orders to win the year. */
export const MARKET_GOAL = 300;

export const TOOL_KEYS = { water: '1', hoe: '2', harvest: '3' };

export const FONT = '"Trebuchet MS", system-ui, "Segoe UI", sans-serif';
