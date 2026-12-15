import { getTheme, themeFromConfig } from "./themes.mjs";
import { MODULE_ID } from "./constants.mjs";
import { SoundPlayer } from "./sound.mjs";
import { traitSet, hitCount, traitBefore, traitHit, traitAfter } from "./traits.mjs";

export { MODULE_ID };

const rand = (a, b) => a + Math.random() * (b - a);
const rr = arr => Array.isArray(arr) ? rand(arr[0], arr[1]) : (arr ?? 0);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

function center(tok) {
  const c = tok.center;
  return { x: c.x, y: c.y };
}
function radius(tok) {
  return Math.max(tok.w ?? canvas.grid.size, tok.h ?? canvas.grid.size) / 2;
}

let TEX = null;

function buildTextures() {
  const renderer = canvas.app.renderer;
  const gen = fn => {
    const g = new PIXI.Graphics();
    fn(g);
    const tex = renderer.generateTexture(g, { resolution: 1 });
    g.destroy();
    return tex;
  };
  const poly = (g, pts) => { g.beginFill(0xffffff, 1); g.drawPolygon(pts); g.endFill(); };
  const curve = (n, fn) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const [x, y] = fn((i / n) * Math.PI * 2);
      pts.push(x, y);
    }
    return pts;
  };

  TEX = {
    glow: gen(g => { for (let i = 0; i < 16; i++) { g.beginFill(0xffffff, 0.07); g.drawCircle(0, 0, 32 - i * 2); g.endFill(); } }),
    dot: gen(g => {
      for (let i = 0; i < 6; i++) { g.beginFill(0xffffff, 0.1); g.drawCircle(0, 0, 32 - i * 3); g.endFill(); }
      g.beginFill(0xffffff, 1); g.drawCircle(0, 0, 12); g.endFill();
    }),
    sparkle: gen(g => poly(g, [0, -32, 6, -6, 32, 0, 6, 6, 0, 32, -6, 6, -32, 0, -6, -6])),
    star: gen(g => {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5;
        const r = i % 2 ? 13 : 32;
        pts.push(Math.cos(a) * r, Math.sin(a) * r);
      }
      poly(g, pts);
    }),
    tear: gen(g => poly(g, curve(40, t => [22 * Math.sin(t) * Math.sin(t / 2), -30 * Math.cos(t)]))),
    leaf: gen(g => poly(g, curve(40, t => [14 * Math.sin(t) * Math.pow(Math.abs(Math.sin(t)), 0.5), -30 * Math.cos(t)]))),
    shard: gen(g => poly(g, [0, -32, 9, -4, 0, 32, -9, -4])),
    rock: gen(g => poly(g, [-22, -12, -6, -26, 16, -20, 28, -2, 18, 20, -4, 26, -24, 12])),
    crescent: gen(g => {
      const pts = [];
      for (let i = 0; i <= 20; i++) { const a = -2.2 + (4.4 * i) / 20; pts.push(Math.cos(a) * 30, Math.sin(a) * 30); }
      for (let i = 20; i >= 0; i--) { const a = -1.9 + (3.8 * i) / 20; pts.push(Math.cos(a) * 26 - 9, Math.sin(a) * 26); }
      poly(g, pts);
    }),
    ring: gen(g => {
      g.lineStyle(6, 0xffffff, 1); g.drawCircle(0, 0, 28);
      g.lineStyle(3, 0xffffff, 0.35); g.drawCircle(0, 0, 22);
    }),
    bubble: gen(g => {
      g.beginFill(0xffffff, 0.18); g.lineStyle(3, 0xffffff, 0.9); g.drawCircle(0, 0, 26); g.endFill();
      g.lineStyle(0); g.beginFill(0xffffff, 0.9); g.drawCircle(-9, -9, 5); g.endFill();
    }),
    heart: gen(g => poly(g, curve(48, t => [1.8 * 16 * Math.pow(Math.sin(t), 3),
      -1.8 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]))),
    plus: gen(g => {
      for (let i = 0; i < 5; i++) { g.beginFill(0xffffff, 0.08); g.drawCircle(0, 0, 32 - i * 3); g.endFill(); }
      g.beginFill(0xffffff, 1); g.drawRoundedRect(-6, -22, 12, 44, 4); g.drawRoundedRect(-22, -6, 44, 12, 4); g.endFill();
    }),
    wisp: gen(g => { for (let i = 0; i < 14; i++) { g.beginFill(0xffffff, 0.08); g.drawEllipse(0, 0, 20 - i * 1.2, 32 - i * 2); g.endFill(); } })
  };
}

function tex(name) {
  if (!TEX) buildTextures();
  return TEX[name] ?? TEX.glow;
}

export function destroyTextures() {
  if (!TEX) return;
  for (const t of Object.values(TEX)) t.destroy(true);
  TEX = null;
}

let ROOT = null;
let ROOT_HOST = null;

function syncRoot() {
  if (!ROOT || ROOT.destroyed || ROOT_HOST !== canvas.overlay) return;
  try {
    const m = ROOT_HOST.worldTransform.clone().invert().append(canvas.stage.worldTransform);
    ROOT.transform.setFromMatrix(m);
  } catch (e) {  }
}

function layerMode() {
  try { return game.settings.get(MODULE_ID, "fxLayer") || "primary"; } catch (e) { return "primary"; }
}

function fxRoot() {
  let mode = layerMode();
  if (mode === "overlay" && !canvas.overlay) mode = "interface";
  if (mode === "primary" && !canvas.primary) mode = "interface";
  const host = mode === "overlay" ? canvas.overlay : (mode === "primary" ? canvas.primary : canvas.interface);
  if (ROOT && !ROOT.destroyed && ROOT.parent === host) return ROOT;
  destroyRoot();
  ROOT = new PIXI.Container();
  ROOT.eventMode = "none";
  if (mode === "primary") {
    const layers = foundry.canvas?.groups?.PrimaryCanvasGroup?.SORT_LAYERS ?? {};
    ROOT.elevation = 1e9;
    ROOT.sortLayer = (layers.WEATHER ?? 1000) + 100;
    ROOT.sort = 1e9;
    ROOT.zIndex = 1e9;
  } else {
    ROOT.zIndex = 100000;
  }
  host.addChild(ROOT);
  if (mode === "primary") host.sortDirty = true;
  ROOT_HOST = host;
  if (host === canvas.overlay) {
    syncRoot();
    canvas.app.ticker.add(syncRoot, null, PIXI.UPDATE_PRIORITY?.LOW ?? -25);
  }
  return ROOT;
}

