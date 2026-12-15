import { MODULE_ID } from "./constants.mjs";

const rand = (a, b) => a + Math.random() * (b - a);

let OWN_CTX = null;
let NOISE = null;

function getCtx() {
  const fc = game.audio?.interface;
  if (fc && typeof fc.createOscillator === "function") return fc;
  if (!OWN_CTX) {
    try { OWN_CTX = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
  }
  return OWN_CTX;
}

function noiseBuffer(ctx) {
  if (NOISE && NOISE.sampleRate === ctx.sampleRate) return NOISE;
  const len = ctx.sampleRate * 2;
  NOISE = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = NOISE.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return NOISE;
}

function masterVolume() {
  let v = game.settings.get(MODULE_ID, "soundVolume") ?? 0.7;
  try { v *= game.settings.get("core", "globalInterfaceVolume") ?? 1; } catch (e) {  }
  return v;
}

class Synth {
  constructor(ctx, out) { this.ctx = ctx; this.out = out; }

  env(gain, t0, attack, dur, peak) {
    const g = gain.gain;
    g.setValueAtTime(0.0001, t0);
    g.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + attack);
    g.exponentialRampToValueAtTime(0.0001, t0 + Math.max(dur, attack + 0.01));
  }

  noise({ at = 0, dur = 0.3, type = "bandpass", f0 = 1000, f1 = f0, q = 1, gain = 0.4, attack = 0.01, tremolo = 0 }) {
    const { ctx } = this;
    const t0 = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    const filt = ctx.createBiquadFilter();
    filt.type = type; filt.Q.value = q;
    filt.frequency.setValueAtTime(Math.max(f0, 20), t0);
    filt.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t0 + dur);
    const g = ctx.createGain();
    this.env(g, t0, attack, dur, gain);
    src.connect(filt).connect(g);
    if (tremolo) {
      const lfo = ctx.createOscillator(); const lg = ctx.createGain();
      const tg = ctx.createGain(); tg.gain.value = 1;
      lfo.frequency.value = tremolo; lg.gain.value = 0.6;
      lfo.connect(lg).connect(tg.gain);
      g.connect(tg).connect(this.out);
      lfo.start(t0); lfo.stop(t0 + dur + 0.05);
    } else g.connect(this.out);
    src.start(t0, Math.random()); src.stop(t0 + dur + 0.05);
  }

  tone({ at = 0, dur = 0.3, wave = "sine", f0 = 440, f1 = f0, gain = 0.3, attack = 0.01, vibrato = 0, vibDepth = 0, lowpass = 0 }) {
    const { ctx } = this;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(f0, 20), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t0 + dur);
    if (vibrato) {
      const lfo = ctx.createOscillator(); const lg = ctx.createGain();
      lfo.frequency.value = vibrato; lg.gain.value = vibDepth || f0 * 0.03;
      lfo.connect(lg).connect(osc.frequency);
      lfo.start(t0); lfo.stop(t0 + dur + 0.05);
    }
    const g = ctx.createGain();
    this.env(g, t0, attack, dur, gain);
    let node = osc;
    if (lowpass) {
      const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = lowpass;
      node = node.connect(f);
    }
    node.connect(g).connect(this.out);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  thump({ at = 0, f0 = 140, f1 = 40, dur = 0.2, gain = 0.6 }) {
    this.tone({ at, dur, wave: "sine", f0, f1, gain, attack: 0.004 });
  }

  crackle({ at = 0, dur = 0.4, density = 30, gain = 0.25, f = 3000 }) {
    const n = Math.round(dur * density);
    for (let i = 0; i < n; i++) {
      this.noise({ at: at + Math.random() * dur, dur: rand(0.01, 0.03), type: "bandpass", f0: f * rand(0.6, 1.6), q: 3, gain: gain * rand(0.4, 1), attack: 0.002 });
    }
  }

  chime({ at = 0, freqs = [880], dur = 0.6, gain = 0.15, step = 0, wave = "sine" }) {
    freqs.forEach((f, i) => this.tone({ at: at + i * step, dur, wave, f0: f, f1: f * 0.998, gain, attack: 0.005 }));
  }

  blips({ at = 0, dur = 0.4, count = 6, lo = 300, hi = 900, gain = 0.15 }) {
    for (let i = 0; i < count; i++) {
      const f = rand(lo, hi);
      this.tone({ at: at + Math.random() * dur, dur: rand(0.05, 0.09), f0: f, f1: f * 1.8, gain, attack: 0.004 });
    }
  }
}

