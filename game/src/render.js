import { FIELD, FONT, GRID, BED, GAP, GARDEN, MARKET_GOAL, DAY_SECONDS, COMBO_WINDOW } from './config.js';
import { CROPS, CROP_KEYS } from './crops.js';
import { SEASONS, seasonForDay, yearDay, seasonLoves, DAYS_PER_SEASON, FESTIVAL_DAY, isFestivalDay, nextFestivalDay } from './seasons.js';
import { isHarvestable, cropStage, stageName, comboMultiplier } from './world.js';
import {
  TOOLS, calendarRect, coinsRect, sleepRect, orderRect, eventRect, almanacRect, ledgerRect,
  toolRect, seedRect, sellRect, shopButtonRect, basketRect, goalRect, shopModalRect,
  shopBuyRect, shopUpgradeRect, shopExpandRect, shopCompostRect, tutorialRect, celebrationRect, seasonReportRect,
  summaryRect, journalRect, journalTabRect, journalCloseRect, journalContentRect, journalCardRect,
  journalGiftRect, marketSellRect, settingsRowRect, settingsActionRect, orderGiftRect, orderDeliverRect,
  settingsRect,
} from './ui.js';
import { weatherBits, weatherForDay } from './weather.js';
import { TOOL_KEYS, TOOL_ORDER, TOOL_LEVELS, TOOL_LABELS, toolLevel, toolInfo, nextUpgrade } from './tools.js';
import { VILLAGERS, villagerByKey, heartLevel, villagerFavorite } from './villagers.js';
import { TUTORIAL_STEPS } from './tutorial.js';
import { eventForSeason, eventPriceBonus } from './events.js';
import { ACHIEVEMENTS, achievementCount } from './achievements.js';
import { QUALITIES, qualityByIndex } from './quality.js';
import { marketEntry, marketTrend, cropMarketPrice } from './market.js';
import { questStep, questProgress } from './quests.js';
import { dayMood, atmosphericTints, shadowStrength, lightLabel } from './lighting.js';
import { growthVisual, windSway, stagePulse } from './growth.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SHOP = 'shop';
export const SCREEN_HELP = 'help';
export const SCREEN_JOURNAL = 'journal';
export const SCREEN_SUMMARY = 'summary';

const TOP_H = 100;
const BOT_H = 76;
const BAR_Y = FIELD.height - BOT_H;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) { value = next; text = prefix + next; }
    return text;
  };
}

function moodOf(state) {
  return dayMood(state.clock ?? 0);
}

