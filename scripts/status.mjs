import { MODULE_ID } from "./constants.mjs";
import { FX } from "./engine.mjs";
import { getTheme } from "./themes.mjs";
import { SoundPlayer } from "./sound.mjs";

const setting = key => { try { return game.settings.get(MODULE_ID, key); } catch (e) { return null; } };
const visible = t => t && !t.destroyed && (t.isVisible ?? t.visible);

const KNOWN = new Map();
const AURAS = new Map();

const BURN = ["burn1", "burn2", "burn3"];
const POISON = ["poison", "badlyPoisoned"];

const LOOK = {
  burn1: { theme: "fire" }, burn2: { theme: "fire" }, burn3: { theme: "fire" },
  poison: { theme: "poison" }, badlyPoisoned: { theme: "poison", colors: [0xd090ff, 0x7a2aa0, 0x3a0a55] },
  paralysis: { theme: "electric" },
  frozen: { theme: "ice" },
  sleep: { theme: "psychic", colors: [0xe8e8ff, 0xa0a8e0, 0x6a70b0] },
  confused: { theme: "psychic", colors: [0xfff6a0, 0x8ee0a8, 0x4daf81] },
  infatuated: { theme: "fairy", colors: [0xffe0ea, 0xff7fa8, 0xe1406f] },
  flinch: { theme: "normal" },
  disabled: { theme: "steel", colors: [0xdddddd, 0x9a9a9a, 0x555555] },
  fainted: { theme: "dark", colors: [0xbbbbbb, 0x777777, 0x333333] }
};

function themeFor(type) {
  const look = LOOK[type] ?? { theme: "normal" };
  const th = { ...getTheme(look.theme) };
  if (look.colors) th.colors = look.colors;
  return th;
}

function ailmentsOf(tok) {
  const list = tok?.actor?.system?.ailments;
  if (!Array.isArray(list)) return new Set();
  return new Set(list.map(a => a?.type).filter(Boolean));
}

function newRunner() {
  return new FX.Runner({ speed: setting("speed") ?? 1, intensity: setting("intensity") ?? 1 });
}

function sound(theme) {
  if (!setting("soundsEnabled")) return null;
  const sp = new SoundPlayer({ type: theme, recipe: theme, category: "special" });
  sp.map = {};
  return sp;
}

function floatingZ(R, x, y, size, ms = 1400) {
  const t = new PIXI.Text("Z", { fontFamily: "Signika, sans-serif", fontWeight: "bold", fontSize: 48, fill: 0xe8e8ff, stroke: 0x3a3f7a, strokeThickness: 6 });
  t.anchor.set(0.5);
  t.alpha = 0;
  R.layer.addChild(t);
  const drift = FX.rand(0.3, 0.6) * R.g;
  return R.tween(ms, k => {
    t.position.set(x + Math.sin(k * Math.PI * 1.5) * R.g * 0.12 + k * drift, y - k * R.g * 0.9);
    t.scale.set((size / 48) * (0.6 + 0.6 * k));
    t.alpha = k < 0.2 ? k / 0.2 : (1 - k) / 0.8;
  }).then(() => t.destroy());
}

function crossMark(R, x, y, r) {
  const g = R.graphics();
  g.blendMode = PIXI.BLEND_MODES.NORMAL;
  return R.tween(700, t => {
    g.clear();
    const draw = Math.min(1, t / 0.3), a = t < 0.6 ? 1 : (1 - t) / 0.4;
    for (const [w, col] of [[R.g * 0.12, 0x222222], [R.g * 0.07, 0xcfcfcf]]) {
      g.lineStyle(w, col, a);
      g.moveTo(x - r, y - r); g.lineTo(x - r + 2 * r * draw, y - r + 2 * r * draw);
      if (draw > 0.5) { const d2 = (draw - 0.5) * 2; g.moveTo(x + r, y - r); g.lineTo(x + r - 2 * r * d2, y - r + 2 * r * d2); }
    }
  }).then(() => g.destroy());
}

