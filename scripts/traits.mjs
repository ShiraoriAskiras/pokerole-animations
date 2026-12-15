import { MODULE_ID } from "./constants.mjs";
import { FX } from "./engine.mjs";

export const TRAITS = [
  "biteMove", "cutterMove", "fistBased", "windMove", "powderMove", "soundBased",
  "shieldMove", "destroyShield", "ignoreDefenses", "highCritical", "alwaysCrit",
  "charge", "rampage", "recoil", "mustRecharge", "userFaints", "switcherMove",
  "projectileMove", "doubleAction", "tripleAction", "successiveActions"
];

export function traitSet(p) {
  try { if (!game.settings.get(MODULE_ID, "traitEffects")) return new Set(); } catch (e) { return new Set(); }
  return new Set((p.traits ?? []).filter(t => TRAITS.includes(t)));
}

export function hitCount(p, T) {
  if (T.has("tripleAction") || T.has("successiveActions")) return 3;
  if (p.double || T.has("doubleAction")) return 2;
  return 1;
}

const addBlend = th => th.blend === "normal" ? "normal" : "add";

function reticle(R, tok, color) {
  const c = FX.center(tok), rad = FX.radius(tok);
  const g = R.graphics();
  R.sfx("reticle");
  return R.tween(650, t => {
    g.clear();
    const lock = Math.min(1, t / 0.55);
    const r = rad * (1.9 - 0.75 * FX.easeOut(lock));
    const alpha = t < 0.8 ? 1 : (1 - t) / 0.2;
    const rot = (1 - lock) * Math.PI * 0.75;
    g.lineStyle(R.g * 0.03, color, 0.9 * alpha);
    g.drawCircle(c.x, c.y, r);
    g.lineStyle(R.g * 0.018, color, 0.6 * alpha);
    g.drawCircle(c.x, c.y, r * 0.55);
    g.lineStyle(R.g * 0.035, color, alpha);
    for (let i = 0; i < 4; i++) {
      const a = rot + i * Math.PI / 2;
      g.moveTo(c.x + Math.cos(a) * r * 0.7, c.y + Math.sin(a) * r * 0.7);
      g.lineTo(c.x + Math.cos(a) * r * 1.25, c.y + Math.sin(a) * r * 1.25);
    }
  }).then(() => g.destroy());
}

function rageAura(R, tok) {
  const c = FX.center(tok), rad = FX.radius(tok);
  const th = { colors: [0xffc070, 0xff4020, 0x8a0a00] };
  FX.ringPulse(R, th, c.x, c.y + rad * 0.4, rad * 0.6, rad * 2.4, 700, 0xff3010);
  let acc = 0;
  return R.tween(900, (t, dt) => {
    acc += dt;
    while (acc > 30 / R.intensity) {
      acc -= 30 / R.intensity;
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * rad * 0.9;
      const sz = R.g * FX.rand(0.15, 0.3);
      R.spawn({ shape: "tear", tint: FX.pick(th.colors), x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d * 0.5 + rad * 0.3,
        vx: 0, vy: -FX.rand(0.8, 1.6) * R.g / 1000, life: FX.rand(400, 650), size: sz, size2: sz * 0.3, alpha: 0.9, alpha2: 0, rot: 0, fadeIn: 60 });
    }
  });
}

async function chargeUp(R, th, tok) {
  const c = FX.center(tok), rad = FX.radius(tok);
  R.sfx("charge");
  R.spawn({ shape: "glow", tint: th.colors[1], x: c.x, y: c.y, size: rad * 1.5, size2: rad * 3.4, alpha: 0.2, alpha2: 0.9, life: 750, blend: addBlend(th) });
  for (let k = 0; k < 3; k++) R.wait(k * 220).then(() => FX.ringPulse(R, th, c.x, c.y, rad * 3, rad * 0.8, 400, th.colors[k % 3]));
  let acc = 0;
  await R.tween(750, (t, dt) => {
    acc += dt;
    while (acc > 14 / R.intensity) {
      acc -= 14 / R.intensity;
      const a = Math.random() * Math.PI * 2, d = rad * FX.rand(1.6, 2.8);
      const life = FX.rand(300, 450), sz = FX.rand(...th.burst.size) * R.g * 0.7;
      R.spawn({ shape: th.burst.shape === "ring" ? "sparkle" : th.burst.shape, tint: FX.pick(th.colors),
        x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, vx: -Math.cos(a) * d / life, vy: -Math.sin(a) * d / life,
        life, size: sz, size2: sz * 0.3, alpha: 0.3, alpha2: 1, blend: th.blend, rot: th.burst.rot });
    }
  });
}

