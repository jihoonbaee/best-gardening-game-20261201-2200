import { START_SEEDS } from './config.js';

export const CROP_KEYS = ['tomato', 'carrot', 'pumpkin', 'flower', 'corn', 'berry', 'sunflower'];

export const CROPS = {
  tomato: {
    key: 'tomato', name: 'Tomato', short: 'Tom', habit: 'bush',
    seedCost: 2, sell: 3, growDays: 4,
    favored: ['summer'], colour: '#e14b3a', leaf: '#4f8f4a', accent: '#ff8b6a',
    blurb: 'Bright, quick, and happiest in summer.',
  },
  carrot: {
    key: 'carrot', name: 'Carrot', short: 'Car', habit: 'root',
    seedCost: 3, sell: 4, growDays: 4,
    favored: ['spring', 'autumn'], colour: '#e58a2f', leaf: '#5d9c4c', accent: '#ffb25e',
    blurb: 'A cool-weather root that keeps through frost.',
  },
  pumpkin: {
    key: 'pumpkin', name: 'Pumpkin', short: 'Pum', habit: 'vine',
    seedCost: 6, sell: 9, growDays: 6,
    favored: ['autumn'], colour: '#e08a2e', leaf: '#4f8f4a', accent: '#f6b45c',
    blurb: 'Slow, heavy, and worth the wait in autumn.',
  },
  flower: {
    key: 'flower', name: 'Flower', short: 'Flw', habit: 'flower',
    seedCost: 1, sell: 2, growDays: 3,
    favored: ['spring'], colour: '#e77aa4', leaf: '#6fae5a', accent: '#ffd0e1',
    blurb: 'Cheap colour for the bees and the blossom fair.',
  },
  corn: {
    key: 'corn', name: 'Corn', short: 'Cor', habit: 'stalk',
    seedCost: 3, sell: 4, growDays: 5,
    favored: ['summer'], colour: '#f2c94c', leaf: '#4f8f4a', accent: '#ffe08a',
    blurb: 'Tall summer stalks with golden cobs.',
  },
  berry: {
    key: 'berry', name: 'Berry', short: 'Bry', habit: 'bush',
    seedCost: 3, sell: 4, growDays: 3,
    favored: ['spring', 'summer'], colour: '#5b6fd6', leaf: '#4f8f4a', accent: '#9aa7ff',
    blurb: 'A fast little bush that fruits again and again.',
  },
  sunflower: {
    key: 'sunflower', name: 'Sunflower', short: 'Sun', habit: 'stalk',
    seedCost: 4, sell: 6, growDays: 5,
    favored: ['summer', 'autumn'], colour: '#f6c945', leaf: '#5d9c4c', accent: '#ffe7a1',
    blurb: 'A tall golden face that follows the light.',
  },
};

export function seasonGrowth(crop, season) {
  if (crop.favored.includes(season.key)) return 1.5;
  if (crop.disliked && crop.disliked.includes(season.key)) return 0.8;
  return 1;
}

export function seasonPrice(crop, season) {
  return crop.favored.includes(season.key) ? 1.5 : 1;
}

export const STAGES = ['seed', 'sprout', 'growing', 'mature', 'harvestable'];

export function freshSeedBag() {
  return { ...START_SEEDS };
}