async function gained(tok, type) {
  const R = newRunner();
  R.motion = setting("tokenMotion");
  const th = themeFor(type);
  const c = FX.center(tok), rad = FX.radius(tok), g = R.g;
  const look = LOOK[type] ?? { theme: "normal" };
  const snd = sound(look.theme);
  const def = CONFIG.POKEROLE?.getAilments?.()?.[type] ?? null;
  const tint = def?.tint ? parseInt(String(def.tint).replace("#", ""), 16) : th.colors[1];
  try {
    if (def?.label) {
      FX.scrollText({ x: c.x, y: c.y - rad }, def.label, { distance: rad * 1.2, duration: 1800 },
        { fontSize: 26, fill: tint === 0x000000 ? 0xdddddd : tint, stroke: 0x000000, strokeThickness: 4 });
    }
    const jobs = [];
    FX.ringPulse(R, th, c.x, c.y, rad * 0.5, rad * 2.6, 550, th.colors[1]);

    if (BURN.includes(type)) {
      snd?.play("hit", 0.6);
      const lvl = BURN.indexOf(type) + 1;
      FX.burstFrom(R, th, c.x, c.y + rad * 0.3, th.burst, { mult: 0.8 + 0.4 * lvl });
      jobs.push(FX.lingerAt(R, th, tok, { ...th.linger, duration: 500 + 250 * lvl, rate: 2 + lvl }));
    }
    else if (POISON.includes(type)) {
      snd?.play("hit", 0.6);
      FX.burstFrom(R, th, c.x, c.y, th.burst, { mult: type === "badlyPoisoned" ? 1.6 : 1 });
      jobs.push(FX.lingerAt(R, th, tok, { ...th.linger, duration: 800, rate: 3 }));
      for (let i = 0; i < R.count(6); i++) {
        R.spawn({ shape: "tear", tint: FX.pick(th.colors), x: c.x + FX.rand(-0.7, 0.7) * rad, y: c.y + FX.rand(-0.2, 0.4) * rad,
          vy: g / 3000, gravity: 3 * g / 1e6, life: FX.rand(500, 800), size: g * 0.14, size2: g * 0.08, alpha: 0.9, alpha2: 0, rot: Math.PI });
      }
    }
    else if (type === "paralysis") {
      snd?.play("hit", 0.6);
      jobs.push(FX.radialBolts(R, th, c.x, c.y, rad));
      jobs.push(R.wait(150).then(() => FX.radialBolts(R, th, c.x, c.y, rad)));
      FX.burstFrom(R, th, c.x, c.y, th.burst, { mult: 0.8 });
      jobs.push(FX.shake(R, tok, g * 0.05, 450));
    }
    else if (type === "frozen") {
      snd?.play("cast", 0.6);
      const n = R.count(16);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, d = rad * FX.rand(1.6, 2.4), life = 380;
        R.spawn({ shape: "shard", tint: FX.pick(th.colors), x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d,
          vx: -Math.cos(a) * d * 0.8 / life, vy: -Math.sin(a) * d * 0.8 / life, life, size: g * 0.3, size2: g * 0.2, alpha: 0.4, alpha2: 1, align: "fwd" });
      }
      jobs.push(R.wait(380).then(() => {
        snd?.play("hit", 0.5);
        R.spawn({ shape: "glow", tint: 0xe8fbff, x: c.x, y: c.y, size: rad * 1.5, size2: rad * 2.8, alpha: 0.9, alpha2: 0, life: 500 });
        FX.burstFrom(R, th, c.x, c.y, { shape: "sparkle", count: 12, speed: [0.5, 1.5], life: [500, 800], size: [0.1, 0.2] });
      }));
    }
    else if (type === "sleep") {
      snd?.play("sleep");
      for (let i = 0; i < 3; i++) jobs.push(R.wait(i * 300).then(() => floatingZ(R, c.x + rad * 0.3, c.y - rad * 0.4, g * (0.3 + 0.1 * i))));
    }
    else if (type === "confused") {
      snd?.play("confuse");
      const n = R.count(10);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, r = rad * 0.8, life = 900;
        R.spawn({ shape: "star", tint: FX.pick(th.colors), x: c.x + Math.cos(a) * r, y: c.y - rad * 0.9 + Math.sin(a) * r * 0.35,
          vx: -Math.sin(a) * r * 2 / life, vy: Math.cos(a) * r * 0.7 / life, life, size: g * 0.18, size2: g * 0.1, alpha: 1, alpha2: 0, spin: 0.01 });
      }
      jobs.push(R.wait(900));
    }
    else if (type === "infatuated") {
      snd?.play("love");
      FX.burstFrom(R, th, c.x, c.y, { shape: "heart", count: 12, speed: [0.8, 2], life: [700, 1100], size: [0.18, 0.3], gravity: -1.5, rot: 0 });
      jobs.push(R.wait(900));
    }
    else if (type === "flinch") {
      snd?.play("recoil");
      FX.scrollText({ x: c.x + rad * 0.6, y: c.y - rad * 0.8 }, "!", { distance: rad * 0.4, duration: 900 },
        { fontSize: 44, fill: 0xffffff, stroke: 0x000000, strokeThickness: 6 });
      FX.burstFrom(R, th, c.x, c.y, th.burst, { mult: 0.6 });
      jobs.push(FX.shake(R, tok, g * 0.09, 380));
    }
    else if (type === "disabled") {
      snd?.play("fail");
      jobs.push(crossMark(R, c.x, c.y, rad * 0.7));
    }
    else if (type === "fainted") {
      snd?.play("ko");
      for (let i = 0; i < R.count(10); i++) {
        const a = Math.random() * Math.PI * 2;
        R.spawn({ shape: "glow", tint: FX.pick(th.colors), x: c.x + Math.cos(a) * rad * 0.6, y: c.y + rad * 0.4,
          vx: Math.cos(a) * g / 1500, vy: g / 5000, size: rad * 0.7, size2: rad * 1.6, alpha: 0.5, alpha2: 0, life: 900, blend: "normal" });
      }
      jobs.push(FX.shake(R, tok, g * 0.06, 500));
    }
    else jobs.push(R.wait(400));

    await Promise.all(jobs);
    await R.settle(2000);
  } catch (err) {
    console.error(`${MODULE_ID} | status animation failed`, err);
  } finally {
    R.destroy();
  }
}

