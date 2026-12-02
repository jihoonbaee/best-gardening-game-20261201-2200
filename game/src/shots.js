import { GRID, GARDEN, BED, GAP, MARKET_GOAL, DAY_SECONDS } from './config.js';
import { stepParticles, splash, sparkle, puff, harvestPop, coinFly, confetti, heartPuff } from './particles.js';
import { SCREEN_TITLE, SCREEN_PLAY } from './render.js';
import { HUD_COIN_TARGET } from './config.js';
import { villagerByKey } from './villagers.js';
import { createMarket, advanceMarket } from './market.js';
import { SEASON_EVENTS } from './events.js';
import { seasonForDay } from './seasons.js';

const SPRING_BEDS = [
  [['pumpkin', 4, 2], ['tomato', 4, 2], ['flower', 3, 2], ['carrot', 3, 2], ['corn', 4, 2], ['sunflower', 3, 2]],
  [['carrot', 1, 0], ['berry', 2, 2], ['tomato', 4, 2], ['pumpkin', 2, 2], ['flower', 1, 2], ['corn', 2, 2]],
  [['tomato', 3, 0], ['berry', 4, 2], ['flower', 2, 2], ['carrot', 4, 2], ['sunflower', 4, 0], ['berry', 1, 2]],
  [['corn', 3, 2], ['sunflower', 1, 2], ['berry', 3, 2], ['carrot', 2, 0], ['flower', 4, 2], ['pumpkin', 3, 2]],
];

const BOARD_BEDS = [
  [['tomato', 4, 2], ['flower', 3, 2], ['carrot', 3, 2], ['pumpkin', 4, 2], ['corn', 2, 2], ['berry', 4, 2]],
  [['carrot', 4, 2], ['berry', 3, 2], ['tomato', 2, 2], ['flower', 4, 0], ['sunflower', 3, 2], ['corn', 4, 2]],
  [['tomato', 1, 2], ['corn', 2, 2], ['berry', 1, 0], ['carrot', 2, 2], ['flower', 1, 2], ['pumpkin', 2, 2]],
  [['tomato', 0, 2], ['flower', 0, 0], [null, 0, 0], ['berry', 0, 2], ['corn', 0, 0], [null, 0, 0]],
];

const SUMMER_BEDS = [
  [['tomato', 4, 2], ['corn', 4, 2], ['sunflower', 4, 2], ['pumpkin', 3, 2], ['berry', 4, 2], ['carrot', 4, 2]],
  [['flower', 2, 0], ['tomato', 4, 2], ['corn', 3, 2], ['berry', 4, 2], ['sunflower', 4, 2], ['carrot', 3, 2]],
  [['pumpkin', 4, 2], ['tomato', 4, 2], ['berry', 3, 2], ['corn', 4, 2], ['carrot', 2, 2], ['flower', 3, 0]],
  [['sunflower', 4, 2], ['tomato', 4, 2], ['corn', 4, 2], ['berry', 4, 2], ['pumpkin', 4, 2], ['carrot', 4, 2]],
];

const AUTUMN_BEDS = [
  [['pumpkin', 4, 2], ['corn', 4, 2], ['carrot', 4, 2], ['sunflower', 3, 2], ['berry', 4, 2], ['flower', 3, 2]],
  [['pumpkin', 3, 0], ['carrot', 4, 2], ['sunflower', 4, 2], ['corn', 2, 2], ['berry', 2, 2], ['flower', 1, 2]],
  [['corn', 4, 2], ['pumpkin', 4, 2], ['carrot', 3, 2], ['sunflower', 4, 2], ['berry', 4, 2], ['pumpkin', 2, 0]],
  [['carrot', 4, 2], ['pumpkin', 4, 2], ['berry', 2, 2], ['corn', 4, 2], ['sunflower', 4, 2], ['flower', 2, 2]],
];

function progressForStage(stage) {
  if (stage >= 4) return 1;
  if (stage === 0) return 0;
  return (stage + 0.4) / 4;
}

function plantLayout(world, layout) {
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      const cell = layout[row][col];
      const bed = world.state.beds[row][col];
      if (!cell || !cell[0]) {
        bed.tilled = false;
        bed.crop = null;
        bed.fertility = 0;
        continue;
      }
      bed.tilled = true;
      const [key, stage, wet] = cell;
      bed.crop = { key, progress: progressForStage(stage) };
      bed.wet = wet;
      bed.fertility = col % 2 === 0 ? 2 : col % 3 === 0 ? 3 : 1;
    }
  }
}

function addWeeds(world, spots) {
  for (const [row, col] of spots) world.state.beds[row][col].weed = true;
}

function setQuality(world, basket) {
  for (const key of Object.keys(basket)) {
    const total = basket[key];
    const gold = Math.floor(total * 0.35);
    const silver = Math.floor(total * 0.4);
    world.state.qualityBasket[key] = [Math.max(0, total - gold - silver), silver, gold];
  }
}

function bedCentre(row, col) {
  return {
    x: GARDEN.x + col * (BED.width + GAP.x) + BED.width / 2,
    y: GARDEN.y + row * (BED.height + GAP.y) + BED.height / 2,
  };
}

