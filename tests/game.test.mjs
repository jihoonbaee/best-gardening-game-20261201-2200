import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createWorld, isHarvestable, cropStage, comboMultiplier, EVENT_HOE, EVENT_WEED, EVENT_FEED } from '../game/src/world.js';
import { createRandom } from '../game/src/random.js';
import { createParticles, splash, stepParticles } from '../game/src/particles.js';
import { GRID, MARKET_GOAL, START_SEEDS, START_COINS, DAY_SECONDS } from '../game/src/config.js';
import { CROPS, CROP_KEYS } from '../game/src/crops.js';
import { SEASON_EVENTS, eventForSeason } from '../game/src/events.js';
import { seasonForDay, seasonLoves } from '../game/src/seasons.js';
import { VILLAGERS } from '../game/src/villagers.js';
import { TOOL_KEYS, TOOL_ORDER, TOOL_LEVELS, waterCapacity, nextUpgrade } from '../game/src/tools.js';
import { createWeather, weatherBits, weatherForDay, WEATHER_KINDS } from '../game/src/weather.js';
import { dayMood, atmosphericTints, shadowStrength, DAY_MOODS } from '../game/src/lighting.js';
import { growthVisual, windSway, stagePulse } from '../game/src/growth.js';
import { TUTORIAL_STEPS } from '../game/src/tutorial.js';
import { QUALITIES, qualityChances, rollQuality, qualityMultiplier } from '../game/src/quality.js';
import { createMarket, advanceMarket, hotCropForDay, marketEntry, cropMarketPrice } from '../game/src/market.js';
import { ACHIEVEMENTS, evaluateAchievements } from '../game/src/achievements.js';
import { makeQuest, advanceQuest, questProgress } from '../game/src/quests.js';
import { serializeState, restoreState, saveGame, readSave, clearSave, DEFAULT_SETTINGS, SAVE_VERSION } from '../game/src/save.js';
import {
  calendarRect, coinsRect, sleepRect, orderRect, eventRect, almanacRect, ledgerRect,
  toolRect, seedRect, sellRect, shopButtonRect, basketRect, goalRect, hitTest,
  shopBuyRect, shopUpgradeRect, shopCompostRect, settingsRect, orderGiftRect,
  journalTabRect, journalCloseRect, journalContentRect, journalGiftRect, marketSellRect,
  settingsRowRect, settingsActionRect, summaryRect,
} from '../game/src/ui.js';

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
    event: eventRect(), almanac: almanacRect(), ledger: ledgerRect(), sell: sellRect(),
    shop: shopButtonRect(), basket: basketRect(), goal: goalRect(),
  };
  for (let i = 0; i < TOOL_ORDER.length; i += 1) panels[`tool${i}`] = toolRect(i);
  panels.settings = settingsRect();
  for (let i = 0; i < CROP_KEYS.length; i += 1) panels[`seed${i}`] = seedRect(i);
  const names = Object.keys(panels);
  for (let i = 0; i < names.length; i += 1) {
    for (let j = i + 1; j < names.length; j += 1) {
      assert.equal(overlap(panels[names[i]], panels[names[j]]), 0, `${names[i]} overlaps ${names[j]}`);
    }
  }
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      const r = { x: 56 + col * 162, y: 108 + row * 128, w: 150, h: 116 };
      const bed = { x: r.x, y: r.y, w: r.w, h: r.h };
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

test('seven crops with distinct silhouettes and all five stages exist', () => {
  assert.equal(CROP_KEYS.length, 7);
  assert.deepEqual(CROP_KEYS, ['tomato', 'carrot', 'pumpkin', 'flower', 'corn', 'berry', 'sunflower']);
  const habits = new Set();
  const colours = new Set();
  for (const key of CROP_KEYS) {
    const crop = CROPS[key];
    assert.ok(crop.name && crop.short && crop.blurb);
    assert.ok(crop.growDays >= 3);
    assert.ok(crop.sell >= 2);
    habits.add(crop.habit);
    colours.add(crop.colour);
  }
  assert.ok(habits.size >= 5);
  assert.equal(colours.size, 7);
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
});