function truncate(value, max) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const coinLabel = cachedLabel('');
  const fonts = new Map();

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

  function text(value, x, y, size, color, align = 'left', weight = '') {
    const key = `${size}|${weight}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + w, y, x + w, y + h, radius);
    context.arcTo(x + w, y + h, x, y + h, radius);
    context.arcTo(x, y + h, x, y, radius);
    context.arcTo(x, y, x + w, y, radius);
    context.closePath();
  }

  function panel(x, y, w, h, fill, stroke, radius = 12, line = 2) {
    context.fillStyle = fill;
    roundRect(x, y, w, h, radius);
    context.fill();
    if (stroke) {
      context.strokeStyle = stroke;
      context.lineWidth = line;
      roundRect(x, y, w, h, radius);
      context.stroke();
    }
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

  function line(x1, y1, x2, y2, colour, width = 2) {
    context.strokeStyle = colour;
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }

  function star(x, y, r, colour) {
    context.fillStyle = colour;
    context.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 4;
      const radius = i % 2 === 0 ? r : r * 0.42;
      const px = x + Math.cos(a) * radius;
      const py = y + Math.sin(a) * radius;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
  }

  function heart(x, y, size, colour) {
    context.fillStyle = colour;
    context.beginPath();
    context.moveTo(x, y + size * 0.72);
    context.bezierCurveTo(x - size * 1.25, y - size * 0.12, x - size * 0.55, y - size * 1.02, x, y - size * 0.35);
    context.bezierCurveTo(x + size * 0.55, y - size * 1.02, x + size * 1.25, y - size * 0.12, x, y + size * 0.72);
    context.closePath();
    context.fill();
  }

  function wrapText(value, x, y, size, colour, maxWidth, lineHeight = 20, weight = '') {
    const key = `${size}|${weight}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = colour;
    context.textAlign = 'left';
    const words = String(value).split(/\s+/);
    let line = '';
    let lines = 0;
    for (const word of words) {
      const probe = line ? `${line} ${word}` : word;
      if (context.measureText(probe).width > maxWidth && line) {
        context.fillText(line, x, y + lines * lineHeight);
        lines += 1;
        line = word;
      } else {
        line = probe;
      }
    }
    if (line) {
      context.fillText(line, x, y + lines * lineHeight);
      lines += 1;
    }
    return y + (lines - 1) * lineHeight;
  }

  function drawBackdrop(state) {
    const s = state.season;
    const mood = moodOf(state);
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, s.skyTop);
    gradient.addColorStop(0.5, s.skyBottom);
    gradient.addColorStop(1, s.meadow);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const weather = weatherForDay(s.key, state.day, state.frost);
    context.fillStyle = weather.tint;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    if (mood.night > 0.2) {
      for (let i = 0; i < 26; i += 1) {
        const x = (i * 151 + 67) % FIELD.width;
        const y = 26 + (i * 53) % 250;
        circle(x, y, 1.1 + (i % 3) * 0.5, `rgba(255,255,245,${0.55 * mood.night})`);
      }
    }

    if (mood.moon) {
      const glow = context.createRadialGradient(mood.sunX, mood.sunY, 4, mood.sunX, mood.sunY, 64);
      glow.addColorStop(0, 'rgba(255,248,220,0.55)');
      glow.addColorStop(1, 'rgba(255,248,220,0)');
      context.fillStyle = glow;
      context.fillRect(mood.sunX - 70, mood.sunY - 70, 140, 140);
      circle(mood.sunX, mood.sunY, 23, '#f8f3de');
      circle(mood.sunX + 8, mood.sunY - 4, 19, s.skyTop);
    } else {
      const glow = context.createRadialGradient(mood.sunX, mood.sunY, 6, mood.sunX, mood.sunY, 84);
      glow.addColorStop(0, 'rgba(255,244,176,0.8)');
      glow.addColorStop(0.4, 'rgba(255,236,158,0.24)');
      glow.addColorStop(1, 'rgba(255,236,158,0)');
      context.fillStyle = glow;
      context.fillRect(mood.sunX - 90, mood.sunY - 90, 180, 180);
      circle(mood.sunX, mood.sunY, 29, s.sun);
      circle(mood.sunX - 7, mood.sunY - 7, 9, 'rgba(255,255,240,0.45)');
    }

    const drift = state.time * 4;
    cloud(96 + Math.sin(drift * 0.23) * 24, 132, 1.15, s);
    cloud(392 + Math.sin(drift * 0.17 + 1.4) * 34, 70, 0.9, s);
    cloud(812 + Math.sin(drift * 0.2 + 2.1) * 28, 122, 1.3, s);
    cloud(1140 + Math.sin(drift * 0.15 + 3.3) * 18, 62, 0.8, s);

    const far = context.createLinearGradient(0, 250, 0, 430);
    far.addColorStop(0, s.foliage);
    far.addColorStop(1, s.meadow);
    context.fillStyle = far;
    context.beginPath();
    context.moveTo(0, 340);
    context.bezierCurveTo(120, 286, 260, 352, 420, 318);
    context.bezierCurveTo(620, 274, 760, 354, 940, 312);
    context.bezierCurveTo(1100, 278, 1210, 326, 1280, 300);
    context.lineTo(1280, 530);
    context.lineTo(0, 530);
    context.closePath();
    context.fill();

    context.fillStyle = 'rgba(0,0,0,0.08)';
    context.beginPath();
    context.moveTo(0, 420);
    context.bezierCurveTo(180, 376, 320, 432, 510, 400);
    context.bezierCurveTo(700, 368, 860, 438, 1040, 404);
    context.bezierCurveTo(1170, 380, 1230, 408, 1280, 392);
    context.lineTo(1280, FIELD.height);
    context.lineTo(0, FIELD.height);
    context.closePath();
    context.fill();

    context.fillStyle = s.meadow;
    context.fillRect(0, TOP_H, FIELD.width, FIELD.height - TOP_H);
    context.fillStyle = 'rgba(255,255,255,0.07)';
    for (let y = TOP_H + 24; y < FIELD.height - 80; y += 38) context.fillRect(0, y, FIELD.width, 9);

    for (let i = 0; i < 44; i += 1) {
      const x = (i * 97 + 53) % FIELD.width;
      const y = 160 + ((i * 67) % 440);
      if (x > GARDEN.x - 10 && x < GARDEN.x + 960 && y > GARDEN.y - 10 && y < GARDEN.y + 500) continue;
      const colour = i % 4 === 0 ? s.blossom : i % 4 === 1 ? s.sun : s.foliage;
      circle(x, y, 1.8 + (i % 3), `rgba(255,255,255,0.28)`);
      circle(x + 2, y - 1, 1.4, colour);
    }

    hedge(state, 0, 40, s);
    hedge(state, 900, 62, s);
    hedge(state, 1234, 28, s);
    drawTree(74, 352, 1.15, s, mood);
    drawTree(1224, 338, 1.05, s, mood);
    drawFence(356, 344, 560, s, mood);
    if (s.key === 'summer' || mood.golden > 0.4) {
      context.save();
      context.globalAlpha = 0.2 + mood.golden * 0.16;
      context.translate(mood.sunX, mood.sunY);
      context.rotate(state.time * 0.04);
      for (let i = 0; i < 9; i += 1) {
        const a = (i / 9) * Math.PI * 2;
        context.fillStyle = 'rgba(255,240,170,0.5)';
        context.beginPath();
        context.moveTo(0, 0);
        context.arc(0, 0, 210, a - 0.035, a + 0.035);
        context.closePath();
        context.fill();
      }
      context.restore();
    }
  }

  function cloud(x, y, scale, s) {
    const shade = s.key === 'winter' ? 'rgba(250,252,255,0.92)' : 'rgba(255,255,255,0.82)';
    context.fillStyle = shade;
    context.beginPath();
    context.ellipse(x, y, 30 * scale, 15 * scale, 0, 0, Math.PI * 2);
    context.ellipse(x + 25 * scale, y + 4, 22 * scale, 13 * scale, 0, 0, Math.PI * 2);
    context.ellipse(x - 24 * scale, y + 5, 19 * scale, 11 * scale, 0, 0, Math.PI * 2);
    context.fill();
  }

  function hedge(state, x, y, s) {
    context.fillStyle = s.foliage;
    for (let i = 0; i < 5; i += 1) {
      context.beginPath();
      context.arc(x + i * 26, y + 42, 19 + (i % 2) * 5, Math.PI, 0);
      context.fill();
    }
    context.fillRect(x - 6, y + 42, 118, 12);
    if (s.key === 'autumn') {
      for (let i = 0; i < 7; i += 1) circle(x + 8 + i * 15, y + 34 + (i % 2) * 7, 2.2, s.blossom);
    }
    if (s.key === 'winter') {
      context.fillStyle = 'rgba(250,252,255,0.8)';
      context.fillRect(x - 6, y + 38, 118, 5);
    }
  }

  function drawTree(x, y, scale, s, mood) {
    ellipse(x, y + 4, 16 * scale, 5 * scale, `rgba(20,14,8,${0.16 + mood.dusk * 0.1})`);
    const trunk = context.createLinearGradient(x - 5 * scale, y, x + 6 * scale, y);
    trunk.addColorStop(0, 'rgba(60,38,22,0.9)');
    trunk.addColorStop(0.55, s.wood);
    trunk.addColorStop(1, 'rgba(50,32,18,0.94)');
    context.fillStyle = trunk;
    roundRect(x - 5 * scale, y - 32 * scale, 10 * scale, 36 * scale, 4 * scale);
    context.fill();
    const canopy = s.key === 'autumn' ? ['#c2702e', '#d98b35', '#a95428'] : s.key === 'winter' ? ['#9aa7ad', '#b8c2c8', '#839099'] : ['#4f8f4a', '#6fae5a', '#3f7a3f'];
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      circle(x + Math.cos(a) * 15 * scale, y - 38 * scale + Math.sin(a) * 10 * scale, (13 + (i % 3) * 3) * scale, canopy[i % canopy.length]);
    }
    circle(x, y - 43 * scale, 17 * scale, canopy[1]);
    if (s.key === 'winter') {
      ellipse(x - 5 * scale, y - 50 * scale, 13 * scale, 5 * scale, 'rgba(250,252,255,0.82)');
    } else if (s.key === 'autumn') {
      for (let i = 0; i < 5; i += 1) circle(x + (i - 2) * 9 * scale, y - 34 * scale + (i % 2) * 8 * scale, 2.2 * scale, '#f0a040');
    }
  }

  function drawFence(x, y, width, s, mood) {
    const rail = s.key === 'winter' ? '#8d8171' : s.wood;
    context.fillStyle = `rgba(20,14,8,${0.12 + mood.dusk * 0.08})`;
    roundRect(x + 3, y + 9, width, 6, 3);
    context.fill();
    context.fillStyle = rail;
    for (const yy of [y + 2, y + 12]) {
      roundRect(x, yy, width, 5, 2.5);
      context.fill();
    }
    for (let i = 0; i <= width; i += 74) {
      const px = x + i;
      context.fillStyle = s.key === 'winter' ? '#9d9384' : s.wood;
      roundRect(px - 3, y - 10, 6, 30, 2.5);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.16)';
      roundRect(px - 2, y - 9, 2, 27, 1);
      context.fill();
    }
    if (s.key === 'winter') {
      for (let i = 0; i <= width; i += 74) ellipse(x + i, y - 10, 5, 2.2, 'rgba(250,252,255,0.9)');
    }
  }

  function drawGardenGround(state, mood, age) {
    const s = state.season;
    const mat = { x: GARDEN.x - 18, y: GARDEN.y - 18, w: GRID.cols * BED.width + (GRID.cols - 1) * GAP.x + 36, h: GRID.rows * BED.height + (GRID.rows - 1) * GAP.y + 36 };
    context.fillStyle = 'rgba(20,14,8,0.16)';
    roundRect(mat.x + 5, mat.y + 12, mat.w, mat.h, 22);
    context.fill();
    const base = context.createLinearGradient(mat.x, mat.y, mat.x, mat.y + mat.h);
    base.addColorStop(0, s.path);
    base.addColorStop(0.55, s.path);
    base.addColorStop(1, 'rgba(0,0,0,0.22)');
    context.fillStyle = base;
    roundRect(mat.x, mat.y, mat.w, mat.h, 20);
    context.fill();

    for (let i = 0; i < 140; i += 1) {
      const px = mat.x + 10 + ((i * 83) % (mat.w - 20));
      const py = mat.y + 10 + ((i * 47) % (mat.h - 20));
      const pebble = i % 5 === 0 ? 'rgba(255,248,220,0.22)' : 'rgba(60,42,24,0.16)';
      circle(px, py, 0.8 + (i % 3) * 0.6, pebble);
    }

    const gapX = BED.width + GAP.x;
    const gapY = BED.height + GAP.y;
    for (let col = 0; col < GRID.cols - 1; col += 1) {
      const gx = GARDEN.x + col * gapX + BED.width + GAP.x / 2;
      context.fillStyle = 'rgba(255,248,220,0.12)';
      roundRect(gx - 3, mat.y + 10, 6, mat.h - 20, 3);
      context.fill();
    }
    for (let row = 0; row < GRID.rows - 1; row += 1) {
      const gy = GARDEN.y + row * gapY + BED.height + GAP.y / 2;
      context.fillStyle = 'rgba(255,248,220,0.1)';
      roundRect(mat.x + 10, gy - 3, mat.w - 20, 6, 3);
      context.fill();
    }

    for (let i = 0; i < 16; i += 1) {
      const left = i % 2 === 0;
      const px = left ? mat.x - 4 + (i % 3) * 7 : mat.x + mat.w + 4 - (i % 3) * 7;
      const py = mat.y + 26 + ((i * 61) % (mat.h - 44));
      const sway = Math.sin(age * 1.8 + i) * 2;
      context.strokeStyle = i % 3 === 0 ? s.blossom : s.foliage;
      context.lineWidth = 1.6;
      context.beginPath();
      context.moveTo(px, py + 8);
      context.quadraticCurveTo(px + sway, py, px + sway * 1.5, py - 9);
      context.stroke();
      circle(px + sway * 1.5, py - 9, 2.2, i % 3 === 0 ? s.blossom : s.sun);
    }
    for (let i = 0; i < 11; i += 1) {
      const px = mat.x + 24 + ((i * 137) % (mat.w - 48));
      const py = i % 2 === 0 ? mat.y - 5 : mat.y + mat.h + 5;
      ellipse(px, py, 4 + (i % 3) * 2, 2.2, i % 3 === 0 ? s.blossom : 'rgba(255,248,220,0.55)');
    }
  }

  function drawTint(state) {
    const mood = moodOf(state);
    for (const wash of atmosphericTints(mood)) {
      context.fillStyle = wash.colour;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    const vig = context.createRadialGradient(FIELD.width / 2, FIELD.height * 0.44, 210, FIELD.width / 2, FIELD.height * 0.5, 760);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(24,18,12,${0.1 + mood.night * 0.14})`);
    context.fillStyle = vig;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawWordmark(state) {
    panel(FIELD.width / 2 - 144, 18, 288, 58, 'rgba(255,251,236,0.86)', 'rgba(160,122,62,0.55)', 16, 1.5);
    text('SUNFURROW', FIELD.width / 2, 46, 27, '#4b3a20', 'center', 'bold');
    text(`${state.season.name.toUpperCase()} · A COZY LITTLE GARDEN`, FIELD.width / 2, 64, 9.5, '#8a6a3a', 'center', 'bold');
  }

  function drawBed(state, bed, row, col, hover, age) {
    const s = state.season;
    const mood = moodOf(state);
    const shade = shadowStrength(mood);
    const r = { x: GARDEN.x + col * (BED.width + GAP.x), y: GARDEN.y + row * (BED.height + GAP.y) };
    const phase = row * 3 + col * 1.7;
    const front = 11;

    context.fillStyle = `rgba(16,11,6,${0.16 + shade * 0.3})`;
    roundRect(r.x + 5, r.y + 13, BED.width, BED.height - 1, 14);
    context.fill();

    const face = context.createLinearGradient(0, r.y + BED.height - front, 0, r.y + BED.height);
    face.addColorStop(0, s.wood);
    face.addColorStop(0.45, 'rgba(0,0,0,0.12)');
    face.addColorStop(1, 'rgba(0,0,0,0.38)');
    context.fillStyle = face;
    roundRect(r.x + 2, r.y + BED.height - front - 2, BED.width - 4, front + 4, 8);
    context.fill();
    context.fillStyle = 'rgba(255,236,190,0.18)';
    roundRect(r.x + 4, r.y + BED.height - front - 1, BED.width - 8, 2, 1);
    context.fill();
    for (let i = 0; i < 7; i += 1) {
      const gx = r.x + 12 + i * 19;
      line(gx, r.y + BED.height - front + 1, gx + 3, r.y + BED.height - 3, 'rgba(0,0,0,0.16)', 1);
    }

    const wood = context.createLinearGradient(r.x, r.y, r.x, r.y + BED.height - front);
    wood.addColorStop(0, 'rgba(255,255,255,0.14)');
    wood.addColorStop(0.18, s.wood);
    wood.addColorStop(0.72, s.wood);
    wood.addColorStop(1, 'rgba(0,0,0,0.18)');
    context.fillStyle = wood;
    roundRect(r.x, r.y, BED.width, BED.height - front + 2, 11);
    context.fill();

    context.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(r.x + 5, r.y + 2, BED.width - 10, 3, 1.5);
    context.fill();
    context.strokeStyle = 'rgba(0,0,0,0.14)';
    context.lineWidth = 1;
    for (let i = 1; i < 6; i += 1) {
      const sx = r.x + (BED.width / 6) * i;
      line(sx, r.y + 4, sx, r.y + BED.height - front - 1, 'rgba(0,0,0,0.1)', 1);
    }
    for (let i = 0; i < 3; i += 1) {
      const kx = r.x + 18 + ((i * 47 + col * 13) % (BED.width - 36));
      const ky = r.y + 7 + (i % 2) * 4;
      ellipse(kx, ky, 2.4, 1.3, 'rgba(60,36,18,0.38)');
    }

    for (const [px, py] of [[7, 8], [BED.width - 7, 8], [7, BED.height - front - 3], [BED.width - 7, BED.height - front - 3]]) {
      context.fillStyle = 'rgba(0,0,0,0.18)';
      roundRect(r.x + px - 4, r.y + py - 4, 8, 8, 3);
      context.fill();
      context.fillStyle = 'rgba(255,240,206,0.5)';
      circle(r.x + px - 1, r.y + py - 1, 1.6, 'rgba(255,240,206,0.55)');
    }

    const inner = { x: r.x + 12, y: r.y + 13, w: BED.width - 24, h: BED.height - front - 24 };
    context.strokeStyle = 'rgba(0,0,0,0.28)';
    context.lineWidth = 2;
    roundRect(inner.x - 2, inner.y - 2, inner.w + 4, inner.h + 4, 8);
    context.stroke();

    if (!bed.tilled) {
      const grass = context.createLinearGradient(inner.x, inner.y, inner.x, inner.y + inner.h);
      grass.addColorStop(0, s.meadow);
      grass.addColorStop(1, s.foliage);
      context.fillStyle = grass;
      roundRect(inner.x, inner.y, inner.w, inner.h, 7);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.08)';
      for (let i = 0; i < 4; i += 1) {
        roundRect(inner.x + 8, inner.y + 9 + i * 16, inner.w - 16, 4, 2);
        context.fill();
      }
      context.strokeStyle = 'rgba(255,255,255,0.25)';
      context.lineWidth = 1.5;
      for (let i = 0; i < 9; i += 1) {
        const gx = inner.x + 12 + i * 12 + (i % 3) * 3;
        const gy = inner.y + inner.h - 6;
        context.beginPath();
        context.moveTo(gx, gy);
        context.quadraticCurveTo(gx - 3, gy - 8, gx - 4, gy - 13);
        context.moveTo(gx, gy);
        context.quadraticCurveTo(gx + 4, gy - 7, gx + 5, gy - 12);
        context.stroke();
      }
      if (hover) {
        context.strokeStyle = 'rgba(255,248,220,0.95)';
        context.lineWidth = 3;
        roundRect(r.x + 3, r.y + 3, BED.width - 6, BED.height - 6, 9);
        context.stroke();
      }
      return;
    }

    const soil = context.createLinearGradient(inner.x, inner.y, inner.x, inner.y + inner.h);
    if (bed.wet > 0) {
      soil.addColorStop(0, s.soilWet);
      soil.addColorStop(0.7, s.soilWet);
      soil.addColorStop(1, 'rgba(22,16,10,0.96)');
    } else {
      soil.addColorStop(0, s.soilDry);
      soil.addColorStop(1, 'rgba(50,32,18,0.97)');
    }
    context.fillStyle = soil;
    roundRect(inner.x, inner.y, inner.w, inner.h, 7);
    context.fill();

    const mound = context.createRadialGradient(inner.x + inner.w / 2, inner.y + inner.h * 0.45, 4, inner.x + inner.w / 2, inner.y + inner.h * 0.5, inner.w * 0.62);
    mound.addColorStop(0, bed.wet > 0 ? 'rgba(120,78,48,0.35)' : 'rgba(190,138,82,0.22)');
    mound.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = mound;
    roundRect(inner.x, inner.y, inner.w, inner.h, 7);
    context.fill();

    context.strokeStyle = bed.wet > 0 ? 'rgba(255,255,255,0.17)' : 'rgba(255,225,180,0.12)';
    context.lineWidth = 1.4;
    for (let i = 1; i < 5; i += 1) {
      const yy = inner.y + 8 + i * 9;
      context.beginPath();
      context.moveTo(inner.x + 5, yy);
      context.bezierCurveTo(inner.x + inner.w * 0.3, yy - 2, inner.x + inner.w * 0.66, yy + 2, inner.x + inner.w - 5, yy);
      context.stroke();
    }
    for (let i = 0; i < 7; i += 1) {
      const px = inner.x + 14 + ((i * 37) % (inner.w - 24));
      const py = inner.y + 14 + ((i * 23) % (inner.h - 22));
      circle(px, py, 1 + (i % 3) * 0.6, bed.wet > 0 ? 'rgba(255,255,255,0.13)' : 'rgba(255,225,180,0.18)');
    }
    if (bed.wet > 0) {
      context.fillStyle = 'rgba(255,255,255,0.12)';
      context.beginPath();
      context.ellipse(inner.x + inner.w * 0.68, inner.y + 8, 30, 5, -0.1, 0, Math.PI * 2);
      context.fill();
      for (let i = 0; i < 4; i += 1) {
        const dx = inner.x + 18 + i * 28;
        const dy = inner.y + inner.h - 13 - (i % 2) * 8;
        ellipse(dx, dy, 2.2, 3, 'rgba(170,220,248,0.6)');
        circle(dx - 1, dy - 1, 0.8, 'rgba(255,255,255,0.8)');
      }
    }
    if (s.key === 'winter' || state.frost) {
      context.fillStyle = 'rgba(246,251,255,0.55)';
      roundRect(inner.x + 2, inner.y + 1, inner.w - 4, 3.5, 2);
      context.fill();
      for (let i = 0; i < 6; i += 1) {
        ellipse(inner.x + 12 + i * 20, inner.y + 5 + (i % 2) * 3, 6, 2, 'rgba(246,251,255,0.4)');
      }
    }

    for (let i = 0; i < 3; i += 1) {
      const pipX = inner.x + 7 + i * 8;
      const pipY = inner.y + inner.h - 7;
      circle(pipX, pipY, 2.4, i < (bed.fertility || 0) ? '#d9b24c' : 'rgba(255,245,220,0.2)');
      if (i < (bed.fertility || 0)) circle(pipX - 0.6, pipY - 0.6, 0.8, 'rgba(255,255,255,0.7)');
    }
    if ((bed.fertility || 0) > 0) {
      for (let i = 0; i < 5; i += 1) {
        const fx = inner.x + 20 + ((i * 31 + col * 11) % (inner.w - 34));
        const fy = inner.y + 16 + ((i * 19 + row * 7) % (inner.h - 30));
        circle(fx, fy, 1.1, 'rgba(210,170,80,0.35)');
      }
    }

    if (bed.weed) drawWeed(inner, phase, age);
    if (bed.crop) drawCrop(state, bed, inner, age, phase);

    if (hover) {
      const glow = 0.55 + 0.35 * Math.sin(age * 7);
      context.strokeStyle = `rgba(255,248,220,${glow})`;
      context.lineWidth = 4;
      roundRect(r.x + 3, r.y + 3, BED.width - 6, BED.height - 6, 9);
      context.stroke();
    }
  }

  function drawWeed(inner, phase, age) {
    const wx = inner.x + inner.w - 27;
    const wy = inner.y + inner.h - 18;
    const sway = Math.sin(age * 2 + phase) * 2;
    for (let i = -1; i <= 1; i += 1) {
      context.strokeStyle = i === 0 ? '#6b9f4e' : '#5c8f4a';
      context.lineWidth = 2.5;
      context.beginPath();
      context.moveTo(wx, wy);
      context.quadraticCurveTo(wx + i * 12 + sway, wy - 14, wx + i * 16 + sway, wy - 22 - Math.abs(i) * 5);
      context.stroke();
      ellipse(wx + i * 13 + sway, wy - 17 - Math.abs(i) * 3, 5, 2.6, i === 0 ? '#7fb069' : '#6b9f4e');
    }
  }

  function leafShape(x, y, dir, colour, scale = 1) {
    context.fillStyle = colour;
    context.beginPath();
    context.ellipse(x + dir * 8 * scale, y, 8 * scale, 3.8 * scale, dir * 0.55, 0, Math.PI * 2);
    context.fill();
  }

  function drawCrop(state, bed, inner, age, phase) {
    const crop = CROPS[bed.crop.key];
    const vis = growthVisual(bed.crop.progress);
    const stage = vis.stage;
    const grow = vis.progress;
    const ready = stage === 4;
    const cx = inner.x + inner.w / 2;
    const baseY = inner.y + inner.h - 9;
    const bounce = Math.sin(age * 4 + phase) * (ready ? 2.8 : 1.1) * (0.4 + grow * 0.6);
    const sway = windSway(grow, phase, age) * ((crop.habit === 'stalk' ? 52 : 40) + grow * 14);
    const mood = moodOf(state);

    const sunSide = mood.phase < 0.5 ? 1 : -1;
    ellipse(cx + sunSide * (2 + grow * 4), baseY + 2, 20 + grow * 5, 5.5, `rgba(0,0,0,${0.2 + shadowStrength(mood) * 0.16})`);

    if (stage === 0) {
      const sprout = 1 + Math.sin(age * 3.4 + phase) * 0.06;
      ellipse(cx, baseY - 2, 15, 5, 'rgba(0,0,0,0.18)');
      ellipse(cx, baseY - 5, 13, 4, 'rgba(118,76,44,0.85)');
      circle(cx, baseY - 8, 3.2 * sprout, crop.colour);
      circle(cx - 1, baseY - 9, 1, 'rgba(255,255,255,0.55)');
      line(cx, baseY - 11, cx + 1, baseY - 15, crop.leaf, 1.5);
      return;
    }

    const tall = crop.habit === 'stalk';
    const plantH = (tall ? 25 : 17) + Math.pow(grow, 0.78) * (tall ? 42 : 32) + bounce * 0.4;
    const topY = baseY - plantH;
    const pulse = stagePulse(grow, age, phase);

    context.save();
    context.translate(cx, baseY);
    context.scale(pulse, pulse);
    context.translate(-cx, -baseY);
    context.strokeStyle = crop.leaf;
    context.lineWidth = tall ? 4 : 3;
    context.beginPath();
    context.moveTo(cx, baseY);
    context.quadraticCurveTo(cx + sway * 0.4, baseY - plantH * 0.6, cx + sway, topY);
    context.stroke();

    if (crop.key === 'tomato') {
      leafShape(cx, baseY - plantH * 0.38, -1, crop.leaf, 1.1);
      leafShape(cx, baseY - plantH * 0.38, 1, crop.leaf, 1.1);
      if (stage >= 2) {
        leafShape(cx + sway * 0.3, baseY - plantH * 0.62, -1, crop.leaf, 1.15);
        leafShape(cx + sway * 0.3, baseY - plantH * 0.66, 1, crop.leaf, 1.15);
      }
      if (stage >= 3) {
        const fruitY = topY + 12;
        const fruits = stage === 4 ? [[-12, 3], [12, 5], [0, 11]] : [[-10, 5], [10, 8]];
        for (const [dx, dy] of fruits) {
          circle(cx + dx + sway * 0.2, fruitY + dy, stage === 4 ? 7.5 : 6, '#d63b2c');
          circle(cx + dx - 2 + sway * 0.2, fruitY + dy - 2, 2.2, 'rgba(255,255,255,0.5)');
          leafShape(cx + dx + sway * 0.2, fruitY + dy - 6, 0.1, '#4f8f4a', 0.6);
        }
      }
    } else if (crop.key === 'carrot') {
      for (let i = 0; i < (stage >= 2 ? 6 : 4); i += 1) {
        const spread = -1.1 + i * 0.44;
        context.strokeStyle = i % 2 ? crop.leaf : '#6fae5a';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(cx + sway * 0.5, topY + 3);
        context.quadraticCurveTo(cx + spread * 18, topY - 8, cx + spread * 24, topY - 16 - (i % 3) * 4);
        context.stroke();
      }
      if (stage >= 3) {
        context.fillStyle = crop.colour;
        context.beginPath();
        context.moveTo(cx - 7, baseY - 5);
        context.lineTo(cx + 7, baseY - 5);
        context.lineTo(cx + 2, baseY - 17);
        context.closePath();
        context.fill();
        circle(cx, baseY - 15, 3, '#f6b25e');
      }
    } else if (crop.key === 'pumpkin') {
      if (stage >= 2) {
        context.strokeStyle = '#5d8a43';
        context.lineWidth = 2.5;
        context.beginPath();
        context.moveTo(cx, baseY - 4);
        context.bezierCurveTo(cx - 30, baseY - 6, cx + 32, baseY - 2, cx + 36, baseY - 12);
        context.stroke();
        for (let i = 0; i < 2; i += 1) {
          context.beginPath();
          context.arc(cx + 18 + i * 15, baseY - 9, 5, -1.2, 1.2);
          context.stroke();
        }
      }
      if (stage >= 3) {
        const r = stage === 4 ? 19 : 15;
        context.fillStyle = crop.colour;
        context.beginPath();
        context.ellipse(cx, baseY - r * 0.55, r, r * 0.72, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#c2702e';
        context.lineWidth = 1.6;
        for (let i = -1; i <= 1; i += 1) {
          context.beginPath();
          context.ellipse(cx + i * 6, baseY - r * 0.55, r * 0.86, r * 0.68, 0, -1.2, 1.2);
          context.stroke();
        }
        context.fillStyle = '#6b4a2a';
        context.fillRect(cx - 2, baseY - r - 8, 4, 8);
        leafShape(cx + 4, baseY - r - 9, 1, '#5d9c4c', 0.8);
      }
    } else if (crop.key === 'flower') {
      leafShape(cx, baseY - plantH * 0.35, -1, crop.leaf, 0.9);
      leafShape(cx, baseY - plantH * 0.5, 1, crop.leaf, 0.9);
      if (stage >= 2) {
        const petals = stage === 4 ? 7 : 5;
        const size = stage === 4 ? 7 : 5;
        for (let i = 0; i < petals; i += 1) {
          const a = (i / petals) * Math.PI * 2 + age * 0.3;
          circle(cx + sway + Math.cos(a) * size, topY + Math.sin(a) * size, stage === 4 ? 4.8 : 3.8, crop.colour);
        }
        circle(cx + sway, topY, stage === 4 ? 4.5 : 3.5, '#ffd54f');
      }
    } else if (crop.key === 'corn') {
      for (let i = 0; i < 4; i += 1) {
        const dir = i % 2 === 0 ? -1 : 1;
        leafShape(cx + sway * 0.4, baseY - plantH * (0.28 + i * 0.16), dir, i % 3 === 0 ? '#6fae5a' : crop.leaf, 1.5);
      }
      if (stage >= 3) {
        context.fillStyle = crop.colour;
        context.beginPath();
        context.ellipse(cx - 9 + sway, baseY - plantH * 0.58, 5, 11, -0.25, 0, Math.PI * 2);
        context.fill();
        context.beginPath();
        context.ellipse(cx + 10 + sway, baseY - plantH * 0.64, 5, 10, 0.2, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#e0a52e';
        context.lineWidth = 1;
        for (let i = 0; i < 4; i += 1) line(cx - 12 + sway, baseY - plantH * 0.58 - 6 + i * 4, cx - 5 + sway, baseY - plantH * 0.58 - 6 + i * 4, '#e0a52e', 1);
      }
      if (stage >= 4) {
        context.strokeStyle = crop.accent;
        context.lineWidth = 2;
        for (let i = -2; i <= 2; i += 1) line(cx + sway, topY, cx + sway + i * 5, topY - 12, crop.accent, 1.6);
      }
    } else if (crop.key === 'berry') {
      for (let i = 0; i < (stage >= 2 ? 7 : 4); i += 1) {
        const a = -0.6 + i * 0.22;
        leafShape(cx + sway * 0.3, baseY - plantH * (0.35 + (i % 3) * 0.18), i % 2 ? 1 : -1, crop.leaf, 1.2);
      }
      if (stage >= 3) {
        const berries = stage === 4 ? 8 : 5;
        for (let i = 0; i < berries; i += 1) {
          const bx = cx - 15 + (i * 11) % 31 + sway * 0.4;
          const by = baseY - plantH * 0.45 - Math.floor(i / 3) * 9;
          circle(bx, by, 3.2, crop.colour);
          circle(bx - 1, by - 1, 1, 'rgba(255,255,255,0.55)');
        }
      }
    } else if (crop.key === 'sunflower') {
      leafShape(cx + sway * 0.3, baseY - plantH * 0.32, -1, crop.leaf, 1.8);
      leafShape(cx + sway * 0.3, baseY - plantH * 0.55, 1, crop.leaf, 1.6);
      if (stage >= 2) {
        const headY = topY + 5;
        if (stage >= 3) {
          const petals = stage === 4 ? 14 : 10;
          for (let i = 0; i < petals; i += 1) {
            const a = (i / petals) * Math.PI * 2 + age * 0.16;
            context.fillStyle = i % 2 === 0 ? crop.colour : crop.accent;
            context.beginPath();
            context.ellipse(cx + sway + Math.cos(a) * 11, headY + Math.sin(a) * 11, 7, 3.8, a, 0, Math.PI * 2);
            context.fill();
          }
          circle(cx + sway, headY, stage === 4 ? 7.5 : 6, '#6b472e');
          for (let i = 0; i < 5; i += 1) circle(cx + sway + Math.cos(i * 2.4) * 3, headY + Math.sin(i * 2.4) * 3, 1, '#3d2a1a');
        } else {
          circle(cx + sway, headY, 5, '#8fae55');
        }
      }
    }

    if (ready) {
      const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(age * 5 + phase));
      context.strokeStyle = `rgba(255,244,150,${0.38 * tw})`;
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(cx, baseY - 10, 24, 30, 0, 0, Math.PI * 2);
      context.stroke();
      for (let i = 0; i < 3; i += 1) {
        const sx = cx - 20 + i * 20 + Math.sin(age * 2 + i + phase) * 3;
        const sy = topY - 12 + (i % 2) * 8 + Math.sin(age * 4 + i) * 3;
        star(sx, sy, 2.4 + 1.6 * tw, `rgba(255,244,150,${0.55 + 0.35 * tw})`);
      }
    }
    context.restore();
  }

  function drawFestival(state, age) {
    if (!state.festivalActive) return;
    const s = state.season;
    const x0 = GARDEN.x + 4;
    const x1 = GARDEN.x + GRID.cols * BED.width + (GRID.cols - 1) * GAP.x - 4;
    const y = GARDEN.y - 8;
    context.strokeStyle = 'rgba(90,62,32,0.6)';
    context.lineWidth = 1.4;
    context.beginPath();
    context.moveTo(x0, y);
    context.quadraticCurveTo((x0 + x1) / 2, y + 14, x1, y);
    context.stroke();
    const colours = ['#e77aa4', '#f2c94c', '#6fae5a', '#7aa7c7', '#e08a2e'];
    for (let i = 0; i < 18; i += 1) {
      const t = i / 17;
      const fx = x0 + (x1 - x0) * t;
      const fy = y + Math.sin(t * Math.PI) * 11 + 1;
      const sway = Math.sin(age * 2.2 + i) * 1.6;
      context.fillStyle = colours[i % colours.length];
      context.beginPath();
      context.moveTo(fx - 5, fy);
      context.lineTo(fx + 5, fy);
      context.lineTo(fx + sway, fy + 11);
      context.closePath();
      context.fill();
    }
    const label = `${state.event.name.toUpperCase()} · FESTIVAL DAY`;
    context.font = `700 10px ${FONT}`;
    const width = context.measureText(label).width + 34;
    const labelY = FIELD.height - BOT_H - 28;
    panel(FIELD.width / 2 - width / 2, labelY, width, 18, 'rgba(255,252,240,0.94)', s.accent, 9, 1.5);
    text(label, FIELD.width / 2, labelY + 13, 10, s.accent, 'center', 'bold');
    for (let i = 0; i < 3; i += 1) {
      const lx = GARDEN.x + 90 + i * 420;
      const ly = y - 4;
      circle(lx, ly, 3.4, '#ffe08a');
      context.strokeStyle = 'rgba(120,80,30,0.5)';
      context.lineWidth = 1;
      line(lx, ly - 3, lx, ly - 10, 'rgba(120,80,30,0.5)', 1);
    }
  }

  function drawFireflies(state, age) {
    const mood = moodOf(state);
    if (mood.night < 0.15 || state.settings?.reducedMotion) return;
    for (let i = 0; i < 22; i += 1) {
      const x = GARDEN.x + 20 + ((i * 137) % 920) + Math.sin(age * 0.5 + i) * 14;
      const y = GARDEN.y + 28 + ((i * 83) % 460) + Math.cos(age * 0.4 + i * 1.7) * 10;
      const glow = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(age * 2.6 + i));
      const radius = 5 + (i % 3) * 2;
      const grad = context.createRadialGradient(x, y, 0, x, y, radius * 3);
      grad.addColorStop(0, `rgba(255,244,160,${glow * mood.night})`);
      grad.addColorStop(1, 'rgba(255,244,160,0)');
      context.fillStyle = grad;
      context.fillRect(x - radius * 3, y - radius * 3, radius * 6, radius * 6);
      circle(x, y, 1.3, `rgba(255,250,190,${0.5 + glow * 0.5})`);
    }
  }

  function drawPlayer(state, age) {
    const p = state.player;
    const s = state.season;
    const mood = moodOf(state);
    const bob = Math.sin(age * 6) * (p.swing > 0 ? 2.4 : 1.1);
    const y = p.y + bob;
    ellipse(p.x, p.y + 21, 17, 5, 'rgba(0,0,0,0.26)');

    if (mood.lantern > 0.15) {
      const glow = context.createRadialGradient(p.x + 16, y - 6, 2, p.x + 16, y - 6, 58);
      glow.addColorStop(0, `rgba(255,214,120,${0.34 * mood.lantern})`);
      glow.addColorStop(1, 'rgba(255,214,120,0)');
      context.fillStyle = glow;
      context.fillRect(p.x - 44, y - 66, 120, 120);
      circle(p.x + 16, y - 6, 3.2, `rgba(255,238,178,${0.7 + mood.lantern * 0.3})`);
      context.strokeStyle = 'rgba(80,58,30,0.7)';
      context.lineWidth = 1.4;
      line(p.x + 16, y - 9, p.x + 16, y - 15, 'rgba(80,58,30,0.7)', 1.4);
    }

    context.fillStyle = '#4a3a52';
    context.fillRect(p.x - 10, y + 5, 7, 13);
    context.fillRect(p.x + 3, y + 5, 7, 13);
    context.fillStyle = '#6b4a2a';
    roundRect(p.x - 12, y + 15, 9, 5, 2);
    context.fill();
    roundRect(p.x + 3, y + 15, 9, 5, 2);
    context.fill();

    context.fillStyle = s.accent;
    roundRect(p.x - 12, y - 7, 24, 24, 7);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(p.x - 7, y - 2, 14, 10, 3);
    context.fill();
    context.fillStyle = 'rgba(0,0,0,0.15)';
    context.fillRect(p.x - 1, y + 4, 2, 10);
    context.fillStyle = '#c46f45';
    roundRect(p.x - 13, y - 5, 26, 5, 2.5);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(p.x - 10, y - 5, 12, 1.6, 1);
    context.fill();
    context.fillStyle = '#8a5a2e';
    roundRect(p.x + 8, y + 2, 8, 9, 3);
    context.fill();
    context.strokeStyle = '#c9a05f';
    context.lineWidth = 1.4;
    context.beginPath();
    context.moveTo(p.x + 12, y + 2);
    context.quadraticCurveTo(p.x + 16, y - 4, p.x + 12, y - 8);
    context.stroke();

    context.fillStyle = '#f2c77a';
    context.fillRect(p.x - 15, y - 15, 30, 4);
    context.beginPath();
    context.arc(p.x, y - 14, 10, Math.PI, 0);
    context.fill();
    context.fillStyle = '#d9a441';
    context.fillRect(p.x - 10, y - 16, 20, 3);

    context.fillStyle = '#f7d9b0';
    circle(p.x, y - 4, 8.5);
    context.fillStyle = '#3a2f2a';
    circle(p.x + (p.facing > 0 ? 3 : -3), y - 6, 1.6);
    circle(p.x + (p.facing > 0 ? 7 : -7), y - 6, 1.3);
    context.strokeStyle = '#3a2f2a';
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(p.x - 2 + (p.facing > 0 ? 2 : -2), y - 1);
    context.quadraticCurveTo(p.x + (p.facing > 0 ? 3 : -3), y + 2, p.x + 3 + (p.facing > 0 ? 2 : -2), y - 1);
    context.stroke();

    drawTool(state, p, y, age);
  }

  function drawTool(state, p, y, age) {
    const swingT = p.swing > 0 ? Math.sin((p.swing / 0.22) * Math.PI) : 0;
    const hx = p.x + 14 + swingT * 7;
    const hy = y - 4 - swingT * 8;
    if (p.tool === 'water') {
      const can = state.tools?.water ?? 1;
      const body = can >= 3 ? '#b9dcf5' : can >= 2 ? '#b98555' : '#7aa7c7';
      const shade = can >= 3 ? '#7fa9c8' : can >= 2 ? '#8a5a2e' : '#5c84a0';
      context.save();
      context.translate(hx, hy);
      context.rotate(-0.5 - swingT * 0.5);
      context.fillStyle = body;
      roundRect(-7, -14, 21, 15, 4);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.22)';
      roundRect(-5, -12, 12, 3, 1.5);
      context.fill();
      context.fillStyle = shade;
      roundRect(-2, -18, 10, 5, 2);
      context.fill();
      context.strokeStyle = shade;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(14, -12);
      context.lineTo(23, -3);
      context.stroke();
      if (can >= 3) {
        for (let i = 0; i < 3; i += 1) circle(-4 + i * 4, -6 + (i % 2) * 4, 1.2, 'rgba(255,255,255,0.72)');
      }
      context.restore();
      context.fillStyle = 'rgba(126,195,232,0.95)';
      for (let i = 1; i <= 3; i += 1) circle(hx + 19 + i * 6, hy + i * i * 1.4, 2.1);
      context.strokeStyle = 'rgba(126,195,232,0.55)';
      context.lineWidth = 1.4;
      context.beginPath();
      context.moveTo(hx + 18, hy);
      context.quadraticCurveTo(hx + 28, hy + 3, hx + 39, hy + 13);
      context.stroke();
    } else if (p.tool === 'hoe') {
      context.save();
      context.translate(hx, hy);
      context.rotate(-0.4 - swingT * 0.6);
      context.strokeStyle = '#8a6b4a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(4, 4);
      context.lineTo(10, -16);
      context.stroke();
      context.fillStyle = '#6b6b7a';
      roundRect(5, -19, 15, 5, 2);
      context.fill();
      context.restore();
    } else {
      const snips = state.tools?.harvest ?? 1;
      const metal = snips >= 3 ? '#d9b24c' : snips >= 2 ? '#aab4c4' : '#6b6b7a';
      context.save();
      context.translate(hx, hy);
      context.rotate(-0.3 - swingT * 0.4);
      context.fillStyle = '#c9a05f';
      context.beginPath();
      context.ellipse(4, 3, 10, 7, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#a07c44';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(4, 0, 9, Math.PI, 0);
      context.stroke();
      context.strokeStyle = metal;
      context.lineWidth = 2;
      line(12, -10, 18, -2, metal, 2);
      line(16, -10, 22, -3, metal, 2);
      circle(12, -11, 2.2, metal);
      circle(16, -11, 2.2, metal);
      context.restore();
    }
  }

  function drawCombo(state) {
    const c = state.combo;
    const p = state.player;
    if (!c || c.count < 2 || c.timer <= 0) return;
    const mult = comboMultiplier(c.count);
    const w = 126;
    const h = 32;
    const x = FIELD.width / 2 - w / 2;
    const y = 82;
    const alpha = clamp(c.timer / 0.35, 0, 1);
    context.globalAlpha = alpha;
    panel(x, y, w, h, 'rgba(74,50,22,0.88)', '#f2c94c', 9, 1.5);
    text(`COMBO ×${mult.toFixed(1)}`, x + 10, y + 13, 10, '#fff3b0', 'left', 'bold');
    text(`${c.count} picks`, x + w - 10, y + 13, 8.6, '#ffe6a8', 'right', 'bold');
    const t = clamp(c.timer / COMBO_WINDOW, 0, 1);
    panel(x + 10, y + 19, w - 20, 5, 'rgba(0,0,0,0.3)', null, 2.5, 0);
    context.fillStyle = t > 0.35 ? '#f2c94c' : '#e0663a';
    roundRect(x + 10, y + 19, Math.max(3, (w - 20) * t), 5, 2.5);
    context.fill();
    context.globalAlpha = 1;
  }

  function drawWeather(state) {
    const bits = weatherBits(state.weather, state.season.key, state.time, state.frost);
    const list = state.settings?.reducedMotion ? bits.filter((_, i) => i % 2 === 0) : bits;
    for (const b of list) {
      context.save();
      context.translate(b.x, b.y);
      context.rotate(b.rot);
      if (b.kind === 'petal') {
        context.fillStyle = b.color;
        context.globalAlpha = b.alpha;
        context.beginPath();
        context.ellipse(0, 0, b.size, b.size * 0.5, 0, 0, Math.PI * 2);
        context.fill();
      } else if (b.kind === 'leaf') {
        context.fillStyle = b.color;
        context.globalAlpha = b.alpha;
        context.beginPath();
        context.ellipse(0, 0, b.size, b.size * 0.45, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = 'rgba(0,0,0,0.15)';
        context.lineWidth = 1;
        line(-b.size * 0.7, 0, b.size * 0.7, 0, 'rgba(0,0,0,0.15)', 1);
      } else if (b.kind === 'snow') {
        context.fillStyle = b.color;
        context.globalAlpha = b.alpha;
        circle(0, 0, b.size, b.color);
      } else if (b.kind === 'butterfly') {
        context.globalAlpha = b.alpha;
        const flap = 0.45 + 0.55 * Math.abs(Math.sin(state.time * 7 + b.x));
        context.fillStyle = b.color;
        context.beginPath();
        context.ellipse(-b.size * 0.8, 0, b.size * 1.1 * flap, b.size * 0.7, -0.5, 0, Math.PI * 2);
        context.ellipse(b.size * 0.8, 0, b.size * 1.1 * flap, b.size * 0.7, 0.5, 0, Math.PI * 2);
        context.fill();
      } else {
        context.globalAlpha = b.alpha;
        context.fillStyle = b.color;
        circle(0, 0, b.size * 0.7, b.color);
      }
      context.restore();
    }
    context.globalAlpha = 1;
  }

  function drawParticles(state) {
    const list = state.particles.list;
    const reduce = state.settings?.reducedMotion;
    for (let i = 0; i < list.length; i += 1) {
      if (reduce && i % 2 === 1) continue;
      const p = list[i];
      if (!p || !p.active || p.kind === 'coinFly') continue;
      const t = p.age / p.life;
      const alpha = 1 - t;
      if (p.kind === 'water') {
        context.fillStyle = `rgba(126,195,232,${alpha})`;
        circle(p.x, p.y, p.size * (1 - t * 0.4), `rgba(126,195,232,${alpha})`);
      } else if (p.kind === 'leaf') {
        context.fillStyle = p.hue || '#7fb069';
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.spin);
        context.globalAlpha = alpha;
        context.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
        context.restore();
        context.globalAlpha = 1;
      } else if (p.kind === 'sparkle') {
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.spin);
        star(0, 0, p.size, `rgba(255,244,150,${alpha})`);
        context.restore();
      } else if (p.kind === 'coin' || p.kind === 'coinFly') {
        const squash = Math.abs(Math.sin(p.spin));
        context.fillStyle = `rgba(242,201,76,${alpha})`;
        context.beginPath();
        context.ellipse(p.x, p.y, 6 * (0.3 + squash * 0.7), 6, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = `rgba(200,155,46,${alpha})`;
        context.lineWidth = 1.2;
        context.stroke();
      } else if (p.kind === 'soil') {
        circle(p.x, p.y, p.size, `rgba(120,78,45,${alpha})`);
      } else if (p.kind === 'pop') {
        context.strokeStyle = `rgba(255,244,150,${alpha * 0.9})`;
        context.lineWidth = 3 * (1 - t);
        context.beginPath();
        context.arc(p.x, p.y, p.size + t * 34, 0, Math.PI * 2);
        context.stroke();
      } else if (p.kind === 'text') {
        text(p.text, p.x, p.y, p.size, `rgba(255,244,176,${alpha})`, 'center', 'bold');
      } else if (p.kind === 'confetti') {
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.spin);
        context.globalAlpha = alpha;
        context.fillStyle = p.hue || '#f2c94c';
        context.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
        context.restore();
        context.globalAlpha = 1;
      } else if (p.kind === 'heart') {
        context.globalAlpha = alpha;
        heart(p.x, p.y, p.size * 0.8, `rgba(255,140,178,${alpha})`);
        context.globalAlpha = 1;
      }
    }
  }

  function drawFlyingCoins(state) {
    const list = state.particles.list;
    for (let i = 0; i < list.length; i += 1) {
      const p = list[i];
      if (!p || !p.active || p.kind !== 'coinFly') continue;
      const t = p.age / p.life;
      const alpha = 1 - t * 0.8;
      const squash = Math.abs(Math.sin(p.spin + t * 5));
      context.fillStyle = `rgba(255,222,96,${alpha})`;
      context.beginPath();
      context.ellipse(p.x, p.y, 7 * (0.25 + squash * 0.75), 7, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = `rgba(190,140,30,${alpha})`;
      context.lineWidth = 1.4;
      context.stroke();
    }
  }

  function drawCalendar(state) {
    const r = calendarRect();
    const weather = weatherForDay(state.season.key, state.day, state.frost);
    panel(r.x, r.y, r.w, r.h, 'rgba(255,252,240,0.95)', state.season.wood, 13, 2);
    text('CALENDAR', r.x + 12, r.y + 17, 12, '#8a6a3a', 'left', 'bold');
    text(`${weather.glyph} ${weather.short}`, r.x + r.w - 12, r.y + 17, 9, '#8a6a3a', 'right', 'bold');
    text(`Day ${yearDay(state.day)} · ${state.inSeason}/${DAYS_PER_SEASON} ${state.season.name}`, r.x + 12, r.y + 33, 11.5, '#5b4a33', 'left', 'bold');
    text(lightLabel(moodOf(state)), r.x + r.w - 12, r.y + 33, 8.5, '#a08a62', 'right');

    const stripX = r.x + 12;
    const stripY = r.y + 43;
    const cell = 64;
    for (let i = 0; i < SEASONS.length; i += 1) {
      const season = SEASONS[i];
      const cx = stripX + i * (cell + 4);
      const active = i === state.seasonIndex;
      panel(cx, stripY, cell, 19, active ? '#fff2cf' : 'rgba(0,0,0,0.045)', active ? '#d9a441' : null, 6, active ? 2 : 0);
      context.fillStyle = active ? season.accent : '#a49a86';
      circle(cx + 9, stripY + 9.5, 4, active ? season.accent : '#a49a86');
      text(season.name, cx + 17, stripY + 13, 9.5, active ? '#4a3a20' : '#8a8070', 'left', active ? 'bold' : '');
    }
  }

  function drawCoins(state) {
    const r = coinsRect();
    panel(r.x, r.y, r.w, r.h, 'rgba(255,252,240,0.95)', '#d9a441', 13, 2);
    circle(r.x + 22, r.y + 20, 11, '#f2c94c');
    context.strokeStyle = '#c89b2e';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(r.x + 22, r.y + 20, 11, 0, Math.PI * 2);
    context.stroke();
    text('¢', r.x + 22, r.y + 25, 13, '#8a5a1e', 'center', 'bold');
    text(coinLabel(state.coins), r.x + 40, r.y + 26, 19, '#6b4a20', 'left', 'bold');
    text('market purse', r.x + r.w - 12, r.y + 14, 8.5, '#a08a62', 'right', 'bold');
  }

  function drawSleep(state, hover) {
    const r = sleepRect();
    panel(r.x, r.y, r.w, r.h, hover ? '#e8d8b8' : 'rgba(255,252,240,0.95)', state.season.wood, 12, 2);
    text('Sleep  ▸', r.x + r.w / 2, r.y + 21, 14, '#4a3a20', 'center', 'bold');
    text('N', r.x + r.w - 12, r.y + 20, 9, '#b0a68f', 'right', 'bold');
  }

  function drawVillagerPortrait(x, y, villager, age, scale = 1) {
    const v = villager || villagerByKey('marigold');
    ellipse(x, y + 13 * scale, 13 * scale, 4.5 * scale, 'rgba(0,0,0,0.2)');
    context.fillStyle = v.shirt;
    roundRect(x - 9 * scale, y - 2 * scale, 18 * scale, 15 * scale, 5 * scale);
    context.fill();
    context.fillStyle = v.skin;
    circle(x, y, 9.5 * scale, v.skin);
    context.fillStyle = v.hair;
    context.beginPath();
    context.arc(x, y - 1 * scale, 9.6 * scale, Math.PI, 0);
    context.fill();
    circle(x - 6 * scale, y - 1 * scale, 3 * scale, v.hair);
    circle(x + 6 * scale, y - 1 * scale, 3 * scale, v.hair);
    context.fillStyle = v.hat;
    roundRect(x - 11 * scale, y - 12 * scale, 22 * scale, 5 * scale, 2 * scale);
    context.fill();
    if (v.role === 'Baker') {
      context.fillStyle = '#fff3d6';
      context.beginPath();
      context.arc(x, y - 12 * scale, 8 * scale, Math.PI, 0);
      context.fill();
    } else if (v.role === 'Beekeeper') {
      context.fillStyle = 'rgba(230,213,156,0.75)';
      roundRect(x - 10 * scale, y - 12 * scale, 20 * scale, 18 * scale, 4 * scale);
      context.fill();
    } else {
      context.beginPath();
      context.arc(x, y - 10 * scale, 6.5 * scale, Math.PI, 0);
      context.fill();
    }
    context.fillStyle = '#3a2f2a';
    const blink = Math.sin(age * 1.7) > 0.96 ? 0.4 : 1;
    circle(x - 3 * scale, y - 1 * scale, 1.5 * scale * blink, '#3a2f2a');
    circle(x + 3 * scale, y - 1 * scale, 1.5 * scale * blink, '#3a2f2a');
    context.strokeStyle = '#3a2f2a';
    context.lineWidth = 1.1 * scale;
    context.beginPath();
    context.moveTo(x - 3 * scale, y + 4 * scale);
    context.quadraticCurveTo(x, y + 6 * scale, x + 3 * scale, y + 4 * scale);
    context.stroke();
  }

  function drawOrder(state, age, hover) {
    const order = state.order;
    if (!order) return;
    const r = orderRect();
    const v = villagerByKey(order.villager);
    const level = heartLevel(state, order.villager);
    const favorite = CROPS[v.favorite];
    panel(r.x, r.y, r.w, r.h, 'rgba(255,252,240,0.96)', '#c9a05f', 14, 2);
    drawVillagerPortrait(r.x + 27, r.y + 47, v, age, 0.94);
    text(v.name, r.x + 49, r.y + 17, 12, '#8a6a3a', 'left', 'bold');
    text(v.role, r.x + 49, r.y + 30, 9, '#a08a62', 'left');
    for (let i = 0; i < 5; i += 1) {
      const hx = r.x + r.w - 16 - (4 - i) * 13;
      heart(hx, r.y + 22, 3.4, i < level ? '#d96a8a' : 'rgba(0,0,0,0.12)');
    }
    const crop = CROPS[order.crop];
    text(`${order.count} × ${crop.name}`, r.x + 49, r.y + 50, 12.5, '#4a3a20', 'left', 'bold');
    text(`reward ${order.reward}¢`, r.x + 49, r.y + 66, 12, '#b8862e', 'left', 'bold');
    text(truncate(v.note, 36), r.x + 14, r.y + 88, 8.6, '#8a8070', 'left');
    text(`gift: ${favorite.name} ${state.basket[v.favorite] > 0 ? 'ready' : '—'}`, r.x + r.w - 14, r.y + 88, 8.4, '#a08a62', 'right');

    const canFulfill = state.basket[order.crop] >= order.count && !order.delivered;
    const deliver = orderDeliverRect();
    const label = order.delivered ? 'Delivered!' : canFulfill ? 'Deliver' : `${state.basket[order.crop]}/${order.count} basket`;
    context.fillStyle = order.delivered ? '#c9d6b0' : hover && hover.id === 'order' ? '#f2d9a0' : '#fff7e6';
    roundRect(deliver.x, deliver.y, deliver.w, deliver.h, 8);
    context.fill();
    context.strokeStyle = '#c9a05f';
    context.lineWidth = 1.4;
    roundRect(deliver.x, deliver.y, deliver.w, deliver.h, 8);
    context.stroke();
    text(label, deliver.x + deliver.w / 2, deliver.y + 16, 10, '#6b4a20', 'center', 'bold');

    const gift = orderGiftRect();
    const canGift = !state.giftsToday[v.key] && state.basket[v.favorite] > 0;
    context.fillStyle = state.giftsToday[v.key] ? 'rgba(0,0,0,0.05)' : canGift ? '#ffe7ef' : 'rgba(0,0,0,0.04)';
    roundRect(gift.x, gift.y, gift.w, gift.h, 8);
    context.fill();
    context.strokeStyle = canGift ? '#d96a8a' : '#d8ccb8';
    context.lineWidth = 1.4;
    roundRect(gift.x, gift.y, gift.w, gift.h, 8);
    context.stroke();
    text(state.giftsToday[v.key] ? 'Gifted' : 'Gift ♥', gift.x + gift.w / 2, gift.y + 16, 9.6, canGift ? '#a04664' : '#a08a62', 'center', 'bold');
    text('click the card for the village journal', r.x + r.w / 2, r.y + 146, 7.4, '#b0a68f', 'center');
  }

  function drawEvent(state) {
    const e = state.event || eventForSeason(state.season);
    const r = eventRect();
    const festival = state.festivalActive;
    panel(r.x, r.y, r.w, r.h, festival ? 'rgba(255,248,225,0.98)' : 'rgba(255,250,236,0.9)', e.accent, 14, festival ? 3 : 2);
    context.fillStyle = festival ? `${e.accent}33` : `${e.accent}22`;
    roundRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 13);
    context.fill();
    circle(r.x + 25, r.y + 27, 16, `${e.accent}${festival ? '55' : '33'}`);
    text(e.glyph || '✦', r.x + 25, r.y + 33, 19, e.accent, 'center', 'bold');
    text(festival ? 'FESTIVAL TODAY' : 'SEASON FESTIVAL', r.x + 48, r.y + 17, 8.5, festival ? e.accent : '#a08a62', 'left', 'bold');
    text(e.name, r.x + 48, r.y + 35, 14, '#4a3a20', 'left', 'bold');
    text(truncate(e.tagline, 40), r.x + 14, r.y + 55, 8.8, '#6b5a3a', 'left');
    const next = nextFestivalDay(state.day);
    text(festival ? 'Celebrate all day — sales +20%' : `Festival in ${next - state.day} day${next - state.day === 1 ? '' : 's'}`, r.x + 14, r.y + 69, 8.4, festival ? '#a04664' : '#a08a62', 'left', 'bold');
    text('J', r.x + r.w - 12, r.y + 69, 8.4, '#a08a62', 'right', 'bold');
  }

  function drawAlmanac(state) {
    const r = almanacRect();
    panel(r.x, r.y, r.w, r.h, 'rgba(255,252,240,0.94)', '#c9a05f', 14, 2);
    text('SEASON ALMANAC', r.x + 14, r.y + 20, 13, '#8a6a3a', 'left', 'bold');
    const loved = CROP_KEYS.filter((k) => seasonLoves(CROPS[k], state.season)).map((k) => CROPS[k].name);
    text(loved.length ? `Loves ${state.season.name}: ${loved.join(', ')}` : 'No crop loves this season', r.x + 14, r.y + 36, 9.2, loved.length ? '#3f7a3f' : '#9a8f7a', 'left', 'bold');
    for (let i = 0; i < CROP_KEYS.length; i += 1) {
      const key = CROP_KEYS[i];
      const crop = CROPS[key];
      const col = i < 4 ? 0 : 1;
      const row = i < 4 ? i : i - 4;
      const cx = r.x + 14 + col * 108;
      const cy = r.y + 58 + row * 19;
      if (seasonLoves(crop, state.season)) panel(cx - 3, cy - 12, 102, 17, 'rgba(255,244,150,0.45)', null, 5, 0);
      drawSeedIcon(crop, cx + 7, cy - 1, 0.7);
      text(crop.short, cx + 18, cy, 9.5, '#4a3a20', 'left', 'bold');
      text(`${crop.sell}¢`, cx + 92, cy, 9, seasonLoves(crop, state.season) ? '#3f7a3f' : '#8a6a3a', 'right', 'bold');
    }
  }

  function drawLedger(state) {
    const r = ledgerRect();
    panel(r.x, r.y, r.w, r.h, 'rgba(255,252,240,0.94)', '#c9a05f', 14, 2);
    text('GARDEN LEDGER', r.x + 14, r.y + 19, 13, '#8a6a3a', 'left', 'bold');
    text(`♛ ${achievementCount(state)}/${ACHIEVEMENTS.length}`, r.x + r.w - 14, r.y + 19, 9.5, '#b8862e', 'right', 'bold');
    const planted = state.beds.flat().filter((b) => b.crop).length;
    const hearts = Object.values(state.hearts || {}).reduce((sum, n) => sum + n, 0);
    const rows = [
      ['Crops growing', `${planted} of ${GRID.cols * GRID.rows}`],
      ['Harvested', `${state.stats.harvested}`],
      ['Gold crops', `${state.stats.goldHarvest || 0}`],
      ['Orders filled', `${state.stats.orders}`],
      ['Village hearts', `${hearts}`],
      ['Market earned', `${state.stats.sold}¢`],
    ];
    for (let i = 0; i < rows.length; i += 1) {
      const ry = r.y + 39 + i * 15;
      text(rows[i][0], r.x + 14, ry, 9.4, '#8a8070', 'left');
      text(rows[i][1], r.x + r.w - 14, ry, 9.9, '#4a3a20', 'right', 'bold');
    }
  }

  function drawToolIcon(t, x, y) {
    if (t.key === 'water') {
      context.fillStyle = '#7aa7c7';
      roundRect(x - 9, y - 8, 17, 12, 3);
      context.fill();
      context.fillStyle = '#5c84a0';
      context.fillRect(x + 4, y - 11, 6, 4);
      context.strokeStyle = '#5c84a0';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x + 9, y - 6);
      context.lineTo(x + 14, y - 1);
      context.stroke();
      circle(x + 15, y + 3, 2.5, '#7ec3e8');
    } else if (t.key === 'hoe') {
      context.strokeStyle = '#8a6b4a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x - 6, y + 6);
      context.lineTo(x, y - 9);
      context.stroke();
      context.fillStyle = '#6b6b7a';
      roundRect(x - 4, y - 13, 13, 4, 2);
      context.fill();
    } else if (t.key === 'feed') {
      context.fillStyle = '#8a5a33';
      roundRect(x - 10, y - 4, 20, 13, 4);
      context.fill();
      context.fillStyle = '#6b422a';
      roundRect(x - 10, y - 4, 20, 4, 2);
      context.fill();
      context.strokeStyle = '#c9a05f';
      context.lineWidth = 1.6;
      context.beginPath();
      context.arc(x, y - 4, 8, Math.PI, 0);
      context.stroke();
      for (let i = 0; i < 3; i += 1) circle(x - 5 + i * 5, y + 3, 1.4, '#d9b24c');
    } else {
      context.strokeStyle = '#6b6b7a';
      context.lineWidth = 2.5;
      context.beginPath();
      context.moveTo(x - 2, y - 9);
      context.lineTo(x - 8, y + 6);
      context.moveTo(x + 2, y - 9);
      context.lineTo(x + 8, y + 6);
      context.stroke();
      circle(x - 2, y - 9, 3, '#6b6b7a');
      circle(x + 2, y - 9, 3, '#6b6b7a');
    }
  }

  function drawSeedIcon(crop, x, y, scale = 1) {
    context.fillStyle = crop.colour;
    circle(x, y - 4 * scale, 7 * scale, crop.colour);
    context.strokeStyle = crop.leaf;
    context.lineWidth = 2 * scale;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x, y + 6 * scale);
    context.stroke();
    context.fillStyle = crop.leaf;
    context.beginPath();
    context.ellipse(x - 3 * scale, y - 8 * scale, 5 * scale, 2.5 * scale, -0.6, 0, Math.PI * 2);
    context.fill();
  }

  function drawBasket(state, x, y) {
    context.fillStyle = '#c9a05f';
    roundRect(x, y - 10, 36, 23, 6);
    context.fill();
    context.strokeStyle = '#a07c44';
    context.lineWidth = 2;
    roundRect(x, y - 10, 36, 23, 6);
    context.stroke();
    context.strokeStyle = '#a07c44';
    context.beginPath();
    context.arc(x + 18, y - 10, 12, Math.PI, 0);
    context.stroke();
    const fill = CROP_KEYS.filter((k) => state.basket[k] > 0);
    for (let i = 0; i < Math.min(fill.length, 7); i += 1) {
      const k = fill[i];
      circle(x + 7 + (i % 4) * 8, y - 4 + Math.floor(i / 4) * 8, 3.2, CROPS[k].colour);
    }
  }

  function drawToolbar(state, hover) {
    const y = BAR_Y + 8;
    panel(8, BAR_Y - 8, FIELD.width - 16, BOT_H - 8, 'rgba(255,252,240,0.97)', '#c9a05f', 14, 2);

    for (let i = 0; i < TOOLS.length; i += 1) {
      const t = TOOLS[i];
      const rect = toolRect(i);
      const active = state.player.tool === t.key;
      panel(rect.x, rect.y, rect.w, rect.h, active ? '#fff2cf' : 'rgba(0,0,0,0.05)', active ? '#d9a441' : null, 10, active ? 3 : 0);
      drawToolIcon(t, rect.x + 21, y + 21);
      text(t.label, rect.x + 36, y + 19, 9.5, active ? '#6b4a20' : '#8a8070', 'left', 'bold');
      if (t.key === 'feed') {
        text(`[4] ${state.compost}`, rect.x + 36, y + 33, 8.2, state.compost > 0 ? '#a06a2e' : '#b05a3a', 'left', 'bold');
        for (let p = 0; p < 3; p += 1) circle(rect.x + 9 + p * 6, rect.y + rect.h - 6, 2, p < Math.min(3, state.compost) ? '#8a5a33' : 'rgba(0,0,0,0.12)');
      } else {
        text(`[${i + 1}] lv${toolLevel(state, t.key)}`, rect.x + 36, y + 33, 8.2, '#a08a62', 'left', 'bold');
        const info = toolInfo(state, t.key);
        const pips = TOOL_LEVELS[t.key].length;
        for (let p = 0; p < pips; p += 1) circle(rect.x + 9 + p * 6, rect.y + rect.h - 6, 2, p < info.level ? '#d9a441' : 'rgba(0,0,0,0.12)');
      }
    }

    for (let i = 0; i < CROP_KEYS.length; i += 1) {
      const key = CROP_KEYS[i];
      const crop = CROPS[key];
      const rect = seedRect(i);
      const active = state.player.seed === key && state.player.tool === 'seed';
      panel(rect.x, rect.y, rect.w, rect.h, active ? '#fff2cf' : 'rgba(0,0,0,0.05)', active ? '#d9a441' : null, 10, active ? 3 : 0);
      drawSeedIcon(crop, rect.x + 15, y + 18, 0.78);
      text(`${state.seeds[key]}`, rect.x + rect.w - 5, y + 13, 9.5, '#6b4a20', 'right', 'bold');
      text(crop.short, rect.x + rect.w / 2, y + 33, 9, '#5b4a33', 'center', 'bold');
      if (state.seeds[key] === 0) {
        context.fillStyle = 'rgba(255,255,255,0.45)';
        roundRect(rect.x, rect.y, rect.w, rect.h, 10);
        context.fill();
      }
    }

    const basket = basketRect();
    const total = CROP_KEYS.reduce((sum, k) => sum + state.basket[k], 0);
    panel(basket.x, basket.y, basket.w, basket.h, hover && hover.id === 'market' ? '#f2e3c4' : 'rgba(0,0,0,0.05)', null, 10, 0);
    drawBasket(state, basket.x + 9, y + 22);
    text('BASKET', basket.x + 50, y + 15, 9, '#8a6a3a', 'left', 'bold');
    text(`${total} item${total === 1 ? '' : 's'}`, basket.x + 50, y + 30, 11.5, '#4a3a20', 'left', 'bold');
    text('K market', basket.x + 50, y + 41, 7.6, '#a08a62', 'left');

    const sell = sellRect();
    button(state, 'Sell', sell.x, sell.y, sell.w, hover && hover.id === 'sell');
    const shopBtn = shopButtonRect();
    button(state, 'Shop', shopBtn.x, shopBtn.y, shopBtn.w, hover && hover.id === 'shop');
    drawGoal(state);
  }

  function button(state, label, x, y, w, on) {
    panel(x, y, w, 46, on ? '#e8d8b8' : '#fff7e6', '#c9a05f', 10, 2);
    text(label, x + w / 2, y + 28, 13, '#6b4a20', 'center', 'bold');
  }

  function drawGoal(state) {
    const r = goalRect();
    const pct = clamp(state.stats.sold / MARKET_GOAL, 0, 1);
    panel(r.x, r.y, r.w, r.h, state.won ? '#e6f2d9' : 'rgba(0,0,0,0.05)', state.won ? '#7aa05a' : '#c9a05f', 10, 2);
    text(state.won ? 'GOAL MET!' : 'MARKET GOAL', r.x + 9, r.y + 13, 9, state.won ? '#3f7a3f' : '#8a6a3a', 'left', 'bold');
    text(`${Math.min(state.stats.sold, MARKET_GOAL)}/${MARKET_GOAL}¢`, r.x + r.w - 9, r.y + 13, 9, '#6b4a20', 'right', 'bold');
    const barX = r.x + 9;
    const barY = r.y + 19;
    const barW = r.w - 18;
    panel(barX, barY, barW, 8, 'rgba(0,0,0,0.12)', null, 4, 0);
    context.fillStyle = state.won ? '#6fae5a' : '#e0b34c';
    roundRect(barX, barY, Math.max(4, barW * pct), 8, 4);
    context.fill();
    for (let i = 1; i < 4; i += 1) {
      line(barX + (barW / 4) * i, barY, barX + (barW / 4) * i, barY + 8, 'rgba(255,255,255,0.45)', 1);
    }
    text(`${Math.round(pct * 100)}%`, r.x + 9, r.y + 41, 9.5, state.won ? '#3f7a3f' : '#8a6a3a', 'left', 'bold');
    const multi = comboMultiplier(state.combo.count);
    text(multi > 1 ? `combo ×${multi.toFixed(1)}` : 'combo ready', r.x + r.w - 9, r.y + 41, 9, multi > 1 ? '#a05a1e' : '#a08a62', 'right', 'bold');
  }

  function drawHint(label, mouse) {
    if (!label) return;
    context.fillStyle = 'rgba(30,24,14,0.8)';
    roundRect(mouse.x + 14, mouse.y - 8, label.length * 7.2 + 18, 24, 8);
    context.fill();
    text(label, mouse.x + 23, mouse.y + 7, 12.5, '#fff7e6', 'left');
  }

  function hoverLabel(state, hover) {
    if (!hover) return null;
    const bed = hover.bed;
    if (!bed) return null;
    const soil = `soil ${bed.fertility}/3`;
    if (state.player.tool === 'water') return bed.wet > 0 ? `Already soaked · ${soil}` : `Water this bed · ${soil}`;
    if (state.player.tool === 'hoe') return bed.weed ? 'Clear the weed' : bed.tilled ? 'Already tilled' : 'Till this bed';
    if (state.player.tool === 'feed') return !bed.tilled ? 'Till this bed first' : bed.fertility >= 3 ? 'Soil is rich already' : state.compost <= 0 ? 'No compost in the barrow' : `Compost · ${soil}`;
    if (state.player.tool === 'harvest') return isHarvestable(bed) ? `Harvest! · ${soil}` : stageName(bed) === '' ? 'Empty bed' : `Not ready (${stageName(bed)})`;
    if (state.player.tool === 'seed') return bed.crop ? 'Bed is planted' : bed.tilled ? 'Plant a seed' : 'Till this bed first';
    return null;
  }

  function drawBanner(state) {
    const b = state.banner;
    if (!b || b.time <= 0) return;
    const alpha = Math.min(1, b.time);
    panel(FIELD.width / 2 - 220, 116, 440, 52, `rgba(74,58,32,${0.84 * alpha})`, null, 14, 0);
    text(b.text, FIELD.width / 2, 148, 22, `rgba(255,250,235,${alpha})`, 'center', 'bold');
  }

  function drawSummary(state) {
    const s = state.summary;
    if (!s) return;
    const r = summaryRect();
    const x = r.x;
    const y = r.y;
    const w = r.w;
    const h = r.h;
    context.fillStyle = 'rgba(0,0,0,0.34)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(x, y, w, h, 'rgba(255,252,240,0.99)', '#d9a441', 18, 3);
    text('DAY IN REVIEW', x + w / 2, y + 28, 10, '#a08a62', 'center', 'bold');
    text(`Day ${s.day} ends`, x + w / 2, y + 60, 30, '#4a3a20', 'center', 'bold');
    text(`${s.season.name} · tomorrow ${s.nextSeason.name}${isFestivalDay(s.day + 1) ? ' · FESTIVAL' : ''}`, x + w / 2, y + 84, 12, '#6b5a3a', 'center');

    const stats = [
      [`${s.earned}¢`, 'earned'],
      [`${s.harvested}`, 'harvested'],
      [`${s.orders}`, 'orders filled'],
      [`${s.planted}`, 'planted'],
    ];
    for (let i = 0; i < stats.length; i += 1) {
      const sx = x + 38 + i * 155;
      panel(sx, y + 102, 144, 58, 'rgba(0,0,0,0.045)', null, 11, 0);
      text(stats[i][0], sx + 12, y + 131, 21, '#b8862e', 'left', 'bold');
      text(stats[i][1], sx + 12, y + 148, 9.4, '#8a6a3a', 'left');
    }

    text('CROPS THAT GREW', x + 38, y + 184, 9, '#8a6a3a', 'left', 'bold');
    const grew = (s.grew || []).slice(0, 7);
    if (grew.length === 0) {
      text('A quiet day in the beds. Water and compost for tomorrow.', x + 38, y + 208, 11, '#9a8f7a', 'left');
    } else {
      for (let i = 0; i < grew.length; i += 1) {
        const gx = x + 52 + i * 84;
        panel(gx - 22, y + 194, 72, 48, 'rgba(255,244,210,0.6)', null, 8, 0);
        drawSeedIcon(CROPS[grew[i].key], gx, y + 213, 0.74);
        text(`stage ${grew[i].stage}`, gx, y + 234, 7.4, '#8a6a3a', 'center');
      }
    }

    const colY = y + 258;
    panel(x + 38, colY, 288, 112, 'rgba(0,0,0,0.035)', null, 11, 0);
    text('TODAY IN THE GARDEN', x + 52, colY + 20, 9, '#8a6a3a', 'left', 'bold');
    const dayRows = [
      ['Watered', `${s.watered} beds`],
      ['Composted', `${s.composted} beds`],
      ['Gifts', `${s.gifts} given`],
      ['Purse', `${s.coins}¢`],
    ];
    for (let i = 0; i < dayRows.length; i += 1) {
      const ry = colY + 40 + i * 17;
      text(dayRows[i][0], x + 52, ry, 9.4, '#8a8070', 'left');
      text(dayRows[i][1], x + 312, ry, 9.8, '#4a3a20', 'right', 'bold');
    }

    panel(x + 354, colY, 288, 112, 'rgba(255,244,150,0.35)', '#d9a441', 11, 1.2);
    text('MARKET & VILLAGE', x + 368, colY + 20, 9, '#8a6a3a', 'left', 'bold');
    const hot = CROPS[s.marketHot] ?? CROPS.tomato;
    text(`Hot crop: ${hot.name}`, x + 368, colY + 41, 11, '#6b4a20', 'left', 'bold');
    text(`Festival: ${s.festival ? 'today!' : 'not today'}`, x + 368, colY + 58, 9.4, '#6b5a3a', 'left');
    const quest = state.quest;
    if (quest) {
      const p = questProgress(quest);
      text(`Quest: ${truncate(quest.title, 28)}`, x + 368, colY + 77, 9, '#6b5a3a', 'left');
      text(`${p.done}/${p.total}`, x + 628, colY + 77, 9, '#6b5a3a', 'right', 'bold');
    }

    const unlocked = s.achievements || [];
    text('ACHIEVEMENTS', x + 38, y + 396, 9, '#8a6a3a', 'left', 'bold');
    if (!unlocked.length) text('None yet today — the journal is waiting.', x + 38, y + 416, 10.5, '#9a8f7a', 'left');
    else {
      for (let i = 0; i < Math.min(unlocked.length, 4); i += 1) {
        const ax = x + 38 + i * 158;
        panel(ax, y + 402, 148, 30, 'rgba(255,244,210,0.8)', '#d9a441', 8, 1);
        text(`${unlocked[i].icon} ${unlocked[i].title}`, ax + 9, y + 421, 9, '#6b4a20', 'left', 'bold');
      }
    }
    panel(x + w / 2 - 150, y + h - 50, 300, 36, '#fff2cf', '#d9a441', 10, 2);
    text('Next day  ▸', x + w / 2, y + h - 27, 14, '#6b4a20', 'center', 'bold');
    text('Enter / click', x + w - 26, y + h - 20, 9, '#a08a62', 'right');
  }

  function drawWin(state) {
    if (!state.win) return;
    const w = 580;
    const h = 322;
    const x = FIELD.width / 2 - w / 2;
    const y = 176;
    context.fillStyle = 'rgba(0,0,0,0.44)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (let i = 0; i < 26; i += 1) {
      const a = (i / 26) * Math.PI * 2 + state.time * 0.2;
      const cx = x + w / 2 + Math.cos(a) * (w / 2 + 30);
      const cy = y + h / 2 + Math.sin(a) * (h / 2 + 24);
      star(cx, cy, 5, SEASONS[i % SEASONS.length].accent);
    }
    panel(x, y, w, h, 'rgba(255,252,240,0.99)', '#d9a441', 18, 4);
    circle(x + w / 2, y + 56, 24, '#f2c94c');
    star(x + w / 2, y + 56, 15, '#fff3b0');
    text('GARDEN OF THE YEAR', x + w / 2, y + 112, 31, '#4a3a20', 'center', 'bold');
    text('You reached the village market goal!', x + w / 2, y + 143, 16, '#6b5a3a', 'center');
    const stats = [
      [`${state.stats.sold}¢`, 'earned'],
      [`${state.stats.harvested}`, 'crops picked'],
      [`${state.stats.orders}`, 'orders filled'],
    ];
    for (let i = 0; i < stats.length; i += 1) {
      const sx = x + 96 + i * 194;
      panel(sx - 68, y + 168, 136, 60, 'rgba(0,0,0,0.05)', null, 10, 0);
      text(stats[i][0], sx, y + 196, 22, '#b8862e', 'center', 'bold');
      text(stats[i][1], sx, y + 215, 10.5, '#8a6a3a', 'center');
    }
    text('Press Enter or click to keep gardening', x + w / 2, y + h - 24, 13, '#8a6a3a', 'center');
  }

  function drawCelebration(state) {
    const c = state.celebration;
    if (!c) return;
    const t = 1 - clamp(c.time / c.duration, 0, 1);
    const pop = t < 0.16 ? 0.75 + (t / 0.16) * 0.25 : 1;
    const alpha = clamp(c.time / 0.55, 0, 1);
    const r = celebrationRect();
    const w = r.w * pop;
    const h = r.h * pop;
    const x = r.x + (r.w - w) / 2;
    const y = r.y + (r.h - h) / 2;
    context.globalAlpha = alpha;
    panel(x, y, w, h, 'rgba(255,252,240,0.97)', '#d9a441', 18, 3);
    drawVillagerPortrait(x + 76, y + 82, villagerByKey(c.villager), state.time, 1.6);
    text(c.title, x + 146, y + 54, 27, '#4a3a20', 'left', 'bold');
    text(`${c.count} × ${CROPS[c.crop].name} delivered`, x + 146, y + 82, 14, '#6b5a3a', 'left');
    text(`+${c.reward}¢`, x + 146, y + 116, 25, '#b8862e', 'left', 'bold');
    text('The whole village cheers!', x + 146, y + 142, 11, '#9a8f7a', 'left');
    star(x + w - 58, y + 48, 12, '#f2c94c');
    star(x + w - 40, y + 86, 7, '#e77aa4');
    context.globalAlpha = 1;
  }

  function drawSeasonReport(state) {
    const report = state.seasonReport;
    if (!report) return;
    const r = seasonReportRect();
    const x = r.x;
    const y = r.y;
    const w = r.w;
    const h = r.h;
    context.fillStyle = 'rgba(0,0,0,0.38)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(x, y, w, h, 'rgba(255,252,240,0.99)', '#d9a441', 20, 3);
    const s = report.season;
    circle(x + w / 2, y + 70, 39, s.accent);
    circle(x + w / 2, y + 70, 32, 'rgba(255,255,255,0.18)');
    text(s.name.slice(0, 1), x + w / 2, y + 82, 38, '#fff8e1', 'center', 'bold');
    text(`${s.name.toUpperCase()} IN REVIEW`, x + w / 2, y + 132, 26, '#4a3a20', 'center', 'bold');
    text(`Seven days of ${s.name.toLowerCase()} are tucked into the almanac.`, x + w / 2, y + 158, 13, '#6b5a3a', 'center');
    const stats = [
      [`${report.earned}¢`, 'earned at market'],
      [`${report.harvested}`, 'crops harvested'],
      [`${report.orders}`, 'orders filled'],
      [`×${report.bestCombo}`, 'best combo'],
    ];
    for (let i = 0; i < stats.length; i += 1) {
      const sx = x + 86 + (i % 2) * 232;
      const sy = y + 188 + Math.floor(i / 2) * 86;
      panel(sx, sy, 212, 66, 'rgba(0,0,0,0.045)', null, 12, 0);
      text(stats[i][0], sx + 14, sy + 34, 24, '#b8862e', 'left', 'bold');
      text(stats[i][1], sx + 14, sy + 52, 10.5, '#8a6a3a', 'left');
    }
    text(`Market total: ${report.totalSold}¢ / ${MARKET_GOAL}¢`, x + w / 2, y + 382, 15, '#6b4a20', 'center', 'bold');
    text('Press Enter or click to greet the new season', x + w / 2, y + h - 22, 12, '#8a6a3a', 'center');
  }

  function drawHelp() {
    const w = 640;
    const h = 474;
    const x = FIELD.width / 2 - w / 2;
    const y = 112;
    context.fillStyle = 'rgba(0,0,0,0.28)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(x, y, w, h, 'rgba(255,252,240,0.98)', '#c9a05f', 18, 3);
    text('How to play', x + w / 2, y + 42, 28, '#4a3a20', 'center', 'bold');
    const lines = [
      ['Move', 'WASD or arrow keys'],
      ['Water', 'click a bed with the can (1)'],
      ['Till & weed', 'click with the hoe (2)'],
      ['Compost', 'click a tilled bed with tool 4 — richer soil, better crops'],
      ['Plant', 'pick a seed, click a tilled bed'],
      ['Harvest', 'click a ripe crop with the pick (3)'],
      ['Quality', 'common, silver and gold crops pay 1× / 1.65× / 2.5×'],
      ['Combo', 'pick again within 5 seconds for bonus crops'],
      ['Village', 'click the order card or V — orders, gifts, hearts, quests'],
      ['Market', 'prices drift daily; one crop is hot; festivals add +20%'],
      ['Journal', 'J calendar · C calendar · K market · O settings'],
      ['Sleep', 'button or N — read the day summary, then start tomorrow'],
    ];
    for (let i = 0; i < lines.length; i += 1) {
      const ly = y + 86 + i * 30;
      text(lines[i][0], x + 38, ly, 14, '#b8862e', 'left', 'bold');
      text(lines[i][1], x + 176, ly, 13.5, '#5b4a33', 'left');
    }
    text('Goal: earn 300¢ at market for Garden of the Year · 12 awards to find', x + w / 2, y + h - 52, 12.5, '#4a3a20', 'center', 'bold');
    text('Esc to close', x + w / 2, y + h - 26, 12, '#9a8f7a', 'center');
  }

  function drawTutorial(state) {
    const tutorial = state.tutorial;
    if (!tutorial || !tutorial.active) return;
    const step = TUTORIAL_STEPS[Math.min(tutorial.step, TUTORIAL_STEPS.length - 1)];
    const r = tutorialRect();
    context.fillStyle = 'rgba(20,18,28,0.36)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(r.x, r.y, r.w, r.h, 'rgba(255,252,240,0.99)', '#d9a441', 20, 3);
    const seal = SEASONS[(tutorial.step + 1) % SEASONS.length];
    circle(r.x + 70, r.y + 72, 36, seal.accent);
    text(`${tutorial.step + 1}`, r.x + 70, r.y + 84, 34, '#fff8e1', 'center', 'bold');
    text('A LITTLE GARDEN GUIDE', r.x + 124, r.y + 48, 10, '#a08a62', 'left', 'bold');
    text(step.title, r.x + 124, r.y + 78, 26, '#4a3a20', 'left', 'bold');
    wrapText(step.body, r.x + 50, r.y + 120, 15, '#5b4a33', r.w - 100, 20);
    panel(r.x + 50, r.y + 196, r.w - 100, 60, 'rgba(255,244,210,0.7)', null, 12, 0);
    text('TIP', r.x + 68, r.y + 217, 10, '#b8862e', 'left', 'bold');
    wrapText(step.hint, r.x + 68, r.y + 238, 13, '#6b4a20', r.w - 136, 18);
    const controls = [
      ['1 Water', '2 Hoe', '3 Pick'],
      ['Click a bed', 'N Sleep', 'H Help'],
    ];
    for (let row = 0; row < controls.length; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        const cx = r.x + 58 + col * 190;
        const cy = r.y + 290 + row * 32;
        panel(cx - 8, cy - 18, 160, 26, 'rgba(0,0,0,0.045)', null, 8, 0);
        text(controls[row][col], cx, cy, 12, '#6b5a3a', 'left', 'bold');
      }
    }
    for (let i = 0; i < TUTORIAL_STEPS.length; i += 1) {
      circle(r.x + r.w / 2 - 24 + i * 16, r.y + r.h - 70, i === tutorial.step ? 5 : 3.4, i === tutorial.step ? '#d9a441' : 'rgba(0,0,0,0.16)');
    }
    panel(r.x + r.w / 2 - 120, r.y + r.h - 52, 240, 38, '#fff2cf', '#d9a441', 10, 2);
    text(tutorial.step === TUTORIAL_STEPS.length - 1 ? 'Start gardening' : 'Next tip', r.x + r.w / 2, r.y + r.h - 27, 14, '#6b4a20', 'center', 'bold');
    text('Enter / click', r.x + r.w - 24, r.y + r.h - 22, 10, '#a08a62', 'right');
  }

  function drawShop(state, hover) {
    const r = shopModalRect();
    const x = r.x;
    const y = r.y;
    const w = r.w;
    const h = r.h;
    context.fillStyle = 'rgba(0,0,0,0.34)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(x, y, w, h, 'rgba(255,252,240,0.99)', '#c9a05f', 18, 3);
    text('SEED & GARDEN SHOP', x + w / 2, y + 40, 24, '#4a3a20', 'center', 'bold');
    text(`You have ${state.coins}¢`, x + w / 2, y + 64, 14, '#b8862e', 'center', 'bold');
    text('SEEDS', x + 30, y + 88, 11, '#8a6a3a', 'left', 'bold');
    text('TOOLS & GARDEN', x + 410, y + 88, 11, '#8a6a3a', 'left', 'bold');

    for (let i = 0; i < CROP_KEYS.length; i += 1) {
      const key = CROP_KEYS[i];
      const crop = CROPS[key];
      const row = shopBuyRect(key);
      const ry = row.y;
      panel(row.x, ry, row.w, row.h, hover && hover.id === `buy-${key}` ? 'rgba(255,244,210,0.9)' : 'rgba(0,0,0,0.045)', null, 10, 0);
      drawSeedIcon(crop, row.x + 22, ry + 20, 0.8);
      text(crop.name, row.x + 38, ry + 17, 12.5, '#4a3a20', 'left', 'bold');
      text(`${crop.seedCost}¢ · ${state.seeds[key]} in bag`, row.x + 38, ry + 32, 9, '#8a6a3a', 'left');
      const loved = seasonLoves(crop, state.season) ? 'loves ' + state.season.name : 'any season';
      text(loved, row.x + 184, ry + 17, 9, seasonLoves(crop, state.season) ? '#3f7a3f' : '#8a6a3a', 'left', 'bold');
      text(`sells ${crop.sell}¢`, row.x + 184, ry + 32, 9, '#8a6a3a', 'left');
      panel(row.x + row.w - 112, ry + 5, 104, row.h - 10, hover && hover.id === `buy-${key}` ? '#e8d8b8' : '#fff7e6', '#c9a05f', 8, 1.5);
      text(`Buy 1`, row.x + row.w - 60, ry + 26, 11, '#6b4a20', 'center', 'bold');
    }

    const compost = shopCompostRect();
    panel(compost.x, compost.y, compost.w, compost.h, hover && hover.id === 'compost' ? 'rgba(255,244,210,0.9)' : 'rgba(255,244,150,0.35)', '#c9a05f', 10, 1.5);
    text('Compost bundle', compost.x + 14, compost.y + 17, 12, '#4a3a20', 'left', 'bold');
    text(`3 compost · ${state.compost} in barrow · fertilise beds for quality`, compost.x + 14, compost.y + 32, 8.8, '#6b5a3a', 'left');
    panel(compost.x + compost.w - 104, compost.y + 8, 96, compost.h - 16, hover && hover.id === 'compost' ? '#e8d8b8' : '#fff7e6', '#c9a05f', 8, 1.5);
    text('Buy 3 · 8¢', compost.x + compost.w - 56, compost.y + 26, 9.5, '#6b4a20', 'center', 'bold');

    for (let i = 0; i < TOOL_KEYS.length; i += 1) {
      const key = TOOL_KEYS[i];
      const rect = shopUpgradeRect(key);
      const info = toolInfo(state, key);
      const next = nextUpgrade(state, key);
      panel(rect.x, rect.y, rect.w, rect.h, hover && hover.id === `upgrade-${key}` ? 'rgba(255,244,210,0.9)' : 'rgba(0,0,0,0.045)', '#c9a05f', 10, 1.5);
      text(info.name, rect.x + 14, rect.y + 20, 12.5, '#4a3a20', 'left', 'bold');
      text(`Level ${info.level}`, rect.x + rect.w - 14, rect.y + 20, 9, '#a08a62', 'right', 'bold');
      text(info.blurb, rect.x + 14, rect.y + 38, 9.2, '#6b5a3a', 'left');
      for (let p = 0; p < 3; p += 1) circle(rect.x + 17 + p * 12, rect.y + 54, 4, p < info.level ? '#d9a441' : 'rgba(0,0,0,0.12)');
      if (next) {
        const label = `${next.name} · ${next.cost}¢`;
        panel(rect.x + rect.w - 150, rect.y + 43, 138, 24, '#fff7e6', '#c9a05f', 8, 1.5);
        text(label, rect.x + rect.w - 81, rect.y + 59, 9.5, '#6b4a20', 'center', 'bold');
      } else {
        text('Fully upgraded', rect.x + rect.w - 14, rect.y + 58, 9.5, '#3f7a3f', 'right', 'bold');
      }
    }

    const expand = shopExpandRect();
    const nextExpansion = state.unlockedRows >= GRID.rows ? null : { cost: state.unlockedRows === 2 ? 45 : 90, title: state.unlockedRows === 2 ? 'Unlock the third row' : 'Unlock the back row' };
    if (nextExpansion) {
      panel(expand.x, expand.y, expand.w, expand.h, hover && hover.id === 'expand' ? 'rgba(255,244,210,0.9)' : 'rgba(255,244,150,0.45)', '#c9a05f', 10, 1.5);
      text(nextExpansion.title, expand.x + 14, expand.y + 20, 12.5, '#4a3a20', 'left', 'bold');
      text(`${nextExpansion.cost}¢ · more beds for the year ahead`, expand.x + 14, expand.y + 36, 9.5, '#8a6a3a', 'left');
      text('Expand', expand.x + expand.w - 48, expand.y + 29, 11, '#6b4a20', 'center', 'bold');
    } else {
      panel(expand.x, expand.y, expand.w, expand.h, 'rgba(0,0,0,0.045)', null, 10, 0);
      text('Your garden is fully expanded.', expand.x + 14, expand.y + 28, 11.5, '#4a3a20', 'left', 'bold');
    }
    text('Esc or click outside to close', x + w / 2, y + h - 18, 11, '#9a8f7a', 'center');
  }

  function basketTiers(state, key) {
    const total = Math.max(0, state.basket[key] | 0);
    const stored = state.qualityBasket?.[key] ?? [0, 0, 0];
    const counts = [stored[0] | 0, stored[1] | 0, stored[2] | 0];
    let sum = counts[0] + counts[1] + counts[2];
    if (sum < total) counts[0] += total - sum;
    if (sum > total) {
      let excess = sum - total;
      for (let i = 2; i >= 0 && excess > 0; i -= 1) {
        const cut = Math.min(excess, counts[i]);
        counts[i] -= cut;
        excess -= cut;
      }
    }
    return counts;
  }

  function journalHeading(title, subtitle) {
    const c = journalContentRect();
    text(title, c.x + 8, c.y + 22, 20, '#4a3a20', 'left', 'bold');
    text(subtitle, c.x + 8, c.y + 40, 9.6, '#8a8070', 'left');
  }

  function drawJournalCalendar(state) {
    const c = journalContentRect();
    journalHeading('THE YEAR AHEAD', `Today is day ${state.day} · ${state.season.name}, day ${state.inSeason} of ${DAYS_PER_SEASON}. Festivals fall on day ${FESTIVAL_DAY}.`);
    const rowY = c.y + 54;
    const rowH = 74;
    for (let si = 0; si < SEASONS.length; si += 1) {
      const season = SEASONS[si];
      const y = rowY + si * (rowH + 8);
      const active = si === state.seasonIndex;
      panel(c.x + 4, y, c.w - 8, rowH, active ? 'rgba(255,244,210,0.7)' : 'rgba(0,0,0,0.035)', active ? season.accent : null, 11, active ? 2 : 0);
      circle(c.x + 22, y + 22, 7, season.accent);
      text(season.name, c.x + 36, y + 26, 13, '#4a3a20', 'left', 'bold');
      const ev = eventForSeason(season);
      text(`${ev.glyph} ${ev.name}`, c.x + 12, y + 44, 8.6, '#8a6a3a', 'left', 'bold');
      text(`day ${FESTIVAL_DAY}`, c.x + 12, y + 57, 8, '#a08a62', 'left');
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const day = si * DAYS_PER_SEASON + d + 1;
        const cell = { x: c.x + 116 + d * 108, y: y + 8, w: 100, h: rowH - 16 };
        const isToday = day === state.day;
        const fest = d + 1 === FESTIVAL_DAY;
        panel(cell.x, cell.y, cell.w, cell.h, isToday ? '#fff2cf' : fest ? `${season.accent}22` : 'rgba(255,252,240,0.72)', isToday ? season.accent : fest ? season.accent : 'rgba(0,0,0,0.06)', 8, isToday ? 2.5 : 1);
        const forecast = weatherForDay(season.key, day, season.key === 'autumn' && d === DAYS_PER_SEASON - 1);
        text(`D${d + 1}`, cell.x + 8, cell.y + 17, 8.5, isToday ? '#6b4a20' : '#8a8070', 'left', 'bold');
        text(forecast.glyph, cell.x + cell.w - 10, cell.y + 17, 10, season.accent, 'right', 'bold');
        text(fest ? 'FESTIVAL' : isToday ? 'TODAY' : '', cell.x + 8, cell.y + 34, 7.6, fest ? '#a04664' : '#3f7a3f', 'left', 'bold');
        if (fest) {
          for (let p = 0; p < 6; p += 1) circle(cell.x + 12 + p * 15, cell.y + 45, 2.4, ['#e77aa4', '#f2c94c', '#6fae5a'][p % 3]);
        } else if (isToday) {
          text(`${state.festivalActive ? 'celebrate!' : 'growing'}`, cell.x + 8, cell.y + 45, 7.2, '#8a6a3a', 'left');
        }
      }
    }
    const fy = c.y + 376;
    const next = nextFestivalDay(state.day);
    const hot = CROPS[state.marketHot] ?? CROPS.tomato;
    panel(c.x + 4, fy, 440, 86, 'rgba(255,244,150,0.35)', '#d9a441', 12, 1.4);
    text("TODAY'S ALMANAC", c.x + 18, fy + 20, 9, '#8a6a3a', 'left', 'bold');
    text(`${state.event.glyph} ${state.event.name} · ${state.event.tagline}`, c.x + 18, fy + 39, 10, '#6b4a20', 'left', 'bold');
    text(`Next festival in ${next - state.day} day${next - state.day === 1 ? '' : 's'} · hot crop ${hot.name}`, c.x + 18, fy + 57, 9.2, '#6b5a3a', 'left');
    text('Click a season panel to read the same calendar in play.', c.x + 18, fy + 74, 8.4, '#a08a62', 'left');
    panel(c.x + 460, fy, c.w - 464, 86, 'rgba(0,0,0,0.035)', null, 12, 0);
    text('SEASON PERKS', c.x + 474, fy + 20, 9, '#8a6a3a', 'left', 'bold');
    text(`${state.event.name}: ${state.event.tagline}`, c.x + 474, fy + 39, 9.2, '#6b4a20', 'left', 'bold');
    text('Festival days add +20% to every market sale.', c.x + 474, fy + 56, 9.2, '#6b5a3a', 'left');
    text('Festival days are marked with a pennant in the garden.', c.x + 474, fy + 72, 8.4, '#a08a62', 'left');
  }

  function drawJournalVillage(state) {
    const c = journalContentRect();
    journalHeading('THE VILLAGE', 'Fill orders, give a favourite gift, and finish the current village quest.');
    const quest = state.quest;
    panel(c.x + 4, c.y + 50, c.w - 8, 84, 'rgba(255,244,150,0.32)', '#d9a441', 12, 1.4);
    if (quest) {
      const giver = villagerByKey(quest.villager);
      const p = questProgress(quest);
      drawVillagerPortrait(c.x + 38, c.y + 92, giver, state.time, 0.9);
      text(quest.done ? 'QUEST COMPLETE' : 'VILLAGE QUEST', c.x + 66, c.y + 69, 8.5, '#a08a62', 'left', 'bold');
      text(quest.title, c.x + 66, c.y + 88, 15, '#4a3a20', 'left', 'bold');
      text(`${giver.name} · ${p.done}/${p.total} delivered · reward ${quest.reward}¢`, c.x + 66, c.y + 105, 9.2, '#6b5a3a', 'left');
      for (let i = 0; i < quest.steps.length; i += 1) {
        const step = quest.steps[i];
        const sx = c.x + 330 + i * 230;
        const sy = c.y + 73;
        const crop = CROPS[step.crop];
        drawSeedIcon(crop, sx, sy + 10, 0.7);
        text(`${step.progress}/${step.need} × ${crop.name}`, sx + 14, sy + 12, 9.4, '#6b4a20', 'left', 'bold');
        panel(sx + 14, sy + 20, 182, 8, 'rgba(0,0,0,0.1)', null, 4, 0);
        const frac = Math.min(1, step.progress / step.need);
        context.fillStyle = frac >= 1 ? '#6fae5a' : '#d9a441';
        roundRect(sx + 14, sy + 20, Math.max(3, 182 * frac), 8, 4);
        context.fill();
        text(step.progress >= step.need ? 'done' : `${step.need - step.progress} to go`, sx + 14, sy + 42, 8, '#8a8070', 'left');
      }
    } else {
      text('A new village quest arrives with the morning.', c.x + 24, c.y + 96, 13, '#6b5a3a', 'left');
    }

    for (let i = 0; i < VILLAGERS.length; i += 1) {
      const v = VILLAGERS[i];
      const card = journalCardRect(i);
      const level = heartLevel(state, v.key);
      const favorite = CROPS[v.favorite];
      const onOrder = state.order && state.order.villager === v.key && !state.order.delivered;
      panel(card.x, card.y, card.w, card.h, onOrder ? 'rgba(255,244,150,0.38)' : 'rgba(0,0,0,0.035)', onOrder ? '#d9a441' : 'rgba(0,0,0,0.06)', 11, onOrder ? 2 : 1);
      drawVillagerPortrait(card.x + 42, card.y + 40, v, state.time, 1.15);
      text(v.name, card.x + 74, card.y + 21, 12.5, '#4a3a20', 'left', 'bold');
      text(v.role, card.x + 74, card.y + 35, 8.6, '#a08a62', 'left');
      for (let h = 0; h < 5; h += 1) heart(card.x + 78 + h * 12, card.y + 50, 3.2, h < level ? '#d96a8a' : 'rgba(0,0,0,0.12)');
      text(`loves ${favorite.name}`, card.x + 74, card.y + 68, 8.8, '#6b5a3a', 'left', 'bold');
      if (onOrder) text(`today: ${state.order.count} × ${CROPS[state.order.crop].name}`, card.x + 174, card.y + 68, 8.4, '#a06a2e', 'left', 'bold');

      const gift = journalGiftRect(i);
      const gifted = !!state.giftsToday[v.key];
      const canGift = !gifted && state.basket[v.favorite] > 0;
      panel(gift.x, gift.y, gift.w, gift.h, gifted ? 'rgba(0,0,0,0.05)' : canGift ? '#ffe7ef' : 'rgba(0,0,0,0.04)', canGift ? '#d96a8a' : 'rgba(0,0,0,0.1)', 8, 1.2);
      text(gifted ? 'Gifted' : canGift ? 'Gift ♥' : `Need ${favorite.short}`, gift.x + gift.w / 2, gift.y + 17, 8.6, canGift ? '#a04664' : '#a08a62', 'center', 'bold');
    }
  }

  function salePriceNow(state, key, qi) {
    const crop = CROPS[key];
    const loved = seasonLoves(crop, state.season);
    const bonus = eventPriceBonus(state.event, key);
    return cropMarketPrice(state, key, qi, loved, bonus) * (state.festivalActive ? 1.2 : 1);
  }

  function drawJournalMarket(state) {
    const c = journalContentRect();
    journalHeading('MARKET DAY', 'Prices drift every day and one crop is hot. Quality comes from soil, season, combo and snips.');
    const hot = CROPS[state.marketHot] ?? CROPS.tomato;
    panel(c.x + 4, c.y + 50, c.w - 8, 48, 'rgba(255,244,150,0.36)', '#d9a441', 11, 1.4);
    text('HOT CROP', c.x + 20, c.y + 68, 8.6, '#a08a62', 'left', 'bold');
    drawSeedIcon(hot, c.x + 34, c.y + 84, 0.8);
    text(hot.name, c.x + 54, c.y + 81, 14, '#4a3a20', 'left', 'bold');
    const hotEntry = marketEntry(state, hot.key);
    text(`${hotEntry.hot ? 'in demand' : 'steady'} · ×${hotEntry.mult.toFixed(2)} · ${salePriceNow(state, hot.key, 0)}¢ common`, c.x + 150, c.y + 81, 9.2, '#6b5a3a', 'left');
    text('Quality multipliers: Common ×1.0 · Silver ×1.65 · Gold ×2.5', c.x + c.w - 20, c.y + 68, 8.4, '#8a6a3a', 'right');

    const headY = c.y + 112;
    const cols = [
      ['CROP', c.x + 14, 'left'], ['TODAY', c.x + 156, 'right'], ['TREND', c.x + 224, 'left'],
      ['C', c.x + 330, 'right'], ['S', c.x + 412, 'right'], ['G', c.x + 494, 'right'],
      ['BASKET', c.x + 600, 'left'], ['7-DAY', c.x + 738, 'left'],
    ];
    for (const [label, x, align] of cols) text(label, x, headY, 8.2, '#a08a62', align, 'bold');
    line(c.x + 10, headY + 6, c.x + c.w - 12, headY + 6, 'rgba(0,0,0,0.1)', 1);
    for (let i = 0; i < CROP_KEYS.length; i += 1) {
      const key = CROP_KEYS[i];
      const crop = CROPS[key];
      const y = c.y + 136 + i * 38;
      const entry = marketEntry(state, key);
      const trend = marketTrend(state, key);
      const tiers = basketTiers(state, key);
      panel(c.x + 4, y - 16, c.w - 8, 32, entry.hot ? 'rgba(255,244,150,0.32)' : i % 2 ? 'rgba(0,0,0,0.025)' : 'rgba(0,0,0,0.045)', null, 7, 0);
      drawSeedIcon(crop, c.x + 22, y, 0.65);
      text(crop.name, c.x + 36, y + 4, 10, '#4a3a20', 'left', 'bold');
      if (entry.hot) text('HOT', c.x + 104, y + 4, 7.4, '#a04664', 'left', 'bold');
      text(`${Math.round(salePriceNow(state, key, 0))}¢`, c.x + 156, y + 4, 10, '#6b4a20', 'right', 'bold');
      text(`${trend.glyph} ${trend.label}`, c.x + 224, y + 4, 8.4, trend.colour, 'left', 'bold');
      text(`${Math.round(salePriceNow(state, key, 0))}`, c.x + 330, y + 4, 9, '#8a8070', 'right');
      text(`${Math.round(salePriceNow(state, key, 1))}`, c.x + 412, y + 4, 9, '#6b7280', 'right');
      text(`${Math.round(salePriceNow(state, key, 2))}`, c.x + 494, y + 4, 9, '#b8862e', 'right');
      text(`${tiers[0]} / ${tiers[1]} / ${tiers[2]}`, c.x + 600, y + 4, 8.6, '#6b5a3a', 'left');
      const history = state.marketHistory?.[key] ?? [entry.mult];
      const hx = c.x + 738;
      const hy = y + 8;
      for (let p = 0; p < history.length; p += 1) {
        const bar = Math.max(2, Math.min(18, (history[p] - 0.7) * 28));
        context.fillStyle = p === history.length - 1 ? trend.colour : 'rgba(138,128,112,0.45)';
        roundRect(hx + p * 12, hy - bar, 7, bar, 2);
        context.fill();
      }
    }
    const sell = marketSellRect();
    const total = CROP_KEYS.reduce((sum, key) => sum + state.basket[key], 0);
    text(`Basket: ${total} item${total === 1 ? '' : 's'} · festival ${state.festivalActive ? '+20% active' : 'not today'}`, c.x + 12, c.y + 440, 9.4, '#6b5a3a', 'left');
    panel(sell.x, sell.y, sell.w, sell.h, total > 0 ? '#fff2cf' : 'rgba(0,0,0,0.05)', '#d9a441', 10, 2);
    text(total > 0 ? 'Sell all' : 'Basket empty', sell.x + sell.w / 2, sell.y + 24, 12, total > 0 ? '#6b4a20' : '#a08a62', 'center', 'bold');
  }

  function drawJournalAwards(state) {
    const c = journalContentRect();
    const count = achievementCount(state);
    journalHeading('GARDEN AWARDS', `${count} of ${ACHIEVEMENTS.length} earned. Every award is visible in normal play.`);
    const cardW = 284;
    const cardH = 92;
    for (let i = 0; i < ACHIEVEMENTS.length; i += 1) {
      const a = ACHIEVEMENTS[i];
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = c.x + 10 + col * 300;
      const y = c.y + 56 + row * 104;
      const unlocked = !!state.achievements?.[a.key];
      panel(x, y, cardW, cardH, unlocked ? 'rgba(255,244,150,0.42)' : 'rgba(0,0,0,0.035)', unlocked ? '#d9a441' : 'rgba(0,0,0,0.08)', 12, unlocked ? 2 : 1);
      circle(x + 34, y + 34, 20, unlocked ? '#f2c94c' : 'rgba(0,0,0,0.1)');
      text(a.icon, x + 34, y + 41, 19, unlocked ? '#fff8e1' : '#b0a68f', 'center', 'bold');
      text(a.title, x + 64, y + 27, 12.5, unlocked ? '#4a3a20' : '#8a8070', 'left', 'bold');
      text(truncate(a.desc, 40), x + 64, y + 45, 8.6, '#8a8070', 'left');
      if (unlocked) {
        const day = state.achievements[a.key]?.day;
        text(`earned${day ? ` on day ${day}` : ''}`, x + 64, y + 64, 8.2, '#a06a2e', 'left', 'bold');
        star(x + cardW - 22, y + 20, 6, '#f2c94c');
      } else {
        text('locked', x + 64, y + 64, 8.2, '#a08a62', 'left', 'bold');
      }
    }
  }

  function drawJournalSettings(state) {
    const c = journalContentRect();
    journalHeading('SETTINGS & SAVE', 'Your garden saves to this browser. Autosave writes after every day.');
    const labels = [
      ['Sound', 'Gentle synthesized chimes. Turn off for a silent garden.', 'sound'],
      ['Reduced motion', 'Fewer petals, fireflies and confetti.', 'motion'],
      ['Hover hints', 'Show the bed tooltip under the pointer.', 'hints'],
      ['Autosave', 'Save the garden after each day and major purchase.', 'autosave'],
    ];
    for (let i = 0; i < labels.length; i += 1) {
      const r = settingsRowRect(i);
      const key = labels[i][2];
      const on = key === 'motion' ? !state.settings.reducedMotion : !!state.settings[key];
      panel(r.x, r.y, r.w, r.h, 'rgba(0,0,0,0.035)', 'rgba(0,0,0,0.07)', 10, 1);
      text(labels[i][0], r.x + 16, r.y + 18, 12, '#4a3a20', 'left', 'bold');
      text(labels[i][1], r.x + 16, r.y + 33, 8.8, '#8a8070', 'left');
      panel(r.x + r.w - 96, r.y + 9, 80, 24, on ? '#e6f2d9' : 'rgba(0,0,0,0.06)', on ? '#7aa05a' : 'rgba(0,0,0,0.1)', 8, 1.5);
      text(on ? 'ON' : 'OFF', r.x + r.w - 56, r.y + 26, 10, on ? '#3f7a3f' : '#8a8070', 'center', 'bold');
    }
    const actions = ['Save now', 'Load save', state.confirmReset ? 'Click again!' : 'Reset garden', 'Back'];
    for (let i = 0; i < actions.length; i += 1) {
      const r = settingsActionRect(i);
     const danger = i === 2;
      panel(r.x, r.y, r.w, r.h, danger && state.confirmReset ? '#f8d6c8' : i === 0 ? '#fff2cf' : 'rgba(0,0,0,0.04)', danger ? '#c2704e' : '#c9a05f', 10, 1.5);
      text(actions[i], r.x + r.w / 2, r.y + 27, 11, danger ? '#a0462e' : '#6b4a20', 'center', 'bold');
    }
    const saved = state.savedAt ? new Date(state.savedAt).toLocaleString() : 'not yet';
    text(`Save: ${saved}`, c.x + 44, c.y + 372, 9.2, '#6b5a3a', 'left');
    text(`Garden day ${state.day} · ${state.season.name} · ${state.coins}¢ · v3.0.0`, c.x + 44, c.y + 390, 9.2, '#8a8070', 'left');
    text('Save/load uses localStorage. The game never touches the network.', c.x + 44, c.y + 408, 9, '#a08a62', 'left');
  }

  function drawJournal(state, hover) {
    const r = journalRect();
    context.fillStyle = 'rgba(0,0,0,0.4)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(r.x, r.y, r.w, r.h, 'rgba(255,252,240,0.99)', '#c9a05f', 20, 3);
    text('SUNFURROW JOURNAL', r.x + 16, r.y + 32, 11, '#8a6a3a', 'left', 'bold');
    const tabs = [
      ['calendar', 'Calendar', '☀'],
      ['village', 'Village', '♥'],
      ['market', 'Market', '¢'],
      ['awards', 'Awards', '♛'],
      ['settings', 'Settings', '⚙'],
    ];
    const active = state.journalTab ?? 'calendar';
    for (let i = 0; i < tabs.length; i += 1) {
      const tr = journalTabRect(i);
      const on = tabs[i][0] === active;
      panel(tr.x, tr.y, tr.w, tr.h, on ? '#fff2cf' : 'rgba(0,0,0,0.04)', on ? '#d9a441' : 'rgba(0,0,0,0.06)', 9, on ? 2 : 1);
      text(`${tabs[i][2]} ${tabs[i][1]}`, tr.x + tr.w / 2, tr.y + 21, 10.5, on ? '#6b4a20' : '#8a8070', 'center', 'bold');
    }
    const close = journalCloseRect();
    panel(close.x, close.y, close.w, close.h, hover && hover.id === 'journal-close' ? '#f0dfc0' : 'rgba(0,0,0,0.04)', 'rgba(0,0,0,0.08)', 8, 1);
    text('×', close.x + close.w / 2, close.y + 21, 17, '#6b4a20', 'center', 'bold');
    if (active === 'village') drawJournalVillage(state);
    else if (active === 'market') drawJournalMarket(state);
    else if (active === 'awards') drawJournalAwards(state);
    else if (active === 'settings') drawJournalSettings(state);
    else drawJournalCalendar(state);
    text('J journal · C calendar · V village · K market · O settings · Esc close', r.x + r.w / 2, r.y + r.h - 10, 8.4, '#a08a62', 'center');
  }

  function drawMiniBed(x, y, w, h, key, stage, age, index) {
    const s = stateForStatic.season;
    const front = 9;
    context.fillStyle = 'rgba(20,14,8,0.2)';
    roundRect(x + 4, y + 10, w, h - 2, 12);
    context.fill();
    const face = context.createLinearGradient(0, y + h - front, 0, y + h);
    face.addColorStop(0, s.wood);
    face.addColorStop(1, 'rgba(0,0,0,0.4)');
    context.fillStyle = face;
    roundRect(x + 2, y + h - front - 2, w - 4, front + 4, 8);
    context.fill();
    const wood = context.createLinearGradient(x, y, x, y + h - front);
    wood.addColorStop(0, 'rgba(255,255,255,0.16)');
    wood.addColorStop(0.2, s.wood);
    wood.addColorStop(1, 'rgba(0,0,0,0.16)');
    context.fillStyle = wood;
    roundRect(x, y, w, h - front + 2, 11);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(x + 5, y + 2, w - 10, 3, 1.5);
    context.fill();
    for (const [px, py] of [[7, 8], [w - 7, 8], [7, h - front - 3], [w - 7, h - front - 3]]) {
      context.fillStyle = 'rgba(255,240,206,0.42)';
      circle(x + px, y + py, 1.8, 'rgba(255,240,206,0.48)');
    }
    const inner = { x: x + 12, y: y + 13, w: w - 24, h: h - front - 24 };
    const soil = context.createLinearGradient(inner.x, inner.y, inner.x, inner.y + inner.h);
    soil.addColorStop(0, index % 2 === 0 ? s.soilWet : s.soilDry);
    soil.addColorStop(1, 'rgba(45,28,16,0.96)');
    context.fillStyle = soil;
    roundRect(inner.x, inner.y, inner.w, inner.h, 7);
    context.fill();
    context.strokeStyle = 'rgba(255,230,180,0.12)';
    context.lineWidth = 1.2;
    for (let i = 1; i < 4; i += 1) line(inner.x + 4, inner.y + i * 14, inner.x + inner.w - 4, inner.y + i * 14, 'rgba(255,230,180,0.12)', 1);
    if (index % 2 === 0) {
      for (let i = 0; i < 3; i += 1) ellipse(inner.x + 16 + i * 26, inner.y + inner.h - 12, 2.2, 3, 'rgba(170,220,248,0.55)');
    }
    const progress = stage >= 4 ? 1 : stage === 0 ? 0 : (stage + 0.42) / 4;
    const bed = { tilled: true, wet: index % 2 === 0 ? 1 : 0, weed: false, crop: { key, progress } };
    drawCrop(stateForStatic, bed, inner, age, index * 1.3);
    if (stage >= 4) {
      star(x + w - 22, y + 20, 4, 'rgba(255,244,150,0.9)');
      star(x + 24, y + 26, 3, 'rgba(255,244,150,0.7)');
    }
  }

  let stateForStatic = null;

  function drawTitle(state, age) {
    stateForStatic = state;
    drawBackdrop(state);
    drawWeather(state);
    const mood = moodOf(state);
    context.fillStyle = 'rgba(20,16,26,0.06)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    const px = 286;
    const py = 40;
    const pw = 708;
    const ph = 300;
    context.fillStyle = 'rgba(30,24,14,0.18)';
    roundRect(px + 7, py + 13, pw, ph, 24);
    context.fill();
    panel(px, py, pw, ph, 'rgba(255,252,240,0.95)', '#d9a441', 24, 3);
    context.strokeStyle = 'rgba(201,160,95,0.42)';
    context.lineWidth = 1.4;
    roundRect(px + 9, py + 9, pw - 18, ph - 18, 18);
    context.stroke();

    const sun = context.createRadialGradient(px + pw / 2, py + 52, 4, px + pw / 2, py + 52, 96);
    sun.addColorStop(0, 'rgba(255,236,158,0.38)');
    sun.addColorStop(1, 'rgba(255,236,158,0)');
    context.fillStyle = sun;
    context.fillRect(px + pw / 2 - 100, py - 48, 200, 200);

    text('SUNFURROW', FIELD.width / 2, py + 90, 68, '#4a3a20', 'center', 'bold');
    text('SUNFURROW', FIELD.width / 2 + 3, py + 93, 68, 'rgba(217,164,65,0.2)', 'center', 'bold');
    text('A COZY FOUR-SEASON GARDEN', FIELD.width / 2, py + 119, 14.5, '#8a6a3a', 'center', 'bold');
    text('Grow seven crops, welcome the villagers,', FIELD.width / 2, py + 150, 16, '#5b4a33', 'center');
    text('and keep a little patch of the world in bloom.', FIELD.width / 2, py + 172, 16, '#5b4a33', 'center');
    const chips = ['7 CROPS', '4 SEASONS', 'VILLAGER QUESTS', 'MARKET & QUALITY'];
    for (let i = 0; i < chips.length; i += 1) {
      const cw = 142;
      const cx = FIELD.width / 2 - (chips.length * cw + (chips.length - 1) * 8) / 2 + i * (cw + 8);
      panel(cx, py + 194, cw, 25, i % 2 === 0 ? 'rgba(255,244,210,0.92)' : 'rgba(240,248,226,0.92)', null, 12, 0);
      text(chips[i], cx + cw / 2, py + 211, 9.4, '#6b4a20', 'center', 'bold');
    }
    text('Spring  ·  Summer  ·  Autumn  ·  Winter', FIELD.width / 2, py + 244, 11.5, '#8a6a3a', 'center', 'bold');
    for (let i = 0; i < SEASONS.length; i += 1) {
      const season = SEASONS[i];
      circle(FIELD.width / 2 - 114 + i * 76, py + 263, 8, 'rgba(0,0,0,0.08)');
      circle(FIELD.width / 2 - 114 + i * 76, py + 263, 6, season.accent);
      circle(FIELD.width / 2 - 116 + i * 76, py + 261, 2, 'rgba(255,255,255,0.5)');
    }
    text('the whole year in one sunlit patch', FIELD.width / 2, py + 284, 9.5, '#a08a62', 'center', 'bold');

    context.fillStyle = 'rgba(20,14,8,0.13)';
    roundRect(176, 356, 928, 154, 22);
    context.fill();
    const bedW = 152;
    const bedH = 104;
    const startX = 218;
    const gap = 18;
    drawMiniBed(startX, 370, bedW, bedH, 'tomato', 4, age, 0);
    drawMiniBed(startX + (bedW + gap), 370, bedW, bedH, 'pumpkin', 3, age, 1);
    drawMiniBed(startX + (bedW + gap) * 2, 370, bedW, bedH, 'corn', 2, age, 2);
    drawMiniBed(startX + (bedW + gap) * 3, 370, bedW, bedH, 'sunflower', 1, age, 3);
    drawMiniBed(startX + (bedW + gap) * 4, 370, bedW, bedH, 'berry', 0, age, 4);
    const stageLabels = ['ripe', 'mature', 'growing', 'sprout', 'seed'];
    for (let i = 0; i < stageLabels.length; i += 1) {
      const cx = startX + (bedW + gap) * i + bedW / 2;
      panel(cx - 30, 482, 60, 18, 'rgba(255,252,240,0.82)', null, 8, 0);
      text(stageLabels[i], cx, 495, 8.6, '#8a6a3a', 'center', 'bold');
    }

    const previewPlayer = { x: 160, y: 500, tool: 'water', swing: 0.18, facing: 1 };
    const savePlayer = state.player;
    state.player = previewPlayer;
    drawPlayer(state, age);
    state.player = savePlayer;
    panel(104, 528, 92, 20, 'rgba(255,252,240,0.88)', '#c9a05f', 8, 1.2);
    text('watering can', 150, 542, 8.4, '#8a6a3a', 'center', 'bold');

    panel(1050, 500, 152, 26, 'rgba(255,252,240,0.88)', '#c9a05f', 9, 1.2);
    text('orders & festivals', 1126, 517, 9, '#8a6a3a', 'center', 'bold');

    const pulse = 0.62 + 0.38 * Math.sin(age * 3);
    panel(FIELD.width / 2 - 200, 552, 400, 46, `rgba(255,244,150,${0.82 + pulse * 0.16})`, '#d9a441', 15, 2);
    text(state.loadedSave ? `Continue day ${state.day}` : 'Press Enter or click to start', FIELD.width / 2, 582, 20, '#5b3a1c', 'center', 'bold');
    text('J  journal   ·   H  how to play   ·   M  shop   ·   N  sleep', FIELD.width / 2, 616, 11, '#6b5a3a', 'center');

    text('SEED PACKETS', FIELD.width / 2 - 174, 648, 9, '#fff8e1', 'left', 'bold');
    for (let i = 0; i < CROP_KEYS.length; i += 1) {
      const key = CROP_KEYS[i];
      const crop = CROPS[key];
      const sx = FIELD.width / 2 - 88 + i * 38;
      panel(sx, 632, 33, 28, 'rgba(255,252,240,0.92)', '#c9a05f', 6, 1.2);
      circle(sx + 16, 640, 5.5, crop.colour);
      text(`${state.seeds[key]}`, sx + 16, 654, 8, '#6b4a20', 'center', 'bold');
    }
    panel(FIELD.width / 2 + 186, 632, 38, 28, 'rgba(255,252,240,0.92)', '#c9a05f', 8, 1.2);
    drawBasket(state, FIELD.width / 2 + 195, 649);
    text('WASD to walk  ·  click to garden  ·  J journal  ·  H help', FIELD.width / 2, 684, 12.5, '#fff8e1', 'center', 'bold');
    text('A year in the garden begins with one small seed.', FIELD.width / 2, 702, 11.5, '#ffe9c4', 'center');
  }

  function drawToasts(state) {
    const list = (state.toasts || []).slice(0, 3);
    for (let i = 0; i < list.length; i += 1) {
      const toast = list[i];
      const t = Math.max(0, Math.min(1, toast.time / toast.duration));
      const x = 20;
      const y = 98 + i * 52;
      const w = 330;
      panel(x, y, w, 44, 'rgba(58,44,26,0.9)', '#f2c94c', 10, 1.5);
      circle(x + 22, y + 22, 13, 'rgba(242,201,76,0.28)');
      text(toast.icon || '✦', x + 22, y + 28, 14, '#ffe08a', 'center', 'bold');
      text(truncate(toast.title, 34), x + 42, y + 17, 10.4, '#fff6dc', 'left', 'bold');
      text(truncate(toast.desc || '', 42), x + 42, y + 31, 8.6, '#e8d6ac', 'left');
      panel(x + 42, y + 37, w - 54, 3, 'rgba(255,255,255,0.16)', null, 1.5, 0);
      context.fillStyle = '#f2c94c';
      roundRect(x + 42, y + 37, Math.max(2, (w - 54) * t), 3, 1.5);
      context.fill();
    }
  }

  function draw(state, screen, hover, mouse) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = state.season.skyTop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    const age = state.time;
    if (screen === SCREEN_TITLE) {
      drawTitle(state, age);
      drawFlyingCoins(state);
      return;
    }

    drawBackdrop(state);
    drawGardenGround(state, moodOf(state), age);

    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const bed = state.beds[row][col];
        const locked = row + 1 > state.unlockedRows;
        const hov = hover && hover.bed === bed && !locked;
        drawBed(state, bed, row, col, hov, age);
        if (locked) {
          const bx = GARDEN.x + col * (BED.width + GAP.x);
          const by = GARDEN.y + row * (BED.height + GAP.y);
          context.fillStyle = 'rgba(38,30,20,0.42)';
          roundRect(bx, by, BED.width, BED.height, 11);
          context.fill();
          context.strokeStyle = 'rgba(255,240,200,0.2)';
          context.lineWidth = 1.5;
          for (let i = 0; i < 5; i += 1) {
            context.beginPath();
            context.moveTo(bx + 20 + i * 26, by + BED.height - 8);
            context.quadraticCurveTo(bx + 10 + i * 28, by + 45, bx + 20 + i * 26, by + 18);
            context.stroke();
          }
          if (row === state.unlockedRows) {
            text('Locked · expand in shop', bx + BED.width / 2, by + BED.height / 2 + 5, 11, '#fff7e6', 'center', 'bold');
          }
        }
      }
    }

    drawWeather(state);
    drawFestival(state, age);
    drawPlayer(state, age);
    drawCombo(state);
    drawParticles(state);
    drawTint(state);
    drawFireflies(state, age);
    drawWordmark(state);

    drawCalendar(state);
    drawCoins(state);
    drawSleep(state, hover && hover.id === 'sleep');
    drawOrder(state, age, hover && hover.id === 'order');
    drawEvent(state);
    drawAlmanac(state);
    drawLedger(state);
    drawToolbar(state, hover);
    if (hover && hover.bed && state.settings?.hints !== false) drawHint(hoverLabel(state, hover), mouse);
    drawBanner(state);
    drawToasts(state);
    drawFlyingCoins(state);

    if (screen === SCREEN_HELP) drawHelp();
    else if (screen === SCREEN_SHOP) drawShop(state, hover);
    else if (screen === SCREEN_JOURNAL) drawJournal(state, hover);

    if (state.summary) {
      context.fillStyle = 'rgba(0,0,0,0.18)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawSummary(state);
    }
    drawTutorial(state);
    drawSeasonReport(state);
    drawCelebration(state);
    drawWin(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
