// Keyboard and pointer input. Held keys give the gardener a walk direction; number keys pick a
// tool, and clicks on the canvas are queued and handed to the loop once per frame so a click is
// never lost and never counted twice.
import { TOOL_KEYS } from './config.js';

export const ACTION_NONE = 0;
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SLEEP = 4;
export const ACTION_HELP = 8;
export const ACTION_SHOP = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let tool = null;
  let menu = null;
  const clicks = [];
  let mouse = { x: 0, y: 0 };

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
  };

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (event.code === TOOL_KEYS.water || event.code === 'Digit1') {
      if (!event.repeat) tool = 'water';
    } else if (event.code === 'Digit2') {
      if (!event.repeat) tool = 'hoe';
    } else if (event.code === 'Digit3') {
      if (!event.repeat) tool = 'harvest';
    } else if (event.code === 'KeyN') {
      if (!event.repeat) actions |= ACTION_SLEEP;
    } else if (event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (event.code === 'KeyH') {
      if (!event.repeat) actions |= ACTION_HELP;
    } else if (event.code === 'KeyM' || event.code === 'KeyB') {
      if (!event.repeat) actions |= ACTION_SHOP;
    } else if (event.code === 'KeyJ') {
      if (!event.repeat) menu = 'calendar';
    } else if (event.code === 'KeyC') {
      if (!event.repeat) menu = 'calendar';
    } else if (event.code === 'KeyV') {
      if (!event.repeat) menu = 'village';
    } else if (event.code === 'KeyK') {
      if (!event.repeat) menu = 'market';
    } else if (event.code === 'KeyO' || event.code === 'Comma') {
      if (!event.repeat) menu = 'settings';
    } else if (event.code === 'Space') {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (event.code === 'Escape') {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  window.addEventListener('blur', () => {
    left = right = up = down = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    mouse = toCanvas(event);
  });
  canvas.addEventListener('pointerdown', (event) => {
    mouse = toCanvas(event);
    clicks.push({ x: mouse.x, y: mouse.y });
  });

  return {
    direction() {
      return {
        x: (right ? 1 : 0) - (left ? 1 : 0),
        y: (down ? 1 : 0) - (up ? 1 : 0),
      };
    },
    mouse() {
      return mouse;
    },
    takeClicks() {
      const taken = clicks.splice(0, clicks.length);
      return taken;
    },
    takeTool() {
      const taken = tool;
      tool = null;
      return taken;
    },
    takeMenu() {
      const taken = menu;
      menu = null;
      return taken;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
