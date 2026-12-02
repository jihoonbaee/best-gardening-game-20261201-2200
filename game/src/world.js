// The heart of the game: the garden itself. It owns the beds, the crops growing in them, the water
// that soaks the soil, the weeds that sneak in overnight, the player's gardener, and the day-night
// cycle that turns the calendar. Everything here is pure simulation: no drawing, no input — the
// loop feeds it time and a click, and it answers with events and particles.
import { GRID, BED, GAP, GARDEN, PLAYER, START_COINS, START_UNLOCKED_ROWS, WATER_CAPACITY, EXPANSIONS, DAY_SECONDS, MARKET_GOAL } from './config.js';
import { CROPS, seasonGrowth, freshSeedBag, STAGES } from './crops.js';
import { seasonForDay, seasonLoves } from './seasons.js';
import { createParticles, stepParticles, splash, puff, sparkle, coins, plantPuff } from './particles.js';

/** The action outcomes a single click can produce, OR-ed together for audio and the HUD. */
export const EVENT_NONE = 0;
export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_HOE = 8;
export const EVENT_WEED = 16;
export const EVENT_DENIED = 32;

// ---- Grid geometry, shared with the renderer so beds sit exactly where they are clicked. ----
export function bedRect(col, row) {
  return {
    x: GARDEN.x + col * (BED.width + GAP.x),
    y: GARDEN.y + row * (BED.height + GAP.y),
    width: BED.width,
    height: BED.height,
  };
}

export function gardenSize() {
  return {
    width: GRID.cols * BED.width + (GRID.cols - 1) * GAP.x,
    height: GRID.rows * BED.height + (GRID.rows - 1) * GAP.y,
  };
}

/** The pixel rect the gardener may walk in: the lanes around the beds, plus a little edge. */
export function walkBounds() {
  const size = gardenSize();
  return {
    left: GARDEN.x - 26,
    right: GARDEN.x + size.width + 26,
    top: GARDEN.y - 20,
    bottom: GARDEN.y + size.height + 30,
  };
}

function makeBeds() {
  const beds = [];
  for (let row = 0; row < GRID.rows; row += 1) {
    const line = [];
    for (let col = 0; col < GRID.cols; col += 1) {
      line.push({ tilled: false, wet: 0, weed: false, crop: null });
    }
    beds.push(line);
  }
  return beds;
}

/** What a freshly planted crop starts as: a seed at the very beginning of its life. */
function plantBed(bed, key) {
  bed.crop = { key, progress: 0 };
}

export function cropStage(bed) {
  if (!bed.crop) return -1;
  const progress = bed.crop.progress;
  if (progress >= 1) return 4;
  return Math.floor(progress * (STAGES.length - 1));
}

/** The stage's name for the HUD and the drawings. */
export function stageName(bed) {
  const index = cropStage(bed);
  return index < 0 ? '' : STAGES[index];
}

/** A bed is ready to harvest when its crop has reached the harvestable stage. */
export function isHarvestable(bed) {
  return !!bed.crop && bed.crop.progress >= 1;
}