function setDay(world, day) {
  world.state.day = day;
  world.state.unlockedRows = GRID.rows;
  world.refreshSeason();
}

function settleParticles(world, frames = 10) {
  for (let i = 0; i < frames; i += 1) stepParticles(world.state.particles, 1 / 40);
}

function setBasket(world, basket) {
  world.state.basket = { ...world.state.basket, ...basket };
  setQuality(world, basket);
}

function setupVillage(world, day) {
  world.state.hearts = { marigold: 3, rowan: 2, poppy: 4, bram: 1, hazel: 2, tansy: 3, juniper: 1 };
  world.state.quest = {
    id: `festival-${day}`,
    villager: 'poppy', villagerName: 'Poppy',
    title: 'A Pie for the Oven',
    steps: [
      { crop: 'pumpkin', need: 4, progress: 3 },
      { crop: 'corn', need: 2, progress: 1 },
    ],
    reward: 38, done: false, season: world.state.season.key, day,
  };
}

function setMarket(world, day, historyDays = 7) {
  let market = createMarket(day, world.state.event);
  const history = {};
  for (let d = Math.max(1, day - historyDays + 1); d <= day; d += 1) {
    const m = createMarket(d, world.state.event);
    for (const key of Object.keys(m.crops)) {
      if (!history[key]) history[key] = [];
      history[key].push(m.crops[key].mult);
    }
    if (d === day) market = m;
  }
  world.state.market = market;
  world.state.marketHistory = history;
  world.state.marketHot = market.hot;
}

