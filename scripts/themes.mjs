export const THEMES = {
  normal: {
    colors: [0xffffff, 0xf0efe0, 0xb4b296],
    kind: "orb", shape: "sparkle",
    burst: { shape: "sparkle", count: 14, speed: [1.5, 3.5], life: [300, 550], size: [0.16, 0.3] }
  },
  fire: {
    colors: [0xfff3a8, 0xff951f, 0xe0360b],
    kind: "stream", shape: "tear", align: "back", grow: 2.2,
    burst: { shape: "tear", count: 18, speed: [0.8, 2.6], life: [400, 700], size: [0.25, 0.45], gravity: -4, up: true, rot: 0 },
    linger: { shape: "tear", duration: 650, rate: 3, size: [0.2, 0.4], speed: [0.2, 0.7], gravity: -3, life: [400, 700], rot: 0 }
  },
  water: {
    colors: [0xeaffff, 0x5ab0ff, 0x1f5fd1],
    kind: "stream", shape: "tear", align: "back", grow: 1.6,
    burst: { shape: "tear", count: 22, speed: [2, 4], life: [450, 750], size: [0.14, 0.26], gravity: 9, up: true, align: "back" },
    linger: { shape: "bubble", duration: 500, rate: 2, size: [0.1, 0.22], speed: [0.2, 0.5], gravity: -1.5, life: [500, 800] }
  },
  grass: {
    colors: [0xd4f79a, 0x6abf3b, 0x2f7d1f],
    kind: "shards", shape: "leaf", spin: 0.012, blend: "normal",
    burst: { shape: "leaf", count: 16, speed: [1.2, 3], life: [500, 800], size: [0.18, 0.3], gravity: 1.5, spin: 0.01, blend: "normal" }
  },
  electric: {
    colors: [0xffffff, 0xfff35c, 0xf5c400],
    kind: "bolt", shape: "sparkle", extra: "bolts",
    burst: { shape: "sparkle", count: 16, speed: [2.5, 5], life: [200, 400], size: [0.12, 0.25] }
  },
  ice: {
    colors: [0xffffff, 0xbff3ff, 0x6fcbe8],
    kind: "beam", shape: "shard",
    burst: { shape: "shard", count: 14, speed: [1.5, 3.2], life: [450, 750], size: [0.16, 0.3], align: "fwd", drag: 0.93 },
    linger: { shape: "sparkle", duration: 600, rate: 2, size: [0.08, 0.16], speed: [0, 0.2], gravity: 0, life: [400, 700] }
  },
  fighting: {
    colors: [0xffd6a8, 0xe0602f, 0xa8321e],
    kind: "orb", shape: "star", heavy: true,
    burst: { shape: "star", count: 10, speed: [2, 4], life: [250, 450], size: [0.18, 0.32] }
  },
  poison: {
    colors: [0xf0c0ff, 0xb048d0, 0x5e1680],
    kind: "stream", shape: "bubble", grow: 1.4,
    burst: { shape: "bubble", count: 14, speed: [0.8, 2], life: [500, 900], size: [0.14, 0.3], gravity: -1 },
    linger: { shape: "bubble", duration: 700, rate: 2, size: [0.1, 0.24], speed: [0.1, 0.4], gravity: -1.2, life: [500, 900] }
  },
  ground: {
    colors: [0xf2dc9a, 0xc8a050, 0x7a5a2a],
    kind: "shards", shape: "rock", spin: 0.008, blend: "normal", extra: "dust",
    burst: { shape: "rock", count: 14, speed: [2, 4], life: [500, 800], size: [0.14, 0.28], gravity: 12, up: true, spin: 0.01, blend: "normal" }
  },
  flying: {
    colors: [0xffffff, 0xdbe6ff, 0xa890f0],
    kind: "gust", shape: "crescent", spin: 0.02,
    burst: { shape: "crescent", count: 10, speed: [1.5, 3], life: [350, 600], size: [0.25, 0.4], spin: 0.03 }
  },
  psychic: {
    colors: [0xffd0ec, 0xf85888, 0xb03070],
    kind: "rings", shape: "ring", extra: "rings",
    burst: { shape: "sparkle", count: 10, speed: [1, 2.5], life: [400, 650], size: [0.12, 0.22] }
  },
  bug: {
    colors: [0xeaf7a0, 0xa8b820, 0x6d7a10],
    kind: "swarm", shape: "dot",
    burst: { shape: "dot", count: 18, speed: [1, 3], life: [400, 700], size: [0.06, 0.12], wobble: 0.15 }
  },
  rock: {
    colors: [0xe6d6a6, 0xb8a038, 0x6f6020],
    kind: "shards", shape: "rock", spin: 0.01, blend: "normal", extra: "dust",
    burst: { shape: "rock", count: 12, speed: [2, 4.5], life: [500, 800], size: [0.18, 0.34], gravity: 14, up: true, spin: 0.012, blend: "normal" }
  },
  ghost: {
    colors: [0xdcc4ff, 0x8a68c0, 0x3a2a5c],
    kind: "orb", shape: "wisp", wobble: 0.25,
    burst: { shape: "wisp", count: 10, speed: [0.6, 1.6], life: [600, 1000], size: [0.3, 0.5], gravity: -1, wobble: 0.2 },
    linger: { shape: "wisp", duration: 700, rate: 1, size: [0.25, 0.4], speed: [0.1, 0.3], gravity: -1.5, life: [600, 900], wobble: 0.2 }
  },
  dragon: {
    colors: [0xffe08a, 0x7a48ff, 0x3a1a9a],
    kind: "stream", shape: "tear", align: "back", grow: 2,
    burst: { shape: "tear", count: 16, speed: [1.5, 3.5], life: [400, 700], size: [0.22, 0.4], align: "back" },
    linger: { shape: "sparkle", duration: 500, rate: 2, size: [0.1, 0.18], speed: [0.2, 0.6], gravity: -1, life: [400, 600] }
  },
  dark: {
    colors: [0xb8a8c4, 0x55406a, 0x1a1024],
    kind: "rings", shape: "crescent", blend: "normal",
    burst: { shape: "crescent", count: 10, speed: [1.5, 3], life: [400, 650], size: [0.25, 0.4], spin: 0.02, blend: "normal" }
  },
  steel: {
    colors: [0xffffff, 0xd4d8e8, 0x8a90a8],
    kind: "beam", shape: "sparkle",
    burst: { shape: "shard", count: 14, speed: [2.5, 4.5], life: [250, 450], size: [0.12, 0.22], align: "fwd" }
  },
  fairy: {
    colors: [0xffffff, 0xffc8f0, 0xee88b8],
    kind: "orb", shape: "sparkle",
    burst: { shape: "sparkle", count: 18, speed: [0.8, 2.4], life: [500, 900], size: [0.12, 0.26], gravity: -0.6 },
    linger: { shape: "sparkle", duration: 700, rate: 2, size: [0.08, 0.16], speed: [0.1, 0.4], gravity: -0.8, life: [500, 800] }
  }
};