async function cured(tok, type) {
  if (type === "flinch" || type === "fainted") return;
  const R = newRunner();
  const c = FX.center(tok), rad = FX.radius(tok), g = R.g;
  try {
    sound("normal")?.play("buff");
    const th = { colors: [0xffffff, 0xd8fff0, 0x9ff0c8] };
    FX.ringPulse(R, th, c.x, c.y + rad * 0.5, rad * 0.4, rad * 2, 600, 0xffffff);
    for (let i = 0; i < R.count(12); i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * rad * 0.8;
      R.spawn({ shape: "sparkle", tint: FX.pick(th.colors), x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d * 0.5 + rad * 0.3,
        vy: -FX.rand(0.6, 1.1) * g / 1000, life: FX.rand(500, 800), size: g * 0.15, size2: 0, alpha: 1, alpha2: 0, rot: 0, fadeIn: 80 });
    }
    await R.wait(700);
    await R.settle(1500);
  } finally {
    R.destroy();
  }
}

class StatusAura {
  constructor(tokenId) {
    this.tokenId = tokenId;
    this.types = new Set();
    this.R = newRunner();
    this.acc = {};
    this.time = 0;
    this.frost = null;
    this.stars = [];
    this._update = this.update.bind(this);
    canvas.app.ticker.add(this._update);
  }

  set(types) {
    this.types = new Set(types);
    if (!this.types.has("frozen") && this.frost) { this.frost.destroy(); this.frost = null; }
    if (!this.types.has("confused") && this.stars.length) { this.stars.forEach(s => s.destroy()); this.stars = []; }
  }

  every(key, ms, dt, fn) {
    this.acc[key] = (this.acc[key] ?? Math.random() * ms) + dt;
    while (this.acc[key] > ms) { this.acc[key] -= ms; fn(); }
  }

