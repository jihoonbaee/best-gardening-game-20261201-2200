// The screenshot scenes behind ?shot=spring|summer|autumn|winter. Each one arranges the world in a
// believable peak-game state — every bed planted, crops at all five stages, a full HUD, a watering
// can in hand — using the same rules and the same drawing the live game uses, so the shots are real
// frames of the game itself. The garden is planted on purpose, the beds watered, and every scene is
// deterministic. The four scenes walk the year from spring to winter so the calendar is alive too.
import { GRID, GARDEN, BED, GAP, MARKET_GOAL } from './config.js';
import { stepParticles, splash, sparkle, puff } from './particles.js';
import { SCREEN_TITLE, SCREEN_PLAY } from './render.js';

// [crop, stage, wet] in six columns. Stage 0 seed, 1 sprout, 2 growing, 3 mature, 4 harvestable.
const SPRING_BEDS = [
  [['pumpkin', 4, 2], ['tomato', 4, 2], ['flower', 3, 2], ['carrot', 3, 2], ['flower', 4, 2], ['tomato', 0, 0]],
  [['carrot', 1, 0], ['pumpkin', 2, 2], ['tomato', 4, 2], ['pumpkin', 3, 2], ['carrot', 2, 2], ['flower', 1, 2]],
  [['tomato', 3, 0], ['carrot', 1, 2], ['flower', 2, 2], ['carrot', 4, 2], ['carrot', 3, 0], ['tomato', 2, 2]],
  [['flower', 2, 2], ['tomato', 1, 2], ['pumpkin', 1, 2], ['carrot', 2, 0], ['flower', 4, 2], ['pumpkin', 3, 2]],
];

const SUMMER_BEDS = [
  [['tomato', 4, 2], ['carrot', 4, 2], ['pumpkin', 3, 2], ['flower', 2, 2], ['tomato', 3, 2], ['pumpkin', 4, 2]],
  [['flower', 1, 0], ['tomato', 2, 2], ['carrot', 3, 2], ['pumpkin', 1, 2], ['tomato', 4, 2], ['carrot', 2, 2]],
  [['pumpkin', 2, 2], ['flower', 4, 2], ['tomato', 0, 0], ['carrot', 1, 2], ['pumpkin', 4, 2], ['flower', 3, 0]],
  [['carrot', 3, 2], ['tomato', 2, 2], ['pumpkin', 1, 2], ['flower', 4, 2], ['carrot', 4, 2], ['tomato', 1, 2]],
];

const AUTUMN_BEDS = [
  [['pumpkin', 4, 2], ['pumpkin', 3, 2], ['carrot', 4, 2], ['pumpkin', 2, 2], ['carrot', 3, 2], ['pumpkin', 4, 2]],
  [['carrot', 1, 0], ['pumpkin', 4, 2], ['flower', 2, 2], ['pumpkin', 1, 2], ['pumpkin', 4, 2], ['carrot', 2, 2]],
  [['pumpkin', 4, 0], ['carrot', 4, 2], ['pumpkin', 3, 0], ['pumpkin', 4, 2], ['carrot', 4, 2], ['pumpkin', 4, 2]],
  [['carrot', 2, 2], ['pumpkin', 3, 2], ['flower', 4, 2], ['pumpkin', 2, 2], ['tomato', 0, 0], ['pumpkin', 4, 2]],
];

const WINTER_BEDS = [
  [['carrot', 4, 2], ['flower', 3, 2], ['pumpkin', 4, 2], ['carrot', 3, 2], ['tomato', 4, 2], ['flower', 2, 2]],
  [['pumpkin', 2, 0], ['carrot', 1, 2], ['flower', 4, 2], ['tomato', 2, 2], ['carrot', 2, 2], ['pumpkin', 3, 2]],
  [['flower', 1, 2], ['tomato', 0, 0], ['carrot', 3, 2], ['pumpkin', 1, 2], ['flower', 3, 0], ['carrot', 4, 2]],
  [['pumpkin', 4, 2], ['flower', 2, 2], ['carrot', 1, 2], ['tomato', 3, 2], ['flower', 4, 2], ['pumpkin', 2, 2]],
];