export function destroyRoot() {
  canvas.app?.ticker?.remove(syncRoot);
  if (ROOT && !ROOT.destroyed) ROOT.destroy({ children: true });
  ROOT = null;
  ROOT_HOST = null;
}

const RUNNING = new Set();

export function stopAll() {
  for (const r of RUNNING) r.destroy();
}

class Runner {
  constructor({ speed = 1, intensity = 1 } = {}) {
    this.speed = speed;
    this.intensity = intensity;
    this.g = canvas.grid.size;
    this.layer = new PIXI.Container();
    this.layer.eventMode = "none";
    fxRoot().addChild(this.layer);
    this.parts = [];
    this.tweens = [];
    this.cleanups = [];
    this.destroyed = false;
    this._tick = this.tick.bind(this);
    canvas.app.ticker.add(this._tick);
    RUNNING.add(this);
  }

  sfx(event, power) { this.snd?.play(event, power); }

  u(v) { return v * this.g; }

  tick() {
    if (this.destroyed) return;
    const dt = Math.min(canvas.app.ticker.deltaMS, 50) * this.speed;

    for (const tw of [...this.tweens]) {
      tw.age += dt;
      const t = Math.min(tw.age / tw.ms, 1);
      try { tw.fn(t, dt); } catch (e) { console.error(e); }
      if (t >= 1) {
        this.tweens.splice(this.tweens.indexOf(tw), 1);
        tw.resolve();
      }
    }

    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) {
        p.sprite.destroy();
        this.parts.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      if (p.drag !== 1) {
        const d = Math.pow(p.drag, dt / 16);
        p.vx *= d; p.vy *= d;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      let ox = 0, oy = 0;
      if (p.wobble) {
        const w = Math.sin(p.age * 0.012 + p.phase) * p.wobble;
        const len = Math.hypot(p.vx, p.vy) || 1;
        ox = (-p.vy / len) * w; oy = (p.vx / len) * w;
        if (len < 1e-6) ox = w;
      }
      const s = p.sprite;
      s.position.set(p.x + ox, p.y + oy);
      const size = lerp(p.size, p.size2, t);
      s.scale.set(size / 64);
      const fadeIn = p.fadeIn ? Math.min(p.age / p.fadeIn, 1) : 1;
      s.alpha = lerp(p.alpha, p.alpha2, t) * fadeIn;
      if (p.align === "fwd") s.rotation = Math.atan2(p.vx, -p.vy);
      else if (p.align === "back") s.rotation = Math.atan2(-p.vx, p.vy);
      else s.rotation += p.spin * dt;
    }
  }

  tween(ms, fn = () => {}) {
    if (this.destroyed) return Promise.resolve();
    return new Promise(resolve => this.tweens.push({ age: 0, ms: Math.max(ms, 1), fn, resolve }));
  }

  wait(ms) { return this.tween(ms); }

  spawn(o) {
    if (this.destroyed || this.parts.length > 900) return;
    const sprite = new PIXI.Sprite(tex(o.shape));
    sprite.anchor.set(0.5);
    sprite.tint = o.tint ?? 0xffffff;
    sprite.blendMode = (o.blend ?? "add") === "add" ? PIXI.BLEND_MODES.ADD : PIXI.BLEND_MODES.NORMAL;
    sprite.rotation = o.rot ?? Math.random() * Math.PI * 2;
    sprite.position.set(o.x, o.y);
    sprite.scale.set((o.size ?? 20) / 64);
    sprite.alpha = o.fadeIn ? 0 : (o.alpha ?? 1);
    this.layer.addChild(sprite);
    const p = {
      sprite, x: o.x, y: o.y, vx: o.vx ?? 0, vy: o.vy ?? 0,
      age: 0, life: o.life ?? 500,
      size: o.size ?? 20, size2: o.size2 ?? o.size ?? 20,
      alpha: o.alpha ?? 1, alpha2: o.alpha2 ?? 0, fadeIn: o.fadeIn ?? 0,
      gravity: o.gravity ?? 0, drag: o.drag ?? 1,
      spin: o.spin ?? 0, align: o.align ?? null,
      wobble: o.wobble ?? 0, phase: Math.random() * 10
    };
    this.parts.push(p);
    return p;
  }

  graphics() {
    const g = new PIXI.Graphics();
    g.blendMode = PIXI.BLEND_MODES.ADD;
    this.layer.addChild(g);
    return g;
  }

  count(n) { return Math.max(1, Math.round(n * this.intensity * (this.boost ?? 1))); }