function shield(R, th, tok) {
  const c = FX.center(tok), rad = FX.radius(tok) * 1.3;
  const g = R.graphics();
  R.sfx("shield");
  const hex = (r) => {
    const pts = [];
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; pts.push(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); }
    return pts;
  };
  return R.tween(1300, t => {
    g.clear();
    const grow = Math.min(1, t / 0.15);
    const alpha = t < 0.8 ? 1 : (1 - t) / 0.2;
    const shimmer = 0.85 + 0.15 * Math.sin(t * 40);
    const r = rad * (0.6 + 0.4 * FX.easeOut(grow));
    g.beginFill(th.colors[1], 0.14 * alpha);
    g.lineStyle(R.g * 0.045, th.colors[0], 0.9 * alpha * shimmer);
    g.drawPolygon(hex(r));
    g.endFill();
    g.lineStyle(R.g * 0.015, 0xffffff, 0.5 * alpha);
    g.drawPolygon(hex(r * 0.82));
    g.lineStyle(R.g * 0.01, th.colors[0], 0.35 * alpha);
    const p = hex(r);
    for (let i = 0; i < 6; i++) { g.moveTo(c.x, c.y); g.lineTo(p[i * 2], p[i * 2 + 1]); }
  }).then(() => g.destroy());
}

export async function traitBefore(R, th, src, targets, T, { hit }) {
  if (!T.size) return;
  const vis = t => t && !t.destroyed && (t.isVisible ?? t.visible);
  if (T.has("rampage") && vis(src)) rageAura(R, src);
  if ((T.has("alwaysCrit") || T.has("highCritical")) && hit) {
    for (const t of targets) reticle(R, t, T.has("alwaysCrit") ? 0xff3344 : 0xffcc33);
  }
  if (T.has("shieldMove") && vis(src) && hit) shield(R, th, src);
  if (T.has("charge") && vis(src)) await chargeUp(R, th, src);
}

function bite(R, th, tok, pw) {
  const c = FX.center(tok), rad = FX.radius(tok);
  const jaws = [-1, 1].map(side => {
    const s = new PIXI.Sprite(FX.tex("crescent"));
    s.anchor.set(0.5);
    s.tint = th.colors[0];
    s.rotation = side < 0 ? -Math.PI / 2 : Math.PI / 2;
    s.scale.set((rad * 1.5) / 64, (rad * 1.1) / 64);
    s.alpha = 0;
    R.layer.addChild(s);
    return { s, side };
  });
  return R.tween(260, t => {
    const e = FX.easeOut(Math.min(1, t / 0.6));
    for (const { s, side } of jaws) {
      s.position.set(c.x, c.y + side * rad * (1.1 - 0.85 * e));
      s.alpha = t < 0.75 ? 1 : (1 - t) / 0.25;
    }
    if (t > 0.55 && !jaws.snapped) {
      jaws.snapped = true;
      R.sfx("bite");
      R.spawn({ shape: "glow", tint: 0xffffff, x: c.x, y: c.y, size: rad * 0.8, size2: rad * 2.2, alpha: 0.9, alpha2: 0, life: 220 });
      FX.burstFrom(R, th, c.x, c.y, { shape: "shard", count: 8, speed: [2, 4], life: [200, 350], size: [0.1, 0.18], align: "fwd" }, { mult: 0.6 + 0.6 * pw });
    }
  }).then(() => jaws.forEach(j => j.s.destroy()));
}