const R = {
  normal: {
    cast: (s, p) => { s.noise({ dur: 0.25, f0: 600, f1: 2200, q: 1.2, gain: 0.25 }); s.tone({ dur: 0.18, wave: "triangle", f0: 420, f1: 820, gain: 0.12 }); },
    hit: (s, p) => { s.thump({ gain: 0.5 + 0.4 * p }); s.noise({ dur: 0.12, f0: 1800, f1: 900, q: 1, gain: 0.3 }); }
  },
  fire: {
    cast: (s, p) => { s.noise({ dur: 0.7, type: "lowpass", f0: 300, f1: 2400, q: 0.8, gain: 0.45, attack: 0.08 }); s.crackle({ dur: 0.6, density: 25, gain: 0.12, f: 2500 }); },
    hit: (s, p) => { s.noise({ dur: 0.5 + 0.3 * p, type: "lowpass", f0: 3000, f1: 250, q: 0.7, gain: 0.5 }); s.thump({ gain: 0.4 + 0.3 * p, f0: 110 }); s.crackle({ dur: 0.5, density: 30, gain: 0.15, f: 2200 }); }
  },
  water: {
    cast: (s, p) => { s.noise({ dur: 0.6, f0: 700, f1: 1700, q: 1.6, gain: 0.35, attack: 0.05 }); s.blips({ dur: 0.5, count: 5, lo: 350, hi: 800, gain: 0.08 }); },
    hit: (s, p) => { s.noise({ dur: 0.4, f0: 2800, f1: 500, q: 1.2, gain: 0.5 }); s.blips({ at: 0.05, dur: 0.4, count: 6 + Math.round(6 * p), lo: 400, hi: 1000, gain: 0.1 }); s.thump({ gain: 0.25 + 0.2 * p, f0: 100 }); }
  },
  grass: {
    cast: (s, p) => { s.noise({ dur: 0.5, type: "highpass", f0: 2500, f1: 4000, q: 0.7, gain: 0.2, tremolo: 14 }); },
    hit: (s, p) => { for (let i = 0; i < 4; i++) s.noise({ at: i * 0.05, dur: 0.06, type: "highpass", f0: 3500, f1: 2000, gain: 0.3 }); s.thump({ gain: 0.25 + 0.2 * p, f0: 160 }); }
  },
  electric: {
    cast: (s, p) => { s.tone({ dur: 0.5, wave: "sawtooth", f0: 70, f1: 120, gain: 0.18, lowpass: 1800 }); s.crackle({ dur: 0.5, density: 60, gain: 0.18, f: 4000 }); },
    hit: (s, p) => { s.noise({ dur: 0.2, type: "highpass", f0: 2000, f1: 5000, gain: 0.45 }); s.crackle({ dur: 0.4 + 0.2 * p, density: 70, gain: 0.2, f: 3500 }); s.tone({ dur: 0.25, wave: "square", f0: 60, f1: 45, gain: 0.12, lowpass: 900 }); }
  },
  ice: {
    cast: (s, p) => { s.chime({ freqs: [1760, 2350, 3140], dur: 0.6, gain: 0.07, step: 0.04 }); s.noise({ dur: 0.5, type: "highpass", f0: 5000, f1: 7000, gain: 0.12, attack: 0.05 }); },
    hit: (s, p) => { for (let i = 0; i < 6 + 4 * p; i++) s.tone({ at: Math.random() * 0.2, dur: 0.15, f0: rand(2000, 4500), gain: 0.06, attack: 0.002 }); s.noise({ dur: 0.25, type: "highpass", f0: 4000, f1: 2000, gain: 0.3 }); s.thump({ gain: 0.2 + 0.2 * p, f0: 180 }); }
  },
  fighting: {
    cast: (s, p) => { s.noise({ dur: 0.2, f0: 500, f1: 1800, q: 1, gain: 0.3 }); },
    hit: (s, p) => { s.thump({ gain: 0.7 + 0.3 * p, f0: 160, f1: 42, dur: 0.22 }); s.noise({ dur: 0.1, type: "lowpass", f0: 2500, f1: 600, gain: 0.5 }); }
  },
  poison: {
    cast: (s, p) => { s.blips({ dur: 0.6, count: 8, lo: 180, hi: 450, gain: 0.12 }); s.noise({ dur: 0.6, type: "lowpass", f0: 300, f1: 700, gain: 0.18, tremolo: 8 }); },
    hit: (s, p) => { s.noise({ dur: 0.35, f0: 700, f1: 200, q: 2, gain: 0.4 }); s.blips({ dur: 0.5, count: 6 + Math.round(4 * p), lo: 150, hi: 400, gain: 0.12 }); }
  },
  ground: {
    cast: (s, p) => { s.noise({ dur: 0.8, type: "lowpass", f0: 120, f1: 220, gain: 0.5, attack: 0.1 }); },
    hit: (s, p) => { s.thump({ gain: 0.8, f0: 90, f1: 30, dur: 0.4 + 0.2 * p }); s.noise({ dur: 0.6 + 0.3 * p, type: "lowpass", f0: 400, f1: 80, gain: 0.5 }); }
  },
  flying: {
    cast: (s, p) => { s.noise({ dur: 0.6, f0: 400, f1: 2600, q: 2, gain: 0.35, attack: 0.1 }); },
    hit: (s, p) => { s.noise({ dur: 0.3, f0: 2400, f1: 500, q: 1.5, gain: 0.4 }); s.thump({ gain: 0.25 + 0.2 * p, f0: 150 }); }
  },
  psychic: {
    cast: (s, p) => { s.tone({ dur: 0.7, f0: 320, f1: 900, gain: 0.14, vibrato: 7, attack: 0.1 }); s.tone({ dur: 0.7, f0: 330, f1: 915, gain: 0.1, vibrato: 5, attack: 0.1 }); },
    hit: (s, p) => { s.tone({ dur: 0.5, f0: 600, f1: 300, gain: 0.16, vibrato: 12 }); s.tone({ dur: 0.5, f0: 612, f1: 306, gain: 0.12, vibrato: 9 }); s.thump({ gain: 0.2 + 0.2 * p, f0: 120 }); }
  },
  bug: {
    cast: (s, p) => { s.tone({ dur: 0.6, wave: "square", f0: 170, f1: 210, gain: 0.08, vibrato: 30, vibDepth: 20, lowpass: 1500 }); },
    hit: (s, p) => { s.tone({ dur: 0.3, wave: "square", f0: 220, f1: 160, gain: 0.1, vibrato: 35, vibDepth: 25, lowpass: 1600 }); for (let i = 0; i < 3; i++) s.noise({ at: i * 0.05, dur: 0.04, f0: 2500, q: 3, gain: 0.25 }); }
  },
  rock: {
    cast: (s, p) => { s.noise({ dur: 0.4, type: "lowpass", f0: 300, f1: 900, gain: 0.3 }); },
    hit: (s, p) => { s.thump({ gain: 0.7 + 0.2 * p, f0: 120, f1: 35, dur: 0.3 }); for (let i = 0; i < 3; i++) s.noise({ at: i * 0.07, dur: 0.12, type: "lowpass", f0: 1200, f1: 300, gain: 0.35 }); }
  },
  ghost: {
    cast: (s, p) => { s.tone({ dur: 0.8, f0: 520, f1: 260, gain: 0.12, vibrato: 4, attack: 0.15 }); s.noise({ dur: 0.8, type: "lowpass", f0: 400, f1: 200, gain: 0.15, attack: 0.2 }); },
    hit: (s, p) => { s.tone({ dur: 0.6, wave: "triangle", f0: 400, f1: 140, gain: 0.16, vibrato: 6 }); s.noise({ dur: 0.4, f0: 1200, f1: 300, q: 1.5, gain: 0.3 }); }
  },
  dragon: {
    cast: (s, p) => { s.tone({ dur: 0.7, wave: "sawtooth", f0: 90, f1: 140, gain: 0.15, lowpass: 900, attack: 0.1 }); s.noise({ dur: 0.7, type: "lowpass", f0: 400, f1: 1800, gain: 0.35, attack: 0.1 }); },
    hit: (s, p) => { s.noise({ dur: 0.5, type: "lowpass", f0: 1800, f1: 200, gain: 0.5 }); s.thump({ gain: 0.5 + 0.3 * p, f0: 100 }); s.tone({ dur: 0.4, wave: "sawtooth", f0: 120, f1: 70, gain: 0.12, lowpass: 700 }); }
  },
  dark: {
    cast: (s, p) => { s.tone({ dur: 0.6, f0: 110, f1: 80, gain: 0.25, attack: 0.15 }); s.noise({ dur: 0.6, type: "lowpass", f0: 200, f1: 500, gain: 0.25, attack: 0.15 }); },
    hit: (s, p) => { s.thump({ gain: 0.6 + 0.3 * p, f0: 110, f1: 35 }); s.tone({ dur: 0.4, wave: "triangle", f0: 220, f1: 90, gain: 0.15 }); s.noise({ dur: 0.2, f0: 900, f1: 300, gain: 0.3 }); }
  },
  steel: {
    cast: (s, p) => { s.chime({ freqs: [820, 1290, 1960], dur: 0.6, gain: 0.08 }); s.noise({ dur: 0.3, type: "highpass", f0: 3000, f1: 6000, gain: 0.12 }); },
    hit: (s, p) => { s.chime({ freqs: [640, 1010, 1550, 2380], dur: 0.7 + 0.3 * p, gain: 0.1 }); s.noise({ dur: 0.08, type: "highpass", f0: 3000, gain: 0.5 }); s.thump({ gain: 0.35, f0: 150 }); }
  },
  fairy: {
    cast: (s, p) => { s.chime({ freqs: [1047, 1319, 1568, 2093], dur: 0.5, gain: 0.08, step: 0.06 }); s.noise({ dur: 0.5, type: "highpass", f0: 6000, gain: 0.08, attack: 0.1 }); },
    hit: (s, p) => { s.chime({ freqs: [2093, 1568, 2637], dur: 0.6, gain: 0.09, step: 0.04 }); s.noise({ dur: 0.3, type: "highpass", f0: 5000, f1: 7000, gain: 0.15 }); s.thump({ gain: 0.15 + 0.15 * p, f0: 200 }); }
  }
};
R.generic = R.normal;