/** A stage number mapped to a progress value in the middle of that stage, for the drawings. */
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
  for (const [row, col] of spots) {
    world.state.beds[row][col].weed = true;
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

/** Move the splash particles a few frames so the shot shows a real spray, not a single dot. */
function settleParticles(world, frames = 9) {
  for (let i = 0; i < frames; i += 1) stepParticles(world.state.particles, 1 / 40);
}

/**
 * Prepare `world` for the named scene (anything else is the title) and return the screen to draw.
 * After this, main.js paints twice and signals the browser that the frame is ready.
 */
export function stageShot(name, world, random) {
  const state = world.state;
  if (name === 'title') {
    setDay(world, 1);
    state.unlockedRows = 2;
    return SCREEN_TITLE;
  }

  const scene = name === 'cover' ? 'spring' : name === 'harvest' ? 'summer' : name;
  const config = {
    spring: { day: 3, layout: SPRING_BEDS, coins: 246, sold: 238, basket: { tomato: 3, carrot: 2, flower: 2, pumpkin: 0 }, seeds: { tomato: 5, carrot: 4, pumpkin: 3, flower: 6 }, order: { crop: 'tomato', count: 2, reward: 12, delivered: false }, seed: 'tomato' },
    summer: { day: 10, layout: SUMMER_BEDS, coins: 264, sold: 256, basket: { tomato: 4, carrot: 2, flower: 1, pumpkin: 0 }, seeds: { tomato: 3, carrot: 5, pumpkin: 4, flower: 4 }, order: { crop: 'carrot', count: 2, reward: 13, delivered: false }, seed: 'carrot' },
    autumn: { day: 18, layout: AUTUMN_BEDS, coins: 208, sold: 196, basket: { tomato: 1, carrot: 3, flower: 0, pumpkin: 4 }, seeds: { tomato: 2, carrot: 4, pumpkin: 5, flower: 3 }, order: { crop: 'pumpkin', count: 2, reward: 28, delivered: false }, seed: 'pumpkin' },
    winter: { day: 25, layout: WINTER_BEDS, coins: 280, sold: 272, basket: { tomato: 2, carrot: 4, flower: 3, pumpkin: 1 }, seeds: { tomato: 4, carrot: 3, pumpkin: 2, flower: 5 }, order: { crop: 'flower', count: 3, reward: 15, delivered: false }, seed: 'flower' },
  }[scene] ?? null;

  if (!config) {
    setDay(world, 1);
    state.unlockedRows = 2;
    return SCREEN_TITLE;
  }

  setDay(world, config.day);
  state.coins = config.coins;
  state.stats.sold = config.sold;
  state.stats.harvested = 18 + (config.sold % 7);
  state.stats.watered = 46;
  state.stats.planted = 40;
  state.stats.orders = 3;
  state.goal = MARKET_GOAL;
  state.basket = { ...config.basket };
  state.seeds = { ...config.seeds };
  state.order = { ...config.order };
  plantLayout(world, config.layout);
  addWeeds(world, [[3, 5]]);

  // The watering pose: can tilted, droplets on the air toward the bed beside the gardener.
  state.player.tool = 'water';
  state.player.seed = config.seed;
  state.player.x = 38;
  state.player.y = 294;
  state.player.facing = 1;
  state.player.swing = 0.11;

  const target = bedCentre(1, 0);
  splash(state.particles, target.x - 16, target.y - 6, 26);
  splash(state.particles, target.x - 16, target.y - 16, 12);
  // Golden glints mark a couple of crops that are ready to pick.
  sparkle(state.particles, bedCentre(0, 1).x, bedCentre(0, 1).y - 10, 10);
  sparkle(state.particles, bedCentre(2, 3).x, bedCentre(2, 3).y - 8, 8);
  if (scene === 'autumn' || scene === 'winter') {
    for (let i = 0; i < 10; i += 1) puff(state.particles, 120 + random() * 1000, 60 + random() * 260, state.season.blossom);
  }
  settleParticles(world, 9);
  return SCREEN_PLAY;
}