  update() {
    if (this.R.destroyed) return this.destroy();
    const tok = canvas.tokens?.get(this.tokenId);
    const show = visible(tok) && this.types.size > 0;
    this.R.layer.visible = !!show;
    if (!show) return;
    const dt = Math.min(canvas.app.ticker.deltaMS, 50);
    this.time += dt / 1000;
    const R = this.R, g = R.g;
    const c = FX.center(tok), rad = FX.radius(tok);
    const k = 1 / Math.max(0.25, R.intensity);

    for (const type of this.types) {
      const th = themeFor(type);
      if (BURN.includes(type)) {
        const lvl = BURN.indexOf(type) + 1;
        this.every(type, 260 / lvl * k, dt, () => {
          const sz = g * FX.rand(0.12, 0.22) * (0.8 + 0.2 * lvl);
          R.spawn({ shape: "tear", tint: FX.pick(th.colors), x: c.x + FX.rand(-0.8, 0.8) * rad, y: c.y + rad * FX.rand(0.2, 0.7),
            vx: FX.rand(-0.1, 0.1) * g / 1000, vy: -FX.rand(0.5, 1) * g / 1000, life: FX.rand(450, 750), size: sz, size2: sz * 0.2, alpha: 0.85, alpha2: 0, rot: 0, fadeIn: 80 });
        });
      }
      else if (POISON.includes(type)) {
        const bad = type === "badlyPoisoned";
        this.every(type, (bad ? 180 : 320) * k, dt, () => {
          const sz = g * FX.rand(0.08, 0.18);
          R.spawn({ shape: "bubble", tint: FX.pick(th.colors), x: c.x + FX.rand(-0.7, 0.7) * rad, y: c.y + rad * FX.rand(-0.1, 0.5),
            vy: -FX.rand(0.2, 0.5) * g / 1000, life: FX.rand(700, 1100), size: sz, size2: sz * 1.4, alpha: 0.8, alpha2: 0, fadeIn: 150, wobble: g * 0.04 });
        });
        if (bad) this.every("drip", 600 * k, dt, () => {
          R.spawn({ shape: "tear", tint: th.colors[2], x: c.x + FX.rand(-0.6, 0.6) * rad, y: c.y + rad * 0.3,
            vy: g / 4000, gravity: 2 * g / 1e6, life: 600, size: g * 0.12, size2: g * 0.06, alpha: 0.9, alpha2: 0, rot: Math.PI });
        });
      }
      else if (type === "paralysis") {
        this.every(type, 1600, dt, () => {
          if (Math.random() < 0.35) return;
          FX.radialBolts(R, th, c.x, c.y, rad * 0.8);
          if (setting("tokenMotion")) { R.motion = true; FX.shake(R, tok, g * 0.025, 200); }
        });
        this.every("spark", 300 * k, dt, () => {
          const a = Math.random() * Math.PI * 2;
          R.spawn({ shape: "sparkle", tint: FX.pick(th.colors), x: c.x + Math.cos(a) * rad * 0.9, y: c.y + Math.sin(a) * rad * 0.9,
            life: 220, size: g * 0.12, size2: 0, alpha: 1, alpha2: 0 });
        });
      }
      else if (type === "frozen") {
        if (!this.frost) {
          this.frost = new PIXI.Sprite(FX.tex("glow"));
          this.frost.anchor.set(0.5);
          this.frost.tint = 0xbff3ff;
          R.layer.addChildAt(this.frost, 0);
        }
        this.frost.position.set(c.x, c.y);
        this.frost.scale.set((rad * 2.6) / 64);
        this.frost.alpha = 0.45 + 0.1 * Math.sin(this.time * 2);
        this.every(type, 240 * k, dt, () => {
          const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * rad;
          R.spawn({ shape: "sparkle", tint: FX.pick(th.colors), x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d,
            life: FX.rand(400, 700), size: g * FX.rand(0.08, 0.16), size2: 0, alpha: 0, alpha2: 1, fadeIn: 0 });
        });
      }
      else if (type === "sleep") {
        this.every(type, 1300, dt, () => floatingZ(R, c.x + rad * 0.35, c.y - rad * 0.5, g * FX.rand(0.22, 0.32), 1600));
      }
      else if (type === "confused") {
        if (!this.stars.length) {
          for (let i = 0; i < 3; i++) {
            const s = new PIXI.Sprite(FX.tex("star"));
            s.anchor.set(0.5); s.tint = th.colors[i % 3]; s.blendMode = PIXI.BLEND_MODES.ADD;
            R.layer.addChild(s);
            this.stars.push(s);
          }
        }
        this.stars.forEach((s, i) => {
          const a = this.time * 2.6 + (i / 3) * Math.PI * 2;
          s.position.set(c.x + Math.cos(a) * rad * 0.6, c.y - rad * 0.95 + Math.sin(a) * rad * 0.2);
          s.scale.set((g * 0.2) / 64);
          s.alpha = 0.6 + 0.4 * (Math.sin(a) + 1) / 2;
          s.rotation += dt * 0.004;
        });
      }
      else if (type === "infatuated") {
        this.every(type, 1000, dt, () => {
          const sz = g * FX.rand(0.16, 0.26);
          R.spawn({ shape: "heart", tint: FX.pick(th.colors), x: c.x + FX.rand(-0.5, 0.5) * rad, y: c.y - rad * 0.3,
            vy: -FX.rand(0.4, 0.7) * g / 1000, life: 1200, size: sz, size2: sz * 1.1, alpha: 0.9, alpha2: 0, rot: 0, fadeIn: 150, wobble: g * 0.06 });
        });
      }
    }
  }

