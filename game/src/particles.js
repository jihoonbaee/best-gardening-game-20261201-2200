const MAX_PARTICLES = 360;

export function createParticles(random = Math.random) {
  return { list: [], next: 0, count: 0, random };
}

function allocate(store, kind, x, y, options) {
  const p = store.list[store.next] ?? (store.list[store.next] = {});
  store.next = (store.next + 1) % MAX_PARTICLES;
  const rand = store.random ?? Math.random;
  p.active = true;
  p.kind = kind;
  p.x = x;
  p.y = y;
  p.ox = options.ox ?? x;
  p.oy = options.oy ?? y;
  p.tx = options.tx ?? 0;
  p.ty = options.ty ?? 0;
  p.vx = options.vx ?? 0;
  p.vy = options.vy ?? 0;
  p.age = 0;
  p.life = options.life ?? 0.7;
  p.size = options.size ?? 5;
  p.hue = options.hue ?? null;
  p.text = options.text ?? '';
  p.spin = options.spin ?? (rand() * Math.PI * 2);
  p.spinSpeed = options.spinSpeed ?? 0;
  return p;
}

export function splash(store, x, y, count) {
  const rand = store.random ?? Math.random;
  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI / 2 + (rand() - 0.5) * 1.4;
    const speed = 120 + rand() * 120;
    allocate(store, 'water', x, y, {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.5 + rand() * 0.3,
      size: 4 + rand() * 3,
    });
  }
}

export function puff(store, x, y, colour) {
  const rand = store.random ?? Math.random;
  for (let i = 0; i < 8; i += 1) {
    const angle = rand() * Math.PI * 2;
    const speed = 30 + rand() * 60;
    allocate(store, 'leaf', x, y, {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 30,
      life: 0.6 + rand() * 0.4,
      size: 4 + rand() * 5,
      hue: colour,
    });
  }
}

export function sparkle(store, x, y, count) {
  const rand = store.random ?? Math.random;
  for (let i = 0; i < count; i += 1) {
    const angle = rand() * Math.PI * 2;
    const speed = 20 + rand() * 40;
    allocate(store, 'sparkle', x + (rand() - 0.5) * 40, y + (rand() - 0.5) * 30, {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.8 + rand() * 0.6,
      size: 3 + rand() * 4,
    });
  }
}

export function harvestPop(store, x, y, amount) {
  const rand = store.random ?? Math.random;
  for (let i = 0; i < 3; i += 1) {
    allocate(store, 'pop', x, y, {
      life: 0.45 + i * 0.08,
      size: 14 + i * 10,
      spin: rand() * Math.PI * 2,
    });
  }
  sparkle(store, x, y - 8, 10 + amount * 3);
  floatText(store, x, y - 26, amount > 1 ? `+${amount} crops!` : '+1 crop', '#fff4b0');
}

export function floatText(store, x, y, value, colour) {
  allocate(store, 'text', x, y, {
    vy: -34,
    life: 1.25,
    size: 13,
    text: value,
    hue: colour,
  });
}

export function coins(store, x, y, count) {
  const rand = store.random ?? Math.random;
  for (let i = 0; i < count; i += 1) {
    allocate(store, 'coin', x + (rand() - 0.5) * 30, y, {
      vx: (rand() - 0.5) * 90,
      vy: -160 - rand() * 80,
      life: 0.9 + rand() * 0.4,
      size: 7 + rand() * 3,
      spinSpeed: (rand() - 0.5) * 8,
    });
  }
}

export function coinFly(store, x, y, count, targetX, targetY) {
  const rand = store.random ?? Math.random;
  for (let i = 0; i < count; i += 1) {
    allocate(store, 'coinFly', x + (rand() - 0.5) * 24, y + (rand() - 0.5) * 16, {
      ox: x + (rand() - 0.5) * 24,
      oy: y + (rand() - 0.5) * 16,
      tx: targetX + (rand() - 0.5) * 18,
      ty: targetY + (rand() - 0.5) * 10,
      life: 0.8 + rand() * 0.35,
      size: 6 + rand() * 3,
      spinSpeed: (rand() - 0.5) * 9,
    });
  }
}

export function confetti(store, x, y, count, colours) {
  const rand = store.random ?? Math.random;
  const palette = colours ?? ['#f2c94c', '#e77aa4', '#6fae5a', '#7aa7c7', '#f0a040'];
  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI / 2 + (rand() - 0.5) * 2.4;
    const speed = 120 + rand() * 240;
    allocate(store, 'confetti', x, y, {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1.1 + rand() * 0.8,
      size: 4 + rand() * 5,
      hue: palette[Math.floor(rand() * palette.length)],
      spinSpeed: (rand() - 0.5) * 12,
    });
  }
}

export function heartPuff(store, x, y, count = 5) {
  const rand = store.random ?? Math.random;
  for (let i = 0; i < count; i += 1) {
    allocate(store, 'heart', x + (rand() - 0.5) * 34, y + (rand() - 0.5) * 16, {
      vy: -26 - rand() * 34,
      vx: (rand() - 0.5) * 30,
      life: 0.9 + rand() * 0.6,
      size: 5 + rand() * 3,
    });
  }
}

export function plantPuff(store, x, y) {
  const rand = store.random ?? Math.random;
  for (let i = 0; i < 7; i += 1) {
    const angle = rand() * Math.PI * 2;
    const speed = 20 + rand() * 40;
    allocate(store, 'soil', x, y, {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 30,
      life: 0.5 + rand() * 0.3,
      size: 4 + rand() * 4,
    });
  }
}

export function stepParticle(p, dt) {
  p.age += dt;
  if (p.age >= p.life) return false;
  const t = p.age / p.life;
  if (p.kind === 'coinFly') {
    const ease = t * t;
    p.x = p.ox + (p.tx - p.ox) * ease;
    p.y = p.oy + (p.ty - p.oy) * ease - Math.sin(t * Math.PI) * 58;
  } else {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'confetti') {
      p.vy += 340 * dt;
      p.vx *= 1 - 0.7 * dt;
    } else {
      p.vy += 480 * dt;
    }
  }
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

export function shimmer(age) {
  return 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(age * 6));
}
