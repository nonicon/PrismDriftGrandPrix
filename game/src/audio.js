// Tiny WebAudio synth: engine hum, countdown beeps, item jingles and a
// cheerful bassline. No audio files — everything is oscillators and noise.
let ctx = null, master = null, engineOsc = null, engineGain = null;
export let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 60;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(master);
    engineOsc.start();
  } catch { ctx = null; }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function engineSound(speedRatio, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + speedRatio * 190, t, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.035 + speedRatio * 0.05 : 0, t, 0.1);
}

function tone(freq, dur, type = 'square', vol = 0.12, when = 0, slide = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  countBeep: (go) => tone(go ? 880 : 440, go ? 0.45 : 0.18, 'square', 0.16),
  pickup: () => { tone(660, 0.09); tone(880, 0.09, 'square', 0.12, 0.07); tone(1320, 0.14, 'square', 0.12, 0.14); },
  boost: () => tone(220, 0.5, 'sawtooth', 0.14, 0, 660),
  driftBoost: (tier) => tone(330 + tier * 160, 0.4, 'sawtooth', 0.14, 0, 520),
  launch: () => tone(520, 0.3, 'triangle', 0.16, 0, 700),
  hit: () => { tone(160, 0.3, 'square', 0.18, 0, -100); tone(90, 0.4, 'triangle', 0.2, 0.02, -40); },
  shieldPop: () => tone(980, 0.22, 'sine', 0.18, 0, -500),
  lap: () => { tone(784, 0.12); tone(1046, 0.2, 'square', 0.12, 0.11); },
  finish: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.24, 'square', 0.14, i * 0.15)),
  click: () => tone(700, 0.06, 'triangle', 0.1),
};

// A bouncy four-bar bassline, scheduled a beat at a time from the game loop.
const BASS = [130.8, 0, 196, 261.6, 146.8, 0, 220, 0, 164.8, 0, 196, 329.6, 246.9, 0, 196, 0];
let beat = 0, nextBeatAt = 0;
export function musicTick(racing) {
  if (!ctx || !racing) return;
  if (ctx.currentTime >= nextBeatAt) {
    const note = BASS[beat % BASS.length];
    if (note) tone(note, 0.16, 'triangle', 0.07);
    if (beat % 4 === 2) tone(1200, 0.03, 'square', 0.015);
    beat++; nextBeatAt = ctx.currentTime + 0.21;
  }
}
