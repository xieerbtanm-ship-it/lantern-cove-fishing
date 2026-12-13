// Tiny synthesised sound effects with WebAudio — no audio files. A cast
// whoosh, a plip as the bobber lands, a splash on the bite, a rising chime
// for a catch, and a sad snap when the line breaks. M toggles mute.

let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.1, lowpass = 900, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  cast() { noiseBurst(0.32, 0.07, 1600); tone(520, 0.3, 'sine', 0.03, 980); },
  plip() { tone(660, 0.14, 'sine', 0.1, 240); noiseBurst(0.1, 0.05, 700); },
  nibble() { tone(880, 0.07, 'triangle', 0.05, 620); },
  bite() { noiseBurst(0.28, 0.16, 1100); tone(1180, 0.16, 'triangle', 0.1, 1560); tone(1560, 0.2, 'triangle', 0.08, 1180, 0.13); },
  hook() { tone(440, 0.12, 'square', 0.05, 880); },
  splash() { noiseBurst(0.22, 0.11, 900); },
  run() { tone(300, 0.3, 'sawtooth', 0.035, 520); },
  caught(rarity = 1) {
    const base = 523 + rarity * 40;
    [0, 4, 7, 12].forEach((semi, i) => tone(base * Math.pow(2, semi / 12), 0.34, 'triangle', 0.11, null, i * 0.11));
    noiseBurst(0.3, 0.08, 800);
  },
  broke() { tone(1400, 0.09, 'square', 0.09, 300); tone(220, 0.42, 'sine', 0.1, 110, 0.08); },
  slipped() { tone(620, 0.35, 'sine', 0.08, 300); },
  coin() { tone(1320, 0.1, 'square', 0.045); tone(1760, 0.18, 'square', 0.045, null, 0.08); },
  buy() { sfx.coin(); tone(880, 0.22, 'triangle', 0.08, null, 0.05); },
  denied() { tone(180, 0.18, 'square', 0.06, 140); },
  click() { tone(760, 0.05, 'triangle', 0.05); },
};
