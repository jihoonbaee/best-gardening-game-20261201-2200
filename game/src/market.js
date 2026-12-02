// Daily market prices. Each crop has a deterministic multiplier that drifts day to day and
// one crop is "hot" each day (higher demand, extra value). The market history powers the
// little trend lines in the journal, and the hot crop is named on the HUD.

import { CROP_KEYS, CROPS } from './crops.js';

const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

function hash(value) {
  const x = Math.sin(value * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function hotCropForDay(day, event) {
  const eventCrop = event && event.perk === 'flowerBonus' ? 'flower'
    : event && event.perk === 'pumpkinBonus' ? 'pumpkin'
      : null;
  if (eventCrop) return eventCrop;
  return CROP_KEYS[Math.floor(hash(day * 3.7 + 1.3) * CROP_KEYS.length) % CROP_KEYS.length];
}

/** Build the market for a day. `previous` keeps the trend comparison stable. */
export function createMarket(day = 1, event = null, previous = null) {
  const hot = hotCropForDay(day, event);
  const market = { day, hot, crops: {}, history: {} };
  for (let i = 0; i < CROP_KEYS.length; i += 1) {
    const key = CROP_KEYS[i];
    const wave = Math.sin((day * 1.7 + i * 2.3)) * 0.16;
    const noise = (hash(day * 11.3 + i * 5.9) - 0.5) * 0.1;
    let mult = clamp(1 + wave + noise, 0.82, 1.26);
    if (key === hot) mult = clamp(mult + 0.2, 0.9, 1.48);
    const prev = previous && previous.crops && previous.crops[key] ? previous.crops[key].mult : 1;
    const trend = mult > prev + 0.025 ? 1 : mult < prev - 0.025 ? -1 : 0;
    market.crops[key] = { key, mult, trend, hot: key === hot };
  }
  return market;
}

/** A copy of the market for a new day, keeping a compact seven-day price history. */
export function advanceMarket(state, day, event) {
  const next = createMarket(day, event, state.market);
  const history = { ...(state.marketHistory || {}) };
  for (const key of CROP_KEYS) {
    const line = (history[key] ?? []).slice(-6);
    line.push(next.crops[key].mult);
    history[key] = line;
  }
  return { market: next, history };
}

export function marketEntry(state, key) {
  return (state.market && state.market.crops && state.market.crops[key]) || { key, mult: 1, trend: 0, hot: false };
}

export function marketTrend(state, key) {
  const entry = marketEntry(state, key);
  if (entry.trend > 0) return { glyph: '▲', label: 'rising', colour: '#3f7a3f' };
  if (entry.trend < 0) return { glyph: '▼', label: 'falling', colour: '#b05a3a' };
  return { glyph: '●', label: 'steady', colour: '#8a8070' };
}

export function cropBasePrice(crop, seasonLoved) {
  return Math.round(crop.sell * (seasonLoved ? 1.5 : 1));
}

export function cropMarketPrice(state, key, qualityIndex = 0, seasonLoved = false, eventBonus = 0) {
  const crop = CROPS[key];
  const entry = marketEntry(state, key);
  const raw = crop.sell * (seasonLoved ? 1.5 : 1) * entry.mult + eventBonus;
  const quality = [1, 1.65, 2.5][Math.max(0, Math.min(2, qualityIndex | 0))];
  return Math.max(1, Math.round(raw * quality));
}