  async settle(max = 2500) {
    let waited = 0;
    while (this.parts.length && waited < max && !this.destroyed) {
      await this.wait(60);
      waited += 60;
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    canvas.app?.ticker?.remove(this._tick);
    for (const fn of this.cleanups) { try { fn(); } catch (e) {  } }
    for (const tw of this.tweens) tw.resolve();
    this.tweens = [];
    this.parts = [];
    if (!this.layer.destroyed) this.layer.destroy({ children: true });
    RUNNING.delete(this);
  }
}

function meshOffset(runner, tok) {
  let last = { x: 0, y: 0 };
  const set = (x, y) => {
    const m = tok?.mesh;
    if (!m || m.destroyed) return;
    m.position.x += x - last.x;
    m.position.y += y - last.y;
    last = { x, y };
  };
  runner.cleanups.push(() => set(0, 0));
  return set;
}

function shake(R, tok, amp, ms = 320) {
  if (!R.motion || !tok) return Promise.resolve();
  const set = meshOffset(R, tok);
  return R.tween(ms, t => {
    const o = Math.sin(t * Math.PI * 9) * (1 - t) * amp;
    set(o, 0);
  }).then(() => set(0, 0));
}

function burstFrom(R, th, x, y, cfg, opts = {}) {
  const n = R.count(cfg.count * (opts.mult ?? 1));
  const g = R.g;
  for (let i = 0; i < n; i++) {
    let a = Math.random() * Math.PI * 2;
    if (cfg.up) a = -Math.PI / 2 + rand(-1.1, 1.1);
    if (opts.dir !== undefined) a = opts.dir + rand(-0.9, 0.9);
    const sp = rr(cfg.speed) * g / 1000 * (opts.speedMult ?? 1);
    const size = rr(cfg.size) * g * (opts.sizeMult ?? 1);
    R.spawn({
      shape: cfg.shape, tint: pick(th.colors),
      x: x + rand(-0.1, 0.1) * g, y: y + rand(-0.1, 0.1) * g,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: rr(cfg.life), size, size2: size * (cfg.shrink ?? 0.35),
      alpha: 1, alpha2: 0,
      gravity: (cfg.gravity ?? 0) * g / 1e6,
      drag: cfg.drag ?? 0.97,
      spin: (cfg.spin ?? 0) * (Math.random() < 0.5 ? -1 : 1),
      rot: cfg.rot, align: cfg.align, blend: cfg.blend ?? th.blend,
      wobble: (cfg.wobble ?? 0) * g
    });
  }
}

function lingerAt(R, th, tok, cfg) {
  if (!cfg) return Promise.resolve();
  const c = center(tok); const rad = radius(tok); const g = R.g;
  let acc = 0;
  return R.tween(cfg.duration, (t, dt) => {
    acc += dt;
    while (acc > 100 / Math.max(cfg.rate * R.intensity, 0.2)) {
      acc -= 100 / Math.max(cfg.rate * R.intensity, 0.2);
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * rad * 0.8;
      const up = (cfg.gravity ?? 0) < 0;
      const sp = rr(cfg.speed) * g / 1000;
      const size = rr(cfg.size) * g;
      R.spawn({
        shape: cfg.shape, tint: pick(th.colors),
        x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d * (up ? 0.6 : 1) + (up ? rad * 0.3 : 0),
        vx: rand(-0.3, 0.3) * sp, vy: up ? -sp : rand(-1, 1) * sp,
        life: rr(cfg.life), size, size2: size * 0.4, alpha: 0.9, alpha2: 0, fadeIn: 80,
        gravity: (cfg.gravity ?? 0) * g / 1e6, rot: cfg.rot,
        blend: th.blend, wobble: (cfg.wobble ?? 0) * g
      });
    }
  });
}

function drawBolt(g, x1, y1, x2, y2, color, width, jag) {
  const segs = 9;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const pts = [[x1, y1]];
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const off = rand(-1, 1) * jag * Math.sin(t * Math.PI);
    pts.push([x1 + dx * t + nx * off, y1 + dy * t + ny * off]);
  }
  pts.push([x2, y2]);
  for (const [w, a] of [[width * 3, 0.25], [width, 1]]) {
    g.lineStyle(w, w > width ? color : 0xffffff, a);
    g.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
  }
}

function radialBolts(R, th, x, y, rad) {
  const g = R.graphics();
  return R.tween(280, t => {
    g.clear();
    if (Math.random() < 0.3) return;
    const n = 4;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const l = rad * rand(1, 1.8);
      drawBolt(g, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, th.colors[2], R.g * 0.025, R.g * 0.12);
    }
    g.alpha = 1 - t * 0.6;
  }).then(() => g.destroy());
}

function ringPulse(R, th, x, y, from, to, ms = 450, tint) {
  R.spawn({ shape: "ring", tint: tint ?? th.colors[0], x, y, size: from, size2: to, alpha: 0.9, alpha2: 0, life: ms, rot: 0, blend: th.blend === "normal" ? "normal" : "add" });
}

function charge(R, th, src, category) {
  const c = center(src); const rad = radius(src); const g = R.g;
  const ms = category === "physical" ? 220 : 380;
  R.spawn({ shape: "glow", tint: th.colors[1], x: c.x, y: c.y, size: rad * 1.2, size2: rad * 2.6, alpha: 0, alpha2: 0.7, life: ms, blend: th.blend === "normal" ? "normal" : "add" });
  const n = R.count(category === "physical" ? 6 : 14);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = rad * rand(1.3, 2);
    const life = ms * rand(0.7, 1);
    const size = rr(th.burst.size) * g * 0.8;
    R.spawn({
      shape: th.shape === "ring" ? "sparkle" : th.shape, tint: pick(th.colors),
      x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d,
      vx: -Math.cos(a) * d / life, vy: -Math.sin(a) * d / life,
      life, size, size2: size * 0.3, alpha: 0, alpha2: 1, fadeIn: 0, blend: th.blend
    });
  }
  return R.wait(ms);
}

