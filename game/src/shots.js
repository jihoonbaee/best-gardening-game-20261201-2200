import { GRID, GARDEN, BED, GAP, MARKET_GOAL, DAY_SECONDS } from './config.js';
import { stepParticles, splash, sparkle, puff, harvestPop, coinFly, confetti } from './particles.js';
import { SCREEN_TITLE, SCREEN_PLAY } from './render.js';
import { HUD_COIN_TARGET } from './config.js';
import { villagerByKey } from './villagers.js';

const SPRING_BEDS = [
  [['pumpkin', 4, 2], ['tomato', 4, 2], ['flower', 3, 2], ['carrot', 3, 2], ['corn', 4, 2], ['sunflower', 3, 2]],
  [['carrot', 1, 0], ['berry', 2, 2], ['tomato', 4, 2], ['pumpkin', 2, 2], ['flower', 1, 2], ['corn', 2, 2]],
  [['tomato', 3, 0], ['berry', 4, 2], ['flower', 2, 2], ['carrot', 4, 2], ['sunflower', 4, 0], ['berry', 1, 2]],
  [['corn', 3, 2], ['sunflower', 1, 2], ['berry', 3, 2], ['carrot', 2, 0], ['flower', 4, 2], ['pumpkin', 3, 2]],
];

const SUMMER_BEDS = [
  [['tomato', 4, 2], ['corn', 4, 2], ['sunflower', 4, 2], ['pumpkin', 3, 2], ['berry', 4, 2], ['carrot', 4, 2]],
  [['flower', 2, 0], ['tomato', 4, 2], ['corn', 3, 2], ['berry', 4, 2], ['sunflower', 4, 2], ['carrot', 3, 2]],
  [['pumpkin', 4, 2], ['tomato', 4, 2], ['berry', 3, 2], ['corn', 4, 2], ['carrot', 2, 2], ['flower', 3, 0]],
  [['sunflower', 4, 2], ['tomato', 4, 2], ['corn', 4, 2], ['berry', 4, 2], ['pumpkin', 4, 2], ['carrot', 4, 2]],
];

const AUTUMN_WINTER_BEDS = [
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
      if (!cell) continue;
      const bed = world.state.beds[row][col];
      bed.tilled = true;
      const [key, stage, wet] = cell;
      bed.crop = { key, progress: progressForStage(stage) };
      bed.wet = wet;
    }
  }
}