export function stageShot(name, world, random) {
  const state = world.state;
  state.tutorial = null;
  state.seasonReport = null;
  state.celebration = null;
  state.win = null;
  state.banner = null;
  state.summary = null;
  state.festivalActive = false;
  state.confirmReset = false;

  if (name === 'title') {
    setDay(world, 3);
    state.unlockedRows = 2;
    state.clock = DAY_SECONDS * 0.19;
    state.time = 4.2;
    state.coins = 58;
    state.player.tool = 'water';
    state.player.seed = 'tomato';
    state.player.swing = 0.16;
    state.frost = false;
    return SCREEN_TITLE;
  }

  const sceneMap = {
    board: 'board', spring: 'board', cover: 'board',
    midgame: 'midgame', summer: 'midgame', harvest: 'midgame', 'summer-harvest': 'midgame',
    festival: 'festival', autumn: 'festival',
    summary: 'summary', 'autumn-winter': 'festival',
  };
  const scene = sceneMap[name] ?? null;
  const config = {
    board: {
      day: 3, layout: BOARD_BEDS, coins: 58, sold: 22,
      basket: { tomato: 2, carrot: 1, flower: 2, pumpkin: 0, corn: 0, berry: 1, sunflower: 0 },
      seeds: { tomato: 3, carrot: 4, pumpkin: 2, flower: 3, corn: 2, berry: 3, sunflower: 2 },
      order: { crop: 'flower', count: 2, reward: 12, delivered: false, villager: 'marigold', villagerName: 'Marigold', note: '' },
      seed: 'tomato', tool: 'water', clock: 0.22, tools: { water: 1, hoe: 1, harvest: 1 },
      combo: { count: 3, timer: 2.2, best: 3 }, planted: 21, watered: 16, harvested: 9, orders: 1,
    },
    midgame: {
      day: 12, layout: SUMMER_BEDS, coins: 388, sold: 286,
      basket: { tomato: 5, carrot: 2, flower: 1, pumpkin: 2, corn: 3, berry: 4, sunflower: 2 },
      seeds: { tomato: 3, carrot: 5, pumpkin: 4, flower: 4, corn: 2, berry: 3, sunflower: 3 },
      order: { crop: 'carrot', count: 3, reward: 21, delivered: false, villager: 'poppy', villagerName: 'Poppy', note: '' },
      seed: 'carrot', tool: 'harvest', clock: 0.54, tools: { water: 2, hoe: 2, harvest: 3 },
      combo: { count: 8, timer: 2.8, best: 9 }, planted: 58, watered: 92, harvested: 63, orders: 6,
    },
    festival: {
      day: 18, layout: AUTUMN_BEDS, coins: 356, sold: 274,
      basket: { tomato: 2, carrot: 3, flower: 1, pumpkin: 5, corn: 2, berry: 2, sunflower: 2 },
      seeds: { tomato: 2, carrot: 4, pumpkin: 5, flower: 3, corn: 3, berry: 3, sunflower: 3 },
      order: { crop: 'pumpkin', count: 2, reward: 31, delivered: false, villager: 'juniper', villagerName: 'Juniper', note: '' },
      seed: 'pumpkin', tool: 'water', clock: 0.78, tools: { water: 3, hoe: 2, harvest: 2 },
      combo: { count: 4, timer: 3.1, best: 8 }, planted: 62, watered: 111, harvested: 91, orders: 9,
      frost: true, festival: true,
    },
    summary: {
      day: 17, layout: AUTUMN_BEDS, coins: 402, sold: 318,
      basket: { tomato: 2, carrot: 3, flower: 1, pumpkin: 4, corn: 2, berry: 2, sunflower: 2 },
      seeds: { tomato: 2, carrot: 4, pumpkin: 4, flower: 3, corn: 3, berry: 3, sunflower: 3 },
      order: { crop: 'pumpkin', count: 2, reward: 29, delivered: false, villager: 'juniper', villagerName: 'Juniper', note: '' },
      seed: 'pumpkin', tool: 'water', clock: 0.3, tools: { water: 3, hoe: 2, harvest: 2 },
      combo: { count: 0, timer: 0, best: 9 }, planted: 64, watered: 118, harvested: 99, orders: 10,
      frost: false, festival: false, summary: true,
    },
  }[scene];

  if (!config) {
    setDay(world, 3);
    state.unlockedRows = 2;
    state.clock = DAY_SECONDS * 0.19;
    return SCREEN_TITLE;
  }

  setDay(world, config.day);
  state.time = 5 + config.day * 0.4;
  state.coins = config.coins;
  state.stats.sold = config.sold;
  state.stats.harvested = config.harvested;
  state.stats.watered = config.watered;
  state.stats.planted = config.planted;
  state.stats.orders = config.orders;
  state.stats.bestCombo = config.combo.best;
  state.won = config.sold >= MARKET_GOAL;
  state.stats.composted = 6;
  state.stats.gifts = 3;
  state.stats.goldHarvest = 5;
  state.stats.festivals = 2;
  state.stats.cropCounts = { tomato: 9, carrot: 7, pumpkin: 6, flower: 5, corn: 8, berry: 11, sunflower: 4 };
  state.goal = MARKET_GOAL;
  state.seeds = { ...config.seeds };
  state.tools = { ...config.tools };
  state.combo = { ...config.combo };
  state.compost = 3;
  state.order = { ...config.order };
  state.order.note = villagerByKey(config.order.villager).note;
  state.clock = DAY_SECONDS * config.clock;
  state.frost = !!config.frost;
  state.festivalActive = !!config.festival;
  state.achievements = {
    'first-seed': { day: 1 }, 'first-harvest': { day: 1 }, 'green-thumb': { day: 4 },
    'combo-artist': { day: 10 }, 'composter': { day: 3 }, 'first-order': { day: 2 },
    'three-hearts': { day: 11 }, 'gold-crop': { day: 9 }, 'festival-goer': { day: 4 },
  };
  setBasket(world, config.basket);
  setupVillage(world, config.day);
  setMarket(world, config.day);
  if (scene === 'festival') {
    state.event = SEASON_EVENTS.autumn;
  }
  plantLayout(world, config.layout);
  if (scene === 'board') {
    addWeeds(world, [[2, 3]]);
  } else {
    addWeeds(world, [[3, 5], [1, 0]]);
  }

  state.player.tool = config.tool;
  state.player.seed = config.seed;
  state.player.facing = 1;
  state.player.swing = 0.12;

  if (scene === 'board') {
    state.player.x = 60;
    state.player.y = 330;
    const target = bedCentre(0, 1);
    splash(state.particles, target.x - 14, target.y - 8, 24);
    sparkle(state.particles, bedCentre(0, 0).x, bedCentre(0, 0).y - 12, 10);
  } else if (scene === 'midgame') {
    state.player.x = 432;
    state.player.y = 328;
    state.player.swing = 0.16;
    const target = bedCentre(2, 2);
    harvestPop(state.particles, target.x, target.y - 14, 3);
    sparkle(state.particles, target.x, target.y - 18, 18);
    coinFly(state.particles, target.x, target.y, 7, HUD_COIN_TARGET.x, HUD_COIN_TARGET.y);
    heartPuff(state.particles, 700, 360, 4);
  } else if (scene === 'festival') {
    state.player.x = 380;
    state.player.y = 318;
    const target = bedCentre(1, 0);
    splash(state.particles, target.x - 14, target.y - 8, 20);
    confetti(state.particles, 640, 230, 34);
    heartPuff(state.particles, 800, 360, 5);
    sparkle(state.particles, bedCentre(2, 1).x, bedCentre(2, 1).y - 14, 14);
  } else {
    state.player.x = 470;
    state.player.y = 340;
    state.summary = {
      day: 17,
      season: seasonForDay(17).season,
      nextSeason: seasonForDay(18).season,
      crops: 6,
      grew: [
        { key: 'pumpkin', stage: 4 }, { key: 'corn', stage: 3 }, { key: 'carrot', stage: 4 },
        { key: 'sunflower', stage: 3 }, { key: 'berry', stage: 4 },
      ],
      earned: 84,
      harvested: 11,
      orders: 2,
      planted: 6,
      watered: 14,
      composted: 3,
      gifts: 2,
      coins: 402,
      festival: false,
      marketHot: 'pumpkin',
      dayEarned: 84,
      time: 0,
      achievements: [
        { key: 'gold-crop', title: 'Golden Harvest', icon: '★' },
        { key: 'three-hearts', title: 'Kindred Spirit', icon: '♡' },
      ],
    };
  }
  settleParticles(world, scene === 'summary' ? 4 : 8);
  return SCREEN_PLAY;
}