function travel(R, th, a, b, kind) {
  const g = R.g;
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 1;
  const dir = Math.atan2(dy, dx);
  const flight = Math.min(650, Math.max(260, dist / g * 90));
  if (!th.silent) R.sfx("cast", R.power ?? 0.5);

  switch (kind) {

    case "stream": {
      const emit = flight + 220;
      let acc = 0;
      R.tween(emit, (t, dt) => {
        acc += dt;
        while (acc > 16 / R.intensity) {
          acc -= 16 / R.intensity;
          const ang = dir + rand(-0.09, 0.09);
          const life = flight * rand(0.9, 1.05);
          const sp = dist / life;
          const size = rr(th.burst.size) * g * 0.7;
          R.spawn({
            shape: th.shape, tint: pick(th.colors), x: a.x, y: a.y,
            vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
            life, size, size2: size * (th.grow ?? 1.8), alpha: 1, alpha2: 0.15,
            align: th.align, blend: th.blend
          });
        }
      });
      return R.wait(flight);
    }

    case "bolt": {
      const gr = R.graphics();
      R.spawn({ shape: "glow", tint: th.colors[2], x: a.x, y: a.y, size: g * 0.8, size2: g * 1.2, alpha: 0.9, alpha2: 0, life: 450 });
      R.tween(450, t => {
        gr.clear();
        if (Math.random() < 0.25) return;
        for (let i = 0; i < 2; i++) drawBolt(gr, a.x, a.y, b.x, b.y, th.colors[2], g * 0.035, Math.min(g * 0.5, dist * 0.12));
        gr.alpha = t > 0.7 ? (1 - t) / 0.3 : 1;
      }).then(() => gr.destroy());
      return R.wait(90);
    }

    case "beam": {
      const gr = R.graphics();
      const grow = 220, hold = 300, fade = 180;
      let acc = 0;
      R.tween(grow + hold + fade, (t, dt) => {
        const ms = t * (grow + hold + fade);
        const l = Math.min(ms / grow, 1);
        const alpha = ms < grow + hold ? 1 : 1 - (ms - grow - hold) / fade;
        const ex = a.x + dx * l, ey = a.y + dy * l;
        const w = g * 0.14 * (0.85 + Math.sin(ms * 0.05) * 0.15);
        gr.clear();
        gr.lineStyle(w * 2.4, th.colors[2], 0.25 * alpha); gr.moveTo(a.x, a.y); gr.lineTo(ex, ey);
        gr.lineStyle(w, th.colors[1], 0.8 * alpha); gr.moveTo(a.x, a.y); gr.lineTo(ex, ey);
        gr.lineStyle(w * 0.35, 0xffffff, alpha); gr.moveTo(a.x, a.y); gr.lineTo(ex, ey);
        acc += dt;
        while (acc > 30 / R.intensity) {
          acc -= 30 / R.intensity;
          const k = Math.random() * l;
          const size = rr(th.burst.size) * g * 0.7;
          R.spawn({
            shape: th.shape, tint: pick(th.colors),
            x: a.x + dx * k + rand(-0.15, 0.15) * g, y: a.y + dy * k + rand(-0.15, 0.15) * g,
            vx: rand(-0.02, 0.02) * g / 10, vy: rand(-0.02, 0.02) * g / 10,
            life: 400, size, size2: size * 0.2, alpha: 1, alpha2: 0
          });
        }
      }).then(() => gr.destroy());
      return R.wait(grow);
    }

    case "rings": {
      const n = R.count(5);
      for (let i = 0; i < n; i++) {
        R.wait(i * 70).then(() => {
          const sp = dist / flight;
          R.spawn({
            shape: th.shape === "crescent" ? "crescent" : "ring",
            tint: th.colors[i % 2 ? 1 : 0], x: a.x, y: a.y,
            vx: Math.cos(dir) * sp, vy: Math.sin(dir) * sp,
            life: flight, size: g * 0.3, size2: g * 1.0, alpha: 0.9, alpha2: 0.3,
            rot: dir, blend: th.blend
          });
        });
      }
      return R.wait(flight);
    }

    case "shards": {
      const n = R.count(6);
      const nx = -dy / dist, ny = dx / dist;
      for (let i = 0; i < n; i++) {
        R.wait(i * 50).then(() => {
          const off = rand(-0.35, 0.35) * g;
          const tx = b.x + nx * off, ty = b.y + ny * off;
          const life = flight * rand(0.9, 1.1);
          const size = rr(th.burst.size) * g * 1.3;
          R.spawn({
            shape: th.shape, tint: pick(th.colors), x: a.x + nx * off * 0.3, y: a.y + ny * off * 0.3,
            vx: (tx - a.x) / life, vy: (ty - a.y) / life,
            life, size, size2: size, alpha: 1, alpha2: 0.6,
            spin: th.spin ?? 0, align: th.spin ? null : "fwd", blend: th.blend
          });
        });
      }
      return R.wait(flight);
    }

    case "swarm": {
      const n = R.count(26);
      for (let i = 0; i < n; i++) {
        const life = flight * rand(0.8, 1.15);
        const size = rr(th.burst.size) * g * 1.2;
        R.spawn({
          shape: th.shape, tint: pick(th.colors),
          x: a.x + rand(-0.3, 0.3) * g, y: a.y + rand(-0.3, 0.3) * g,
          vx: dx / life, vy: dy / life, life, size, size2: size,
          alpha: 1, alpha2: 0.5, wobble: rand(0.1, 0.3) * g
        });
      }
      return R.wait(flight);
    }

    case "gust": {
      const n = R.count(7);
      for (let i = 0; i < n; i++) {
        R.wait(i * 45).then(() => {
          const life = flight * rand(0.9, 1.1);
          const size = g * rand(0.35, 0.6);
          R.spawn({
            shape: th.shape, tint: pick(th.colors), x: a.x, y: a.y,
            vx: dx / life, vy: dy / life, life, size, size2: size * 1.3,
            alpha: 0.9, alpha2: 0.2, spin: (th.spin ?? 0.02) * (i % 2 ? 1 : -1),
            wobble: g * 0.25, blend: th.blend
          });
        });
      }
      return R.wait(flight);
    }

    case "orb":
    default: {
      const head = R.spawn({ shape: "glow", tint: th.colors[1], x: a.x, y: a.y, size: g * 0.7, size2: g * 0.8, alpha: 1, alpha2: 1, life: flight + 40, blend: th.blend === "normal" ? "normal" : "add" });
      const core = R.spawn({ shape: th.shape === "glow" ? "dot" : th.shape, tint: th.colors[0], x: a.x, y: a.y, size: g * 0.35, size2: g * 0.35, alpha: 1, alpha2: 1, life: flight + 40, spin: 0.01, blend: th.blend });
      let acc = 0;
      return R.tween(flight, (t, dt) => {
        const e = easeInOut(t);
        const wob = th.wobble ? Math.sin(t * Math.PI * 4) * th.wobble * g * (1 - t) : 0;
        const x = a.x + dx * e + (-dy / dist) * wob;
        const y = a.y + dy * e + (dx / dist) * wob;
        for (const p of [head, core]) if (p) { p.x = x; p.y = y; p.vx = 0; p.vy = 0; }
        acc += dt;
        while (acc > 22 / R.intensity) {
          acc -= 22 / R.intensity;
          const size = rr(th.burst.size) * g * 0.7;
          R.spawn({
            shape: th.shape === "glow" ? "sparkle" : th.shape, tint: pick(th.colors),
            x: x + rand(-0.12, 0.12) * g, y: y + rand(-0.12, 0.12) * g,
            vx: rand(-0.3, 0.3) * g / 1000, vy: rand(-0.3, 0.3) * g / 1000,
            life: 320, size, size2: size * 0.2, alpha: 0.9, alpha2: 0, blend: th.blend,
            wobble: th.wobble ? th.wobble * g * 0.3 : 0
          });
        }
      }).then(() => { if (head) head.age = head.life; if (core) core.age = core.life; });
    }
  }
}