test('tool upgrades spend coins and unlock stronger water and hoe effects', () => {
  const world = createWorld(createRandom(11));
  world.state.coins = 300;
  assert.equal(waterCapacity(world.state), 2);
  assert.equal(nextUpgrade(world.state, 'water').cost, 38);
  const copper = world.buyUpgrade('water');
  assert.equal(copper.level, 2);
  assert.equal(waterCapacity(world.state), 3);
  assert.equal(world.state.coins, 262);
  world.buyUpgrade('water');
  assert.equal(waterCapacity(world.state), 4);
  assert.equal(world.buyUpgrade('water'), null);
  for (const key of TOOL_KEYS) assert.equal(TOOL_LEVELS[key].length, 3);

  world.state.tools.hoe = 2;
  const bed = world.state.beds[0][0];
  bed.weed = true;
  bed.tilled = false;
  const events = world.act(bed, 'hoe', 'tomato');
  assert.ok(events & EVENT_WEED);
  assert.ok(events & EVENT_HOE);
  assert.equal(bed.weed, false);
  assert.equal(bed.tilled, true);
});

test('fast harvests build a combo that yields bonus crops', () => {
  const world = createWorld(createRandom(12));
  for (let col = 0; col < 4; col += 1) {
    const bed = world.state.beds[0][col];
    bed.tilled = true;
    bed.crop = { key: 'tomato', progress: 1 };
    world.act(bed, 'harvest', 'tomato');
  }
  assert.equal(world.state.basket.tomato, 5);
  assert.equal(world.state.combo.count, 4);
  assert.equal(world.state.stats.bestCombo, 4);
  assert.equal(comboMultiplier(4), 1.5);
  assert.equal(comboMultiplier(8), 2);
  assert.equal(comboMultiplier(12), 3);
});

test('villagers give varied orders and seasonal events carry real perks', () => {
  const world = createWorld(createRandom(14));
  const seen = new Set();
  for (let i = 0; i < 50; i += 1) {
    world.newOrder();
    const order = world.state.order;
    assert.ok(CROP_KEYS.includes(order.crop));
    assert.ok(order.count >= 2);
    assert.ok(order.reward > 0);
    assert.ok(VILLAGERS.some((v) => v.key === order.villager));
    seen.add(order.villager);
  }
  assert.ok(seen.size >= 4);
  for (const key of Object.keys(SEASON_EVENTS)) {
    const event = eventForSeason({ key });
    assert.equal(event.key, key);
    assert.ok(event.name && event.tagline);
  }
  world.state.day = 18;
  world.refreshSeason();
  world.state.festivalActive = false;
  for (const key of Object.keys(world.state.market.crops)) world.state.market.crops[key].mult = 1;
  world.state.basket.pumpkin = 1;
  world.state.coins = 0;
  world.state.stats.sold = 0;
  assert.equal(world.sellBasket(), 16);
});

test('a season crossing writes a season report', () => {
  const world = createWorld(createRandom(15));
  world.state.day = 7;
  world.refreshSeason();
  assert.equal(world.state.season.name, 'Spring');
  world.finishDay();
  assert.equal(world.state.day, 8);
  assert.equal(world.state.season.name, 'Summer');
  assert.ok(world.state.seasonReport);
  assert.equal(world.state.seasonReport.season.name, 'Spring');
  world.dismissSeasonReport();
  assert.equal(world.state.seasonReport, null);
});

test('weather is deterministic and changes with the season', () => {
  const a = createWeather(createRandom(21));
  const b = createWeather(createRandom(21));
  assert.deepEqual(a, b);
  const winter = weatherBits(a, 'winter', 3.2);
  const spring = weatherBits(a, 'spring', 3.2);
  assert.ok(winter.length > 0);
  assert.ok(winter.some((bit) => bit.kind === 'snow'));
  assert.ok(spring.some((bit) => bit.kind === 'petal'));
  const frost = weatherBits(a, 'autumn', 3.2, true);
  assert.ok(frost.some((bit) => bit.kind === 'snow'));
  assert.ok(frost.some((bit) => bit.kind === 'leaf'));
});

