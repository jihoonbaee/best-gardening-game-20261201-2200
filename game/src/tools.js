export const TOOL_KEYS = ['water', 'hoe', 'harvest'];
export const TOOL_ORDER = ['water', 'hoe', 'harvest', 'feed'];

export const TOOL_LABELS = { water: 'Water', hoe: 'Hoe', harvest: 'Pick', feed: 'Compost' };

export const TOOL_LEVELS = {
  water: [
    { level: 1, name: 'Tin Can', cost: 0, water: 2, blurb: 'Soaks a bed for two nights.' },
    { level: 2, name: 'Copper Can', cost: 38, water: 3, blurb: 'Soaks a bed for three nights.' },
    { level: 3, name: 'Cloud Can', cost: 88, water: 4, blurb: 'A deep soak for four nights.' },
  ],
  hoe: [
    { level: 1, name: 'Wood Hoe', cost: 0, clearWeeds: false, blurb: 'Tills one bed per click.' },
    { level: 2, name: 'Steel Hoe', cost: 32, clearWeeds: true, blurb: 'Clears weeds and tills in one swing.' },
    { level: 3, name: 'Sun Hoe', cost: 76, clearWeeds: true, richSoil: true, blurb: 'Tills, weeds, and leaves the soil damp.' },
  ],
  harvest: [
    { level: 1, name: 'Garden Snips', cost: 0, bonus: 0, blurb: 'Picks one crop at a time.' },
    { level: 2, name: 'Silver Snips', cost: 40, bonus: 0.25, blurb: 'A 25% chance of one extra crop.' },
    { level: 3, name: 'Golden Snips', cost: 96, bonus: 0.5, blurb: 'A 50% chance of one extra crop.' },
  ],
};

export function toolLevel(state, key) {
  return state.tools[key] ?? 1;
}

export function toolInfo(state, key) {
  return TOOL_LEVELS[key][toolLevel(state, key) - 1];
}

export function nextUpgrade(state, key) {
  return TOOL_LEVELS[key][toolLevel(state, key)] ?? null;
}

export function waterCapacity(state) {
  return toolInfo(state, 'water').water;
}

export function hoeClearsWeeds(state) {
  return toolInfo(state, 'hoe').clearWeeds;
}

export function hoeRichSoil(state) {
  return !!toolInfo(state, 'hoe').richSoil;
}

export function harvestBonusChance(state) {
  return toolInfo(state, 'harvest').bonus;
}

export function upgradeTool(state, key) {
  if (!TOOL_LEVELS[key]) return null;
  const next = nextUpgrade(state, key);
  if (!next || state.coins < next.cost) return null;
  state.coins -= next.cost;
  state.tools[key] = next.level;
  return next;
}
