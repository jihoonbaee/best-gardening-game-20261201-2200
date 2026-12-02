// Crop quality tiers. Every harvest rolls for a common, silver or gold crop based on the
// bed's soil fertility, the crop's favourite season, the harvest combo and the snips level.
// Quality changes what the market pays and gives the player a reason to compost and combo.

export const QUALITIES = [
  {
    key: 'common', name: 'Common', short: 'C', mult: 1,
    colour: '#c9b89a', glow: 'rgba(201,184,154,0.55)',
    blurb: 'A sound, everyday crop.',
  },
  {
    key: 'silver', name: 'Silver', short: 'S', mult: 1.65,
    colour: '#cfdcec', glow: 'rgba(207,220,236,0.7)',
    blurb: 'Plump and clean; the baker pays more.',
  },
  {
    key: 'gold', name: 'Gold', short: 'G', mult: 2.5,
    colour: '#f2c94c', glow: 'rgba(242,201,76,0.8)',
    blurb: 'A prize crop the whole village talks about.',
  },
];

export const QUALITY_KEYS = QUALITIES.map((q) => q.key);

export function qualityByIndex(index) {
  return QUALITIES[Math.max(0, Math.min(QUALITIES.length - 1, index | 0))];
}

export function qualityByName(key) {
  return QUALITIES.find((q) => q.key === key) ?? QUALITIES[0];
}

const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

/** The chance of at least silver, and of gold, for one harvest. */
export function qualityChances({ fertility = 0, loved = false, combo = 1, snips = 1 } = {}) {
  const care = clamp(fertility, 0, 3) * 0.075 + (loved ? 0.08 : 0) + (snips - 1) * 0.035 + clamp(combo - 1, 0, 12) * 0.012;
  const gold = clamp(0.02 + care * 0.55, 0.02, 0.52);
  const silver = clamp(0.18 + care * 0.72, 0.18, 0.62);
  return { gold, silver: clamp(1 - gold - (1 - silver) * (1 - gold), 0, 0.92) };
}

/** Roll one harvest's quality index: 0 common, 1 silver, 2 gold. */
export function rollQuality(random, context) {
  const chances = qualityChances(context);
  const value = random();
  if (value < chances.gold) return 2;
  if (value < chances.gold + chances.silver) return 1;
  return 0;
}

export function qualityMultiplier(index) {
  return qualityByIndex(index).mult;
}

export function qualityColour(index) {
  return qualityByIndex(index).colour;
}
