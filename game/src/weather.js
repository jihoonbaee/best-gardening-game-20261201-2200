import { FIELD } from './config.js';

const COUNT = 84;

export function createWeather(random = Math.random) {
  const particles = [];
  for (let i = 0; i < COUNT; i += 1) {
    particles.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      speed: 0.45 + random() * 0.9,
      size: 1.4 + random() * 2.8,
      phase: random() * Math.PI * 2,
      sway: 0.5 + random() * 1.6,
      drift: (random() - 0.5) * 0.8,
      tone: random(),
    });
  }
  return { particles };
}

const wrap = (value, span) => ((value % span) + span) % span;

export function weatherBits(weather, seasonKey, time, frost = false) {
  if (!weather) return [];
  const bits = [];
  const mixed = seasonKey === 'autumn' && frost;
  const snow = seasonKey === 'winter' || mixed;
  const leaves = seasonKey === 'autumn';
  const petals = seasonKey === 'spring';
  const summer = seasonKey === 'summer';
  const count = mixed ? 60 : snow ? 64 : leaves ? 46 : petals ? 50 : 34;

  for (let i = 0; i < count; i += 1) {
    const p = weather.particles[i % weather.particles.length];
    let kind = 'mote';
    let color = '#fff4c2';
    let speed = 38;
    let size = p.size;
    if (mixed) {
      kind = i % 2 === 0 ? 'leaf' : 'snow';
      color = kind === 'leaf' ? ['#d97b2e', '#b65b2a', '#e0a13e', '#8a5a2e'][i % 4] : (p.tone > 0.5 ? '#f6fbff' : '#dce9f7');
      speed = kind === 'leaf' ? 30 + p.speed * 26 : 24 + p.speed * 18;
      size = kind === 'leaf' ? p.size * 1.7 : p.size * 1.25;
    } else if (snow) {
      kind = 'snow';
      color = p.tone > 0.5 ? '#f6fbff' : '#dce9f7';
      speed = 24 + p.speed * 18;
      size = p.size * 1.25;
    } else if (leaves) {
      kind = 'leaf';
      color = ['#d97b2e', '#b65b2a', '#e0a13e', '#8a5a2e'][i % 4];
      speed = 30 + p.speed * 26;
      size = p.size * 1.7;
    } else if (petals) {
      kind = 'petal';
      color = ['#f7b8d2', '#ffe0ec', '#f3d38a', '#f7c2dd'][i % 4];
      speed = 26 + p.speed * 20;
      size = p.size * 1.15;
    } else if (summer) {
      kind = i % 11 === 0 ? 'butterfly' : 'mote';
      color = i % 2 === 0 ? '#ffe7a0' : '#fff6d2';
      speed = kind === 'butterfly' ? 8 : 16;
      size = kind === 'butterfly' ? 5.5 : p.size * 0.9;
    }
    const travel = FIELD.height + 120;
    const y = wrap(p.y + time * speed + i * 17, travel) - 60;
    const x = wrap(p.x + Math.sin(time * p.sway + p.phase) * (kind === 'leaf' ? 52 : 28) + time * p.drift * 18 + i * 29, FIELD.width + 80) - 40;
    const alpha = kind === 'mote' ? 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2 + p.phase)) : 0.55 + 0.35 * p.tone;
    bits.push({
      kind, x, y, size, alpha,
      color,
      rot: time * (0.4 + p.sway * 0.25) + p.phase,
    });
  }
  return bits;
}

// A named daily weather card, separate from the moving particles: the almanac, the calendar
// and the garden's ambience all read the same deterministic forecast.
export const WEATHER_KINDS = {
  spring: { key: 'spring', name: 'Blossom breeze', short: 'Petals', glyph: '✿', tint: 'rgba(247,184,210,0.18)' },
  summer: { key: 'summer', name: 'Warm shimmer', short: 'Sun haze', glyph: '☀', tint: 'rgba(255,231,160,0.16)' },
  autumn: { key: 'autumn', name: 'Leaf fall', short: 'Leaves', glyph: '❧', tint: 'rgba(217,123,46,0.16)' },
  winter: { key: 'winter', name: 'Soft snowfall', short: 'Snow', glyph: '❄', tint: 'rgba(220,233,247,0.2)' },
};

export function weatherForDay(seasonKey, day = 1, frost = false) {
  const base = WEATHER_KINDS[seasonKey] ?? WEATHER_KINDS.spring;
  if (frost && seasonKey === 'autumn') {
    return { ...base, key: 'frost', name: 'First frost', short: 'Frost & leaves', glyph: '❄', tint: 'rgba(220,233,247,0.2)' };
  }
  const drift = (day * 7 + seasonKey.length * 11) % 3;
  const intensity = 0.55 + drift * 0.15;
  return { ...base, intensity };
}
