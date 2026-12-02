// The garden's daylight. One day is a short clock, so the light moves from a pink dawn
// through warm noon to a violet dusk and a starry night. Keeping the arithmetic here means
// the renderer only asks "what light is it?" and the sky, shadows and HUD tint stay in step.
import { DAY_SECONDS } from './config.js';

const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

export const DAY_MOODS = ['dawn', 'morning', 'afternoon', 'golden', 'dusk', 'night'];

/** The clock position, sun/moon arc and tint weights for a moment in the garden day. */
export function dayMood(clock = 0) {
  const phase = clamp(clock / DAY_SECONDS, 0, 1);
  const dawn = clamp((0.13 - phase) / 0.13, 0, 1);
  const dusk = clamp((phase - 0.58) / 0.3, 0, 1);
  const golden = clamp((phase - 0.4) / 0.24, 0, 1) * (1 - clamp((phase - 0.74) / 0.16, 0, 1));
  const night = clamp((phase - 0.78) / 0.22, 0, 1);
  const noon = 1 - Math.max(dawn, dusk, night);
  const label = night > 0.55 ? 'night' : dusk > 0.45 ? 'dusk' : golden > 0.35 ? 'golden' : dawn > 0.4 ? 'dawn' : noon > 0.5 ? 'afternoon' : 'morning';
  return {
    phase,
    label,
    dawn,
    golden,
    dusk,
    night,
    noon,
    sunX: 170 + phase * 930,
    sunY: 78 - Math.sin(phase * Math.PI) * 32,
    moon: phase > 0.73,
    starAlpha: clamp((phase - 0.73) / 0.16, 0, 1),
    lantern: clamp((phase - 0.7) / 0.2, 0, 1),
  };
}

/** Full-frame colour washes, in paint order. */
export function atmosphericTints(mood) {
  const tints = [];
  if (mood.dawn > 0) tints.push({ colour: `rgba(255,171,132,${0.18 * mood.dawn})` });
  if (mood.golden > 0) tints.push({ colour: `rgba(255,190,92,${0.13 * mood.golden})` });
  if (mood.dusk > 0) tints.push({ colour: `rgba(52,45,104,${0.28 * mood.dusk})` });
  if (mood.night > 0) tints.push({ colour: `rgba(14,20,50,${0.26 * mood.night})` });
  return tints;
}

/** How dark a shadow under a plant or bed should read at this hour. */
export function shadowStrength(mood) {
  return clamp(0.18 + mood.golden * 0.12 + mood.dusk * 0.14 + mood.night * 0.16 - mood.dawn * 0.04, 0.1, 0.46);
}

/** Weather words shown under the calendar so the season's mood is legible at a glance. */
export function lightLabel(mood) {
  if (mood.night > 0.5) return 'Starlight';
  if (mood.dusk > 0.4) return 'Golden dusk';
  if (mood.dawn > 0.35) return 'Soft dawn';
  if (mood.golden > 0.3) return 'Warm afternoon';
  return 'Clear day';
}