function slashes(R, th, tok, pw) {
  const c = FX.center(tok), rad = FX.radius(tok);
  const n = pw > 0.6 ? 3 : 2;
  const jobs = [];
  for (let i = 0; i < n; i++) {
    jobs.push(R.wait(i * 90).then(() => {
      R.sfx("slash");
      const a = -Math.PI / 4 + FX.rand(-0.35, 0.35) + (i % 2 ? Math.PI / 2 : 0);
      const off = (i - (n - 1) / 2) * rad * 0.35;
      const nx = -Math.sin(a) * off, ny = Math.cos(a) * off;
      const len = rad * 1.5;
      const x1 = c.x - Math.cos(a) * len + nx, y1 = c.y - Math.sin(a) * len + ny;
      const x2 = c.x + Math.cos(a) * len + nx, y2 = c.y + Math.sin(a) * len + ny;
      const g = R.graphics();
      return R.tween(320, t => {
        g.clear();
        const draw = Math.min(1, t / 0.3);
        const alpha = t < 0.45 ? 1 : 1 - (t - 0.45) / 0.55;
        const ex = x1 + (x2 - x1) * draw, ey = y1 + (y2 - y1) * draw;
        for (const [w, col, al] of [[R.g * 0.12, th.colors[1], 0.35], [R.g * 0.05, th.colors[0], 0.9], [R.g * 0.018, 0xffffff, 1]]) {
          g.lineStyle(w * (1 - t * 0.5), col, al * alpha);
          g.moveTo(x1, y1); g.lineTo(ex, ey);
        }
      }).then(() => g.destroy());
    }));
  }
  return Promise.all(jobs);
}

function fist(R, th, tok, pw) {
  const c = FX.center(tok), rad = FX.radius(tok);
  R.sfx("recoil");
  R.spawn({ shape: "star", tint: 0xffffff, x: c.x, y: c.y, size: rad * 0.4, size2: rad * (2 + pw), alpha: 1, alpha2: 0, life: 300, rot: Math.random() });
  R.spawn({ shape: "star", tint: th.colors[1], x: c.x, y: c.y, size: rad * 0.3, size2: rad * (1.5 + pw), alpha: 0.9, alpha2: 0, life: 340, rot: Math.random(), blend: addBlend(th) });
  const g = R.graphics();
  const lines = Array.from({ length: 10 }, () => ({ a: Math.random() * Math.PI * 2, l: FX.rand(0.6, 1) }));
  const jobs = [R.tween(260, t => {
    g.clear();
    for (const { a, l } of lines) {
      const r1 = rad * (2.6 - 1.4 * t) * l, r2 = rad * (1.6 - 0.9 * t) * l;
      g.lineStyle(R.g * 0.025, 0xffffff, 1 - t);
      g.moveTo(c.x + Math.cos(a) * r1, c.y + Math.sin(a) * r1);
      g.lineTo(c.x + Math.cos(a) * r2, c.y + Math.sin(a) * r2);
    }
  }).then(() => g.destroy())];
  jobs.push(FX.shake(R, tok, R.g * 0.06 * (0.6 + pw), 300));
  return Promise.all(jobs);
}

function wind(R, th, tok, pw) {
  const c = FX.center(tok), rad = FX.radius(tok);
  R.sfx("gust");
  const n = R.count(8 + 6 * pw);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, r = rad * FX.rand(0.9, 1.4);
    const life = FX.rand(450, 650), sp = r * Math.PI * 1.2 / life;
    const sz = R.g * FX.rand(0.3, 0.5);
    R.spawn({ shape: "crescent", tint: i % 2 ? 0xffffff : th.colors[0], x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r * 0.6,
      vx: -Math.sin(a) * sp, vy: Math.cos(a) * sp * 0.6, life, size: sz, size2: sz * 1.2, alpha: 0.85, alpha2: 0, spin: 0.02, wobble: R.g * 0.05 });
  }
  return R.wait(500);
}

