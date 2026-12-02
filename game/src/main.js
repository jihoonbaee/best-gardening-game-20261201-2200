// Boot and the one loop. The loop reads input every frame, the world advances in fixed steps, and
// the renderer paints what is there. The game moves between four screens — title, play, the seed
// shop and the how-to — and the day ends cleanly behind a summary before the next morning dawns.
//
// ?seed=N fixes the weeds and the villager's orders. ?shot=cover|harvest|title|autumn stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { STEP, DAY_SECONDS, SUMMARY_SECONDS } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_SLEEP, ACTION_HELP, ACTION_SHOP } from './input.js';
import { createRenderer, SCREEN_PLAY, SCREEN_SHOP, SCREEN_HELP, SCREEN_TITLE } from './render.js';
import { hitTest } from './ui.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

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
    if (painted < 2) requestAnimationFrame(paint);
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
  announce('Sunfurrow. Water the beds, plant the seeds, grow the garden.');
  return SCREEN_PLAY;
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
      if (id === 'start') {
        screen = startGame();
      }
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

    // On the play screen.
    if (world.state.summary) {
      // The summary is up; a click ends the wait.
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
      } else if (screen === SCREEN_HELP || screen === SCREEN_SHOP) {
        screen = SCREEN_PLAY;
      } else if (world.state.win) {
        world.dismissWin();
        announce('The garden keeps growing. Keep gardening!');
      } else if (world.state.summary) {
        endSummary();
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_HELP || screen === SCREEN_SHOP) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_SLEEP) {
      if (screen === SCREEN_PLAY && !world.state.summary && !world.state.win) startDay();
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
    if (tool) {
      world.state.player.tool = tool;
      announce(`Tool: ${tool}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    handleActions();

    // Clicks are answered once per frame.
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

    // Advance the world at a fixed step while playing.
    accumulator += dt;
    const dir = input.direction();
    while (accumulator >= STEP && !world.state.summary && !world.state.win) {
      world.step(STEP, dir.x, dir.y);
      accumulator -= STEP;
    }
    if (world.state.summary) {
      accumulator = 0;
      world.state.summary.time -= dt;
      if (world.state.summary.time <= 0) endSummary();
    }

    // The day ends on its own after DAY_SECONDS of play.
    if (world.state.clock >= DAY_SECONDS && !world.state.summary && !world.state.win) {
      world.beginDayEnd();
    }

    // Hover for the cursor.
    hover = screen === SCREEN_PLAY || screen === SCREEN_SHOP ? hitTest(world.state, input.mouse().x, input.mouse().y, screen) : null;

    renderer.draw(world.state, screen, hover, input.mouse());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY && !world.state.summary && !world.state.win) {
      world.state.clock = DAY_SECONDS;
    }
  });

  announce('Sunfurrow. Press Enter or click to start, H for how to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot();
else runGame();
