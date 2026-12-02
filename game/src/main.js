import { STEP, DAY_SECONDS } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_SLEEP, ACTION_HELP, ACTION_SHOP } from './input.js';
import { createRenderer, SCREEN_PLAY, SCREEN_SHOP, SCREEN_HELP, SCREEN_TITLE } from './render.js';
import { hitTest } from './ui.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { TUTORIAL_STEPS } from './tutorial.js';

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
let world = createWorld(createRandom(seed));
window.__getSunfurrow = () => world;
const renderer = createRenderer(canvas);
const audio = createAudio();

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

function freshWorld() {
  world = createWorld(createRandom(seed + 1));
}

function startGame() {
  freshWorld();
  audio.dawn();
  world.state.banner = { text: `Day 1 — ${world.state.season.name}`, time: 2.2 };
  world.state.tutorial = { step: 0, active: true };
  announce('Sunfurrow. A short garden guide is open; press Enter or click to continue.');
  return SCREEN_PLAY;
}

function advanceTutorial() {
  const tutorial = world.state.tutorial;
  if (!tutorial || !tutorial.active) return;
  tutorial.step += 1;
  if (tutorial.step >= TUTORIAL_STEPS.length) {
    tutorial.active = false;
    announce('Water the beds, plant the seeds, and grow a little paradise.');
  } else {
    announce(`Guide step ${tutorial.step + 1} of ${TUTORIAL_STEPS.length}.`);
  }
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let hover = null;
  let last = performance.now();
  let accumulator = 0;

  function startDay() {
    world.beginDayEnd();
    audio.dawn();
  }

  function endSummary() {
    world.finishDay();
    audio.dawn();
  }

  function handleAction(target) {
    const id = target && target.id;
    if (screen === SCREEN_TITLE) {
      if (id === 'start') screen = startGame();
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

    if (screen === SCREEN_HELP) {
      screen = SCREEN_PLAY;
      return;
    }

    if (screen === SCREEN_SHOP) {
      if (id === 'shop-close') {
        screen = SCREEN_PLAY;
      } else if (id && id.startsWith('buy-')) {
        const key = id.slice(4);
        if (world.buySeed(key)) {
          audio.chime();
          announce(`Bought a ${key} seed.`);
        } else {
          announce('Not enough coins for that seed.');
        }
      } else if (id && id.startsWith('upgrade-')) {
        const key = id.slice(8);
        const bought = world.buyUpgrade(key);
        if (bought) {
          audio.chime();
          announce(`Upgraded to ${bought.name}.`);
        } else {
          announce('That upgrade is not available yet.');
        }
      } else if (id === 'expand') {
        const bought = world.buyExpansion();
        if (bought) {
          audio.chime();
          announce(bought.title);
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
    if (id === 'sell') {
      const earned = world.sellBasket();
      if (earned > 0) {
        audio.chime();
        announce(`Sold the basket for ${earned}¢.`);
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
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) {
        screen = startGame();
        audio.unlock();
      } else if (world.state.tutorial && world.state.tutorial.active) {
        advanceTutorial();
      } else if (world.state.seasonReport) {
        world.dismissSeasonReport();
      } else if (world.state.win) {
        world.dismissWin();
        announce('The garden keeps growing. Keep gardening!');
      } else if (screen === SCREEN_HELP || screen === SCREEN_SHOP) {
        screen = SCREEN_PLAY;
      } else if (world.state.summary) {
        endSummary();
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_HELP || screen === SCREEN_SHOP) screen = SCREEN_PLAY;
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
    const tool = input.takeTool();
    if (tool && !(world.state.tutorial && world.state.tutorial.active)) {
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
      const target = screen === SCREEN_PLAY || screen === SCREEN_SHOP ? hitTest(world.state, click.x, click.y, screen) : null;
      if (screen === SCREEN_TITLE) {
        screen = startGame();
        break;
      }
      handleAction(target);
    }

    if (screen === SCREEN_TITLE) {
      renderer.draw(world.state, SCREEN_TITLE, null, { x: 0, y: 0 });
      return;
    }

    const paused = (world.state.tutorial && world.state.tutorial.active) || world.state.seasonReport || world.state.win;
    accumulator += dt;
    const dir = input.direction();
    while (accumulator >= STEP && !world.state.summary && !paused) {
      world.step(STEP, dir.x, dir.y);
      accumulator -= STEP;
    }
    if (world.state.summary) {
      accumulator = 0;
      world.state.summary.time -= dt;
      if (world.state.summary.time <= 0) endSummary();
    }

    if (world.state.clock >= DAY_SECONDS && !world.state.summary && !paused) {
      world.beginDayEnd();
    }

    hover = screen === SCREEN_PLAY || screen === SCREEN_SHOP ? hitTest(world.state, input.mouse().x, input.mouse().y, screen) : null;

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
