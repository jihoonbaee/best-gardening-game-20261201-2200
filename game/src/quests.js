// Longer village errands that span several days. Each quest asks for two crops from one
// villager; deliveries count toward the active step, and finishing it pays coins, a heart
// and a place in the journal. Quests are small story beats, not another shop.

import { CROPS, CROP_KEYS } from './crops.js';
import { seasonLoves } from './seasons.js';
import { VILLAGERS, villagerByKey } from './villagers.js';

const TITLES = [
  'A Pie for the Oven', 'The Lantern Supper', 'A Posy for the Door',
  'Jam for the Market Stall', 'The Harvest Table', 'Tea by the Hive',
  'A Warm Welcome',
];

export function makeQuest(random, season, day) {
  const villager = VILLAGERS[Math.floor(random() * VILLAGERS.length)];
  const loved = CROP_KEYS.filter((key) => seasonLoves(CROPS[key], season));
  const pool = loved.length >= 2 ? loved : CROP_KEYS;
  const first = pool[Math.floor(random() * pool.length)];
  let second = pool[Math.floor(random() * pool.length)];
  if (second === first) second = CROP_KEYS[(CROP_KEYS.indexOf(first) + 3) % CROP_KEYS.length];
  const needA = 2 + Math.floor(random() * 3);
  const needB = 2 + Math.floor(random() * 2);
  const reward = Math.round(CROPS[first].sell * needA + CROPS[second].sell * needB) + 12 + Math.floor(day / 4) * 2;
  return {
    id: `${villager.key}-${day}-${first}-${second}`,
    villager: villager.key,
    villagerName: villager.name,
    title: TITLES[Math.floor(random() * TITLES.length)],
    steps: [
      { crop: first, need: needA, progress: 0 },
      { crop: second, need: needB, progress: 0 },
    ],
    reward,
    done: false,
    season: season.key,
    day,
  };
}

export function questStep(quest) {
  if (!quest) return null;
  return quest.steps.find((step) => step.progress < step.need) ?? null;
}

/** Record produce delivered to the active quest. Returns completed steps and the quest. */
export function advanceQuest(quest, crop, count = 1) {
  if (!quest || quest.done) return { progressed: 0, complete: false, reward: 0 };
  let progressed = 0;
  let complete = false;
  let left = count;
  for (const step of quest.steps) {
    if (left <= 0) break;
    if (step.progress >= step.need) continue;
    if (step.crop !== crop) break;
    const add = Math.min(left, step.need - step.progress);
    step.progress += add;
    progressed += add;
    left -= add;
  }
  if (quest.steps.every((step) => step.progress >= step.need)) {
    quest.done = true;
    complete = true;
  }
  return { progressed, complete, reward: complete ? quest.reward : 0 };
}

export function questProgress(quest) {
  if (!quest) return { done: 0, total: 0 };
  return {
    done: quest.steps.reduce((sum, step) => sum + Math.min(step.progress, step.need), 0),
    total: quest.steps.reduce((sum, step) => sum + step.need, 0),
  };
}

export function questGiver(quest) {
  return villagerByKey(quest?.villager);
}
