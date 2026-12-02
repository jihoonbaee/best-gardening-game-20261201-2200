import { FIELD, GRID, BED, GAP, GARDEN } from './config.js';
import { CROP_KEYS } from './crops.js';
import { TOOL_KEYS } from './tools.js';
import { SCREEN_SHOP, SCREEN_PLAY } from './render.js';

const BOT_H = 76;
const BAR_Y = FIELD.height - BOT_H;

export const TOOLS = TOOL_KEYS.map((key) => ({ key, label: key === 'harvest' ? 'Pick' : key === 'hoe' ? 'Hoe' : 'Water' }));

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
  return { x: 1032, y: 114, w: 238, h: 128 };
}

export function eventRect() {
  return { x: 1032, y: 250, w: 238, h: 78 };
}

export function almanacRect() {
  return { x: 1032, y: 336, w: 238, h: 144 };
}

export function ledgerRect() {
  return { x: 1032, y: 488, w: 238, h: 146 };
}

export function toolRect(index) {
  return { x: 16 + index * 84, y: BAR_Y + 4, w: 78, h: 46 };
}

export function seedRect(index) {
  return { x: 278 + index * 68, y: BAR_Y + 4, w: 64, h: 46 };
}

export function basketRect() {
  return { x: 760, y: BAR_Y + 4, w: 128, h: 46 };
}

export function sellRect() {
  return { x: 896, y: BAR_Y + 6, w: 90, h: 46 };
}

export function shopButtonRect() {
  return { x: 994, y: BAR_Y + 6, w: 90, h: 46 };
}

export function goalRect() {
  return { x: 1092, y: BAR_Y + 6, w: 172, h: 46 };
}

export function shopModalRect() {
  return { x: 260, y: 96, w: 760, h: 528 };
}

export function shopBuyRect(key) {
  const i = CROP_KEYS.indexOf(key);
  const modal = shopModalRect();
  return { x: modal.x + 24, y: modal.y + 100 + i * 48, w: 352, h: 42 };
}

export function shopUpgradeRect(key) {
  const i = TOOL_KEYS.indexOf(key);
  const modal = shopModalRect();
  return { x: modal.x + 404, y: modal.y + 104 + i * 86, w: 332, h: 74 };
}

export function shopExpandRect() {
  const modal = shopModalRect();
  return { x: modal.x + 404, y: modal.y + 368, w: 332, h: 48 };
}

export function tutorialRect() {
  return { x: 300, y: 150, w: 680, h: 420 };
}

export function celebrationRect() {
  return { x: 330, y: 112, w: 620, h: 178 };
}

export function seasonReportRect() {
  return { x: 326, y: 116, w: 628, h: 468 };
}

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function hitTest(state, x, y, screen) {
  if (screen === SCREEN_SHOP) {
    const modal = shopModalRect();
    if (!inside(modal, x, y)) return { id: 'shop-close' };
    for (const key of CROP_KEYS) {
      if (inside(shopBuyRect(key), x, y)) return { id: `buy-${key}` };
    }
    for (const key of TOOL_KEYS) {
      if (inside(shopUpgradeRect(key), x, y)) return { id: `upgrade-${key}` };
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
