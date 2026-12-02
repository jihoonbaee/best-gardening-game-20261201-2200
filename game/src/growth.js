// Continuous growth: beds store a 0..1 progress, so a crop can swell a little every night
// instead of snapping between the five painted stages. These helpers turn that number into
// the height, sway and glow the renderer uses.
import { STAGES } from './crops.js';

const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

/** The stage index (0..4) and how far through that stage a crop is. */
export function growthVisual(progress = 0) {
  const safe = clamp(progress, 0, 1);
  const stage = safe >= 1 ? STAGES.length - 1 : Math.floor(safe * (STAGES.length - 1));
  const within = safe >= 1 ? 1 : safe * (STAGES.length - 1) - stage;
  const swell = 0.72 + Math.sqrt(safe) * 0.28;
  return {
    progress: safe,
    stage,
    within: clamp(within, 0, 1),
    swell,
    ready: safe >= 1,
  };
}

/** A gentle wind offset shared by every plant in a bed. */
export function windSway(progress, phase, time) {
  const height = 0.35 + clamp(progress, 0, 1) * 1.65;
  return Math.sin(time * 1.9 + phase) * 0.055 * height;
}

/** The soft pop scale a crop gets when it reaches a new stage. */
export function stagePulse(progress, time, phase = 0) {
  const safe = clamp(progress, 0, 1);
  if (safe >= 1) return 1 + Math.sin(time * 4.6 + phase) * 0.018;
  const marks = STAGES.length - 1;
  const nearest = Math.round(safe * marks) / marks;
  const distance = Math.abs(safe - nearest) * marks;
  return 1 + Math.max(0, 1 - distance * 7) * 0.045;
}

export function stageCount() {
  return STAGES.length;
}