async function impact(R, th, tok, { physical, support, power = 0.5, ko = false, crit = false }) {
  const c = center(tok); const rad = radius(tok); const g = R.g;
  const addBlend = th.blend === "normal" ? "normal" : "add";

  if (support) {
    R.sfx("debuff");
    ringPulse(R, th, c.x, c.y, rad * 2.4, rad * 0.8, 500);
    R.spawn({ shape: "glow", tint: th.colors[1], x: c.x, y: c.y, size: rad * 2.2, size2: rad * 2.6, alpha: 0.6, alpha2: 0, life: 600, blend: addBlend });
    await lingerAt(R, th, tok, { shape: th.burst.shape, duration: 600, rate: 2, size: th.burst.size, speed: [0.2, 0.5], gravity: 0.6, life: [500, 800] });
    return;
  }

  const pw = Math.max(0, Math.min(1, power));
  const scale = 0.7 + 0.6 * pw;

  R.sfx("hit", pw);
  if (ko) R.sfx("ko");
  if (pw === 0 && !ko) {
    R.spawn({ shape: "glow", tint: th.colors[1], x: c.x, y: c.y, size: rad * 0.8, size2: rad * 1.6, alpha: 0.5, alpha2: 0, life: 300, blend: addBlend });
    burstFrom(R, th, c.x, c.y, th.burst, { mult: 0.3, sizeMult: 0.7, speedMult: 0.6 });
    await R.wait(300);
    return;
  }

  R.spawn({ shape: "glow", tint: th.colors[1], x: c.x, y: c.y, size: rad * 1.2, size2: rad * 3 * scale, alpha: 0.6 + 0.4 * pw, alpha2: 0, life: 300 + 160 * pw, blend: addBlend });
  ringPulse(R, th, c.x, c.y, rad * 0.6, rad * 2.5 * scale, 450);
  if (pw > 0.6) ringPulse(R, th, c.x, c.y, rad * 0.4, rad * 3.2 * scale, 600, th.colors[1]);
  if (physical) {
    R.spawn({ shape: "star", tint: 0xffffff, x: c.x, y: c.y, size: rad * 0.5, size2: rad * (th.heavy ? 1.9 : 1.5) * scale, alpha: 1, alpha2: 0, life: 260, rot: Math.random() });
  }
  burstFrom(R, th, c.x, c.y, th.burst, { mult: 0.4 + 1.2 * pw, sizeMult: 0.85 + 0.3 * pw, speedMult: 0.8 + 0.4 * pw });

  const critFx = crit ? critical(R, th, tok) : null;

  if (ko) {
    R.spawn({ shape: "glow", tint: 0xffffff, x: c.x, y: c.y, size: rad * 2, size2: rad * 5, alpha: 0.9, alpha2: 0, life: 500, blend: "add" });
    ringPulse(R, th, c.x, c.y, rad, rad * 5, 700, 0xffffff);
    R.wait(140).then(() => burstFrom(R, th, c.x, c.y, th.burst, { mult: 1.2, sizeMult: 1.2, speedMult: 1.4 }));
  }

  const extras = [];
  if (th.extra === "bolts") extras.push(radialBolts(R, th, c.x, c.y, rad));
  if (th.extra === "rings") {
    for (let i = 1; i <= 2; i++) R.wait(i * 120).then(() => ringPulse(R, th, c.x, c.y, rad * 0.4, rad * 2.6, 500, th.colors[i]));
  }
  if (th.extra === "dust") {
    for (let i = 0; i < R.count(6); i++) {
      const a = Math.random() * Math.PI * 2;
      R.spawn({ shape: "glow", tint: th.colors[1], x: c.x + Math.cos(a) * rad * 0.5, y: c.y + rad * 0.4, vx: Math.cos(a) * g / 1500, vy: -g / 4000, size: rad * 0.8, size2: rad * 1.8, alpha: 0.55, alpha2: 0, life: 800, blend: "normal" });
    }
  }
  const amp = g * (physical ? (th.heavy ? 0.11 : 0.08) : 0.05) * (0.4 + 1.2 * pw) * (ko ? 1.4 : 1);
  extras.push(shake(R, tok, amp, ko ? 550 : 260 + 120 * pw));
  if (pw >= 0.3 || ko) extras.push(lingerAt(R, th, tok, th.linger));
  if (critFx) extras.push(critFx);
  await Promise.all(extras);
}

function scrollText(point, text, opts, style) {
  if (!canvas.interface?.createScrollingText) return;
  canvas.interface.createScrollingText(point, text, {
    anchor: CONST.TEXT_ANCHOR_POINTS.TOP, direction: CONST.TEXT_ANCHOR_POINTS.TOP, jitter: 0,
    ...opts, ...style, textStyle: style
  });
}

function floatText(R, tok, key) {
  if (!R.missText) return;
  const c = center(tok);
  scrollText({ x: c.x, y: c.y - radius(tok) }, game.i18n.localize(key),
    { distance: radius(tok) },
    { fontSize: 28, fill: 0xffffff, stroke: 0x000000, strokeThickness: 4 });
}

function critical(R, th, tok) {
  R.sfx("crit");
  const c = center(tok); const rad = radius(tok);
  const gr = R.graphics();
  const rays = 10, rot = Math.random() * Math.PI;
  R.spawn({ shape: "glow", tint: 0xfff1a0, x: c.x, y: c.y, size: rad * 1.5, size2: rad * 4, alpha: 0.9, alpha2: 0, life: 450, blend: "add" });
  R.spawn({ shape: "sparkle", tint: 0xffffff, x: c.x, y: c.y, size: rad * 0.6, size2: rad * 3.2, alpha: 1, alpha2: 0, life: 380, rot: Math.PI / 4, blend: "add" });
  R.spawn({ shape: "sparkle", tint: 0xffd54a, x: c.x, y: c.y, size: rad * 0.4, size2: rad * 2.4, alpha: 1, alpha2: 0, life: 420, rot: 0, blend: "add" });
  burstFrom(R, { colors: [0xffffff, 0xffe680, 0xffb300] }, c.x, c.y,
    { shape: "sparkle", count: 14, speed: [3, 5.5], life: [300, 500], size: [0.12, 0.22], drag: 0.94 });
  floatText(R, tok, "PKANIM.Critical");
  return R.tween(480, t => {
    gr.clear();
    const inner = rad * (0.4 + t * 0.8), outer = rad * (1.2 + easeOut(t) * 2.4);
    const alpha = 1 - t;
    for (let i = 0; i < rays; i++) {
      const a = rot + (i / rays) * Math.PI * 2;
      const len = i % 2 ? 0.7 : 1;
      gr.lineStyle(R.g * (i % 2 ? 0.03 : 0.06) * (1 - t * 0.5), i % 2 ? 0xffffff : 0xffd54a, alpha);
      gr.moveTo(c.x + Math.cos(a) * inner, c.y + Math.sin(a) * inner);
      gr.lineTo(c.x + Math.cos(a) * outer * len, c.y + Math.sin(a) * outer * len);
    }
  }).then(() => gr.destroy());
}

