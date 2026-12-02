// The interface geometry and hit-testing, in one place. The renderer draws the HUD using these
// rects and the loop answers clicks through hitTest, so a panel is always where the player clicks
// it and the layout is never duplicated. All rects are in the 1280x720 playfield space.
import { FIELD, GRID, BED, GAP, GARDEN } from './config.js';
import { CROPS, CROP_KEYS } from './crops.js';
import { SCREEN_SHOP, SCREEN_PLAY } from './render.js';

const TOP_H = 100;
const BOT_H = 76;

export const TOOLS = [
  { key: 'water', label: 'Water' },
  { key: 'hoe', label: 'Hoe' },
  { key: 'harvest', label: 'Pick' },
];

const BAR_Y = FIELD.height - BOT_H;

export function calendarRect() {
  return { x: 16, y: 12, w: 292, h: 74 };
}

export function coinsRect() {
  return { x: FIELD.width - 190, y: 12, w: 176, h: 40 };
}

export function sleepRect() {
  return { x: FIELD.width - 190, y: 56, w: 176, h: 32 };
}

export function orderRect() {
  return { x: 1032, y: 120, w: 238, h: 128 };
}

export function almanacRect() {
  return { x: 1032, y: 260, w: 238, h: 170 };
}

export function ledgerRect() {
  return { x: 1032, y: 442, w: 238, h: 158 };
}

export function toolRect(index) {
  return { x: 16 + index * 88, y: BAR_Y + 4, w: 80, h: 46 };
}

export function seedRect(index) {
  return { x: 282 + index * 132, y: BAR_Y + 4, w: 124, h: 46 };
}

export function basketRect() {
  return { x: 812, y: BAR_Y + 4, w: 122, h: 46 };
}

export function sellRect() {
  return { x: 944, y: BAR_Y + 6, w: 92, h: 46 };
}

export function shopButtonRect() {
  return { x: 1044, y: BAR_Y + 6, w: 92, h: 46 };
}

export function goalRect() {
  return { x: 1144, y: BAR_Y + 6, w: 120, h: 46 };
}

export function shopModalRect() {
  return { x: FIELD.width / 2 - 310, y: 140, w: 620, h: 400 };
}

export function shopBuyRect(key) {
  const i = CROP_KEYS.indexOf(key);
  const modal = shopModalRect();
  return { x: modal.x + modal.w - 180, y: modal.y + 96 + i * 52 + 5, w: 140, h: 44 };
}

export function shopExpandRect() {
  const modal = shopModalRect();
  return { x: modal.x + modal.w - 180, y: modal.y + 96 + 4 * 52 + 6 + 5, w: 140, h: 44 };
}

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/**
 * What is under a point in playfield space: a bed, a HUD button or a shop row. Returns a target
 * object with an `id`, or null for nothing interactive.
 */
export function hitTest(state, x, y, screen) {
  if (screen === SCREEN_SHOP) {
    const modal = shopModalRect();
    if (!inside(modal, x, y)) return { id: 'shop-close' };
    for (const key of CROP_KEYS) {
      if (inside(shopBuyRect(key), x, y)) return { id: `buy-${key}` };
    }
    if (state.unlockedRows < GRID.rows && inside(shopExpandRect(), x, y)) return { id: 'expand' };
    return null;
  }
  if (screen !== SCREEN_PLAY) return null;

  if (inside(sleepRect(), x, y)) return { id: 'sleep' };
  if (inside(coinsRect(), x, y)) return { id: 'coins' };
  if (inside(sellRect(), x, y)) return { id: 'sell' };
  if (inside(shopButtonRect(), x, y)) return { id: 'shop' };
  for (let i = 0; i < TOOLS.length; i += 1) {
    if (inside(toolRect(i), x, y)) return { id: `tool-${TOOLS[i].key}` };
  }
  for (let i = 0; i < CROP_KEYS.length; i += 1) {
    if (inside(seedRect(i), x, y)) return { id: `seed-${CROP_KEYS[i]}` };
  }
  if (state.order && inside(orderRect(), x, y)) return { id: 'order' };

  // A bed? Only the unlocked ones are clickable.
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      if (row + 1 > state.unlockedRows) continue;
      const r = {
        x: GARDEN.x + col * (BED.width + GAP.x),
        y: GARDEN.y + row * (BED.height + GAP.y),
        w: BED.width,
        h: BED.height,
      };
      if (inside(r, x, y)) return { id: 'bed', bed: state.beds[row][col], row, col };
    }
  }
  return null;
}
