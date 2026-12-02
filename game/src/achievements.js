// Small long-term goals that record the garden's story. The world unlocks them after each
// action and queues a short visual toast; the journal's Awards tab shows the full set.

import { CROP_KEYS } from './crops.js';

export const ACHIEVEMENTS = [
  {
    key: 'first-seed', title: 'First Seed', icon: '✿',
    desc: 'Plant your first crop.',
    check: (s) => s.stats.planted >= 1,
  },
  {
    key: 'first-harvest', title: 'First Harvest', icon: '✂',
    desc: 'Pick a ripe crop.',
    check: (s) => s.stats.harvested >= 1,
  },
  {
    key: 'green-thumb', title: 'Green Thumb', icon: '❧',
    desc: 'Harvest 10 crops.',
    check: (s) => s.stats.harvested >= 10,
  },
  {
    key: 'combo-artist', title: 'Combo Artist', icon: '✦',
    desc: 'Build a combo of 6 picks.',
    check: (s) => s.stats.bestCombo >= 6,
  },
  {
    key: 'composter', title: 'Good Soil', icon: '▩',
    desc: 'Fertilise a bed with compost.',
    check: (s) => s.stats.composted >= 1,
  },
  {
    key: 'first-order', title: 'Village Friend', icon: '♥',
    desc: 'Fill a villager order.',
    check: (s) => s.stats.orders >= 1,
  },
  {
    key: 'three-hearts', title: 'Kindred Spirit', icon: '♡',
    desc: 'Reach three hearts with a villager.',
    check: (s) => Object.values(s.hearts || {}).some((n) => n >= 3),
  },
  {
    key: 'gold-crop', title: 'Golden Harvest', icon: '★',
    desc: 'Harvest a gold-quality crop.',
    check: (s) => (s.stats.goldHarvest || 0) >= 1,
  },
  {
    key: 'basket-case', title: 'Full Basket', icon: '▤',
    desc: 'Harvest all seven crops at least once.',
    check: (s) => CROP_KEYS.every((key) => (s.stats.cropCounts?.[key] ?? 0) > 0),
  },
  {
    key: 'festival-goer', title: 'Festival Goer', icon: '☀',
    desc: 'Wake on a festival day.',
    check: (s) => (s.stats.festivals || 0) >= 1,
  },
  {
    key: 'market-goal', title: 'Garden of the Year', icon: '♛',
    desc: 'Earn 300¢ at market.',
    check: (s) => s.won || s.stats.sold >= 300,
  },
  {
    key: 'year-turn', title: 'A Full Year', icon: '☾',
    desc: 'Reach day 29 in the garden.',
    check: (s) => s.day >= 29,
  },
];

export const ACHIEVEMENTS_BY_KEY = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.key, a]));

export function achievementByKey(key) {
  return ACHIEVEMENTS_BY_KEY[key] ?? ACHIEVEMENTS[0];
}

export function achievementCount(state) {
  return Object.keys(state.achievements || {}).length;
}

/** Unlock any newly-met achievements and queue a toast. Returns the new definitions. */
export function evaluateAchievements(state, day = state.day, at = state.time ?? 0) {
  if (!state.achievements) state.achievements = {};
  const unlocked = [];
  for (const achievement of ACHIEVEMENTS) {
    if (state.achievements[achievement.key]) continue;
    if (!achievement.check(state)) continue;
    state.achievements[achievement.key] = { day, at };
    if (!state.toasts) state.toasts = [];
    state.toasts.push({
      key: achievement.key,
      title: achievement.title,
      desc: achievement.desc,
      icon: achievement.icon,
      time: 4.2,
      duration: 4.2,
    });
    unlocked.push(achievement);
  }
  return unlocked;
}

export function stepToasts(state, dt) {
  if (!state.toasts || !state.toasts.length) return;
  for (const toast of state.toasts) toast.time -= dt;
  state.toasts = state.toasts.filter((toast) => toast.time > 0);
}
