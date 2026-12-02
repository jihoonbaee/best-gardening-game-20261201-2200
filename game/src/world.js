import {
  GRID, BED, GAP, GARDEN, PLAYER, START_COINS, START_UNLOCKED_ROWS, EXPANSIONS,
  DAY_SECONDS, MARKET_GOAL, HUD_COIN_TARGET, COMBO_WINDOW, COMBO_STEP, COMBO_CAP,
} from './config.js';
import { CROPS, seasonGrowth, freshSeedBag, STAGES } from './crops.js';
import { seasonForDay, seasonLoves, DAYS_PER_SEASON } from './seasons.js';
import { eventForSeason, eventPriceBonus } from './events.js';
import { makeVillagerOrder } from './villagers.js';
import { waterCapacity, hoeClearsWeeds, hoeRichSoil, harvestBonusChance, upgradeTool } from './tools.js';
import { createWeather } from './weather.js';
import {
  createParticles, stepParticles, splash, puff, sparkle, coinFly, harvestPop,
  plantPuff, confetti, floatText,
} from './particles.js';

export const EVENT_NONE = 0;
export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_HOE = 8;
export const EVENT_WEED = 16;
export const EVENT_DENIED = 32;
export const EVENT_UPGRADE = 64;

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

function plantBed(bed, key) {
  bed.crop = { key, progress: 0 };
}

export function cropStage(bed) {
  if (!bed.crop) return -1;
  const progress = bed.crop.progress;
  if (progress >= 1) return 4;
  return Math.floor(progress * (STAGES.length - 1));
}

export function stageName(bed) {
  const index = cropStage(bed);
  return index < 0 ? '' : STAGES[index];
}

export function isHarvestable(bed) {
  return !!bed.crop && bed.crop.progress >= 1;
}

export function comboMultiplier(count) {
  if (count >= COMBO_STEP * COMBO_CAP) return COMBO_CAP;
  return 1 + Math.max(0, Math.floor(count / COMBO_STEP)) * 0.5;
}

function comboYield(count) {
  if (count >= COMBO_STEP * 2) return 3;
  if (count >= COMBO_STEP) return 2;
  return 1;
}

