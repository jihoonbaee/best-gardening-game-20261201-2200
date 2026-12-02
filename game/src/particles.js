// A small particle system: bursts of droplets, leaves, sparkles, coins and soil puffs that make
// every action in the garden answer at once. Particles live in the world and are stepped here;
// the renderer only draws them.

const MAX_PARTICLES = 240;

export function createParticles() {
  return { list: [], next: 0, count: 0 };
}

/** A shared pool, so a busy day of watering never allocates a single object. */
function allocate(store, kind, x, y, options) {
  const p = store.list[store.next] ?? (store.list[store.next] = {});
  store.next = (store.next + 1) % MAX_PARTICLES;
  p.active = true;
  p.kind = kind;
  p.x = x;
  p.y = y;
  p.vx = options.vx ?? 0;
  p.vy = options.vy ?? 0;
  p.age = 0;
  p.life = options.life ?? 0.7;
  p.size = options.size ?? 5;
  p.hue = options.hue ?? null;
  p.spin = options.spin ?? (Math.random() * Math.PI * 2);
  p.spinSpeed = options.spinSpeed ?? 0;
  return p;
}

/** Water droplets thrown from the spout of the watering can onto a bed. */
export function splash(store, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
    const speed = 120 + Math.random() * 120;
    allocate(store, 'water', x, y, {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.5 + Math.random() * 0.3,
      size: 4 + Math.random() * 3,
    });
  }
}

/** Little green puffs when a weed is pulled or a bed is tilled. */
export function puff(store, x, y, colour) {
  for (let i = 0; i < 8; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 60;
    allocate(store, 'leaf', x, y, {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 30,
      life: 0.6 + Math.random() * 0.4,
      size: 4 + Math.random() * 5,
      hue: colour,
    });
  }
}

/** Golden sparkles that mark a crop that is ready to harvest. */
export function sparkle(store, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 20 + Math.random() * 40;
    allocate(store, 'sparkle', x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 30, {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.8 + Math.random() * 0.6,
      size: 3 + Math.random() * 4,
    });
  }
}

/** Coins that pop up and float away when produce is sold or an order is delivered. */
export function coins(store, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    allocate(store, 'coin', x + (Math.random() - 0.5) * 30, y, {
      vx: (Math.random() - 0.5) * 90,
      vy: -160 - Math.random() * 80,
      life: 0.9 + Math.random() * 0.4,
      size: 7 + Math.random() * 3,
      spinSpeed: (Math.random() - 0.5) * 8,
    });
  }
}

/** A soft soil burst when a seed is tucked into a freshly tilled bed. */
export function plantPuff(store, x, y) {
  for (let i = 0; i < 6; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 20 + Math.random() * 40;
    allocate(store, 'soil', x, y, {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 30,
      life: 0.5 + Math.random() * 0.3,
      size: 4 + Math.random() * 4,
    });
  }
}

/** Float one particle through time; returns false once it has faded. */
export function stepParticle(p, dt) {
  p.age += dt;
  if (p.age >= p.life) return false;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vy += 480 * dt;
  p.spin += p.spinSpeed * dt;
  return true;
}

export function stepParticles(store, dt) {
  let count = 0;
  for (let i = 0; i < store.list.length; i += 1) {
    const p = store.list[i];
    if (!p || !p.active) continue;
    if (stepParticle(p, dt)) count += 1;
    else p.active = false;
  }
  store.count = count;
  return count;
}

/** A constant shimmer for the beds that are ready, retimed so it does not pulse in unison. */
export function shimmer(age) {
  return 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(age * 6));
}
