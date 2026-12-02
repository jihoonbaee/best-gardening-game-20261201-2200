import { CROPS, CROP_KEYS } from './crops.js';
import { seasonLoves } from './seasons.js';
import { eventOrderReward } from './events.js';

export const VILLAGERS = [
  {
    key: 'marigold', name: 'Marigold', role: 'Elder', favorite: 'flower',
    skin: '#f0c49a', hair: '#d9d3c7', shirt: '#7f9c62', hat: '#c9a05f', accent: '#e7b84e',
    note: '"The village oven is cold without a little colour."',
    gift: '"A flower for the windowsill. You remembered."',
  },
  {
    key: 'rowan', name: 'Rowan', role: 'Farmer', favorite: 'carrot',
    skin: '#d9a779', hair: '#6b472e', shirt: '#c46f45', hat: '#5f7d4e', accent: '#f0c05a',
    note: '"Something sturdy for the midday stew, please."',
    gift: '"Straight, sweet carrots. That is a good morning."',
  },
  {
    key: 'poppy', name: 'Poppy', role: 'Baker', favorite: 'pumpkin',
    skin: '#f2c7a0', hair: '#bf5d3a', shirt: '#e7d6a4', hat: '#fff3d6', accent: '#e8895c',
    note: '"I have pies cooling and room for one more filling."',
    gift: '"Pumpkin pie tonight. You must come by."',
  },
  {
    key: 'bram', name: 'Bram', role: 'Beekeeper', favorite: 'berry',
    skin: '#c98b62', hair: '#3f2d25', shirt: '#d4af4f', hat: '#e6d59c', accent: '#f2c94c',
    note: '"The hives are humming. They want something sweet."',
    gift: '"The bees approve. That is high praise."',
  },
  {
    key: 'hazel', name: 'Hazel', role: 'Herbalist', favorite: 'sunflower',
    skin: '#e8b98d', hair: '#8a5a33', shirt: '#6d8db5', hat: '#4f648c', accent: '#9ab8de',
    note: '"A tonic needs a bright, fresh harvest."',
    gift: '"Sunflowers dry into the finest winter tea."',
  },
  {
    key: 'tansy', name: 'Tansy', role: 'Trader', favorite: 'tomato',
    skin: '#f4d1ae', hair: '#2f2a28', shirt: '#b55d76', hat: '#7d4258', accent: '#e79ab2',
    note: '"I can move anything at market. Bring me the best."',
    gift: '"A ripe tomato is worth more than a coin at noon."',
  },
  {
    key: 'juniper', name: 'Juniper', role: 'Lamplighter', favorite: 'corn',
    skin: '#b97a52', hair: '#e0d6bd', shirt: '#5f6f8f', hat: '#3f4c64', accent: '#a5b8df',
    note: '"The lanterns burn late. A warm supper would help."',
    gift: '"Roasted corn and a lit lamp. The night is kind."',
  },
];

export const VILLAGERS_BY_KEY = Object.fromEntries(VILLAGERS.map((v) => [v.key, v]));

export function villagerByKey(key) {
  return VILLAGERS_BY_KEY[key] ?? VILLAGERS[0];
}

export function villagerFavorite(key) {
  return villagerByKey(key).favorite;
}

export function heartLevel(state, key) {
  return Math.max(0, Math.min(5, state.hearts?.[key] ?? 0));
}

export function heartBonus(state, key) {
  return 1 + heartLevel(state, key) * 0.05;
}

export function pickVillager(random, day) {
  const offset = Math.floor((day ?? 1) * 3);
  return VILLAGERS[(offset + Math.floor(random() * VILLAGERS.length)) % VILLAGERS.length];
}

export function makeVillagerOrder(random, season, day, event) {
  const villager = pickVillager(random, day);
  const cropKey = CROP_KEYS[Math.floor(random() * CROP_KEYS.length)];
  const crop = CROPS[cropKey];
  const count = 2 + Math.floor(random() * (day > 12 ? 3 : 2));
  const loved = seasonLoves(crop, season) ? 1.5 : 1;
  const base = Math.max(1, Math.round(count * crop.sell * 1.6 * loved));
  return {
    crop: cropKey,
    count,
    reward: eventOrderReward(event, base),
    delivered: false,
    villager: villager.key,
    villagerName: villager.name,
    note: villager.note,
    season: season.key,
    day,
  };
}