function powder(R, th, tok, pw) {
  const c = FX.center(tok), rad = FX.radius(tok);
  R.sfx("hiss");
  const n = R.count(28 + 20 * pw);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * rad * 1.3;
    const sz = R.g * FX.rand(0.05, 0.1);
    R.spawn({ shape: "dot", tint: FX.pick(th.colors), x: c.x + Math.cos(a) * d, y: c.y - rad * FX.rand(0.6, 1.4) + Math.sin(a) * d * 0.4,
      vx: FX.rand(-0.15, 0.15) * R.g / 1000, vy: FX.rand(0.15, 0.4) * R.g / 1000,
      life: FX.rand(900, 1400), size: sz, size2: sz * 0.6, alpha: 0.85, alpha2: 0, fadeIn: 200, wobble: R.g * 0.08, blend: th.blend });
  }
  return R.wait(900);
}

function soundWaves(R, th, tok) {
  const c = FX.center(tok), rad = FX.radius(tok);
  for (let i = 0; i < 3; i++) R.wait(i * 110).then(() => FX.ringPulse(R, th, c.x, c.y, rad * 0.5, rad * (2.4 + i * 0.5), 450, i % 2 ? 0xffffff : th.colors[0]));
  return R.wait(560);
}

function shatter(R, th, tok, pw) {
  const c = FX.center(tok), rad = FX.radius(tok) * 1.25;
  const g = R.graphics();
  const hex = [];
  for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; hex.push(c.x + Math.cos(a) * rad, c.y + Math.sin(a) * rad); }
  return R.tween(200, t => {
    g.clear();
    g.beginFill(0x9fe8ff, 0.15); g.lineStyle(R.g * 0.04, 0xcff6ff, 1); g.drawPolygon(hex); g.endFill();
    g.lineStyle(R.g * 0.015, 0xffffff, t);
    for (let i = 0; i < 4; i++) { const a = i * 1.7; g.moveTo(c.x, c.y); g.lineTo(c.x + Math.cos(a) * rad * t, c.y + Math.sin(a) * rad * t); }
  }).then(() => {
    g.destroy();
    R.sfx("shatter");
    FX.burstFrom(R, { colors: [0xffffff, 0xcff6ff, 0x7fd8f0] }, c.x, c.y,
      { shape: "shard", count: 18, speed: [2, 4.5], life: [400, 700], size: [0.14, 0.28], gravity: 6, align: "fwd" }, { mult: 0.7 + 0.6 * pw });
  });
}

function pierce(R, th, tok, src) {
  if (!src) return Promise.resolve();
  const a = FX.center(src), c = FX.center(tok), rad = FX.radius(tok);
  const dx = c.x - a.x, dy = c.y - a.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
  const x1 = c.x - ux * rad * 1.2, y1 = c.y - uy * rad * 1.2, x2 = c.x + ux * rad * 3, y2 = c.y + uy * rad * 3;
  const g = R.graphics();
  R.sfx("slash");
  FX.burstFrom(R, th, c.x + ux * rad, c.y + uy * rad, th.burst, { mult: 0.6, dir: Math.atan2(uy, ux), speedMult: 1.4 });
  return R.tween(380, t => {
    g.clear();
    const draw = Math.min(1, t / 0.35), alpha = t < 0.5 ? 1 : (1 - t) / 0.5;
    const ex = x1 + (x2 - x1) * draw, ey = y1 + (y2 - y1) * draw;
    for (const [w, col, al] of [[R.g * 0.14, th.colors[1], 0.3], [R.g * 0.05, th.colors[0], 0.9], [R.g * 0.016, 0xffffff, 1]]) {
      g.lineStyle(w, col, al * alpha); g.moveTo(x1, y1); g.lineTo(ex, ey);
    }
  }).then(() => g.destroy());
}