const SHARED = {
  lunge: s => s.noise({ dur: 0.18, f0: 500, f1: 1800, q: 1.2, gain: 0.3 }),
  miss: s => s.noise({ dur: 0.35, f0: 1600, f1: 350, q: 2, gain: 0.3 }),
  fail: s => { s.tone({ dur: 0.5, f0: 600, f1: 150, gain: 0.14, lowpass: 1500 }); s.noise({ at: 0.25, dur: 0.3, type: "lowpass", f0: 900, f1: 200, gain: 0.2 }); },
  crit: s => { s.chime({ freqs: [1319, 1760], dur: 0.5, gain: 0.14, step: 0.08 }); s.noise({ dur: 0.2, type: "highpass", f0: 6000, gain: 0.12 }); },
  ko: s => { s.thump({ f0: 90, f1: 28, dur: 0.7, gain: 0.8 }); s.noise({ dur: 0.8, type: "lowpass", f0: 900, f1: 60, gain: 0.45 }); },
  buff: s => { s.tone({ dur: 0.6, f0: 300, f1: 1200, gain: 0.12, attack: 0.05 }); s.chime({ at: 0.35, freqs: [1568, 2093], dur: 0.5, gain: 0.06, step: 0.06 }); },
  debuff: s => { s.tone({ dur: 0.6, f0: 900, f1: 220, gain: 0.12, attack: 0.03 }); s.noise({ dur: 0.5, type: "lowpass", f0: 800, f1: 200, gain: 0.12 }); },
  drain: s => { s.tone({ dur: 0.7, f0: 250, f1: 700, gain: 0.08, vibrato: 9 }); s.noise({ dur: 0.6, f0: 800, f1: 2000, q: 3, gain: 0.1, attack: 0.15 }); },
  charge: s => { s.tone({ dur: 0.75, f0: 160, f1: 700, gain: 0.12, attack: 0.2, vibrato: 6 }); s.noise({ dur: 0.75, f0: 300, f1: 2000, q: 2, gain: 0.15, attack: 0.3 }); },
  shield: s => { s.chime({ freqs: [880, 1320, 1760], dur: 0.7, gain: 0.07, step: 0.03 }); s.noise({ dur: 0.5, type: "highpass", f0: 4000, gain: 0.08, attack: 0.05 }); },
  reticle: s => { s.tone({ dur: 0.06, wave: "square", f0: 1800, gain: 0.05, lowpass: 3000 }); s.tone({ at: 0.12, dur: 0.08, wave: "square", f0: 2400, gain: 0.05, lowpass: 3500 }); },
  bite: s => { s.noise({ dur: 0.07, type: "lowpass", f0: 2500, f1: 800, gain: 0.5 }); s.noise({ at: 0.06, dur: 0.1, type: "lowpass", f0: 1800, f1: 400, gain: 0.45 }); s.thump({ gain: 0.3, f0: 180 }); },
  slash: s => s.noise({ dur: 0.16, type: "highpass", f0: 1500, f1: 6000, gain: 0.35 }),
  shatter: s => { for (let i = 0; i < 8; i++) s.tone({ at: Math.random() * 0.15, dur: 0.12, f0: rand(2500, 5000), gain: 0.05, attack: 0.002 }); s.noise({ dur: 0.3, type: "highpass", f0: 3000, f1: 1500, gain: 0.35 }); },
  steam: s => s.noise({ dur: 0.9, type: "highpass", f0: 2500, f1: 1200, gain: 0.12, attack: 0.1 }),
  gust: s => s.noise({ dur: 0.5, f0: 500, f1: 2200, q: 2.5, gain: 0.3, attack: 0.08 }),
  hiss: s => s.noise({ dur: 0.8, type: "highpass", f0: 5000, gain: 0.08, attack: 0.2 }),
  recoil: s => { s.thump({ f0: 130, f1: 40, dur: 0.18, gain: 0.5 }); s.noise({ dur: 0.08, type: "lowpass", f0: 1800, f1: 500, gain: 0.3 }); },
  sleep: s => { s.chime({ freqs: [784, 659, 523], dur: 0.7, gain: 0.07, step: 0.22 }); s.noise({ dur: 1, type: "lowpass", f0: 600, f1: 300, gain: 0.05, attack: 0.3 }); },
  confuse: s => { s.tone({ dur: 0.7, wave: "triangle", f0: 500, f1: 350, gain: 0.1, vibrato: 11, vibDepth: 60 }); s.chime({ at: 0.1, freqs: [1568, 1175, 1397], dur: 0.3, gain: 0.05, step: 0.12 }); },
  love: s => { s.chime({ freqs: [1047, 1319, 1568, 1319], dur: 0.45, gain: 0.07, step: 0.1 }); s.tone({ dur: 0.6, f0: 660, f1: 880, gain: 0.05, vibrato: 6 }); },
  heal: (s, p) => {
    const notes = [523, 659, 784, 1047, 1319, 1568];
    const n = 3 + Math.round(3 * p);
    s.chime({ freqs: notes.slice(0, n), dur: 0.6, gain: 0.07 + 0.05 * p, step: 0.08 });
    s.noise({ dur: 0.5 + 0.4 * p, type: "highpass", f0: 5000, f1: 8000, gain: 0.06, attack: 0.1 });
  }
};

