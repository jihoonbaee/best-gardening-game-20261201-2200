import { STEP, DAY_SECONDS } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_SLEEP, ACTION_HELP, ACTION_SHOP } from './input.js';
import {
  createRenderer, SCREEN_PLAY, SCREEN_SHOP, SCREEN_HELP, SCREEN_TITLE, SCREEN_JOURNAL,
} from './render.js';
import { hitTest } from './ui.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { TUTORIAL_STEPS } from './tutorial.js';
import {
  loadSettings, saveSettings, readSave, saveGame, restoreState, clearSave,
} from './save.js';

const MAX_FRAME = 0.25;

window.addEventListener('error', (event) => {
  window.__err = String(event.message || event.error || 'error');
});

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const persistedSettings = shot ? null : loadSettings();
let world = createWorld(createRandom(seed));
if (!shot) {
  const saved = readSave();
  if (saved) {
    restoreState(world.state, saved);
    world.refreshSeason();
    world.state.settings = { ...persistedSettings, ...world.state.settings };
  } else {
    world.state.settings = { ...persistedSettings };
  }
}
window.__getSunfurrow = () => world;
const renderer = createRenderer(canvas);
const audio = createAudio();
audio.setEnabled(world.state.settings.sound !== false);

function announce(message) {
  status.textContent = message;
}

function runShot() {
  const screen = stageShot(shot, world, world.random);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, screen, null, { x: 0, y: 0 });
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function freshWorld(keepSettings = true) {
  const settings = world.state.settings;
  world = createWorld(createRandom(seed + Math.floor(Math.random() * 1000)));
  window.__getSunfurrow = () => world;
  if (keepSettings) world.state.settings = { ...settings };
  return world;
}

function autosave() {
  if (shot) return;
  if (world.state.settings.autosave === false) return;
  saveGame(world.state);
}

function applySettings() {
  world.state.settings = { ...world.state.settings };
  audio.setEnabled(world.state.settings.sound !== false);
  if (!shot) saveSettings(world.state.settings);
}

function startGame() {
  audio.unlock();
  audio.dawn();
  if (!world.state.loadedSave) {
    world.state.banner = { text: `Day 1 — ${world.state.season.name}`, time: 2.2 };
    if (!world.state.tutorialSeen) {
      world.state.tutorial = { step: 0, active: true };
      announce('Sunfurrow. A short garden guide is open; press Enter or click to continue.');
    } else {
      announce('Welcome back to Sunfurrow.');
    }
  } else {
    world.state.banner = { text: `Day ${world.state.day} — ${world.state.season.name}`, time: 2.2 };
    world.state.tutorial = null;
    announce(`Welcome back. Day ${world.state.day}, ${world.state.coins}¢ in the purse.`);
  }
  return SCREEN_PLAY;
}

function advanceTutorial() {
  const tutorial = world.state.tutorial;
  if (!tutorial || !tutorial.active) return;
  tutorial.step += 1;
  if (tutorial.step >= TUTORIAL_STEPS.length) {
    tutorial.active = false;
    world.state.tutorialSeen = true;
    autosave();
    announce('Water, plant, compost, harvest — and open the journal to meet the village.');
  } else {
    announce(`Guide step ${tutorial.step + 1} of ${TUTORIAL_STEPS.length}.`);
  }
}

