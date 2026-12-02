// The four seasons: their palettes (the garden re-dresses itself as the year turns), how long each
// lasts, and the calendar arithmetic that turns a day number into a season and a day within it.

export const DAYS_PER_SEASON = 7;
export const FESTIVAL_DAY = 4;

/** True on the little festival mid-way through every season. */
export function isFestivalDay(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1 === FESTIVAL_DAY;
}

/** The next festival day at or after `day`. */
export function nextFestivalDay(day) {
  const inSeason = ((day - 1) % DAYS_PER_SEASON) + 1;
  if (inSeason <= FESTIVAL_DAY) return day + (FESTIVAL_DAY - inSeason);
  return day + (DAYS_PER_SEASON - inSeason) + FESTIVAL_DAY;
}

export const SEASONS = [
  {
    key: 'spring',
    name: 'Spring',
    skyTop: '#8fd3f0',
    skyBottom: '#eaf9e6',
    meadow: '#8fc06a',
    path: '#d9c08a',
    wood: '#a97442',
    soilDry: '#8a5a33',
    soilWet: '#5d3a20',
    foliage: '#5f9e4f',
    blossom: '#f2b8d4',
    sun: '#ffe08a',
    accent: '#6fae5a',
  },
  {
    key: 'summer',
    name: 'Summer',
    skyTop: '#63c6ef',
    skyBottom: '#d9f2ff',
    meadow: '#7fbe57',
    path: '#e0c486',
    wood: '#9c6b3f',
    soilDry: '#8a5a33',
    soilWet: '#5d3a20',
    foliage: '#4f8f4a',
    blossom: '#ffd27d',
    sun: '#ffd54f',
    accent: '#3f9e4f',
  },
  {
    key: 'autumn',
    name: 'Autumn',
    skyTop: '#f0b56a',
    skyBottom: '#fce7c8',
    meadow: '#c89a52',
    path: '#d9b98a',
    wood: '#8a5a2e',
    soilDry: '#7a4e2b',
    soilWet: '#54331c',
    foliage: '#d97b2e',
    blossom: '#f0a040',
    sun: '#f5c76a',
    accent: '#c2702e',
  },
  {
    key: 'winter',
    name: 'Winter',
    skyTop: '#aab8d6',
    skyBottom: '#eef2fa',
    meadow: '#dfe6ec',
    path: '#c3c9cf',
    wood: '#7c6b56',
    soilDry: '#6b5138',
    soilWet: '#4a3a28',
    foliage: '#a8b0a8',
    blossom: '#cfd8e3',
    sun: '#f4f2df',
    accent: '#8fa4b8',
  },
];

/** The season on a 1-based day, and how far through its own season that day is. */
export function seasonForDay(day) {
  const index = Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length;
  const inSeason = ((day - 1) % DAYS_PER_SEASON) + 1;
  return { season: SEASONS[index], index, inSeason };
}

/** How many days make a full year, for the calendar's "Day N of the year". */
export function yearDay(day) {
  return ((day - 1) % (DAYS_PER_SEASON * SEASONS.length)) + 1;
}

/** True when a season is the crop's favourite: it grows faster and sells for more. */
export function seasonLoves(crop, season) {
  return crop.favored.includes(season.key);
}