function miss(R, th, tok, point) {
  R.sfx("miss");
  burstFrom(R, th, point.x, point.y, th.burst, { mult: 0.35, sizeMult: 0.7, speedMult: 0.6 });
  floatText(R, tok, "PKANIM.Miss");
}

async function fail(R, th, tok) {
  R.sfx("fail");
  const c = center(tok); const rad = radius(tok); const g = R.g;
  R.spawn({ shape: "glow", tint: th.colors[1], x: c.x, y: c.y, size: rad * 2.2, size2: rad * 0.3, alpha: 0.6, alpha2: 0, life: 450, blend: th.blend === "normal" ? "normal" : "add" });
  for (let i = 0; i < R.count(8); i++) {
    const a = Math.random() * Math.PI * 2;
    const size = rr(th.burst.size) * g * 0.6;
    R.spawn({
      shape: th.burst.shape, tint: pick(th.colors),
      x: c.x + Math.cos(a) * rad * 0.5, y: c.y + Math.sin(a) * rad * 0.5,
      vx: Math.cos(a) * g / 4000, vy: g / 3000, gravity: 2 * g / 1e6,
      life: rand(400, 650), size, size2: size * 0.2, alpha: 0.7, alpha2: 0, blend: th.blend
    });
  }
  R.spawn({ shape: "glow", tint: 0x9a9a9a, x: c.x, y: c.y - rad * 0.2, vy: -g / 3000, size: rad * 0.6, size2: rad * 1.4, alpha: 0.5, alpha2: 0, life: 700, blend: "normal" });
  floatText(R, tok, "PKANIM.Failed");
  await R.wait(500);
}

function missPoint(a, tok, g) {
  const c = center(tok);
  const dx = c.x - a.x, dy = c.y - a.y;
  const d = Math.hypot(dx, dy) || 1;
  const side = Math.random() < 0.5 ? -1 : 1;
  const off = radius(tok) * 1.1;
  return { x: c.x + (-dy / d) * off * side + (dx / d) * g * 0.4, y: c.y + (dx / d) * off * side + (dy / d) * g * 0.4 };
}

async function lunge(R, th, src, p, onHit) {
  R.sfx("lunge");
  const c = center(src);
  const dx = p.x - c.x, dy = p.y - c.y;
  const d = Math.hypot(dx, dy) || 1;
  const reach = Math.max(R.g * 0.25, Math.min(d - radius(src), d * 0.45, R.g * 1.5));
  const ox = dx / d * reach, oy = dy / d * reach;
  const set = R.motion ? meshOffset(R, src) : () => {};
  let acc = 0;
  await R.tween(170, (t, dt) => {
    const e = easeOut(t);
    set(ox * e, oy * e);
    acc += dt;
    while (acc > 25 / R.intensity) {
      acc -= 25 / R.intensity;
      const size = rr(th.burst.size) * R.g * 0.6;
      R.spawn({ shape: th.shape === "ring" ? "sparkle" : th.shape, tint: pick(th.colors), x: c.x + ox * e + rand(-0.2, 0.2) * R.g, y: c.y + oy * e + rand(-0.2, 0.2) * R.g, life: 260, size, size2: size * 0.2, alpha: 0.9, alpha2: 0, blend: th.blend });
    }
  });
  const hitP = onHit?.();
  await R.tween(220, t => { const e = 1 - easeInOut(t); set(ox * e, oy * e); });
  set(0, 0);
  return hitP;
}

async function aura(R, th, tok) {
  R.sfx("buff");
  const c = center(tok); const rad = radius(tok);
  ringPulse(R, th, c.x, c.y + rad * 0.5, rad * 0.6, rad * 2.6, 600);
  R.spawn({ shape: "glow", tint: th.colors[1], x: c.x, y: c.y, size: rad * 1.6, size2: rad * 2.6, alpha: 0.7, alpha2: 0, life: 700, blend: th.blend === "normal" ? "normal" : "add" });
  await lingerAt(R, th, tok, { shape: th.burst.shape, duration: 800, rate: 4, size: th.burst.size, speed: [0.6, 1.2], gravity: -1.2, life: [500, 800], wobble: th.burst.wobble });
}

function battlefield(R, th) {
  R.sfx("cast", 0.8);
  const s = canvas.app.screen;
  const tl = R.layer.toLocal(new PIXI.Point(0, 0));
  const br = R.layer.toLocal(new PIXI.Point(s.width, s.height));
  const w = br.x - tl.x, h = br.y - tl.y;
  const tint = new PIXI.Graphics();
  tint.beginFill(th.colors[1], 1).drawRect(tl.x, tl.y, w, h).endFill();
  tint.blendMode = th.blend === "normal" ? PIXI.BLEND_MODES.NORMAL : PIXI.BLEND_MODES.ADD;
  tint.alpha = 0;
  R.layer.addChildAt(tint, 0);
  const g = R.g;
  const dur = 1300;
  let acc = 0;
  return R.tween(dur, (t, dt) => {
    tint.alpha = Math.sin(t * Math.PI) * (th.blend === "normal" ? 0.18 : 0.12);
    acc += dt;
    const rate = 6 / R.intensity;
    while (acc > rate) {
      acc -= rate;
      const x = tl.x + Math.random() * w;
      const y = tl.y + Math.random() * h;
      const size = rr(th.burst.size) * g;
      const fall = (th.burst.gravity ?? 0) >= 0;
      R.spawn({
        shape: th.burst.shape, tint: pick(th.colors), x, y,
        vx: rand(-0.3, 0.3) * g / 1000, vy: (fall ? 1 : -1) * rand(0.8, 2) * g / 1000,
        life: rand(500, 900), size, size2: size * 0.5, alpha: 0.85, alpha2: 0, fadeIn: 120,
        spin: th.burst.spin ?? 0, blend: th.blend, align: th.burst.align
      });
    }
  }).then(() => tint.destroy());
}