export function createWorld(random) {
  const state = {
    day: 1,
    season: seasonForDay(1).season,
    seasonIndex: 0,
    inSeason: 1,
    coins: START_COINS,
    unlockedRows: START_UNLOCKED_ROWS,
    beds: makeBeds(),
    basket: { tomato: 0, carrot: 0, pumpkin: 0, flower: 0 },
    seeds: freshSeedBag(),
    order: null,
    player: { x: PLAYER.start.x, y: PLAYER.start.y, tool: 'water', seed: 'tomato', swing: 0, facing: 1 },
    particles: createParticles(),
    clock: 0,
    banner: null,
    summary: null,
    time: 0,
    stats: { harvested: 0, watered: 0, planted: 0, sold: 0, orders: 0 },
    won: false,
    win: null,
  };
  newOrder();
  const world = { state, random };

  /** Update the season shown on the calendar from the current day. */
  function refreshSeason() {
    const info = seasonForDay(state.day);
    state.season = info.season;
    state.seasonIndex = info.index;
    state.inSeason = info.inSeason;
  }

  /** Roll a fresh villager order for the morning, unless one is still waiting. */
  function newOrder() {
    const keys = ['tomato', 'carrot', 'pumpkin', 'flower'];
    const key = keys[Math.floor(random() * keys.length)];
    const crop = CROPS[key];
    const count = 2 + Math.floor(random() * 2);
    const loved = seasonLoves(crop, state.season) ? 1.5 : 1;
    const reward = Math.max(1, Math.round(count * crop.sell * 1.6 * loved));
    state.order = { crop: key, count, reward, delivered: false };
  }

  /** Clear the waiting order and pay out a fresh one for a new day. */
  function rollOrder() {
    if (!state.order) newOrder();
  }

  function spawnWeeds() {
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const bed = state.beds[row][col];
        if (!bed.tilled) continue;
        if (bed.weed) continue;
        const lonely = bed.crop === null;
        const chance = lonely ? 0.16 : 0.08;
        if (random() < chance) bed.weed = true;
      }
    }
  }

  /** Advance the gardener's little walk, keeping him inside the lanes. */
  function stepPlayer(dt, dx, dy) {
    const p = state.player;
    const bounds = walkBounds();
    p.x = Math.max(bounds.left, Math.min(bounds.right, p.x + dx * PLAYER.speed * dt));
    p.y = Math.max(bounds.top, Math.min(bounds.bottom, p.y + dy * PLAYER.speed * dt));
    if (dx > 0.1) p.facing = 1;
    else if (dx < -0.1) p.facing = -1;
    if (p.swing > 0) p.swing = Math.max(0, p.swing - dt);
  }

  /** The current season's wheel on the calendar: which season the garden is in. */
  function step(dt, dx, dy) {
    state.time += dt;
    stepParticles(state.particles, dt);
    stepPlayer(dt, dx, dy);
    if (state.banner) state.banner.time -= dt;
    if (state.summary) state.summary.time -= dt;
    state.clock += dt;
    if (state.clock >= DAY_SECONDS && !state.summary) {
      beginDayEnd();
    }
  }

  /** The day finishes on its own (or by the Sleep button): the summary plays, then the night falls. */
  function beginDayEnd() {
    const summary = {
      text: `Day ${state.day} done`,
      coins: 0,
      crops: 0,
      time: 3.2,
    };
    // Crops that reached a new stage tonight are counted for the summary.
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const bed = state.beds[row][col];
        if (bed.crop && bed.wet > 0 && !bed.weed) {
          const before = cropStage(bed);
          const crop = CROPS[bed.crop.key];
          bed.crop.progress = Math.min(1, bed.crop.progress + (1 / crop.growDays) * seasonGrowth(crop, state.season));
          if (cropStage(bed) > before) summary.crops += 1;
        }
        if (bed.wet > 0) bed.wet -= 1;
      }
    }
    state.summary = summary;
  }

  /** When the summary has played, the night falls and the new day begins. */
  function finishDay() {
    spawnWeeds();
    state.day += 1;
    refreshSeason();
    if (state.order && state.order.delivered) state.order = null;
    rollOrder();
    state.clock = 0;
    state.banner = { text: `Day ${state.day} — ${state.season.name}`, time: 2.2 };
  }

  /** True when the row of beds is still locked behind an expansion. */
  function rowLocked(row) {
    return row + 1 > state.unlockedRows;
  }

  /** Buy an expansion if the coins are there; returns the cost or null. */
  function buyExpansion() {
    const next = EXPANSIONS.find((e) => e.row > state.unlockedRows);
    if (!next || state.coins < next.cost) return null;
    state.coins -= next.cost;
    state.unlockedRows = next.row;
    return next;
  }

  /** Buy one packet of seed; returns the crop or null when it cannot be afforded. */
  function buySeed(key) {
    const crop = CROPS[key];
    if (state.coins < crop.seedCost) return null;
    state.coins -= crop.seedCost;
    state.seeds[key] += 1;
    return crop;
  }

  /** Celebrate the first time the market goal is reached, and pause for the victory card. */
  function checkGoal() {
    if (state.won || state.stats.sold < MARKET_GOAL) return;
    state.won = true;
    state.win = { sold: state.stats.sold, coins: state.coins };
    const p = state.player;
    coins(state.particles, p.x, p.y - 40, 12);
    sparkle(state.particles, p.x, p.y - 20, 18);
  }

  /** Sell every harvested item at the season's price; returns the coins earned. */
  function sellBasket() {
    let earned = 0;
    for (const key of Object.keys(state.basket)) {
      const count = state.basket[key];
      if (count <= 0) continue;
      const crop = CROPS[key];
      const price = Math.round(crop.sell * (seasonLoves(crop, state.season) ? 1.5 : 1));
      earned += count * price;
      state.basket[key] = 0;
    }
    if (earned > 0) {
      state.coins += earned;
      state.stats.sold += earned;
      const p = state.player;
      coins(state.particles, p.x, p.y - 30, Math.min(10, 1 + Math.floor(earned / 6)));
      checkGoal();
    }
    return earned;
  }

  /** Deliver the villager's order from the basket; returns the reward or 0. */
  function deliverOrder() {
    const order = state.order;
    if (!order || order.delivered) return 0;
    if (state.basket[order.crop] < order.count) return 0;
    state.basket[order.crop] -= order.count;
    order.delivered = true;
    state.coins += order.reward;
    state.stats.sold += order.reward;
    state.stats.orders += 1;
    const p = state.player;
    coins(state.particles, p.x, p.y - 30, 6);
    checkGoal();
    return order.reward;
  }

  /** Work one bed with the chosen tool; returns an EVENT_* bit mask for audio and HUD. */
  function act(bed, tool, seed) {
    if (!bed) return EVENT_NONE;
    let events = EVENT_NONE;
    const rect = bedRectAt(bed);

    if (tool === 'water') {
      if (bed.wet >= WATER_CAPACITY) events |= EVENT_DENIED;
      else {
        bed.wet = WATER_CAPACITY;
        splash(state.particles, rect.cx, rect.cy, 18);
        state.stats.watered += 1;
        events |= EVENT_WATER;
      }
    } else if (tool === 'harvest' && isHarvestable(bed)) {
      // A ripe crop comes up even if a weed crept in beside it.
      if (bed.weed) bed.weed = false;
      const crop = CROPS[bed.crop.key];
      state.basket[crop.key] += 1;
      state.stats.harvested += 1;
      sparkle(state.particles, rect.cx, rect.cy, 10);
      bed.crop = null;
      events |= EVENT_HARVEST;
    } else if (bed.weed) {
      bed.weed = false;
      puff(state.particles, rect.cx, rect.cy, '#7fb069');
      events |= EVENT_WEED;
    } else if (tool === 'hoe') {
      if (!bed.tilled) {
        bed.tilled = true;
        plantPuff(state.particles, rect.cx, rect.cy);
        events |= EVENT_HOE;
      } else {
        events |= EVENT_DENIED;
      }
    } else if (tool === 'harvest') {
      events |= EVENT_DENIED;
    } else if (seed && bed.tilled && !bed.crop) {
      if (state.seeds[seed] <= 0) events |= EVENT_DENIED;
      else {
        state.seeds[seed] -= 1;
        plantBed(bed, seed);
        state.stats.planted += 1;
        plantPuff(state.particles, rect.cx, rect.cy);
        events |= EVENT_PLANT;
      }
    } else {
      events |= EVENT_DENIED;
    }
    return events;
  }

  function bedRectAt(bed) {
    // The beds are stored as rows of columns; walk the grid to find this bed's rect.
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        if (state.beds[row][col] === bed) {
          const r = bedRect(col, row);
          return { ...r, cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
        }
      }
    }
    return { cx: 0, cy: 0 };
  }

  /** Which bed (if any) is under a point in canvas space. */
  function bedAt(x, y) {
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        if (rowLocked(row)) continue;
        const r = bedRect(col, row);
        if (x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height) {
          return { bed: state.beds[row][col], row, col, rect: r };
        }
      }
    }
    return null;
  }

  /** A little "swing" of the hand when a tool is used, for feel. */
  function swing() {
    state.player.swing = 0.22;
  }

  return {
    state,
    random,
    step,
    bedAt,
    act,
    sellBasket,
    deliverOrder,
    buySeed,
    buyExpansion,
    rowLocked,
    swing,
    beginDayEnd,
    finishDay,
    refreshSeason,
    rollOrder,
    newOrder,
    checkGoal,
    dismissWin() {
      state.win = null;
    },
  };
}
