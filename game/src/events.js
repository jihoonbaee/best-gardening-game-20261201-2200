export const SEASON_EVENTS = {
  spring: {
    key: 'spring', name: 'Blossom Fair', glyph: '✿', accent: '#d96a9a',
    tagline: 'Flowers fetch one extra coin, all season.',
    perk: 'flowerBonus', amount: 1,
  },
  summer: {
    key: 'summer', name: 'Sunfair', glyph: '☀', accent: '#e0a52e',
    tagline: 'Villager orders pay 25% more.',
    perk: 'orderMultiplier', amount: 0.25,
  },
  autumn: {
    key: 'autumn', name: 'Harvest Moon', glyph: '☾', accent: '#c2702e',
    tagline: 'Pumpkins fetch two extra coins, all season.',
    perk: 'pumpkinBonus', amount: 2,
  },
  winter: {
    key: 'winter', name: 'Lantern Night', glyph: '✦', accent: '#6f86b5',
    tagline: 'Every villager order pays three extra coins.',
    perk: 'orderBonus', amount: 3,
  },
};

export function eventForSeason(season) {
  return SEASON_EVENTS[season.key] ?? SEASON_EVENTS.spring;
}

export function eventPriceBonus(event, cropKey) {
  if (!event) return 0;
  if (event.perk === 'flowerBonus' && cropKey === 'flower') return event.amount;
  if (event.perk === 'pumpkinBonus' && cropKey === 'pumpkin') return event.amount;
  return 0;
}

export function eventOrderReward(event, reward) {
  if (!event) return reward;
  if (event.perk === 'orderMultiplier') return Math.round(reward * (1 + event.amount));
  if (event.perk === 'orderBonus') return reward + event.amount;
  return reward;
}