const HEAL = { colors: [0xffffff, 0xb4ffc6, 0x45d47a] };

function drain(R, from, to, power) {
  R.sfx("drain");
  const a = center(from), b = center(to);
  const n = R.count(6 + 10 * power);
  const ms = 650;
  for (let i = 0; i < n; i++) {
    R.wait(i * 35).then(() => {
      const life = ms * rand(0.85, 1.1);
      const size = R.g * rand(0.12, 0.22);
      R.spawn({
        shape: Math.random() < 0.3 ? "plus" : "dot", tint: pick(HEAL.colors),
        x: a.x + rand(-0.3, 0.3) * R.g, y: a.y + rand(-0.3, 0.3) * R.g,
        vx: (b.x - a.x) / life, vy: (b.y - a.y) / life,
        life, size, size2: size * 0.6, alpha: 0.95, alpha2: 0.4, fadeIn: 80,
        wobble: rand(0.1, 0.35) * R.g, rot: 0
      });
    });
  }
  return R.wait(ms + n * 35 * 0.6);
}

async function healAt(R, tok, amount, scale) {
  const c = center(tok); const rad = radius(tok); const g = R.g;
  const pw = Math.max(0.2, Math.min(1, amount / Math.max(1, scale)));
  R.sfx("heal", pw);
  const dur = 600 + 600 * pw;
  R.spawn({ shape: "glow", tint: HEAL.colors[2], x: c.x, y: c.y, size: rad * 1.4, size2: rad * (2.2 + 1.4 * pw), alpha: 0.5 + 0.3 * pw, alpha2: 0, life: dur * 0.8 });
  ringPulse(R, HEAL, c.x, c.y + rad * 0.55, rad * 0.4, rad * (1.8 + 1.2 * pw), 650, HEAL.colors[1]);
  if (pw > 0.6) R.wait(200).then(() => ringPulse(R, HEAL, c.x, c.y + rad * 0.55, rad * 0.4, rad * (2.4 + 1.2 * pw), 700, HEAL.colors[0]));
  scrollText({ x: c.x, y: c.y - rad * 0.6 }, game.i18n.format("PKANIM.HealText", { n: amount }),
    { distance: rad },
    { fontSize: 26 + 10 * pw, fill: 0x7dff9c, stroke: 0x0b3d1c, strokeThickness: 4 });
  let acc = 0;
  const rate = 100 / ((3 + 6 * pw) * R.intensity);
  await R.tween(dur, (t, dt) => {
    acc += dt;
    while (acc > rate) {
      acc -= rate;
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * rad * 0.85;
      const size = g * rand(0.1, 0.2) * (0.8 + 0.5 * pw);
      R.spawn({
        shape: Math.random() < 0.45 ? "plus" : "sparkle", tint: pick(HEAL.colors),
        x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d * 0.5 + rad * 0.3,
        vx: rand(-0.1, 0.1) * g / 1000, vy: -rand(0.6, 1.2) * g / 1000,
        life: rand(600, 900), size, size2: size * 0.5, alpha: 0.95, alpha2: 0, fadeIn: 100,
        rot: 0, spin: 0
      });
    }
  });
}

async function healPhase(R, p, src) {
  const scale = game.settings.get(MODULE_ID, "healScale");
  const get = id => canvas.tokens.get(id);
  const vis = t => t && !t.destroyed && (t.isVisible ?? t.visible);
  const entries = Object.entries(p.heals ?? {}).map(([id, n]) => [get(id), n]).filter(([t, n]) => vis(t) && n > 0);
  if (!entries.length) return;

  const drained = (p.drainFrom ?? []).map(get).filter(vis);
  if (drained.length && vis(src)) {
    const pw = Math.min(1, (entries[0][1] ?? 1) / Math.max(1, scale));
    await Promise.all(drained.map((t, i) => R.wait(i * 80).then(() => drain(R, t, src, pw))));
  }
  else if (vis(src)) {
    await Promise.all(entries.filter(([t]) => t !== src).map(([t]) =>
      travel(R, { ...HEAL, shape: "plus", silent: true, burst: { size: [0.12, 0.2] } }, center(src), center(t), "orb")));
  }
  await Promise.all(entries.map(([t, n], i) => R.wait(i * 90).then(() => healAt(R, t, n, scale))));
}

export function deliveryFor(target) {
  switch (target) {
    case "Self":
    case "User": return "self";
    case "All Foes":
    case "All Allies":
    case "User and Allies": return "multi";
    case "Area": return "area";
    case "Battlefield":
    case "Foe's Battlefield":
    case "Ally's Battlefield":
    case "Battlefield (Foes)":
    case "Battlefield and Area": return "battlefield";
    default: return "single";
  }
}

const ALLIES_TARGETS = ["All Allies", "User and Allies"];
const ONE_ALLY_TARGETS = ["Ally", "One Ally"];