test('the first-time tutorial has clear steps', () => {
  assert.ok(TUTORIAL_STEPS.length >= 3);
  for (const step of TUTORIAL_STEPS) {
    assert.ok(step.title.length > 4);
    assert.ok(step.body.length > 20);
    assert.ok(step.hint.length > 8);
  }
});


test('the day light moves from dawn through golden hour to starlight', () => {
  const dawn = dayMood(0);
  const noon = dayMood(DAY_SECONDS * 0.45);
  const night = dayMood(DAY_SECONDS * 0.96);
  assert.equal(dawn.label, 'dawn');
  assert.ok(dawn.dawn > 0.9);
  assert.ok(noon.golden > 0.2);
  assert.ok(noon.sunX > dawn.sunX);
  assert.ok(night.night > 0.7);
  assert.ok(night.moon === true);
  assert.ok(night.starAlpha > 0.7);
  assert.ok(DAY_MOODS.includes(dawn.label));
  const tints = atmosphericTints(night);
  assert.ok(tints.length >= 1);
  for (const wash of tints) assert.match(wash.colour, /^rgba\(/);
  const strengths = [dawn, noon, night].map(shadowStrength);
  for (const value of strengths) assert.ok(value >= 0.1 && value <= 0.46);
  assert.ok(strengths[2] > strengths[0]);
});

test('growth is continuous between the five painted stages', () => {
  const seed = growthVisual(0);
  const sprout = growthVisual(0.27);
  const ripe = growthVisual(1);
  assert.equal(seed.stage, 0);
  assert.equal(seed.ready, false);
  assert.equal(sprout.stage, 1);
  assert.ok(sprout.within > 0 && sprout.within < 1);
  assert.equal(ripe.stage, 4);
  assert.equal(ripe.ready, true);
  assert.ok(ripe.swell > sprout.swell);
  const sway = windSway(0.6, 2, 3.2);
  assert.ok(Math.abs(sway) < 0.2);
  const pulse = stagePulse(0.5, 2.3, 1);
  assert.ok(pulse >= 1 && pulse <= 1.05);
});

test('each season names its own weather and frost changes autumn', () => {
  for (const key of ['spring', 'summer', 'autumn', 'winter']) {
    const weather = weatherForDay(key, 9);
    assert.equal(weather.name, WEATHER_KINDS[key].name);
    assert.ok(weather.glyph.length >= 1);
    assert.ok(weather.intensity >= 0.5 && weather.intensity <= 1);
    assert.deepEqual(weather, weatherForDay(key, 9));
  }
  const frost = weatherForDay('autumn', 21, true);
  assert.equal(frost.key, 'frost');
  assert.equal(frost.name, 'First frost');
  assert.ok(frost.short.includes('Frost'));
  assert.notEqual(weatherForDay('autumn', 21, false).key, 'frost');
});


test('filling a villager order pays a bonus and opens a celebration', () => {
  const world = createWorld(createRandom(33));
  const order = world.state.order;
  world.state.basket[order.crop] = order.count + 1;
  const before = world.state.coins;
  const reward = world.deliverOrder();
  assert.ok(reward > 0);
  assert.equal(world.state.coins, before + reward);
  assert.equal(world.state.basket[order.crop], 1);
  assert.equal(world.state.order.delivered, true);
  assert.equal(world.state.stats.orders, 1);
  assert.ok(world.state.celebration);
  assert.equal(world.state.celebration.reward, reward);
  assert.equal(world.state.celebration.crop, order.crop);
  assert.ok(world.state.particles.list.filter((p) => p.active).length > 0);
  assert.equal(world.deliverOrder(), 0);
});


test('ending a day clears its summary and advances exactly one day', () => {
  const world = createWorld(createRandom(41));
  world.beginDayEnd();
  assert.ok(world.state.summary);
  assert.equal(world.state.day, 1);
  world.finishDay();
  assert.equal(world.state.summary, null);
  assert.equal(world.state.day, 2);
  world.finishDay();
  assert.equal(world.state.summary, null);
  assert.equal(world.state.day, 3);
});


test('shop hit testing reaches every seed and tool upgrade row', () => {
  const world = createWorld(createRandom(51));
  for (const key of CROP_KEYS) {
    const rect = shopBuyRect(key);
    assert.equal(hitTest(world.state, rect.x + 4, rect.y + 4, 'shop').id, `buy-${key}`);
  }
  for (const key of TOOL_KEYS) {
    const rect = shopUpgradeRect(key);
    assert.equal(hitTest(world.state, rect.x + 4, rect.y + 4, 'shop').id, `upgrade-${key}`);
  }
  assert.equal(hitTest(world.state, 4, 4, 'shop').id, 'shop-close');
  const compost = shopCompostRect();
  assert.equal(hitTest(world.state, compost.x + 4, compost.y + 4, 'shop').id, 'compost');
});


test('crop quality tiers roll higher on rich, loved, combo harvests', () => {
  assert.equal(QUALITIES.length, 3);
  const weak = qualityChances({ fertility: 0, loved: false, combo: 1, snips: 1 });
  const strong = qualityChances({ fertility: 3, loved: true, combo: 12, snips: 3 });
  assert.ok(strong.gold > weak.gold);
  assert.ok(strong.silver > weak.silver);
  assert.equal(rollQuality(() => 0.001, { fertility: 3, loved: true, combo: 12, snips: 3 }), 2);
  assert.equal(rollQuality(() => 0.999, { fertility: 0, loved: false, combo: 1, snips: 1 }), 0);
  assert.ok(qualityMultiplier(2) > qualityMultiplier(0));
  assert.ok(qualityMultiplier(1) > qualityMultiplier(0));
});

test('the market drifts daily, names a hot crop and keeps history', () => {
  const a = createMarket(5);
  const b = createMarket(5);
  assert.deepEqual(a, b);
  assert.equal(Object.keys(a.crops).length, CROP_KEYS.length);
  assert.ok(CROP_KEYS.includes(a.hot));
  assert.ok(a.crops[a.hot].mult >= a.crops[a.hot].trend * 0 + 0.9);
  assert.equal(hotCropForDay(4, SEASON_EVENTS.autumn), 'pumpkin');
  const world = createWorld(createRandom(71));
  world.state.day = 4;
  const before = world.state.market.crops.tomato.mult;
  const advanced = advanceMarket(world.state, 5, world.state.event);
  assert.equal(advanced.market.day, 5);
  assert.equal(advanced.history.tomato.length, 1);
  assert.ok(typeof advanced.market.crops.tomato.mult === 'number');
  assert.ok(before > 0);
  const entry = marketEntry(world.state, 'tomato');
  assert.equal(entry.key, 'tomato');
  assert.ok(cropMarketPrice(world.state, 'tomato', 2) > cropMarketPrice(world.state, 'tomato', 0));
});

test('compost builds soil fertility, is consumed and lifts growth', () => {
  const world = createWorld(createRandom(72));
  const bed = world.state.beds[0][0];
  bed.tilled = true;
  world.state.compost = 5;
  assert.equal(bed.fertility, 0);
  assert.equal(world.act(bed, 'feed', 'tomato'), EVENT_FEED);
  assert.equal(bed.fertility, 1);
  assert.equal(world.state.compost, 4);
  assert.equal(world.state.stats.composted, 1);
  world.act(bed, 'feed', 'tomato');
  world.act(bed, 'feed', 'tomato');
  assert.equal(bed.fertility, 3);
  assert.equal(world.act(bed, 'feed', 'tomato'), 32);
  assert.equal(world.state.compost, 2);
  world.state.seeds.tomato = 1;
  world.state.player.tool = 'seed';
  assert.ok(world.act(bed, 'seed', 'tomato') & 1);
  bed.wet = 2;
  const progress = bed.crop.progress;
  world.beginDayEnd();
  assert.ok(bed.crop.progress > progress);
});

test('gifts and quests deepen villager relationships', () => {
  const world = createWorld(createRandom(73));
  world.state.basket.flower = 2;
  world.state.qualityBasket.flower = [2, 0, 0];
  const before = world.state.hearts.marigold;
  const gift = world.giftVillager('marigold');
  assert.equal(gift.ok, true);
  assert.equal(world.state.basket.flower, 1);
  assert.equal(world.state.hearts.marigold, before + 2);
  assert.equal(world.state.stats.gifts, 1);
  assert.equal(world.giftVillager('marigold').reason, 'already');

  const order = world.state.order;
  world.state.basket[order.crop] = order.count;
  world.state.qualityBasket[order.crop] = [order.count, 0, 0];
  world.state.quest = {
    id: 'test-quest', villager: 'poppy', title: 'Test Pie',
    steps: [
      { crop: order.crop, need: 1, progress: 0 },
      { crop: order.crop, need: 1, progress: 0 },
    ],
    reward: 25, done: false,
  };
  const coins = world.state.coins;
  const reward = world.deliverOrder();
  assert.ok(reward > 0);
  assert.equal(world.state.quest.done, true);
  assert.equal(world.state.coins, coins + reward + 25);
  assert.ok(world.state.hearts.poppy >= 1);
  assert.equal(world.state.stats.orders, 1);
});

test('quest helpers track progress and completion', () => {
  const quest = makeQuest(createRandom(74), seasonForDay(1).season, 3);
  assert.ok(quest.steps.length >= 2);
  assert.ok(quest.reward > 0);
  const first = quest.steps[0];
  const result = advanceQuest(quest, first.crop, first.need);
  assert.equal(result.progressed, first.need);
  assert.equal(first.progress, first.need);
  const p = questProgress(quest);
  assert.equal(p.done, first.need);
  for (const step of quest.steps) advanceQuest(quest, step.crop, step.need);
  assert.equal(quest.done, true);
  assert.equal(questProgress(quest).done, p.total);
});

test('achievements unlock once and queue visible toasts', () => {
  const world = createWorld(createRandom(75));
  world.state.stats.harvested = 1;
  world.state.stats.goldHarvest = 1;
  const unlocked = evaluateAchievements(world.state);
  const keys = unlocked.map((a) => a.key);
  assert.ok(keys.includes('first-harvest'));
  assert.ok(keys.includes('gold-crop'));
  assert.ok(world.state.toasts.length >= 2);
  assert.equal(evaluateAchievements(world.state).length, 0);
  assert.equal(ACHIEVEMENTS.length, 12);
  assert.ok(ACHIEVEMENTS.every((a) => a.title && a.desc && typeof a.check === 'function'));
});

test('save/load round-trips the garden through browser storage', () => {
  const store = new Map();
  const storage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };
  const world = createWorld(createRandom(76));
  world.state.day = 9;
  world.state.coins = 219;
  world.state.beds[0][0] = { tilled: true, wet: 2, weed: false, fertility: 3, crop: { key: 'pumpkin', progress: 0.7 } };
  world.state.hearts.marigold = 4;
  world.state.basket.tomato = 3;
  world.state.qualityBasket.tomato = [1, 1, 1];
  world.state.achievements['first-seed'] = { day: 1 };
  assert.equal(saveGame(world.state, storage), true);
  const data = readSave(storage);
  assert.equal(data.version, SAVE_VERSION);
  assert.equal(serializeState(world.state).day, 9);

  const loaded = createWorld(createRandom(99));
  assert.equal(restoreState(loaded.state, data), true);
  assert.equal(loaded.state.day, 9);
  assert.equal(loaded.state.coins, 219);
  assert.equal(loaded.state.beds[0][0].fertility, 3);
  assert.equal(loaded.state.beds[0][0].crop.key, 'pumpkin');
  assert.equal(loaded.state.hearts.marigold, 4);
  assert.deepEqual(loaded.state.qualityBasket.tomato, [1, 1, 1]);
  assert.equal(loaded.state.loadedSave, true);
  assert.deepEqual(loaded.state.settings.sound, DEFAULT_SETTINGS.sound);
  assert.equal(clearSave(storage), true);
  assert.equal(readSave(storage), null);
});