export function createWorld(random) {
  const rand = random ?? Math.random;
  const start = seasonForDay(1);
  const state = {
    day: 1,
    season: start.season,
    seasonIndex: start.index,
    inSeason: start.inSeason,
    event: eventForSeason(start.season),
    coins: START_COINS,
    unlockedRows: START_UNLOCKED_ROWS,
    beds: makeBeds(),
    basket: { tomato: 0, carrot: 0, pumpkin: 0, flower: 0, corn: 0, berry: 0, sunflower: 0 },
    seeds: freshSeedBag(),
    tools: { water: 1, hoe: 1, harvest: 1 },
    order: null,
    player: { x: PLAYER.start.x, y: PLAYER.start.y, tool: 'water', seed: 'tomato', swing: 0, facing: 1 },
    particles: createParticles(rand),
    weather: createWeather(rand),
    clock: 0,
    banner: null,
    summary: null,
    celebration: null,
    seasonReport: null,
    seasonSnapshot: { sold: 0, harvested: 0, orders: 0, bestCombo: 0 },
    time: 0,
    combo: { count: 0, timer: 0, best: 0 },
    lastHarvest: null,
    stats: { harvested: 0, watered: 0, planted: 0, sold: 0, orders: 0, bestCombo: 0 },
    won: false,
    win: null,
    tutorial: null,
    frost: false,
  };
  newOrder();
  const world = { state, random: rand };

  function refreshSeason() {
    const info = seasonForDay(state.day);
    state.season = info.season;
    state.seasonIndex = info.index;
    state.inSeason = info.inSeason;
    state.event = eventForSeason(info.season);
  }

  function newOrder() {
    state.order = makeVillagerOrder(rand, state.season, state.day, state.event);
  }

  function rollOrder() {
    if (!state.order || state.order.delivered) newOrder();
  }

  function spawnWeeds() {
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const bed = state.beds[row][col];
        if (!bed.tilled || bed.weed) continue;
        const chance = bed.crop === null ? 0.16 : 0.08;
        if (rand() < chance) bed.weed = true;
      }
    }
  }

  function stepPlayer(dt, dx, dy) {
    const p = state.player;
    const bounds = walkBounds();
    p.x = Math.max(bounds.left, Math.min(bounds.right, p.x + dx * PLAYER.speed * dt));
    p.y = Math.max(bounds.top, Math.min(bounds.bottom, p.y + dy * PLAYER.speed * dt));
    if (dx > 0.1) p.facing = 1;
    else if (dx < -0.1) p.facing = -1;
    if (p.swing > 0) p.swing = Math.max(0, p.swing - dt);
  }

  function step(dt, dx, dy) {
    state.time += dt;
    stepParticles(state.particles, dt);
    stepPlayer(dt, dx, dy);
    if (state.banner) state.banner.time -= dt;
    if (state.summary) state.summary.time -= dt;
    if (state.celebration) {
      state.celebration.time -= dt;
      if (state.celebration.time <= 0) state.celebration = null;
    }
    if (state.combo.timer > 0) {
      state.combo.timer = Math.max(0, state.combo.timer - dt);
      if (state.combo.timer === 0) state.combo.count = 0;
    }
    state.clock += dt;
    if (state.clock >= DAY_SECONDS && !state.summary && !state.seasonReport) beginDayEnd();
  }

  function beginDayEnd() {
    const summary = { text: `Day ${state.day} done`, crops: 0, grew: [], coins: 0, time: 3.2 };
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const bed = state.beds[row][col];
        if (bed.crop && bed.wet > 0 && !bed.weed) {
          const before = cropStage(bed);
          const crop = CROPS[bed.crop.key];
          bed.crop.progress = Math.min(1, bed.crop.progress + (1 / crop.growDays) * seasonGrowth(crop, state.season));
          const after = cropStage(bed);
          if (after > before) {
            summary.crops += 1;
            summary.grew.push({ key: bed.crop.key, stage: after });
            const r = bedRect(col, row);
            sparkle(state.particles, r.x + r.width / 2, r.y + r.height / 2 - 10, after === 4 ? 9 : 5);
            if (after === 4) {
              confetti(state.particles, r.x + r.width / 2, r.y + 35, 8);
            }
          }
        }
        if (bed.wet > 0) bed.wet -= 1;
      }
    }
    state.summary = summary;
  }

  function finishDay() {
    const oldSeason = state.season;
    const oldIndex = state.seasonIndex;
    state.summary = null;
    spawnWeeds();
    state.day += 1;
    refreshSeason();
    if (state.order && state.order.delivered) state.order = null;
    rollOrder();
    state.clock = 0;
    state.banner = { text: `Day ${state.day} — ${state.season.name}`, time: 2.2 };
    state.combo = { count: 0, timer: 0, best: state.combo.best };
    if (state.seasonIndex !== oldIndex) {
      const snap = state.seasonSnapshot;
      state.seasonReport = {
        season: oldSeason,
        days: DAYS_PER_SEASON,
        earned: state.stats.sold - snap.sold,
        harvested: state.stats.harvested - snap.harvested,
        orders: state.stats.orders - snap.orders,
        bestCombo: state.combo.best,
        totalSold: state.stats.sold,
      };
      state.seasonSnapshot = {
        sold: state.stats.sold,
        harvested: state.stats.harvested,
        orders: state.stats.orders,
        bestCombo: 0,
      };
    }
  }

  function rowLocked(row) {
    return row + 1 > state.unlockedRows;
  }

  function buyExpansion() {
    const next = EXPANSIONS.find((e) => e.row > state.unlockedRows);
    if (!next || state.coins < next.cost) return null;
    state.coins -= next.cost;
    state.unlockedRows = next.row;
    return next;
  }

  function buySeed(key) {
    const crop = CROPS[key];
    if (!crop || state.coins < crop.seedCost) return null;
    state.coins -= crop.seedCost;
    state.seeds[key] += 1;
    return crop;
  }

  function buyUpgrade(key) {
    const bought = upgradeTool(state, key);
    if (bought) {
      state.stats.planted += 0;
      const p = state.player;
      sparkle(state.particles, p.x, p.y - 20, 14);
    }
    return bought;
  }

  function checkGoal() {
    if (state.won || state.stats.sold < MARKET_GOAL) return;
    state.won = true;
    state.win = { sold: state.stats.sold, coins: state.coins };
    const p = state.player;
    coinFly(state.particles, p.x, p.y - 40, 12, HUD_COIN_TARGET.x, HUD_COIN_TARGET.y);
    sparkle(state.particles, p.x, p.y - 20, 18);
    confetti(state.particles, 640, 240, 46);
  }

  function sellBasket() {
    let earned = 0;
    for (const key of Object.keys(state.basket)) {
      const count = state.basket[key];
      if (count <= 0) continue;
      const crop = CROPS[key];
      const price = Math.round(crop.sell * (seasonLoves(crop, state.season) ? 1.5 : 1)) + eventPriceBonus(state.event, key);
      earned += count * price;
      state.basket[key] = 0;
    }
    if (earned > 0) {
      state.coins += earned;
      state.stats.sold += earned;
      const p = state.player;
      coinFly(state.particles, p.x, p.y - 30, Math.min(10, 1 + Math.floor(earned / 6)), HUD_COIN_TARGET.x, HUD_COIN_TARGET.y);
      floatText(state.particles, p.x, p.y - 54, `+${earned}¢`, '#ffe08a');
      checkGoal();
    }
    return earned;
  }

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
    coinFly(state.particles, p.x, p.y - 30, 8, HUD_COIN_TARGET.x, HUD_COIN_TARGET.y);
    confetti(state.particles, 640, 180, 34);
    state.celebration = {
      time: 3.4,
      duration: 3.4,
      title: 'Order filled!',
      villager: order.villager,
      reward: order.reward,
      crop: order.crop,
      count: order.count,
    };
    checkGoal();
    return order.reward;
  }

  function act(bed, tool, seed) {
    if (!bed) return EVENT_NONE;
    let events = EVENT_NONE;
    const rect = bedRectAt(bed);

    if (tool === 'water') {
      const cap = waterCapacity(state);
      if (bed.wet >= cap) events |= EVENT_DENIED;
      else {
        bed.wet = cap;
        splash(state.particles, rect.cx, rect.cy, 20);
        state.stats.watered += 1;
        events |= EVENT_WATER;
      }
    } else if (tool === 'harvest' && isHarvestable(bed)) {
      if (bed.weed) bed.weed = false;
      const crop = CROPS[bed.crop.key];
      if (state.combo.timer > 0) state.combo.count += 1;
      else state.combo.count = 1;
      state.combo.timer = COMBO_WINDOW;
      state.combo.best = Math.max(state.combo.best, state.combo.count);
      state.stats.bestCombo = Math.max(state.stats.bestCombo, state.combo.count);
      if (state.combo.count > 1 && state.combo.count % COMBO_STEP === 0) {
        confetti(state.particles, rect.cx, rect.cy - 20, 18);
        floatText(state.particles, rect.cx, rect.cy - 46, `COMBO ×${comboMultiplier(state.combo.count).toFixed(1)}`, '#ffe08a');
      }
      const bonus = rand() < harvestBonusChance(state) ? 1 : 0;
      const amount = comboYield(state.combo.count) + bonus;
      state.basket[crop.key] += amount;
      state.stats.harvested += amount;
      harvestPop(state.particles, rect.cx, rect.cy - 16, amount);
      coinFly(state.particles, rect.cx, rect.cy, Math.min(5, amount + 1), HUD_COIN_TARGET.x, HUD_COIN_TARGET.y);
      state.lastHarvest = {
        key: crop.key,
        amount,
        combo: state.combo.count,
        multiplier: comboMultiplier(state.combo.count),
        at: state.time,
      };
      bed.crop = null;
      events |= EVENT_HARVEST;
    } else if (bed.weed) {
      bed.weed = false;
      stirWeeds(state, rect);
      events |= EVENT_WEED;
      if (tool === 'hoe' && hoeClearsWeeds(state)) {
        if (!bed.tilled) bed.tilled = true;
        if (hoeRichSoil(state)) bed.wet = Math.max(bed.wet, 1);
        events |= EVENT_HOE;
      }
    } else if (tool === 'hoe') {
      if (!bed.tilled) {
        bed.tilled = true;
        if (hoeRichSoil(state)) bed.wet = Math.max(bed.wet, 1);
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

  function stirWeeds(state, rect) {
    puff(state.particles, rect.cx, rect.cy, '#7fb069');
  }

  function bedRectAt(bed) {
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

  function bedAt(x, y) {
    for (let row = 0; row < GRID.rows; row += 1) {
      if (rowLocked(row)) continue;
      for (let col = 0; col < GRID.cols; col += 1) {
        const r = bedRect(col, row);
        if (x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height) {
          return { bed: state.beds[row][col], row, col, rect: r };
        }
      }
    }
    return null;
  }

  function swing() {
    state.player.swing = 0.22;
  }

  return {
    state,
    random: rand,
    step,
    bedAt,
    act,
    sellBasket,
    deliverOrder,
    buySeed,
    buyExpansion,
    buyUpgrade,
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
    dismissSeasonReport() {
      state.seasonReport = null;
    },
  };
}