export async function playAnimation(p) {
  if (!canvas.ready) return;
  const get = id => canvas.tokens.get(id);
  const visible = t => t && !t.destroyed && (t.isVisible ?? t.visible);
  const src = get(p.source);
  const srcVis = visible(src);
  const targets = (p.targets ?? []).map(get).filter(visible).filter(t => t !== src);
  const delivery = p.delivery ?? deliveryFor(p.target);
  const healVisible = Object.keys(p.heals ?? {}).some(id => visible(get(id)));
  if (!srcVis && !targets.length && !healVisible) return;

  const th = p.animation ? themeFromConfig(p.animation, p.color) : getTheme(p.type);
  const category = ["physical", "special", "support"].includes(p.category) ? p.category : "special";
  const support = category === "support";
  const T = traitSet(p);
  const physical = category === "physical" && !p.ranged && !T.has("projectileMove");
  const hit = p.hit !== false;

  const R = new Runner({
    speed: game.settings.get(MODULE_ID, "speed"),
    intensity: game.settings.get(MODULE_ID, "intensity")
  });
  R.motion = game.settings.get(MODULE_ID, "tokenMotion");
  if (!p.mute && game.settings.get(MODULE_ID, "soundsEnabled")) {
    const entry = CONFIG.POKEROLE?.typeMatchups?.[p.type];
    const recipe = p.animation?.template || entry?.animation?.template || p.type;
    R.snd = new SoundPlayer({ type: p.type, recipe, category });
  }
  R.missText = game.settings.get(MODULE_ID, "showMiss");
  const safety = setTimeout(() => R.destroy(), 15000);

  try {
    if (p.healOnly) {
      await healPhase(R, p, src);
      await R.settle();
      return;
    }

    R.traits = T;
    const hits = hitCount(p, T);
    const powerOf = t => p.power?.[t.id] ?? p.powerAll ?? 0.5;
    const hitTarget = async (t) => {
      for (let i = 0; i < hits; i++) {
        if (i) await R.wait(160);
        const last = i === hits - 1;
        await Promise.all([
          impact(R, th, t, {
            physical, support, power: powerOf(t),
            ko: !!p.ko?.includes(t.id) && last,
            crit: !!p.crit?.includes(t.id) && i === 0
          }),
          support ? null : traitHit(R, th, t, src, T, powerOf(t), { first: i === 0 })
        ]);
      }
    };
    if (hit && !support && p.power) {
      const max = Math.max(0, ...targets.map(powerOf), p.ko?.length ? 1 : 0);
      R.boost = 0.7 + 0.6 * max;
      R.power = max;
    }

    await traitBefore(R, th, src, targets, T, { hit });

    if (delivery === "self" || (support && delivery === "multi" && ALLIES_TARGETS.includes(p.target))) {
      const list = srcVis ? [src, ...(delivery === "multi" ? targets : [])] : targets;
      if (!hit) {
        if (srcVis) { await charge(R, th, src, category); await fail(R, th, src); }
      }
      else await Promise.all(list.map((t, i) => R.wait(i * 90).then(() => aura(R, th, t))));
    }

    else if (delivery === "battlefield" && !hit) {
      if (srcVis) await charge(R, th, src, category);
      if (targets.length && !support) await Promise.all(targets.map(t => miss(R, th, t, center(t))));
      else if (srcVis) await fail(R, th, src);
    }
    else if (delivery === "battlefield") {
      if (srcVis) await charge(R, th, src, category);
      const sweep = battlefield(R, th);
      if (targets.length && !support) {
        await R.wait(450);
        await Promise.all(targets.map((t, i) => R.wait(i * 80).then(() => hit ? hitTarget(t) : miss(R, th, t, missPoint(center(src ?? t), t, R.g)))));
      }
      await sweep;
    }

    else if (delivery === "area" && !hit && (support || !targets.length)) {
      if (srcVis) { await charge(R, th, src, category); await fail(R, th, src); }
    }
    else if (delivery === "area") {
      const c = srcVis ? center(src) : center(targets[0]);
      if (srcVis) await charge(R, th, src, category);
      const far = targets.reduce((m, t) => Math.max(m, Math.hypot(center(t).x - c.x, center(t).y - c.y) + radius(t)), R.g * 3);
      R.sfx("cast", 0.7);
      ringPulse(R, th, c.x, c.y, R.g * 0.5, far * 2, 650);
      ringPulse(R, th, c.x, c.y, R.g * 0.3, far * 1.6, 750, th.colors[1]);
      burstFrom(R, th, c.x, c.y, { ...th.burst, up: false, gravity: 0, speed: [far / R.g * 1.2, far / R.g * 1.6], life: [550, 700] }, { mult: 2.2 });
      if (srcVis) shake(R, src, R.g * 0.04, 500);
      await Promise.all(targets.map(t => {
        const d = Math.hypot(center(t).x - c.x, center(t).y - c.y);
        return R.wait(Math.min(600, d / far * 600)).then(() => hit ? hitTarget(t) : miss(R, th, t, center(t)));
      }));
    }

    else {
      if (!targets.length) {
        if (srcVis) { await charge(R, th, src, category); await (hit ? aura(R, th, src) : fail(R, th, src)); }
      }
      else if (!srcVis) {
        await Promise.all(targets.map(t => hit ? hitTarget(t) : miss(R, th, t, center(t))));
      }
      else if (physical) {
        await charge(R, th, src, category);
        const aim = targets.length === 1 ? center(targets[0])
          : { x: targets.reduce((s, t) => s + center(t).x, 0) / targets.length, y: targets.reduce((s, t) => s + center(t).y, 0) / targets.length };
        let impacts;
        await lunge(R, th, src, aim, () => {
          impacts = Promise.all(targets.map((t, i) => R.wait(i * 70).then(() =>
            hit ? hitTarget(t) : miss(R, th, t, missPoint(center(src), t, R.g)))));
        });
        await impacts;
      }
      else {
        await charge(R, th, src, category);
        const a = center(src);
        const kind = support ? "orb" : (p.sound ? "rings" : th.kind);
        await Promise.all(targets.map((t, i) => R.wait(i * 90).then(async () => {
          const b = hit ? center(t) : missPoint(a, t, R.g);
          await travel(R, th, a, b, kind);
          if (hit && support && ONE_ALLY_TARGETS.includes(p.target)) await aura(R, th, t);
          else if (hit) await hitTarget(t);
          else miss(R, th, t, b);
        })));
      }
    }

    await traitAfter(R, th, src, T, { hit });

    if (p.heals) await healPhase(R, p, src);

    await R.settle();
  } catch (err) {
    console.error(`${MODULE_ID} | animation failed`, err);
  } finally {
    clearTimeout(safety);
    R.destroy();
  }
}

export const FX = {
  Runner, tex, center, radius, rand, pick, lerp, easeOut, easeInOut,
  burstFrom, ringPulse, impact, miss, missPoint, critical, shake, drawBolt, scrollText, floatText, healPhase,
  travel, radialBolts, lingerAt, RUNNING
};
