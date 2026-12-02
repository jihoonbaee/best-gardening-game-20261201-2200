// Drawing only: the world's state in, pixels out. The 1280x720 playfield is scaled to fit the
// window and centred, the margin filled with the season's backdrop colour. Every plant, bed, tool
// and panel is drawn here from small shapes, so the garden keeps one voice and the beds stay the
// hero; the HUD sits around them, never over them.
import { FIELD, FONT, GRID, BED, GAP, GARDEN, MARKET_GOAL } from './config.js';
import { CROPS, CROP_KEYS } from './crops.js';
import { SEASONS, seasonForDay, yearDay, seasonLoves, DAYS_PER_SEASON } from './seasons.js';
import { isHarvestable, cropStage, stageName } from './world.js';
import { TOOLS, calendarRect, coinsRect, sleepRect, orderRect, almanacRect, ledgerRect, toolRect, seedRect, sellRect, shopButtonRect, basketRect, goalRect, shopModalRect, shopBuyRect, shopExpandRect } from './ui.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SHOP = 'shop';
export const SCREEN_HELP = 'help';
export const SCREEN_SUMMARY = 'summary';

const TOP_H = 100;
const BOT_H = 76;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const coinLabel = cachedLabel('');
  const dayLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    if (!fonts.has(`${size}|${weight}`)) fonts.set(`${size}|${weight}`, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(`${size}|${weight}`);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function ellipse(x, y, rx, ry, colour) {
    context.fillStyle = colour;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function circle(x, y, r, colour) {
    context.fillStyle = colour;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  // ---- The garden behind everything ----
  function drawBackdrop(state) {
    const s = state.season;
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, s.skyTop);
    gradient.addColorStop(0.72, s.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // A soft sun and two drifting clouds, tinted by the season.
    circle(200, 96, 34, s.sun);
    context.fillStyle = 'rgba(255,255,255,0.85)';
    cloud(150, 150, 34);
    cloud(430, 84, 26);

    // A rolling meadow with a distant hedgerow of the season's foliage.
    context.fillStyle = s.meadow;
    context.fillRect(0, TOP_H, FIELD.width, FIELD.height - TOP_H - BOT_H);
    context.fillStyle = 'rgba(0,0,0,0.08)';
    for (let x = 0; x < FIELD.width; x += 46) context.fillRect(x, TOP_H + 30 + (x % 3) * 10, 22, 6);
    hedge(state, 0, 40);
    hedge(state, 900, 58);
    hedge(state, 1240, 26);
  }

  function cloud(x, y, scale) {
    context.beginPath();
    context.ellipse(x, y, 26 * scale / 26 + 26, 14 * scale / 26 + 14, 0, 0, Math.PI * 2);
    context.ellipse(x + 22, y + 4, 20, 12, 0, 0, Math.PI * 2);
    context.ellipse(x - 20, y + 5, 18, 11, 0, 0, Math.PI * 2);
    context.fill();
  }

  function hedge(state, x, y) {
    context.fillStyle = state.season.foliage;
    for (let i = 0; i < 4; i += 1) {
      context.beginPath();
      context.arc(x + i * 30, y + 40, 22 + (i % 2) * 6, Math.PI, 0);
      context.fill();
    }
    context.fillRect(x - 6, y + 40, 126, 12);
  }

  /** The little wordmark in the sky between the calendar and the purse. */
  function drawWordmark() {
    text('SUNFURROW', FIELD.width / 2, 56, 30, 'rgba(74,58,32,0.58)', 'center', 'bold');
    text('A COZY LITTLE GARDEN', FIELD.width / 2, 74, 10, 'rgba(74,58,32,0.42)', 'center', 'bold');
  }

  // ---- The beds ----
  function drawBed(state, bed, row, col, hover, age) {
    const r = {
      x: GARDEN.x + col * (BED.width + GAP.x),
      y: GARDEN.y + row * (BED.height + GAP.y),
    };
    const s = state.season;
    // Wooden frame.
    context.fillStyle = s.wood;
    roundRect(r.x, r.y, BED.width, BED.height, 10);
    context.fill();
    context.fillStyle = 'rgba(0,0,0,0.14)';
    roundRect(r.x, r.y + BED.height - 12, BED.width, 12, 6);
    context.fill();
    const inner = { x: r.x + 10, y: r.y + 10, w: BED.width - 20, h: BED.height - 20 };

    if (!bed.tilled) {
      // Untilled bed: grass, a few blades.
      context.fillStyle = s.meadow;
      roundRect(inner.x, inner.y, inner.w, inner.h, 6);
      context.fill();
      context.fillStyle = 'rgba(0,0,0,0.10)';
      context.fillRect(inner.x + 4, inner.y + inner.h - 6, inner.w - 8, 3);
      context.strokeStyle = s.foliage;
      context.lineWidth = 2;
      for (let i = 0; i < 6; i += 1) {
        const gx = inner.x + 16 + i * 24 + (i % 3) * 4;
        context.beginPath();
        context.moveTo(gx, inner.y + inner.h - 4);
        context.lineTo(gx - 3, inner.y + inner.h - 12);
        context.moveTo(gx, inner.y + inner.h - 4);
        context.lineTo(gx + 3, inner.y + inner.h - 12);
        context.stroke();
      }
      return;
    }

    // Tilled soil: dry when thirsty, dark and sheened when watered.
    context.fillStyle = bed.wet > 0 ? s.soilWet : s.soilDry;
    roundRect(inner.x, inner.y, inner.w, inner.h, 6);
    context.fill();
    context.strokeStyle = bed.wet > 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)';
    context.lineWidth = 2;
    for (let i = 1; i < 5; i += 1) {
      context.beginPath();
      context.moveTo(inner.x + 4, inner.y + 8 + i * 9);
      context.lineTo(inner.x + inner.w - 4, inner.y + 6 + i * 9);
      context.stroke();
    }
    if (bed.wet > 0) {
      context.fillStyle = 'rgba(255,255,255,0.10)';
      context.beginPath();
      context.ellipse(inner.x + inner.w * 0.7, inner.y + 8, 30, 6, 0, 0, Math.PI * 2);
      context.fill();
    }

    if (bed.weed) drawWeed(inner);
    if (bed.crop) drawCrop(state, bed, inner, age);
    if (hover) {
      context.strokeStyle = '#fff8e1';
      context.lineWidth = 4;
      roundRect(r.x + 3, r.y + 3, BED.width - 6, BED.height - 6, 9);
      context.stroke();
    }
  }

  function drawWeed(inner) {
    context.strokeStyle = '#5c8f4a';
    context.lineWidth = 3;
    const wx = inner.x + inner.w - 26;
    const wy = inner.y + inner.h - 18;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.moveTo(wx, wy);
      context.quadraticCurveTo(wx + i * 12, wy - 16, wx + i * 16, wy - 22 - Math.abs(i) * 6);
      context.stroke();
    }
    context.fillStyle = '#4d7a3e';
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.arc(wx + i * 9, wy - 14, 4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawCrop(state, bed, inner, age) {
    const crop = CROPS[bed.crop.key];
    const stage = cropStage(bed);
    const cx = inner.x + inner.w / 2;
    const baseY = inner.y + inner.h - 6;
    const isReady = stage === 4;

    if (stage === 0) {
      // Seed: a little mound and the seed itself.
      context.fillStyle = 'rgba(0,0,0,0.18)';
      ellipse(cx, baseY - 2, 16, 5, 'rgba(0,0,0,0.18)');
      context.fillStyle = crop.leaf;
      ellipse(cx, baseY - 8, 5, 3.5, crop.leaf);
      context.fillStyle = '#8a5a33';
      circle(cx, baseY - 7, 2.5);
    } else {
      // A stem that grows with the stage, crowned with leaves.
      const plantH = 14 + stage * 9;
      context.strokeStyle = crop.leaf;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(cx, baseY);
      context.quadraticCurveTo(cx + 2, baseY - plantH * 0.6, cx, baseY - plantH);
      context.stroke();

      leaf(state, cx, baseY - plantH * 0.45, -0.5, crop.leaf);
      leaf(state, cx, baseY - plantH * 0.45, 0.5, crop.leaf);
      if (stage >= 2) leaf(state, cx, baseY - plantH * 0.75, -0.45, crop.leaf);
      if (stage >= 2) leaf(state, cx, baseY - plantH * 0.75, 0.45, crop.leaf);
      if (stage >= 3) leaf(state, cx, baseY - plantH * 0.9, -0.4, crop.leaf);
      if (stage >= 3) leaf(state, cx, baseY - plantH * 0.9, 0.4, crop.leaf);

      if (crop.key === 'tomato' && stage >= 3) {
        circle(cx - 12, baseY - plantH + 4, 7, '#d63b2c');
        circle(cx + 12, baseY - plantH + 6, 7, '#d63b2c');
        circle(cx, baseY - plantH + 10, 6, '#d63b2c');
        circle(cx - 12, baseY - plantH + 4, 2.5, 'rgba(255,255,255,0.5)');
      }
      if (crop.key === 'carrot' && stage >= 3) {
        context.fillStyle = crop.colour;
        context.beginPath();
        context.moveTo(cx, baseY - 4);
        context.lineTo(cx - 6, baseY - plantH + 6);
        context.lineTo(cx + 6, baseY - plantH + 6);
        context.closePath();
        context.fill();
      }
      if (crop.key === 'pumpkin' && stage >= 3) {
        context.fillStyle = '#e08a2e';
        context.beginPath();
        context.ellipse(cx, baseY - 8, 18, 14, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#c2702e';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(cx, baseY - 20);
        context.quadraticCurveTo(cx - 2, baseY - 26, cx + 4, baseY - 26);
        context.stroke();
        context.fillStyle = '#5d9c4c';
        circle(cx + 2, baseY - 27, 3);
      }
      if (crop.key === 'flower' && stage >= 3) {
        const petal = crop.colour;
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2 + age * 0.2;
          context.fillStyle = petal;
          circle(cx + Math.cos(a) * 6, baseY - plantH + Math.sin(a) * 6, 4.5);
        }
        context.fillStyle = '#ffd54f';
        circle(cx, baseY - plantH, 4);
      }
    }

    if (isReady) {
      const tw = 0.5 + 0.5 * Math.sin(age * 5 + (cx * 0.02));
      context.fillStyle = `rgba(255,244,150,${0.5 + 0.4 * tw})`;
      for (let i = 0; i < 3; i += 1) {
        const sx = cx - 20 + i * 20;
        const sy = baseY - 30 + (i % 2) * 8 + Math.sin(age * 4 + i) * 4;
        context.beginPath();
        context.arc(sx, sy, 3, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function leaf(state, x, y, dir, colour) {
    context.fillStyle = colour;
    context.beginPath();
    context.ellipse(x + dir * 9, y, 9, 4.5, dir * 0.5, 0, Math.PI * 2);
    context.fill();
  }

  // ---- The gardener ----
  function drawPlayer(state, age) {
    const p = state.player;
    const s = state.season;
    const bob = Math.sin(age * 6) * (p.swing > 0 ? 2 : 1);
    const y = p.y;
    ellipse(p.x, y + 20, 16, 5, 'rgba(0,0,0,0.25)');

    // Legs and body in the season's accent overalls.
    context.fillStyle = '#4a3a52';
    context.fillRect(p.x - 9, y + 4, 6, 12);
    context.fillRect(p.x + 3, y + 4, 6, 12);
    context.fillStyle = s.accent;
    roundRect(p.x - 11, y - 6, 22, 22, 6);
    context.fill();

    // A straw hat and a friendly face.
    context.fillStyle = '#f2c77a';
    context.fillRect(p.x - 13, y - 14, 26, 4);
    context.beginPath();
    context.arc(p.x, y - 13, 9, Math.PI, 0);
    context.fill();
    context.fillStyle = '#f7d9b0';
    circle(p.x, y - 4, 8);
    context.fillStyle = '#3a2f2a';
    circle(p.x + 3, y - 6, 1.6);
    circle(p.x - 3, y - 6, 1.6);
    context.strokeStyle = '#3a2f2a';
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(p.x - 2, y - 1);
    context.quadraticCurveTo(p.x, y + 1, p.x + 2, y - 1);
    context.stroke();

    drawTool(state, p, y);
  }

  function drawTool(state, p, y) {
    const s = state.season;
    const swingT = p.swing > 0 ? Math.sin(p.swing / 0.22 * Math.PI) : 0;
    const hx = p.x + 12 + swingT * 8;
    const hy = y - 4 - swingT * 10;
    if (p.tool === 'water') {
      // The watering can, tilted as it pours.
      context.save();
      context.translate(hx, hy);
      context.rotate(-0.5 - swingT * 0.5);
      context.fillStyle = '#7aa7c7';
      roundRect(-6, -14, 20, 14, 4);
      context.fill();
      roundRect(-2, -18, 10, 5, 2);
      context.fill();
      context.strokeStyle = '#5c84a0';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(14, -12);
      context.lineTo(22, -4);
      context.stroke();
      context.restore();
      if (swingT > 0.15) {
        // A visible pour: three droplets arcing from the spout toward the bed.
        context.fillStyle = 'rgba(126,195,232,0.95)';
        for (let i = 1; i <= 3; i += 1) {
          const dx = hx + 18 + i * 7;
          const dy = hy - 2 + i * i * 1.8;
          circle(dx, dy, 2.2);
        }
        context.strokeStyle = 'rgba(126,195,232,0.7)';
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(hx + 17, hy - 1);
        context.quadraticCurveTo(hx + 28, hy + 2, hx + 40, hy + 12);
        context.stroke();
      }
    } else if (p.tool === 'hoe') {
      context.save();
      context.translate(hx, hy);
      context.rotate(-0.4 - swingT * 0.6);
      context.strokeStyle = '#8a6b4a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(4, 4);
      context.lineTo(10, -14);
      context.stroke();
      context.fillStyle = '#6b6b7a';
      roundRect(4, -18, 14, 5, 2);
      context.fill();
      context.restore();
    } else if (p.tool === 'harvest') {
      // A little basket the gardener carries her shears next to.
      context.save();
      context.translate(hx, hy);
      context.fillStyle = '#c9a05f';
      context.beginPath();
      context.ellipse(4, 2, 9, 7, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#a07c44';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(4, -1, 8, Math.PI, 0);
      context.stroke();
      context.restore();
    }
  }

  // ---- HUD ----
  function drawCalendar(state) {
    const r = calendarRect();
    const x = r.x;
    const y = r.y;
    const w = r.w;
    const h = r.h;
    context.fillStyle = 'rgba(255,252,240,0.94)';
    roundRect(x, y, w, h, 12);
    context.fill();
    context.strokeStyle = state.season.wood;
    context.lineWidth = 2;
    roundRect(x, y, w, h, 12);
    context.stroke();

    text('Calendar', x + 12, y + 18, 13, '#8a6a3a', 'left', 'bold');
    const info = seasonForDay(state.day);
    text(`Day ${yearDay(state.day)} of the year · ${info.inSeason}/${DAYS_PER_SEASON} in ${info.season.name}`, x + 12, y + 34, 12, '#5b4a33', 'left');

    const stripX = x + 12;
    const stripY = y + 48;
    const cell = 64;
    for (let i = 0; i < SEASONS.length; i += 1) {
      const season = SEASONS[i];
      const cx = stripX + i * (cell + 4);
      const active = i === state.seasonIndex;
      context.fillStyle = active ? '#fff2cf' : 'rgba(0,0,0,0.04)';
      roundRect(cx, stripY, cell, 16, 5);
      context.fill();
      if (active) {
        context.strokeStyle = '#d9a441';
        context.lineWidth = 2;
        roundRect(cx, stripY, cell, 16, 5);
        context.stroke();
      }
      context.fillStyle = active ? season.accent : '#9a8f7a';
      circle(cx + 8, stripY + 8, 4);
      text(season.name, cx + 16, stripY + 11, 10, active ? '#4a3a20' : '#8a8070', 'left');
    }
  }

  function drawCoins(state) {
    const r = coinsRect();
    const x = r.x;
    const y = r.y;
    context.fillStyle = 'rgba(255,252,240,0.94)';
    roundRect(x, y, 176, 40, 12);
    context.fill();
    context.strokeStyle = '#d9a441';
    context.lineWidth = 2;
    roundRect(x, y, 176, 40, 12);
    context.stroke();
    circle(x + 22, y + 20, 11, '#f2c94c');
    context.strokeStyle = '#c89b2e';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x + 22, y + 20, 11, 0, Math.PI * 2);
    context.stroke();
    text(coinLabel(state.coins), x + 40, y + 25, 18, '#6b4a20', 'left', 'bold');
  }

  function drawSleep(state, hover) {
    const r = sleepRect();
    const x = r.x;
    const y = r.y;
    const w = r.w;
    context.fillStyle = hover ? '#e8d8b8' : 'rgba(255,252,240,0.94)';
    roundRect(x, y, w, 32, 12);
    context.fill();
    context.strokeStyle = state.season.wood;
    context.lineWidth = 2;
    roundRect(x, y, 176, 32, 12);
    context.stroke();
    text('Sleep ▸', x + 88, y + 21, 14, '#4a3a20', 'center', 'bold');
  }

  function drawToolbar(state, hover) {
    const y = FIELD.height - BOT_H + 8;
    context.fillStyle = 'rgba(255,252,240,0.96)';
    roundRect(8, y - 8, FIELD.width - 16, BOT_H - 8, 14);
    context.fill();
    context.strokeStyle = '#c9a05f';
    context.lineWidth = 2;
    roundRect(8, y - 8, FIELD.width - 16, BOT_H - 8, 14);
    context.stroke();

    // Tool cards.
    for (let i = 0; i < TOOLS.length; i += 1) {
      const t = TOOLS[i];
      const rect = toolRect(i);
      const tx = rect.x;
      const active = state.player.tool === t.key;
      context.fillStyle = active ? '#fff2cf' : 'rgba(0,0,0,0.05)';
      roundRect(tx, rect.y, rect.w, rect.h, 10);
      context.fill();
      if (active) {
        context.strokeStyle = '#d9a441';
        context.lineWidth = 3;
        roundRect(tx, rect.y, rect.w, rect.h, 10);
        context.stroke();
      }
      drawToolIcon(state, t, tx + 22, y + 24);
      text(t.label, tx + 38, y + 25, 11, active ? '#6b4a20' : '#8a8070', 'left', 'bold');
      text(`[${i + 1}]`, tx + 6, y + 39, 9, '#b0a68f', 'left');
    }

    // Seed cards, each with the crop, its count and its price.
    for (let i = 0; i < CROP_KEYS.length; i += 1) {
      const key = CROP_KEYS[i];
      const crop = CROPS[key];
      const rect = seedRect(i);
      const sx = rect.x;
      const active = state.player.seed === key && state.player.tool === 'seed';
      context.fillStyle = active ? '#fff2cf' : 'rgba(0,0,0,0.05)';
      roundRect(sx, rect.y, rect.w, rect.h, 10);
      context.fill();
      if (active) {
        context.strokeStyle = '#d9a441';
        context.lineWidth = 3;
        roundRect(sx, rect.y, rect.w, rect.h, 10);
        context.stroke();
      }
      drawSeedIcon(crop, sx + 16, y + 27);
      text(crop.name, sx + 32, y + 22, 12, '#4a3a20', 'left', 'bold');
      text(`x${state.seeds[key]}`, sx + 32, y + 37, 12, '#8a6a3a', 'left');
      text(`${crop.seedCost}¢`, sx + rect.w - 8, y + 37, 10, '#b8862e', 'right', 'bold');
    }

    // Basket card: the harvest inventory, always visible beside the seeds.
    const basket = basketRect();
    const total = CROP_KEYS.reduce((sum, k) => sum + state.basket[k], 0);
    context.fillStyle = 'rgba(0,0,0,0.05)';
    roundRect(basket.x, basket.y, basket.w, basket.h, 10);
    context.fill();
    drawBasket(state, basket.x + 10, y + 29);
    text('Basket', basket.x + 52, y + 19, 12, '#8a6a3a', 'left', 'bold');
    text(`${total} item${total === 1 ? '' : 's'}`, basket.x + 52, y + 38, 13, '#4a3a20', 'left', 'bold');

    // Sell and Shop buttons.
    const sell = sellRect();
    button(state, 'Sell', sell.x, sell.y, sell.w, hover && hover.id === 'sell');
    const shopBtn = shopButtonRect();
    button(state, 'Shop', shopBtn.x, shopBtn.y, shopBtn.w, hover && hover.id === 'shop');

    drawGoal(state);
  }

  /** The market goal card: the run's score target and the progress made toward it. */
  function drawGoal(state) {
    const r = goalRect();
    const pct = Math.max(0, Math.min(1, state.stats.sold / MARKET_GOAL));
    context.fillStyle = state.won ? '#e6f2d9' : 'rgba(0,0,0,0.05)';
    roundRect(r.x, r.y, r.w, r.h, 10);
    context.fill();
    context.strokeStyle = state.won ? '#7aa05a' : '#c9a05f';
    context.lineWidth = 2;
    roundRect(r.x, r.y, r.w, r.h, 10);
    context.stroke();
    text('Goal', r.x + 8, r.y + 14, 11, '#8a6a3a', 'left', 'bold');
    text(`${Math.min(state.stats.sold, MARKET_GOAL)}/${MARKET_GOAL}¢`, r.x + r.w - 8, r.y + 14, 10, '#6b4a20', 'right', 'bold');
    const barX = r.x + 8;
    const barY = r.y + 20;
    const barW = r.w - 16;
    context.fillStyle = 'rgba(0,0,0,0.12)';
    roundRect(barX, barY, barW, 9, 4);
    context.fill();
    context.fillStyle = state.won ? '#6fae5a' : '#e0b34c';
    roundRect(barX, barY, Math.max(4, barW * pct), 9, 4);
    context.fill();
    text(state.won ? 'Goal met!' : `${Math.round(pct * 100)}% of the year`, r.x + r.w / 2, r.y + 41, 10, state.won ? '#3f7a3f' : '#8a6a3a', 'center', 'bold');
  }

  function button(state, label, x, y, w, on) {
    context.fillStyle = on ? '#e8d8b8' : '#fff7e6';
    roundRect(x, y, w, 46, 10);
    context.fill();
    context.strokeStyle = '#c9a05f';
    context.lineWidth = 2;
    roundRect(x, y, w, 46, 10);
    context.stroke();
    text(label, x + w / 2, y + 28, 13, '#6b4a20', 'center', 'bold');
  }

  function drawToolIcon(state, t, x, y) {
    if (t.key === 'water') {
      context.fillStyle = '#7aa7c7';
      roundRect(x - 8, y - 8, 16, 12, 3);
      context.fill();
      context.fillStyle = '#5c84a0';
      context.fillRect(x + 4, y - 10, 6, 4);
      context.strokeStyle = '#5c84a0';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x + 8, y - 6);
      context.lineTo(x + 13, y - 1);
      context.stroke();
      // A little droplet to show it is the watering can.
      context.fillStyle = '#7ec3e8';
      context.beginPath();
      context.arc(x + 14, y + 3, 2.5, 0, Math.PI * 2);
      context.fill();
    } else if (t.key === 'hoe') {
      context.strokeStyle = '#8a6b4a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x - 6, y + 6);
      context.lineTo(x, y - 8);
      context.stroke();
      context.fillStyle = '#6b6b7a';
      roundRect(x - 4, y - 12, 12, 4, 2);
      context.fill();
    } else if (t.key === 'harvest') {
      context.strokeStyle = '#6b6b7a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x - 2, y - 8);
      context.lineTo(x - 8, y + 6);
      context.moveTo(x + 2, y - 8);
      context.lineTo(x + 8, y + 6);
      context.stroke();
      circle(x - 2, y - 8, 3, '#6b6b7a');
      circle(x + 2, y - 8, 3, '#6b6b7a');
    }
  }

  function drawSeedIcon(crop, x, y) {
    context.fillStyle = crop.colour;
    circle(x, y - 6, 7);
    context.strokeStyle = crop.leaf;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x, y - 2);
    context.lineTo(x, y + 5);
    context.stroke();
    context.fillStyle = crop.leaf;
    context.beginPath();
    context.ellipse(x - 3, y - 8, 5, 2.5, -0.6, 0, Math.PI * 2);
    context.fill();
  }

  function drawBasket(state, x, y) {
    context.fillStyle = '#c9a05f';
    roundRect(x, y - 9, 34, 22, 6);
    context.fill();
    context.strokeStyle = '#a07c44';
    context.lineWidth = 2;
    roundRect(x, y - 9, 34, 22, 6);
    context.stroke();
    // Little produce dots inside.
    const fill = CROP_KEYS.filter((k) => state.basket[k] > 0);
    for (let i = 0; i < Math.min(fill.length, 4); i += 1) {
      const k = fill[i];
      circle(x + 8 + (i % 2) * 14, y - 2 + Math.floor(i / 2) * 9, 4, CROPS[k].colour);
    }
  }

  // ---- The villager order card ----
  function drawOrder(state, age, hover) {
    const order = state.order;
    if (!order) return;
    const r = orderRect();
    const x = r.x;
    const y = r.y;
    const w = r.w;
    const h = r.h;
    context.fillStyle = 'rgba(255,252,240,0.96)';
    roundRect(x, y, w, h, 14);
    context.fill();
    context.strokeStyle = '#c9a05f';
    context.lineWidth = 2;
    roundRect(x, y, w, h, 14);
    context.stroke();

    drawVillager(state, x + 26, y + 52, age);
    text('Villager order', x + 52, y + 18, 12, '#8a6a3a', 'left', 'bold');
    const crop = CROPS[order.crop];
    text(`${order.count} × ${crop.name}`, x + 52, y + 40, 13, '#4a3a20', 'left', 'bold');
    text(`reward ${order.reward}¢`, x + 52, y + 58, 13, '#b8862e', 'left', 'bold');

    const canFulfill = state.basket[order.crop] >= order.count && !order.delivered;
    const label = order.delivered ? 'Delivered!' : canFulfill ? 'Deliver' : `${state.basket[order.crop]}/${order.count}`;
    context.fillStyle = order.delivered ? '#c9d6b0' : hover === 'order' && canFulfill ? '#f2d9a0' : '#fff7e6';
    roundRect(x + 14, y + 82, w - 28, 34, 9);
    context.fill();
    context.strokeStyle = '#c9a05f';
    context.lineWidth = 2;
    roundRect(x + 14, y + 82, w - 28, 34, 9);
    context.stroke();
    text(label, x + w / 2, y + 103, 13, '#6b4a20', 'center', 'bold');
  }

  // ---- The season almanac and garden ledger, filling the right column ----
  function drawAlmanac(state) {
    const r = almanacRect();
    const x = r.x;
    const y = r.y;
    const w = r.w;
    context.fillStyle = 'rgba(255,252,240,0.94)';
    roundRect(x, y, w, 170, 14);
    context.fill();
    context.strokeStyle = '#c9a05f';
    context.lineWidth = 2;
    roundRect(x, y, w, 170, 14);
    context.stroke();
    text('Season almanac', x + 14, y + 22, 14, '#8a6a3a', 'left', 'bold');
    text(`${state.season.name} · day ${state.inSeason}/${DAYS_PER_SEASON} of the season`, x + 14, y + 40, 11, '#6b5a3a', 'left');
    const loved = CROP_KEYS.filter((k) => seasonLoves(CROPS[k], state.season)).map((k) => CROPS[k].name);
    text(loved.length > 0 ? `Loves this season: ${loved.join(', ')}` : 'No crop loves this season', x + 14, y + 58, 10, loved.length > 0 ? '#3f7a3f' : '#9a8f7a', 'left', 'bold');

    for (let i = 0; i < CROP_KEYS.length; i += 1) {
      const key = CROP_KEYS[i];
      const crop = CROPS[key];
      const row = y + 82 + i * 22;
      if (seasonLoves(crop, state.season)) {
        context.fillStyle = 'rgba(255,244,150,0.55)';
        roundRect(x + 8, row - 13, w - 16, 20, 6);
        context.fill();
      }
      drawSeedIcon(crop, x + 22, row + 2);
      text(crop.name, x + 40, row, 11, '#4a3a20', 'left', 'bold');
      text(seasonLoves(crop, state.season) ? `loves · ${crop.sell}¢` : `${crop.sell}¢`, x + w - 14, row, 10, seasonLoves(crop, state.season) ? '#3f7a3f' : '#8a6a3a', 'right', 'bold');
    }
  }

  function drawLedger(state) {
    const r = ledgerRect();
    const x = r.x;
    const y = r.y;
    const w = r.w;
    context.fillStyle = 'rgba(255,252,240,0.94)';
    roundRect(x, y, w, 158, 14);
    context.fill();
    context.strokeStyle = '#c9a05f';
    context.lineWidth = 2;
    roundRect(x, y, w, 158, 14);
    context.stroke();
    text('Garden ledger', x + 14, y + 22, 14, '#8a6a3a', 'left', 'bold');
    const planted = state.beds.flat().filter((b) => b.crop).length;
    const rows = [
      ['Crops growing', `${planted} of ${GRID.cols * GRID.rows}`],
      ['Harvested', `${state.stats.harvested}`],
      ['Beds watered', `${state.stats.watered}`],
      ['Orders filled', `${state.stats.orders}`],
      ['Market earned', `${state.stats.sold}¢`],
    ];
    for (let i = 0; i < rows.length; i += 1) {
      const ry = y + 50 + i * 22;
      text(rows[i][0], x + 14, ry, 11, '#8a8070', 'left');
      text(rows[i][1], x + w - 14, ry, 12, '#4a3a20', 'right', 'bold');
    }
  }

  function drawVillager(state, x, y, age) {
    ellipse(x, y + 12, 12, 4, 'rgba(0,0,0,0.2)');
    context.fillStyle = '#8a6a4a';
    context.fillRect(x - 7, y - 2, 14, 12);
    context.fillStyle = '#f7d9b0';
    circle(x, y, 9);
    context.fillStyle = '#8a5a33';
    roundRect(x - 11, y - 14, 22, 7, 3);
    context.fill();
    context.fillStyle = '#3a2f2a';
    circle(x + 3, y - 1, 1.5);
    circle(x - 3, y - 1, 1.5);
    context.strokeStyle = '#3a2f2a';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(x - 3, y + 4);
    context.quadraticCurveTo(x, y + 6, x + 3, y + 4);
    context.stroke();
    // A speech wiggle.
    context.strokeStyle = '#8a6a3a';
    context.lineWidth = 1.5;
    const wig = Math.sin(age * 3) * 2;
    context.beginPath();
    context.moveTo(x + 12, y - 12 + wig);
    context.quadraticCurveTo(x + 20, y - 8 + wig, x + 24, y - 12 + wig);
    context.stroke();
  }

  // ---- Banner, summary, hover hints ----
  function drawBanner(state) {
    const b = state.banner;
    if (!b || b.time <= 0) return;
    const alpha = Math.min(1, b.time);
    context.fillStyle = `rgba(74,58,32,${0.82 * alpha})`;
    roundRect(FIELD.width / 2 - 220, 120, 440, 52, 14);
    context.fill();
    context.fillStyle = `rgba(255,250,235,${alpha})`;
    text(b.text, FIELD.width / 2, 152, 22, `rgba(255,250,235,${alpha})`, 'center', 'bold');
  }

  function drawSummary(state) {
    const s = state.summary;
    if (!s || s.time <= 0) return;
    const w = 420;
    const h = 210;
    const x = FIELD.width / 2 - w / 2;
    const y = 220;
    context.fillStyle = 'rgba(255,252,240,0.97)';
    roundRect(x, y, w, h, 16);
    context.fill();
    context.strokeStyle = '#c9a05f';
    context.lineWidth = 3;
    roundRect(x, y, w, h, 16);
    context.stroke();
    text('Day ends', x + w / 2, y + 44, 30, '#4a3a20', 'center', 'bold');
    text(`Crops grew to a new stage: ${s.crops}`, x + w / 2, y + 86, 17, '#6b5a3a', 'center');
    text(`Coins: ${state.coins}`, x + w / 2, y + 118, 17, '#b8862e', 'center', 'bold');
    text('The night falls, the soil dries, the year turns.', x + w / 2, y + 152, 13, '#9a8f7a', 'center');
  }

  function drawWin(state) {
    if (!state.win) return;
    const w = 560;
    const h = 300;
    const x = FIELD.width / 2 - w / 2;
    const y = 190;
    context.fillStyle = 'rgba(0,0,0,0.42)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // A ring of small seasonal confetti around the card.
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * Math.PI * 2;
      const cx = x + w / 2 + Math.cos(a) * (w / 2 + 34);
      const cy = y + h / 2 + Math.sin(a) * (h / 2 + 26);
      circle(cx, cy, 4, SEASONS[i % SEASONS.length].accent);
    }
    context.fillStyle = 'rgba(255,252,240,0.99)';
    roundRect(x, y, w, h, 18);
    context.fill();
    context.strokeStyle = '#d9a441';
    context.lineWidth = 4;
    roundRect(x, y, w, h, 18);
    context.stroke();
    circle(x + w / 2, y + 58, 24, '#f2c94c');
    text('★', x + w / 2, y + 68, 26, '#7a5a1e', 'center', 'bold');
    text('GARDEN OF THE YEAR', x + w / 2, y + 118, 34, '#4a3a20', 'center', 'bold');
    text('You reached the village market goal!', x + w / 2, y + 150, 17, '#6b5a3a', 'center');

    const stats = [
      [`${state.stats.sold}¢`, 'earned'],
      [`${state.stats.harvested}`, 'crops picked'],
      [`${state.stats.orders}`, 'orders filled'],
    ];
    for (let i = 0; i < stats.length; i += 1) {
      const sx = x + 98 + i * 182;
      context.fillStyle = 'rgba(0,0,0,0.05)';
      roundRect(sx - 64, y + 174, 128, 58, 10);
      context.fill();
      text(stats[i][0], sx, y + 202, 22, '#b8862e', 'center', 'bold');
      text(stats[i][1], sx, y + 220, 11, '#8a6a3a', 'center');
    }
    text('Press Enter or click to keep gardening', x + w / 2, y + h - 26, 14, '#8a6a3a', 'center');
  }

  function drawHint(state, hover, mouse) {
    if (!hover) return;
    const label = hover.label;
    context.fillStyle = 'rgba(30,24,14,0.78)';
    roundRect(mouse.x + 14, mouse.y - 8, label.length * 7 + 18, 24, 8);
    context.fill();
    text(label, mouse.x + 14 + 9, mouse.y + 6, 13, '#fff7e6', 'left');
  }

  function hoverLabel(state, hover) {
    if (!hover) return null;
    const bed = hover.bed;
    if (!bed) return null;
    if (state.player.tool === 'water') return bed.wet > 0 ? 'Already watered' : 'Water this bed';
    if (state.player.tool === 'hoe') return bed.tilled ? 'Already tilled' : 'Till this bed';
    if (state.player.tool === 'harvest') return isHarvestable(bed) ? 'Harvest!' : stageName(bed) === '' ? 'Empty bed' : `Not ready (${stageName(bed)})`;
    if (state.player.tool === 'seed') return bed.crop ? 'Bed is planted' : 'Plant a seed';
    return null;
  }

  // ---- Panels: title, help, shop ----
  function drawTitle(state, age) {
    drawBackdrop(state);
    context.fillStyle = 'rgba(0,0,0,0.10)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    const cx = FIELD.width / 2;
    context.textBaseline = 'alphabetic';
    text('SUNFURROW', cx, 190, 92, '#fff3d6', 'center', 'bold');
    context.fillStyle = 'rgba(74,58,32,0.6)';
    text('SUNFURROW', cx + 4, 194, 92, 'rgba(74,58,32,0.35)', 'center', 'bold');
    text('a cozy little garden', cx, 232, 26, '#fff8e1', 'center');
    text('Grow crops, water the beds, sell at market,', cx, 268, 17, '#ffe9c4', 'center');
    text('and keep the villagers happy through all four seasons.', cx, 290, 17, '#ffe9c4', 'center');

    // Four season dots as a little strip.
    for (let i = 0; i < SEASONS.length; i += 1) {
      const sx = cx - 100 + i * 68;
      context.fillStyle = SEASONS[i].accent;
      circle(sx, 330, 9, SEASONS[i].accent);
      context.fillStyle = 'rgba(255,255,255,0.85)';
      circle(sx, 330, 4);
    }

    const pulse = 0.6 + 0.4 * Math.sin(age * 3);
    context.fillStyle = `rgba(255,244,150,${pulse})`;
    context.beginPath();
    context.arc(cx - 16, 400, 10, 0, Math.PI * 2);
    context.fill();
    text('Press Enter or click to start', cx + 4, 400, 24, '#fff8e1', 'center', 'bold');

    text('H  How to play', cx, 470, 16, '#ffe9c4', 'center');
  }

  function drawHelp() {
    const w = 560;
    const h = 430;
    const x = FIELD.width / 2 - w / 2;
    const y = 120;
    context.fillStyle = 'rgba(255,252,240,0.97)';
    roundRect(x, y, w, h, 16);
    context.fill();
    context.strokeStyle = '#c9a05f';
    context.lineWidth = 3;
    roundRect(x, y, w, h, 16);
    context.stroke();
    text('How to play', x + w / 2, y + 42, 28, '#4a3a20', 'center', 'bold');

    const lines = [
      ['Move', 'WASD or arrow keys'],
      ['Water', 'click a bed with the can (key 1)'],
      ['Till & weed', 'click with the hoe (key 2)'],
      ['Plant', 'pick a seed, click a tilled bed'],
      ['Harvest', 'click a ripe crop with the shears (key 3)'],
      ['Sell', 'basket button, or deliver villager orders'],
      ['Goal', 'earn 300¢ at market to win Garden of the Year'],
      ['Seasons', 'crops grow faster and sell for more in their season'],
      ['Sleep', 'button or N — a watered bed grows overnight'],
    ];
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i][0], x + 36, y + 92 + i * 34, 15, '#b8862e', 'left', 'bold');
      text(lines[i][1], x + 170, y + 92 + i * 34, 15, '#5b4a33', 'left');
    }
    text('Esc to close', x + w / 2, y + h - 30, 14, '#9a8f7a', 'center');
  }

  function drawShop(state, hover) {
    const r = shopModalRect();
    const x = r.x;
    const y = r.y;
    const w = r.w;
    const h = r.h;
    context.fillStyle = 'rgba(0,0,0,0.30)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = 'rgba(255,252,240,0.98)';
    roundRect(x, y, w, h, 16);
    context.fill();
    context.strokeStyle = '#c9a05f';
    context.lineWidth = 3;
    roundRect(x, y, w, h, 16);
    context.stroke();
    text('Seed & garden shop', x + w / 2, y + 42, 26, '#4a3a20', 'center', 'bold');
    text(`You have ${state.coins}¢`, x + w / 2, y + 68, 15, '#b8862e', 'center', 'bold');

    // Seed rows.
    for (let i = 0; i < CROP_KEYS.length; i += 1) {
      const key = CROP_KEYS[i];
      const crop = CROPS[key];
      const ry = y + 96 + i * 52;
      context.fillStyle = 'rgba(0,0,0,0.04)';
      roundRect(x + 24, ry, w - 48, 44, 10);
      context.fill();
      drawSeedIcon(crop, x + 46, ry + 22);
      text(crop.name, x + 64, ry + 18, 15, '#4a3a20', 'left', 'bold');
      text(`${crop.seedCost}¢ each`, x + 64, ry + 34, 12, '#8a6a3a', 'left');
      const loved = seasonLoves(crop, state.season) ? 'loves ' + state.season.name : 'any season';
      text(loved, x + 200, ry + 18, 12, '#8a6a3a', 'left');
      text(`sells ${crop.sell}¢`, x + 200, ry + 34, 12, '#8a6a3a', 'left');
      const on = hover && hover.id === `buy-${key}`;
      const buy = shopBuyRect(key);
      button(state, `Buy 1 (${state.seeds[key]})`, buy.x, buy.y, buy.w, on);
    }

    // Expansion.
    const ex = state.unlockedRows;
    const next = ex >= GRID.rows ? null : { cost: ex === 2 ? 45 : 90, title: ex === 2 ? 'Unlock the third row' : 'Unlock the back row' };
    if (next) {
      const ry = y + 96 + 4 * 52 + 6;
      context.fillStyle = 'rgba(255,244,150,0.5)';
      roundRect(x + 24, ry, w - 48, 44, 10);
      context.fill();
      text(next.title, x + 46, ry + 20, 15, '#4a3a20', 'left', 'bold');
      text(`${next.cost}¢`, x + 46, ry + 36, 13, '#b8862e', 'left', 'bold');
      const on = hover && hover.id === 'expand';
      const expand = shopExpandRect();
      button(state, 'Expand', expand.x, expand.y, expand.w, on);
    } else {
      const ry = y + 96 + 4 * 52 + 6;
      context.fillStyle = 'rgba(0,0,0,0.04)';
      roundRect(x + 24, ry, w - 48, 44, 10);
      context.fill();
      text('Your garden is fully expanded.', x + 46, ry + 26, 15, '#4a3a20', 'left', 'bold');
    }
    text('Esc to close', x + w / 2, y + h - 24, 14, '#9a8f7a', 'center');
  }

  // ---- The one draw call ----
  function draw(state, screen, hover, mouse) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = state.season.skyTop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    const age = state.time;
    if (screen === SCREEN_TITLE) {
      drawTitle(state, age);
      return;
    }

    drawBackdrop(state);
    drawWordmark();

    // Beds.
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const bed = state.beds[row][col];
        const isLocked = row + 1 > state.unlockedRows;
        const hov = hover && hover.bed === bed && !isLocked;
        drawBed(state, bed, row, col, hov, age);
        if (isLocked) {
          // Overgrown locked rows.
          context.fillStyle = 'rgba(40,32,20,0.35)';
          roundRect(GARDEN.x + col * (BED.width + GAP.x), GARDEN.y + row * (BED.height + GAP.y), BED.width, BED.height, 10);
          context.fill();
          if (row === state.unlockedRows) {
            context.fillStyle = '#fff7e6';
            text('Locked — expand in the shop ▸', GARDEN.x + col * (BED.width + GAP.x) + BED.width / 2, GARDEN.y + row * (BED.height + GAP.y) + BED.height / 2 + 6, 13, '#fff7e6', 'center');
          }
        }
      }
    }

    drawPlayer(state, age);
    drawParticles(state);

    drawCalendar(state);
    drawCoins(state);
    drawSleep(state, hover && hover.id === 'sleep');
    drawOrder(state, age, hover && hover.id === 'order' ? 'order' : null);
    drawAlmanac(state);
    drawLedger(state);
    drawToolbar(state, hover);
    if (hover && hover.bed) drawHint(state, hoverLabel(state, hover), mouse);
    drawBanner(state);

    if (screen === SCREEN_HELP) drawHelp();
    else if (screen === SCREEN_SHOP) drawShop(state, hover);

    if (state.summary && state.summary.time > 0) {
      // Dim the garden slightly under the summary.
      context.fillStyle = 'rgba(0,0,0,0.18)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawSummary(state);
    }
    drawWin(state);
  }

  function drawParticles(state) {
    const list = state.particles.list;
    for (let i = 0; i < list.length; i += 1) {
      const p = list[i];
      if (!p || !p.active) continue;
      const t = p.age / p.life;
      const alpha = 1 - t;
      if (p.kind === 'water') {
        context.fillStyle = `rgba(126,195,232,${alpha})`;
        circle(p.x, p.y, p.size * (1 - t * 0.4));
      } else if (p.kind === 'leaf') {
        context.fillStyle = p.hue ? p.hue : '#7fb069';
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.spin);
        context.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
        context.restore();
      } else if (p.kind === 'sparkle') {
        context.fillStyle = `rgba(255,244,150,${alpha})`;
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.spin);
        context.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        context.restore();
      } else if (p.kind === 'coin') {
        const squash = Math.abs(Math.sin(p.spin));
        context.fillStyle = `rgba(242,201,76,${alpha})`;
        context.beginPath();
        context.ellipse(p.x, p.y, 6 * (0.3 + squash * 0.7), 6, 0, 0, Math.PI * 2);
        context.fill();
      } else if (p.kind === 'soil') {
        context.fillStyle = `rgba(120,78,45,${alpha})`;
        circle(p.x, p.y, p.size);
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
