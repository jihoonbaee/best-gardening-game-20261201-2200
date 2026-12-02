// localStorage persistence and player settings. The save stores only plain data, never the
// renderer or particle store, so it can be restored over a freshly created world.
import { CROP_KEYS } from './crops.js';
import { VILLAGERS } from './villagers.js';

export const SAVE_KEY = 'sunfurrow.v3.save';
export const SETTINGS_KEY = 'sunfurrow.v3.settings';
export const SAVE_VERSION = 3;

export const DEFAULT_SETTINGS = {
  sound: true,
  reducedMotion: false,
  hints: true,
  autosave: true,
};

function storageOf(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadSettings(storage) {
  const store = storageOf(storage);
  if (!store) return { ...DEFAULT_SETTINGS };
  try {
    const raw = store.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings, storage) {
  const store = storageOf(storage);
  if (!store) return false;
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

const NUMERIC_STATS = [
  'harvested', 'watered', 'planted', 'sold', 'orders', 'bestCombo',
  'composted', 'gifts', 'goldHarvest', 'festivals',
];

function copyBeds(beds) {
  return beds.map((row) => row.map((bed) => ({
    tilled: !!bed.tilled,
    wet: bed.wet | 0,
    weed: !!bed.weed,
    fertility: bed.fertility | 0,
    crop: bed.crop ? { key: bed.crop.key, progress: bed.crop.progress } : null,
  })));
}

function copyQuality(quality) {
  const out = {};
  for (const key of CROP_KEYS) {
    const row = quality?.[key] ?? [0, 0, 0];
    out[key] = [row[0] | 0, row[1] | 0, row[2] | 0];
  }
  return out;
}

export function serializeState(state) {
  return {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    day: state.day,
    coins: state.coins,
    unlockedRows: state.unlockedRows,
    beds: copyBeds(state.beds),
    seeds: { ...state.seeds },
    tools: { ...state.tools },
    basket: { ...state.basket },
    qualityBasket: copyQuality(state.qualityBasket),
    compost: state.compost,
    hearts: { ...state.hearts },
    giftsToday: { ...state.giftsToday },
    order: state.order ? JSON.parse(JSON.stringify(state.order)) : null,
    quest: state.quest ? JSON.parse(JSON.stringify(state.quest)) : null,
    market: state.market ? JSON.parse(JSON.stringify(state.market)) : null,
    marketHistory: state.marketHistory ? JSON.parse(JSON.stringify(state.marketHistory)) : {},
    marketHot: state.marketHot,
    seasonSnapshot: { ...state.seasonSnapshot },
    stats: Object.fromEntries(Object.entries(state.stats).map(([key, value]) => [
      key,
      key === 'cropCounts' ? { ...value } : value,
    ])),
    achievements: state.achievements ? JSON.parse(JSON.stringify(state.achievements)) : {},
    won: !!state.won,
    tutorialSeen: !!state.tutorialSeen,
    settings: { ...state.settings },
  };
}

export function saveGame(state, storage) {
  const store = storageOf(storage);
  if (!store) return false;
  try {
    store.setItem(SAVE_KEY, JSON.stringify(serializeState(state)));
    state.savedAt = Date.now();
    return true;
  } catch {
    return false;
  }
}

export function readSave(storage) {
  const store = storageOf(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== SAVE_VERSION) return null;
    return data;
  } catch {
    return null;
  }
}

export function hasSave(storage) {
  return readSave(storage) !== null;
}

export function clearSave(storage) {
  const store = storageOf(storage);
  if (!store) return false;
  try {
    store.removeItem(SAVE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Restore a saved snapshot onto a live state object, leaving renderer/particles alone. */
export function restoreState(state, data) {
  if (!data || data.version !== SAVE_VERSION) return false;
  state.day = data.day;
  state.coins = data.coins;
  state.unlockedRows = data.unlockedRows;
  state.beds = copyBeds(data.beds);
  state.seeds = { ...state.seeds, ...data.seeds };
  state.tools = { ...state.tools, ...data.tools };
  state.basket = { ...state.basket, ...data.basket };
  state.qualityBasket = copyQuality(data.qualityBasket);
  state.compost = data.compost | 0;
  state.hearts = { ...state.hearts };
  for (const v of VILLAGERS) state.hearts[v.key] = data.hearts?.[v.key] | 0;
  state.giftsToday = { ...(data.giftsToday || {}) };
  state.order = data.order ? JSON.parse(JSON.stringify(data.order)) : state.order;
  state.quest = data.quest ? JSON.parse(JSON.stringify(data.quest)) : null;
  state.market = data.market ? JSON.parse(JSON.stringify(data.market)) : state.market;
  state.marketHistory = data.marketHistory ? JSON.parse(JSON.stringify(data.marketHistory)) : {};
  state.marketHot = data.marketHot || state.marketHot;
  if (data.seasonSnapshot) state.seasonSnapshot = { ...state.seasonSnapshot, ...data.seasonSnapshot };
  for (const key of NUMERIC_STATS) state.stats[key] = data.stats?.[key] | 0;
  state.stats.cropCounts = { ...(data.stats?.cropCounts || {}) };
  state.achievements = data.achievements ? JSON.parse(JSON.stringify(data.achievements)) : {};
  state.won = !!data.won;
  state.tutorialSeen = !!data.tutorialSeen;
  state.settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
  state.savedAt = data.savedAt || Date.now();
  state.loadedSave = true;
  state.summary = null;
  state.seasonReport = null;
  state.celebration = null;
  state.win = null;
  state.clock = 0;
  state.toasts = [];
  return true;
}