function addWeeds(world, spots) {
  for (const [row, col] of spots) world.state.beds[row][col].weed = true;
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

function stageOrder(villager, crop, count, reward) {
  return {
    crop, count, reward, delivered: false, villager,
    villagerName: villager, note: '', season: 'spring', day: 1,
  };
}

export function stageShot(name, world, random) {
  const state = world.state;
  state.tutorial = null;
  state.seasonReport = null;
  state.celebration = null;
  state.win = null;
  state.banner = null;
  state.summary = null;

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
    cover: 'spring',
    spring: 'spring',
    harvest: 'summer-harvest',
    'summer-harvest': 'summer-harvest',
    summer: 'summer-harvest',
    autumn: 'autumn-winter',
    winter: 'autumn-winter',
    'autumn-winter': 'autumn-winter',
  };
  const scene = sceneMap[name] ?? null;
  const config = {
    spring: {
      day: 3, layout: SPRING_BEDS, coins: 246, sold: 238,
      basket: { tomato: 3, carrot: 2, flower: 2, pumpkin: 0, corn: 1, berry: 2, sunflower: 1 },
      seeds: { tomato: 5, carrot: 4, pumpkin: 3, flower: 6, corn: 3, berry: 3, sunflower: 2 },
      order: { crop: 'tomato', count: 2, reward: 12, delivered: false, villager: 'marigold', villagerName: 'Marigold', note: '' },
      seed: 'tomato', tool: 'water', clock: 0.22, tools: { water: 2, hoe: 2, harvest: 2 },
      combo: { count: 4, timer: 3.4, best: 5 }, planted: 41, watered: 58, harvested: 24, orders: 3,
    },
    'summer-harvest': {
      day: 10, layout: SUMMER_BEDS, coins: 264, sold: 256,
      basket: { tomato: 5, carrot: 2, flower: 1, pumpkin: 2, corn: 3, berry: 4, sunflower: 2 },
      seeds: { tomato: 3, carrot: 5, pumpkin: 4, flower: 4, corn: 2, berry: 3, sunflower: 3 },
      order: { crop: 'carrot', count: 3, reward: 19, delivered: false, villager: 'poppy', villagerName: 'Poppy', note: '' },
      seed: 'carrot', tool: 'harvest', clock: 0.54, tools: { water: 2, hoe: 2, harvest: 3 },
      combo: { count: 8, timer: 2.8, best: 9 }, planted: 58, watered: 92, harvested: 63, orders: 6,
    },
    'autumn-winter': {
      day: 21, layout: AUTUMN_WINTER_BEDS, coins: 208, sold: 196,
      basket: { tomato: 2, carrot: 3, flower: 1, pumpkin: 4, corn: 2, berry: 2, sunflower: 2 },
      seeds: { tomato: 2, carrot: 4, pumpkin: 5, flower: 3, corn: 3, berry: 3, sunflower: 3 },
      order: { crop: 'pumpkin', count: 2, reward: 28, delivered: false, villager: 'juniper', villagerName: 'Juniper', note: '' },
      seed: 'pumpkin', tool: 'water', clock: 0.8, tools: { water: 3, hoe: 2, harvest: 2 },
      combo: { count: 4, timer: 3.1, best: 8 }, planted: 62, watered: 111, harvested: 91, orders: 9,
      frost: true,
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
  state.goal = MARKET_GOAL;
  state.basket = { ...config.basket };
  state.seeds = { ...config.seeds };
  state.tools = { ...config.tools };
  state.combo = { ...config.combo };
  state.order = { ...config.order };
  state.order.note = villagerByKey(config.order.villager).note;
  state.clock = DAY_SECONDS * config.clock;
  state.frost = !!config.frost;
  if (scene === 'autumn-winter') {
    state.event = {
      key: 'autumn', name: 'First Frost Fair', glyph: '❄', accent: '#8fa4b8',
      tagline: 'Leaves and snow share the sky.', perk: 'pumpkinBonus', amount: 2,
    };
  }
  plantLayout(world, config.layout);
  addWeeds(world, [[3, 5], [1, 0]]);

  state.player.tool = config.tool;
  state.player.seed = config.seed;
  state.player.facing = 1;
  state.player.swing = 0.12;

  if (scene === 'spring') {
    state.player.x = 40;
    state.player.y = 286;
    const target = bedCentre(1, 0);
    splash(state.particles, target.x - 18, target.y - 10, 28);
    splash(state.particles, target.x - 12, target.y - 22, 14);
    sparkle(state.particles, bedCentre(0, 1).x, bedCentre(0, 1).y - 12, 12);
    sparkle(state.particles, bedCentre(2, 3).x, bedCentre(2, 3).y - 10, 9);
    sparkle(state.particles, bedCentre(0, 4).x, bedCentre(0, 4).y - 12, 8);
    for (let i = 0; i < 12; i += 1) puff(state.particles, 100 + random() * 850, 80 + random() * 260, state.season.blossom);
  } else if (scene === 'summer-harvest') {
    state.player.x = 432;
    state.player.y = 328;
    state.player.swing = 0.16;
    const target = bedCentre(2, 2);
    harvestPop(state.particles, target.x, target.y - 14, 2);
    sparkle(state.particles, target.x, target.y - 18, 16);
    coinFly(state.particles, target.x, target.y, 7, HUD_COIN_TARGET.x, HUD_COIN_TARGET.y);
    for (let i = 0; i < 10; i += 1) puff(state.particles, target.x - 30 + random() * 60, target.y - 20 + random() * 26, state.season.blossom);
    state.lastHarvest = { key: 'tomato', amount: 2, combo: 7, multiplier: 1.5, at: state.time };
  } else {
    state.player.x = 40;
    state.player.y = 282;
    const target = bedCentre(1, 0);
    splash(state.particles, target.x - 14, target.y - 8, 22);
    sparkle(state.particles, bedCentre(2, 1).x, bedCentre(2, 1).y - 14, 12);
    for (let i = 0; i < 16; i += 1) puff(state.particles, 60 + random() * 960, 70 + random() * 250, state.season.blossom);
  }
  settleParticles(world, scene === 'summer-harvest' ? 8 : 11);
  return SCREEN_PLAY;
}
