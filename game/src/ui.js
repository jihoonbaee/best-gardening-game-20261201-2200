import { FIELD, GRID, BED, GAP, GARDEN } from './config.js';
import { CROP_KEYS } from './crops.js';
import { TOOL_ORDER, TOOL_KEYS } from './tools.js';
import { VILLAGERS } from './villagers.js';
import { SCREEN_SHOP, SCREEN_PLAY, SCREEN_JOURNAL } from './render.js';

const BOT_H = 76;
const BAR_Y = FIELD.height - BOT_H;

export const TOOLS = TOOL_ORDER.map((key) => ({
  key,
  label: key === 'harvest' ? 'Pick' : key === 'hoe' ? 'Hoe' : key === 'feed' ? 'Compost' : 'Water',
}));

export function calendarRect() {
  return { x: 16, y: 12, w: 292, h: 74 };
}

export function coinsRect() {
  return { x: FIELD.width - 190, y: 12, w: 176, h: 40 };
}

export function sleepRect() {
  return { x: FIELD.width - 190, y: 56, w: 126, h: 32 };
}

export function settingsRect() {
  return { x: FIELD.width - 56, y: 56, w: 40, h: 32 };
}

export function orderRect() {
  return { x: 1032, y: 112, w: 238, h: 150 };
}

export function orderDeliverRect() {
  const r = orderRect();
  return { x: r.x + 16, y: r.y + 114, w: 128, h: 24 };
}

export function orderGiftRect() {
  const r = orderRect();
  return { x: r.x + 150, y: r.y + 114, w: 72, h: 24 };
}

export function eventRect() {
  return { x: 1032, y: 270, w: 238, h: 78 };
}

export function almanacRect() {
  return { x: 1032, y: 356, w: 238, h: 140 };
}

export function ledgerRect() {
  return { x: 1032, y: 504, w: 238, h: 132 };
}

export function toolRect(index) {
  return { x: 16 + index * 76, y: BAR_Y + 4, w: 70, h: 46 };
}

export function seedRect(index) {
  return { x: 322 + index * 60, y: BAR_Y + 4, w: 56, h: 46 };
}

export function basketRect() {
  return { x: 748, y: BAR_Y + 4, w: 112, h: 46 };
}

export function sellRect() {
  return { x: 868, y: BAR_Y + 6, w: 82, h: 46 };
}

export function shopButtonRect() {
  return { x: 958, y: BAR_Y + 6, w: 82, h: 46 };
}

export function goalRect() {
  return { x: 1048, y: BAR_Y + 6, w: 216, h: 46 };
}

export function shopModalRect() {
  return { x: 260, y: 96, w: 760, h: 528 };
}

export function shopBuyRect(key) {
  const i = CROP_KEYS.indexOf(key);
  const modal = shopModalRect();
  return { x: modal.x + 24, y: modal.y + 100 + i * 48, w: 352, h: 42 };
}