export function traitHit(R, th, tok, src, T, pw, { first = true } = {}) {
  if (!T.size) return Promise.resolve();
  const jobs = [];
  if (T.has("biteMove")) jobs.push(bite(R, th, tok, pw));
  if (T.has("cutterMove")) jobs.push(slashes(R, th, tok, pw));
  if (T.has("fistBased")) jobs.push(fist(R, th, tok, pw));
  if (T.has("windMove")) jobs.push(wind(R, th, tok, pw));
  if (T.has("powderMove") && first) jobs.push(powder(R, th, tok, pw));
  if (T.has("soundBased")) jobs.push(soundWaves(R, th, tok));
  if (T.has("destroyShield") && first) jobs.push(shatter(R, th, tok, pw));
  if (T.has("ignoreDefenses")) jobs.push(pierce(R, th, tok, src));
  return Promise.all(jobs);
}

function recoil(R, th, tok) {
  const c = FX.center(tok), rad = FX.radius(tok);
  R.sfx("recoil");
  R.spawn({ shape: "glow", tint: th.colors[1], x: c.x, y: c.y, size: rad, size2: rad * 2, alpha: 0.7, alpha2: 0, life: 300, blend: addBlend(th) });
  FX.burstFrom(R, th, c.x, c.y, th.burst, { mult: 0.4, sizeMult: 0.7, speedMult: 0.7 });
  return FX.shake(R, tok, R.g * 0.07, 320);
}

function exhausted(R, tok) {
  const c = FX.center(tok), rad = FX.radius(tok);
  R.sfx("steam");
  let acc = 0;
  return R.tween(1000, (t, dt) => {
    acc += dt;
    while (acc > 70 / R.intensity) {
      acc -= 70 / R.intensity;
      const sz = rad * FX.rand(0.4, 0.7);
      R.spawn({ shape: "glow", tint: 0xb8b8b8, x: c.x + FX.rand(-0.5, 0.5) * rad, y: c.y - rad * 0.3,
        vx: FX.rand(-0.2, 0.2) * R.g / 1000, vy: -FX.rand(0.5, 0.9) * R.g / 1000,
        life: FX.rand(600, 900), size: sz, size2: sz * 1.8, alpha: 0.45, alpha2: 0, fadeIn: 120, blend: "normal" });
    }
  });
}

function selfDestruct(R, th, tok) {
  const c = FX.center(tok), rad = FX.radius(tok);
  R.sfx("ko");
  R.spawn({ shape: "glow", tint: 0xffffff, x: c.x, y: c.y, size: rad * 2, size2: rad * 7, alpha: 1, alpha2: 0, life: 600 });
  FX.ringPulse(R, th, c.x, c.y, rad, rad * 6, 700, 0xffffff);
  FX.ringPulse(R, th, c.x, c.y, rad, rad * 4.5, 800, th.colors[1]);
  FX.burstFrom(R, th, c.x, c.y, th.burst, { mult: 2.5, speedMult: 1.8, sizeMult: 1.3 });
  return FX.shake(R, tok, R.g * 0.15, 600);
}

function swapSwirl(R, th, tok) {
  const c = FX.center(tok), rad = FX.radius(tok);
  R.sfx("lunge");
  const n = R.count(16);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, r = rad * 1.2, life = 500;
    R.spawn({ shape: "sparkle", tint: i % 2 ? 0xffffff : th.colors[0], x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r,
      vx: (-Math.sin(a) * r * 1.5 - Math.cos(a) * r * 0.8) / life, vy: (Math.cos(a) * r * 1.5 - Math.sin(a) * r * 0.8) / life,
      life, size: R.g * 0.15, size2: 0, alpha: 1, alpha2: 0 });
  }
  return R.wait(500);
}

export async function traitAfter(R, th, src, T, { hit }) {
  if (!T.size || !src || src.destroyed || !(src.isVisible ?? src.visible)) return;
  const jobs = [];
  if (T.has("recoil") && hit) jobs.push(recoil(R, th, src));
  if (T.has("userFaints")) jobs.push(selfDestruct(R, th, src));
  if (T.has("mustRecharge")) jobs.push(exhausted(R, src));
  if (T.has("switcherMove")) jobs.push(swapSwirl(R, th, src));
  await Promise.all(jobs);
}
