// Tiny synthesized sound: every chime, splash and jingle is made from oscillators on the spot, so
// the game ships no audio files and asks no network. The audio context starts on the first click,
// as browsers require, and a master gain keeps everything gentle.
import { EVENT_PLANT, EVENT_WATER, EVENT_HARVEST, EVENT_HOE, EVENT_WEED, EVENT_DENIED } from './world.js';

export function createAudio() {
  let context = null;
  let master = null;
  let enabled = true;

  function ensure() {
    if (context) return;
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = enabled ? 0.32 : 0;
    master.connect(context.destination);
  }

  /** Start the audio context on a user gesture (the first click). */
  function unlock() {
    ensure();
    if (context && context.state === 'suspended') context.resume();
  }

  /** A short pitched note with an exponential fade, the basic building block. */
  function tone(freq, start, duration, type, volume, slideTo) {
    if (!context || !master) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type ?? 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume ?? 0.4, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  /** A short filtered noise burst, for water and soil. */
  function noise(start, duration, volume) {
    if (!context || !master) return;
    const buffer = context.createBuffer(1, context.sampleRate * duration, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = volume ?? 0.25;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2200;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  /** Play the sound for one action event, from a pointer or the keyboard. */
  function playEvents(events) {
    ensure();
    const t = context ? context.currentTime + 0.005 : 0;
    if (events & EVENT_PLANT) {
      tone(300, t, 0.12, 'triangle', 0.35, 420);
      noise(t, 0.08, 0.12);
    }
    if (events & EVENT_WATER) {
      noise(t, 0.28, 0.22);
      tone(720, t, 0.1, 'sine', 0.1, 540);
    }
    if (events & EVENT_HARVEST) {
      tone(520, t, 0.1, 'triangle', 0.35);
      tone(660, t + 0.09, 0.12, 'triangle', 0.35);
      tone(880, t + 0.18, 0.2, 'triangle', 0.3);
    }
    if (events & EVENT_HOE) {
      tone(180, t, 0.14, 'sawtooth', 0.18, 130);
      noise(t, 0.12, 0.14);
    }
    if (events & EVENT_WEED) {
      tone(240, t, 0.1, 'sawtooth', 0.16, 360);
      noise(t, 0.1, 0.12);
    }
    if (events & EVENT_DENIED) {
      tone(160, t, 0.12, 'square', 0.14, 120);
    }
  }

  /** A bright little chime for coins, orders and purchases. */
  function chime() {
    const t = context ? context.currentTime + 0.005 : 0;
    tone(660, t, 0.12, 'sine', 0.3);
    tone(880, t + 0.07, 0.16, 'sine', 0.3);
  }

  /** A soft two-note "morning" motif when a new day begins. */
  function dawn() {
    const t = context ? context.currentTime + 0.005 : 0;
    tone(392, t, 0.18, 'triangle', 0.28);
    tone(523, t + 0.14, 0.24, 'triangle', 0.26);
    tone(659, t + 0.3, 0.3, 'triangle', 0.22);
  }

  /** A warm fanfare for the title screen and for winning an order. */
  function fanfare() {
    const t = context ? context.currentTime + 0.005 : 0;
    tone(523, t, 0.16, 'triangle', 0.3);
    tone(659, t + 0.12, 0.16, 'triangle', 0.3);
    tone(784, t + 0.24, 0.16, 'triangle', 0.3);
    tone(1046, t + 0.38, 0.3, 'triangle', 0.28);
  }

  function setEnabled(on) {
    enabled = on !== false;
    if (master) master.gain.value = enabled ? 0.32 : 0;
  }

  return { unlock, setEnabled, playEvents, chime, dawn, fanfare };
}