export const SOUND_EVENTS = ["heal", "buff", "debuff", "miss", "fail", "crit", "ko"];

export class SoundPlayer {
  constructor({ type, recipe, category }) {
    this.enabled = game.settings.get(MODULE_ID, "soundsEnabled") && masterVolume() > 0;
    this.synth = game.settings.get(MODULE_ID, "synthSounds");
    this.map = game.settings.get(MODULE_ID, "soundMap") ?? {};
    this.type = type;
    this.recipe = R[recipe] ?? R[type] ?? R.generic;
    this.category = category;
    this.last = {};
    this.fileUsed = false;
  }

  get attackFile() { return this.map[`${this.type}.${this.category}`] || null; }

  _ctx() {
    const ctx = getCtx();
    if (!ctx) return null;
    if (ctx.state === "suspended") ctx.resume?.();
    const out = ctx.createGain();
    out.gain.value = masterVolume() * 0.8;
    out.connect(ctx.destination);
    setTimeout(() => { try { out.disconnect(); } catch (e) {  } }, 4000);
    return new Synth(ctx, out);
  }

  _file(src) {
    try {
      foundry.audio.AudioHelper.play({ src, volume: masterVolume(), channel: "interface", autoplay: true, loop: false }, false);
    } catch (e) { console.warn(`${MODULE_ID} | could not play ${src}`, e); }
  }