function openJournal(tab) {
  world.state.journalTab = tab || world.state.journalTab || 'calendar';
  announce(`Journal: ${world.state.journalTab}. Tab buttons switch pages; Esc closes.`);
  return SCREEN_JOURNAL;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let hover = null;
  let last = performance.now();
  let accumulator = 0;

  window.__getScreen = () => screen;

  function startDay() {
    world.beginDayEnd();
    audio.dawn();
    announce('The day is done. Read the summary, then start the next day.');
  }

  function endSummary() {
    world.finishDay();
    audio.dawn();
    autosave();
    announce(`Day ${world.state.day} begins. ${world.state.festivalActive ? 'A festival day!' : ''}`);
  }

  function toggleSetting(key) {
    const settings = world.state.settings;
    if (key === 'motion') settings.reducedMotion = !settings.reducedMotion;
    else settings[key] = !settings[key];
    applySettings();
    autosave();
    const on = key === 'motion' ? settings.reducedMotion : settings[key];
    announce(`${key === 'motion' ? 'Reduced motion' : key}: ${on ? 'on' : 'off'}.`);
  }

  function journalAction(id) {
    if (!id) return;
    if (id !== 'settings-reset') world.state.confirmReset = false;
    if (id === 'journal-close') {
      screen = SCREEN_PLAY;
      announce('Back to the garden.');
      return;
    }
    if (id.startsWith('tab-')) {
      world.state.journalTab = id.slice(4);
      return;
    }
    if (id.startsWith('gift-')) {
      const key = id.slice(5);
      const result = world.giftVillager(key);
      if (result.ok) {
        audio.chime();
        announce(`Gifted a ${result.crop} to ${result.villager.name}. ${result.villager.gift}`);
        autosave();
      } else if (result.reason === 'already') {
        announce(`${result.villager.name} already received a gift today.`);
      } else {
        announce(`${result.villager.name} would love a ${result.crop} from the basket.`);
      }
      return;
    }
    if (id === 'market-sell') {
      const earned = world.sellBasket();
      if (earned > 0) {
        audio.chime();
        announce(`Sold the basket for ${earned}¢.`);
        autosave();
      } else {
        announce('The basket is empty.');
      }
      return;
    }
    if (id.startsWith('settings-')) {
      const action = id.slice(9);
      if (action === 'save') {
        const ok = saveGame(world.state);
        saveSettings(world.state.settings);
        announce(ok ? 'Garden saved to this browser.' : 'No browser storage is available to save.');
        return;
      }
      if (action === 'load') {
        const saved = readSave();
        if (saved && restoreState(world.state, saved)) {
          world.refreshSeason();
          world.state.settings = loadSettings();
          audio.setEnabled(world.state.settings.sound !== false);
          screen = SCREEN_PLAY;
          announce(`Loaded day ${world.state.day}. Welcome back.`);
        } else {
          announce('No saved garden was found.');
        }
        return;
      }
      if (action === 'reset') {
        if (!world.state.confirmReset) {
          world.state.confirmReset = true;
          announce('Click Reset garden again to clear the save and begin a new year.');
          return;
        }
        clearSave();
        freshWorld();
        world.state.loadedSave = false;
        world.state.confirmReset = false;
        world.state.tutorialSeen = false;
        world.state.tutorial = null;
        screen = SCREEN_TITLE;
        announce('A fresh garden is ready. Press Enter to begin.');
        return;
      }
      if (action === 'close') {
        screen = SCREEN_PLAY;
        announce('Back to the garden.');
      }
      return;
    }
    if (id.startsWith('setting-')) {
      const key = id.slice(8);
      if (['sound', 'motion', 'hints', 'autosave'].includes(key)) toggleSetting(key);
      return;
    }
  }

  function handleAction(target) {
    const id = target && target.id;
    if (screen === SCREEN_TITLE) {
      if (id === 'start' || id === 'title') screen = startGame();
      return;
    }

    if (world.state.tutorial && world.state.tutorial.active) {
      advanceTutorial();
      return;
    }

    if (world.state.seasonReport) {
      world.dismissSeasonReport();
      announce('A new season begins. The almanac has fresh favourites.');
      return;
    }

    if (world.state.celebration) {
      world.state.celebration = null;
      return;
    }

    if (world.state.win) {
      world.dismissWin();
      announce('The garden keeps growing. Keep gardening!');
      return;
    }

    if (screen === SCREEN_JOURNAL) {
      journalAction(id);
      return;
    }

    if (screen === SCREEN_HELP) {
      screen = SCREEN_PLAY;
      return;
    }

    if (screen === SCREEN_SHOP) {
      if (id === 'shop-close') {
        screen = SCREEN_PLAY;
      } else if (id === 'compost') {
        const bought = world.buyCompost();
        if (bought) {
          audio.chime();
          announce(`Bought ${bought.count} compost for ${bought.cost}¢.`);
          autosave();
        } else {
          announce('Not enough coins for compost.');
        }
      } else if (id && id.startsWith('buy-')) {
        const key = id.slice(4);
        if (world.buySeed(key)) {
          audio.chime();
          announce(`Bought a ${key} seed.`);
          autosave();
        } else {
          announce('Not enough coins for that seed.');
        }
      } else if (id && id.startsWith('upgrade-')) {
        const key = id.slice(8);
        const bought = world.buyUpgrade(key);
        if (bought) {
          audio.chime();
          announce(`Upgraded to ${bought.name}.`);
          autosave();
        } else {
          announce('That upgrade is not available yet.');
        }
      } else if (id === 'expand') {
        const bought = world.buyExpansion();
        if (bought) {
          audio.chime();
          announce(bought.title);
          autosave();
        } else {
          announce('Not enough coins to expand yet.');
        }
      }
      return;
    }

    if (world.state.summary) {
      endSummary();
      return;
    }
    if (id === 'sleep') {
      if (!world.state.summary) startDay();
      return;
    }
    if (id === 'settings') {
      screen = openJournal('settings');
      return;
    }
    if (id === 'calendar') {
      screen = openJournal('calendar');
      return;
    }
    if (id === 'market' || id === 'coins') {
      screen = openJournal('market');
      return;
    }
    if (id === 'awards') {
      screen = openJournal('awards');
      return;
    }
    if (id === 'order-info') {
      screen = openJournal('village');
      return;
    }
    if (id === 'order-gift') {
      const key = world.state.order && world.state.order.villager;
      if (!key) return;
      const result = world.giftVillager(key);
      if (result.ok) {
        audio.chime();
        announce(`Gifted a ${result.crop} to ${result.villager.name}. ${result.villager.gift}`);
        autosave();
      } else if (result.reason === 'already') {
        announce(`${result.villager.name} already received a gift today.`);
      } else {
        announce(`${result.villager.name} would love a ${result.crop} from the basket. Open the village journal with V.`);
      }
      return;
    }
    if (id === 'sell') {
      const earned = world.sellBasket();
      if (earned > 0) {
        audio.chime();
        announce(`Sold the basket for ${earned}¢.`);
        autosave();
      } else {
        announce('The basket is empty.');
      }
      return;
    }
    if (id === 'shop') {
      screen = SCREEN_SHOP;
      return;
    }
    if (id === 'order') {
      const reward = world.deliverOrder();
      if (reward > 0) {
        audio.chime();
        announce(`Delivered the order for ${reward}¢.`);
        autosave();
      } else {
        announce('The order needs produce you do not have yet.');
      }
      return;
    }
    if (id && id.startsWith('tool-')) {
      world.state.player.tool = id.slice(5);
      announce(`Tool: ${id.slice(5)}.`);
      return;
    }
    if (id && id.startsWith('seed-')) {
      world.state.player.seed = id.slice(5);
      world.state.player.tool = 'seed';
      announce(`Seeds: ${id.slice(5)}.`);
      return;
    }
    if (id === 'bed' && target.bed) {
      const events = world.act(target.bed, world.state.player.tool, world.state.player.seed);
      if (events !== 0) {
        world.swing();
        audio.playEvents(events);
        if (world.state.player.tool === 'harvest') autosave();
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) {
        screen = startGame();
      } else if (world.state.tutorial && world.state.tutorial.active) {
        advanceTutorial();
      } else if (world.state.seasonReport) {
        world.dismissSeasonReport();
      } else if (world.state.celebration) {
        world.state.celebration = null;
      } else if (world.state.win) {
        world.dismissWin();
        announce('The garden keeps growing. Keep gardening!');
      } else if (screen === SCREEN_HELP || screen === SCREEN_SHOP || screen === SCREEN_JOURNAL) {
        screen = SCREEN_PLAY;
      } else if (world.state.summary) {
        endSummary();
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_HELP || screen === SCREEN_SHOP || screen === SCREEN_JOURNAL) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_SLEEP) {
      if (screen === SCREEN_PLAY && !world.state.summary && !world.state.win && !(world.state.tutorial && world.state.tutorial.active) && !world.state.seasonReport) startDay();
    }
    if (actions & ACTION_HELP) {
      if (screen === SCREEN_HELP) screen = SCREEN_PLAY;
      else if (screen === SCREEN_PLAY) screen = SCREEN_HELP;
    }
    if (actions & ACTION_SHOP) {
      if (screen === SCREEN_SHOP) screen = SCREEN_PLAY;
      else if (screen === SCREEN_PLAY) screen = SCREEN_SHOP;
    }
    const menu = input.takeMenu();
    if (menu && (screen === SCREEN_PLAY || screen === SCREEN_JOURNAL)) {
      screen = openJournal(menu);
    }
    const tool = input.takeTool();
    if (tool && screen === SCREEN_PLAY && !(world.state.tutorial && world.state.tutorial.active)) {
      world.state.player.tool = tool;
      announce(`Tool: ${tool}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    handleActions();

    const clicks = input.takeClicks();
    for (const click of clicks) {
      audio.unlock();
      if (screen === SCREEN_TITLE) {
        screen = startGame();
        break;
      }
      const target = screen === SCREEN_PLAY || screen === SCREEN_SHOP || screen === SCREEN_JOURNAL
        ? hitTest(world.state, click.x, click.y, screen)
        : null;
      handleAction(target);
    }

    if (screen === SCREEN_TITLE) {
      renderer.draw(world.state, SCREEN_TITLE, null, { x: 0, y: 0 });
      return;
    }

    const paused = (world.state.tutorial && world.state.tutorial.active) || world.state.seasonReport
      || world.state.win || screen === SCREEN_HELP || screen === SCREEN_SHOP || screen === SCREEN_JOURNAL;
    accumulator += dt;
    const dir = input.direction();
    while (accumulator >= STEP && !world.state.summary && !paused) {
      world.step(STEP, dir.x, dir.y);
      accumulator -= STEP;
    }
    if (world.state.summary) accumulator = 0;

    if (world.state.clock >= DAY_SECONDS && !world.state.summary && !paused) {
      world.beginDayEnd();
    }

    hover = screen === SCREEN_PLAY || screen === SCREEN_SHOP || screen === SCREEN_JOURNAL
      ? hitTest(world.state, input.mouse().x, input.mouse().y, screen)
      : null;

    renderer.draw(world.state, screen, hover, input.mouse());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY && !world.state.summary && !world.state.win && !world.state.seasonReport) {
      world.state.clock = DAY_SECONDS;
    }
  });

  announce('Sunfurrow. Press Enter or click to start, H for how to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot();
else runGame();