test('the journal reaches calendar, village, market, awards and settings', () => {
  const world = createWorld(createRandom(77));
  for (let i = 0; i < 5; i += 1) {
    const r = journalTabRect(i);
    const hit = hitTest(world.state, r.x + 4, r.y + 4, 'journal');
    assert.equal(hit.id, ['tab-calendar', 'tab-village', 'tab-market', 'tab-awards', 'tab-settings'][i]);
  }
  const close = journalCloseRect();
  assert.equal(hitTest(world.state, close.x + 4, close.y + 4, 'journal').id, 'journal-close');
  world.state.journalTab = 'village';
  const gift = journalGiftRect(0);
  assert.equal(hitTest(world.state, gift.x + 4, gift.y + 4, 'journal').id, 'gift-marigold');
  world.state.journalTab = 'market';
  const sell = marketSellRect();
  assert.equal(hitTest(world.state, sell.x + 4, sell.y + 4, 'journal').id, 'market-sell');
  world.state.journalTab = 'settings';
  const row = settingsRowRect(0);
  assert.equal(hitTest(world.state, row.x + 4, row.y + 4, 'journal').id, 'setting-sound');
  const action = settingsActionRect(0);
  assert.equal(hitTest(world.state, action.x + 4, action.y + 4, 'journal').id, 'settings-save');
  const c = journalContentRect();
  assert.ok(c.w > 850 && c.h > 450);
});

