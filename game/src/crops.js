// The four crops of Sunfurrow, their economy and their growth. Each crop pays off on its own
// schedule: flowers are quick and cheap, pumpkins are slow and dear, and every crop grows faster
// and sells for more in the season it loves. Stages run seed -> sprout -> growing -> mature ->
// harvestable as progress climbs from 0 to 1.
import { START_SEEDS } from './config.js';

export const CROP_KEYS = ['tomato', 'carrot', 'pumpkin', 'flower'];

/** How many watered days a crop needs to go from seed to harvestable. */
export const CROPS = {
  tomato: {
    key: 'tomato',
    name: 'Tomato',
    seedCost: 2,
    sell: 3,
    growDays: 4,
    favored: ['summer'],
    colour: '#e14b3a',
    leaf: '#4f8f4a',
  },
  carrot: {
    key: 'carrot',
    name: 'Carrot',
    seedCost: 3,
    sell: 4,
    growDays: 4,
    favored: ['spring', 'autumn'],
    colour: '#e58a2f',
    leaf: '#5d9c4c',
  },
  pumpkin: {
    key: 'pumpkin',
    name: 'Pumpkin',
    seedCost: 6,
    sell: 9,
    growDays: 6,
    favored: ['autumn'],
    colour: '#e08a2e',
    leaf: '#4f8f4a',
  },
  flower: {
    key: 'flower',
    name: 'Flower',
    seedCost: 1,
    sell: 2,
    growDays: 4,
    favored: ['spring'],
    colour: '#e77aa4',
    leaf: '#6fae5a',
  },
};

/** The growth multiplier a crop gets in a season: loved 1.5x, tolerated 1x, disliked 0.8x. */
export function seasonGrowth(crop, season) {
  if (crop.favored.includes(season.key)) return 1.5;
  if (crop.disliked && crop.disliked.includes(season.key)) return 0.8;
  return 1;
}

/** The coin multiplier when produce is sold in a season the crop loves. */
export function seasonPrice(crop, season) {
  return crop.favored.includes(season.key) ? 1.5 : 1;
}

/** The five growth stages a crop passes through, shown on the HUD and used by the drawings. */
export const STAGES = ['seed', 'sprout', 'growing', 'mature', 'harvestable'];

export function freshSeedBag() {
  return { ...START_SEEDS };
}