  destroy() {
    canvas.app?.ticker?.remove(this._update);
    if (!this.R.destroyed) this.R.destroy();
    AURAS.delete(this.tokenId);
  }
}

const AMBIENT = [...BURN, ...POISON, "paralysis", "frozen", "sleep", "confused", "infatuated"];

function syncAura(tok, types) {
  const want = setting("statusAmbient") && setting("statusEffects") && setting("clientEnabled");
  const amb = [...types].filter(t => AMBIENT.includes(t));
  let aura = AURAS.get(tok.id);
  if (!want || !amb.length) { aura?.destroy(); return; }
  if (!aura || aura.R.destroyed) { aura?.destroy(); aura = new StatusAura(tok.id); AURAS.set(tok.id, aura); }
  aura.set(amb);
}

function check(tok, { animate = true } = {}) {
  if (!tok || tok.destroyed || !canvas.ready) return;
  const now = ailmentsOf(tok);
  const before = KNOWN.get(tok.id);
  KNOWN.set(tok.id, now);
  syncAura(tok, now);
  if (!before || !animate) return;
  if (!setting("statusEffects") || !setting("clientEnabled") || !visible(tok)) return;
  for (const t of now) if (!before.has(t)) gained(tok, t);
  for (const t of before) {
    if (now.has(t)) continue;
    if (BURN.includes(t) && BURN.some(b => now.has(b))) continue;
    if (POISON.includes(t) && POISON.some(b => now.has(b))) continue;
    cured(tok, t);
  }
}

function checkActor(actor) {
  if (!canvas.ready || !actor) return;
  const tokens = actor.isToken && actor.token?.object ? [actor.token.object] : actor.getActiveTokens?.() ?? [];
  for (const t of tokens) check(t);
}

function rebuild() {
  for (const a of [...AURAS.values()]) a.destroy();
  KNOWN.clear();
  if (!canvas.ready) return;
  for (const t of canvas.tokens.placeables) check(t, { animate: false });
}

let pollId = null;

export function registerStatusHooks() {
  Hooks.on("updateActor", (actor, changes) => {
    if (foundry.utils.hasProperty(changes, "system.ailments")) checkActor(actor);
  });
  Hooks.on("updateToken", (doc, changes) => {
    if (!doc.object) return;
    if (!("delta" in changes || "actorData" in changes || "hidden" in changes || "actorId" in changes || "actorLink" in changes)) return;
    setTimeout(() => check(doc.object), 0);
  });
  Hooks.on("createToken", doc => setTimeout(() => doc.object && check(doc.object, { animate: false }), 50));
  Hooks.on("deleteToken", doc => { AURAS.get(doc.id)?.destroy(); KNOWN.delete(doc.id); });
  Hooks.on("canvasReady", () => rebuild());
  Hooks.on("canvasTearDown", () => { for (const a of [...AURAS.values()]) a.destroy(); KNOWN.clear(); });
  Hooks.once("ready", () => {
    if (canvas.ready) rebuild();
    pollId = setInterval(() => {
      if (!canvas.ready || document.hidden) return;
      for (const t of canvas.tokens.placeables) check(t);
    }, 10000);
  });
}

export function refreshStatusAuras() {
  if (!canvas.ready) return;
  for (const t of canvas.tokens.placeables) syncAura(t, KNOWN.get(t.id) ?? ailmentsOf(t));
}

export function playStatus(tok, type, { cure = false } = {}) {
  return cure ? cured(tok, type) : gained(tok, type);
}

export const STATUS_TYPES = Object.keys(LOOK);