test('the day summary reports earnings, growth, quests and tomorrow', () => {
  const world = createWorld(createRandom(78));
  world.state.player.tool = 'harvest';
  world.state.basket.tomato = 1;
  world.state.qualityBasket.tomato = [1, 0, 0];
  world.state.coins = 40;
  world.sellBasket();
  const bed = world.state.beds[0][0];
  bed.tilled = true;
  bed.wet = 2;
  bed.crop = { key: 'tomato', progress: 0.7 };
  const summary = world.beginDayEnd();
  assert.ok(summary);
  assert.equal(summary.day, 1);
  assert.ok(summary.earned > 0);
  assert.ok(summary.grew.length >= 1);
  assert.ok('nextSeason' in summary);
  assert.ok(Array.isArray(summary.achievements));
  assert.ok(summary.marketHot);
  assert.ok(summary.crops >= 1);
  assert.ok(summaryRect().w >= 600);
  world.finishDay();
  assert.equal(world.state.summary, null);
  assert.equal(world.state.day, 2);
});


test('festival days arrive on schedule and lift every market sale', () => {
  const world = createWorld(createRandom(79));
  world.state.day = 3;
  world.refreshSeason();
  assert.equal(world.state.festivalActive, false);
  world.finishDay();
  assert.equal(world.state.day, 4);
  assert.equal(world.state.festivalActive, true);
  assert.equal(world.state.stats.festivals, 1);
  assert.match(world.state.banner.text, /festival/i);
  assert.equal(world.state.event.key, 'spring');

  const a = createWorld(createRandom(80));
  a.state.day = 4;
  a.refreshSeason();
  a.state.basket.tomato = 5;
  a.state.qualityBasket.tomato = [5, 0, 0];
  const festivalEarned = a.sellBasket();

  const b = createWorld(createRandom(80));
  b.state.day = 4;
  b.refreshSeason();
  b.state.festivalActive = false;
  b.state.basket.tomato = 5;
  b.state.qualityBasket.tomato = [5, 0, 0];
  const normalEarned = b.sellBasket();
  assert.ok(festivalEarned > normalEarned);
});

test('quality baskets pay more than common and sell clears every tier', () => {
  const world = createWorld(createRandom(81));
  world.state.market.crops.tomato.mult = 1;
  world.state.festivalActive = false;
  world.state.basket.tomato = 3;
  world.state.qualityBasket.tomato = [1, 1, 1];
  const earned = world.sellBasket();
  const commonPrice = cropMarketPrice(world.state, 'tomato', 0, seasonLoves(CROPS.tomato, world.state.season), 0);
  assert.ok(earned > commonPrice * 3);
  assert.equal(world.state.basket.tomato, 0);
  assert.deepEqual(world.state.qualityBasket.tomato, [0, 0, 0]);
});