export function shopCompostRect() {
  const modal = shopModalRect();
  return { x: modal.x + 24, y: modal.y + 446, w: 352, h: 42 };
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

export function summaryRect() {
  return { x: 300, y: 120, w: 680, h: 470 };
}

export function journalRect() {
  return { x: 172, y: 84, w: 936, h: 552 };
}

export function journalTabRect(index) {
  const r = journalRect();
  return { x: r.x + 16 + index * 146, y: r.y + 14, w: 138, h: 32 };
}

export function journalCloseRect() {
  const r = journalRect();
  return { x: r.x + r.w - 44, y: r.y + 14, w: 30, h: 30 };
}

export function journalContentRect() {
  const r = journalRect();
  return { x: r.x + 16, y: r.y + 58, w: r.w - 32, h: r.h - 74 };
}

export function journalCardRect(index) {
  const c = journalContentRect();
  const w = 432;
  const h = 82;
  const gap = 12;
  const left = index < 4 ? 0 : 1;
  const row = index < 4 ? index : index - 4;
  return { x: c.x + 4 + left * (w + gap), y: c.y + 96 + row * (h + 8), w, h };
}

export function journalGiftRect(index) {
  const card = journalCardRect(index);
  return { x: card.x + card.w - 106, y: card.y + 47, w: 94, h: 26 };
}

export function marketSellRect() {
  const c = journalContentRect();
  return { x: c.x + c.w - 204, y: c.y + c.h - 52, w: 184, h: 38 };
}

export function settingsRowRect(index) {
  const c = journalContentRect();
  return { x: c.x + 44, y: c.y + 118 + index * 54, w: c.w - 88, h: 42 };
}

export function settingsActionRect(index) {
  const c = journalContentRect();
  return { x: c.x + 44 + index * 206, y: c.y + c.h - 62, w: 188, h: 44 };
}

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function hitTest(state, x, y, screen) {
  if (screen === SCREEN_JOURNAL) {
    const tabs = ['calendar', 'village', 'market', 'awards', 'settings'];
    for (let i = 0; i < tabs.length; i += 1) {
      if (inside(journalTabRect(i), x, y)) return { id: `tab-${tabs[i]}` };
    }
    if (inside(journalCloseRect(), x, y)) return { id: 'journal-close' };
    const tab = state.journalTab ?? 'calendar';
    if (!inside(journalContentRect(), x, y)) return { id: 'journal-close' };
    if (tab === 'village') {
      for (let i = 0; i < VILLAGERS.length; i += 1) {
        if (inside(journalGiftRect(i), x, y)) return { id: `gift-${VILLAGERS[i].key}` };
      }
    }
    if (tab === 'market' && inside(marketSellRect(), x, y)) return { id: 'market-sell' };
    if (tab === 'settings') {
      for (let i = 0; i < 4; i += 1) {
        if (inside(settingsRowRect(i), x, y)) return { id: `setting-${['sound', 'motion', 'hints', 'autosave'][i]}` };
      }
      for (let i = 0; i < 4; i += 1) {
        if (inside(settingsActionRect(i), x, y)) return { id: ['settings-save', 'settings-load', 'settings-reset', 'settings-close'][i] };
      }
    }
    return null;
  }
  if (screen === SCREEN_SHOP) {
    const modal = shopModalRect();
    if (!inside(modal, x, y)) return { id: 'shop-close' };
    for (const key of CROP_KEYS) {
      if (inside(shopBuyRect(key), x, y)) return { id: `buy-${key}` };
    }
    if (inside(shopCompostRect(), x, y)) return { id: 'compost' };
    for (const key of TOOL_KEYS) {
      if (inside(shopUpgradeRect(key), x, y)) return { id: `upgrade-${key}` };
    }
    if (state.unlockedRows < GRID.rows && inside(shopExpandRect(), x, y)) return { id: 'expand' };
    return null;
  }
  if (screen !== SCREEN_PLAY) return null;

  if (inside(sleepRect(), x, y)) return { id: 'sleep' };
  if (inside(settingsRect(), x, y)) return { id: 'settings' };
  if (inside(coinsRect(), x, y)) return { id: 'market' };
  if (inside(calendarRect(), x, y)) return { id: 'calendar' };
  if (inside(eventRect(), x, y)) return { id: 'calendar' };
  if (inside(almanacRect(), x, y)) return { id: 'calendar' };
  if (inside(ledgerRect(), x, y)) return { id: 'awards' };
  if (inside(sellRect(), x, y)) return { id: 'sell' };
  if (inside(shopButtonRect(), x, y)) return { id: 'shop' };
  if (inside(basketRect(), x, y)) return { id: 'market' };
  if (inside(goalRect(), x, y)) return { id: 'awards' };
  for (let i = 0; i < TOOLS.length; i += 1) {
    if (inside(toolRect(i), x, y)) return { id: `tool-${TOOLS[i].key}` };
  }
  for (let i = 0; i < CROP_KEYS.length; i += 1) {
    if (inside(seedRect(i), x, y)) return { id: `seed-${CROP_KEYS[i]}` };
  }
  if (state.order && inside(orderGiftRect(), x, y)) return { id: 'order-gift' };
  if (state.order && inside(orderDeliverRect(), x, y)) return { id: 'order' };
  if (state.order && inside(orderRect(), x, y)) return { id: 'order-info' };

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
