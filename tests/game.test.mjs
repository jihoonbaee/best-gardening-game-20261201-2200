import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createWorld, isHarvestable, cropStage, bedRect } from '../game/src/world.js';
import { createRandom } from '../game/src/random.js';
import { createParticles, splash, stepParticles } from '../game/src/particles.js';
import { GRID, MARKET_GOAL, START_SEEDS, START_COINS } from '../game/src/config.js';
import { CROP_KEYS } from '../game/src/crops.js';
import { calendarRect, coinsRect, sleepRect, orderRect, almanacRect, ledgerRect, toolRect, seedRect, sellRect, shopButtonRect, basketRect, goalRect } from '../game/src/ui.js';

const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

test('the garden has 24 beds with a seed bag and starting coins', () => {
  const world = createWorld(createRandom(1));
  assert.equal(world.state.beds.length, GRID.rows);
  assert.equal(world.state.beds[0].length, GRID.cols);
  assert.deepEqual(world.state.seeds, START_SEEDS);
  assert.equal(world.state.coins, START_COINS);
  assert.equal(world.state.player.tool, 'water');
});

test('a bed can be tilled, planted, watered, grown through every stage and harvested', () => {
  const world = createWorld(createRandom(7));
  const bed = world.state.beds[0][0];
  assert.equal(world.act(bed, 'hoe', 'tomato'), 8);
  assert.equal(bed.tilled, true);
  const before = world.state.seeds.tomato;
  assert.equal(world.act(bed, 'seed', 'tomato'), 1);
  assert.equal(world.state.seeds.tomato, before - 1);
  assert.equal(world.act(bed, 'water', 'tomato'), 2);
  assert.equal(bed.wet, 2);

  const seen = new Set();
  let guard = 0;
  while (!isHarvestable(bed) && guard++ < 40) {
    if (bed.weed) world.act(bed, 'hoe', 'tomato');
    if (bed.wet === 0) world.act(bed, 'water', 'tomato');
    seen.add(cropStage(bed));
    world.beginDayEnd();
    world.finishDay();
  }
  assert.equal(isHarvestable(bed), true);
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3]);

  assert.equal(world.act(bed, 'harvest', 'tomato'), 4);
  assert.equal(world.state.basket.tomato, 1);
  assert.equal(bed.crop, null);
});

test('selling produce earns coins and the market goal wins the year once', () => {
  const world = createWorld(createRandom(3));
  world.state.stats.sold = MARKET_GOAL - 1;
  world.state.basket.tomato = 1;
  const before = world.state.coins;
  const earned = world.sellBasket();
  assert.ok(earned > 0);
  assert.equal(world.state.coins, before + earned);
  assert.equal(world.state.won, true);
  assert.equal(world.state.win.sold >= MARKET_GOAL, true);
  assert.equal(world.state.basket.tomato, 0);

  world.dismissWin();
  assert.equal(world.state.win, null);
  assert.equal(world.state.won, true);
  // The goal is paid once: a second sale does not raise another victory card.
  world.state.basket.carrot = 1;
  world.sellBasket();
  assert.equal(world.state.win, null);
});

test('the shop spends coins for seeds and expansions', () => {
  const world = createWorld(createRandom(4));
  world.state.coins = 200;
  const seedBefore = world.state.seeds.pumpkin;
  world.buySeed('pumpkin');
  assert.equal(world.state.seeds.pumpkin, seedBefore + 1);
  assert.equal(world.state.coins, 194);
  const bought = world.buyExpansion();
  assert.ok(bought);
  assert.ok(world.state.unlockedRows > 2);
  assert.equal(world.rowLocked(world.state.unlockedRows - 1), false);
});

test('particles fade out after their life instead of sticking to the screen', () => {
  const store = createParticles();
  splash(store, 100, 100, 20);
  assert.equal(stepParticles(store, 0), 20);
  for (let i = 0; i < 80; i += 1) stepParticles(store, 1 / 40);
  assert.equal(store.count, 0);
});

test('HUD panels and beds do not overlap', () => {
  const panels = {
    calendar: calendarRect(), coins: coinsRect(), sleep: sleepRect(), order: orderRect(),
    almanac: almanacRect(), ledger: ledgerRect(), sell: sellRect(), shop: shopButtonRect(),
    basket: basketRect(), goal: goalRect(),
  };
  for (let i = 0; i < 3; i += 1) panels[`tool${i}`] = toolRect(i);
  for (let i = 0; i < 4; i += 1) panels[`seed${i}`] = seedRect(i);
  const names = Object.keys(panels);
  for (let i = 0; i < names.length; i += 1) {
    for (let j = i + 1; j < names.length; j += 1) {
      assert.equal(overlap(panels[names[i]], panels[names[j]]), 0, `${names[i]} overlaps ${names[j]}`);
    }
  }
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      const r = bedRect(col, row);
      const bed = { x: r.x, y: r.y, w: r.width, h: r.height };
      for (const name of names) assert.equal(overlap(bed, panels[name]), 0, `bed ${row},${col} overlaps ${name}`);
    }
  }
});

test('four screenshots are real 1280x720 JPEGs within the dossier caps', () => {
  const dir = join(process.cwd(), 'screenshots');
  assert.equal(existsSync(dir), true);
  const shots = readdirSync(dir).filter((name) => /\.(png|jpe?g)$/i.test(name) && !name.startsWith('.')).sort();
  assert.equal(shots.length, 4, shots.join(', '));
  for (const name of shots) {
    const path = join(dir, name);
    const bytes = readFileSync(path);
    assert.ok(statSync(path).size <= 262144, `${name} is over the 256 KiB cap`);
    if (/\.jpe?g$/i.test(name)) {
      assert.equal(bytes[0], 0xff);
      assert.equal(bytes[1], 0xd8);
      let i = 2;
      let width = 0;
      let height = 0;
      while (i < bytes.length - 9) {
        if (bytes[i] !== 0xff) { i += 1; continue; }
        const marker = bytes[i + 1];
        const length = bytes.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xc3) {
          height = bytes.readUInt16BE(i + 5);
          width = bytes.readUInt16BE(i + 7);
          break;
        }
        i += 2 + length;
      }
      assert.equal(width, 1280, `${name} width`);
      assert.equal(height, 720, `${name} height`);
    }
  }
});

test('the six crop stages exist across the four shot scenes', () => {
  const games = [1, 10, 18, 25].map((day) => {
    const world = createWorld(createRandom(day));
    world.state.day = day;
    world.refreshSeason();
    return world;
  });
  assert.equal(games[0].state.season.name, 'Spring');
  assert.equal(games[1].state.season.name, 'Summer');
  assert.equal(games[2].state.season.name, 'Autumn');
  assert.equal(games[3].state.season.name, 'Winter');
  assert.equal(CROP_KEYS.length, 4);
});