  _throttle(key, ms = 70) {
    const now = performance.now();
    if (this.last[key] && now - this.last[key] < ms) return false;
    this.last[key] = now;
    return true;
  }

  play(event, power = 0.5) {
    if (!this.enabled) return;
    if (!this._throttle(event)) return;
    try {
      const file = this.attackFile;
      if (file && ["cast", "hit", "lunge", "buff", "debuff"].includes(event)) {
        const moment = this.category === "physical" ? "hit" : (this.category === "support" ? ["buff", "debuff", "cast"] : ["cast", "hit"]);
        const fits = Array.isArray(moment) ? moment.includes(event) : moment === event;
        if (fits && !this.fileUsed) { this.fileUsed = true; this._file(file); }
        return;
      }
      if (SOUND_EVENTS.includes(event) && this.map[event]) return this._file(this.map[event]);

      if (!this.synth) return;
      const s = this._ctx();
      if (!s) return;
      const p = Math.max(0, Math.min(1, power));
      if (event === "cast") this.recipe.cast(s, p);
      else if (event === "hit") this.recipe.hit(s, p);
      else SHARED[event]?.(s, p);
    } catch (err) {
      console.warn(`${MODULE_ID} | sound failed`, err);
    }
  }
}

export function previewSound({ type, category, event, src }) {
  if (src) {
    try { foundry.audio.AudioHelper.play({ src, volume: masterVolume(), channel: "interface", autoplay: true, loop: false }, false); } catch (e) {  }
    return;
  }
  const sp = new SoundPlayer({ type, recipe: type, category });
  sp.enabled = true; sp.synth = true; sp.map = {};
  if (event) return sp.play(event, 0.7);
  if (category === "physical") { sp.play("lunge"); setTimeout(() => sp.play("hit", 0.6), 170); }
  else if (category === "support") sp.play("buff");
  else { sp.play("cast"); setTimeout(() => sp.play("hit", 0.6), 450); }
}