function shade(c, f) {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const t = f < 0 ? 0 : 255, p = Math.abs(f);
  const m = v => Math.round(v + (t - v) * p);
  return (m(r) << 16) | (m(g) << 8) | m(b);
}

const hexToInt = h => /^#?[0-9a-f]{6}$/i.test(String(h ?? "")) ? parseInt(String(h).replace("#", ""), 16) : null;

export const KINDS = ["orb", "stream", "bolt", "beam", "rings", "shards", "swarm", "gust"];
export const SHAPES = ["glow", "dot", "sparkle", "star", "tear", "leaf", "shard", "rock", "crescent", "ring", "bubble", "wisp"];

function generic(main) {
  return {
    colors: [shade(main, 0.6), main, shade(main, -0.55)],
    kind: "orb", shape: "glow",
    burst: { shape: "sparkle", count: 14, speed: [1.5, 3.5], life: [300, 600], size: [0.14, 0.28] }
  };
}

export function themeFromConfig(cfg = {}, color) {
  const main = hexToInt(color) ?? 0xcccccc;
  const tpl = cfg.template && THEMES[cfg.template];
  const th = tpl ? foundry.utils.deepClone(tpl) : generic(main);
  th.burst = { ...th.burst };
  if (th.linger) th.linger = { ...th.linger };

  if (cfg.useColors && cfg.colors) {
    const c = cfg.colors;
    const list = [c.light ?? c[0], c.main ?? c[1], c.dark ?? c[2]].map(hexToInt);
    if (list.every(v => v !== null)) th.colors = list;
  } else if (!tpl) {
    th.colors = generic(main).colors;
  }

  if (KINDS.includes(cfg.kind)) {
    th.kind = cfg.kind;
    if (cfg.kind === "stream" && !th.align) th.align = "back";
  }
  if (SHAPES.includes(cfg.shape)) {
    th.shape = cfg.shape;
    th.burst.shape = cfg.shape === "ring" ? "sparkle" : cfg.shape;
    if (th.linger) th.linger.shape = th.burst.shape;
    if (!["tear", "shard"].includes(cfg.shape)) { delete th.align; delete th.burst.align; }
  }
  if (cfg.blend === "normal" || cfg.blend === "add") {
    th.blend = cfg.blend === "normal" ? "normal" : undefined;
    th.burst.blend = th.blend;
  }
  return th;
}

export function getTheme(type) {
  if (THEMES[type]) return THEMES[type];
  const entry = globalThis.CONFIG?.POKEROLE?.typeMatchups?.[type];
  return themeFromConfig(entry?.animation ?? {}, entry?.color1);
}

export function registerTheme(type, theme) {
  THEMES[type] = foundry.utils.mergeObject(getTheme(type), theme, { inplace: false });
}
