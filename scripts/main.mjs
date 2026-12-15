import { destroyRoot } from "./engine.mjs";
import { MODULE_ID, playAnimation, deliveryFor, stopAll, destroyTextures } from "./engine.mjs";
import { THEMES, KINDS, SHAPES, getTheme, registerTheme, themeFromConfig } from "./themes.mjs";
import { PreviewApp } from "./preview.mjs";
import { SoundMapApp } from "./sound-map.mjs";
import { previewSound } from "./sound.mjs";
import { registerStatusHooks, refreshStatusAuras, playStatus } from "./status.mjs";

const FLAG = "play";
const SOCKET = `module.${MODULE_ID}`;
const PENDING_MS = 60000;

const pending = { accuracy: null, damage: null, heal: null };

const setting = key => game.settings.get(MODULE_ID, key);

const uuidSync = uuid => (foundry.utils.fromUuidSync ?? globalThis.fromUuidSync)(uuid);

registerStatusHooks();

Hooks.once("init", () => {
  const reg = (key, data) => game.settings.register(MODULE_ID, key, {
    name: `PKANIM.Settings.${key}.Name`,
    hint: `PKANIM.Settings.${key}.Hint`,
    ...data
  });

  reg("enabled", { scope: "world", config: true, type: Boolean, default: true });
  reg("trigger", {
    scope: "world", config: true, type: String, default: "smart",
    choices: {
      smart: "PKANIM.Settings.trigger.smart",
      accuracy: "PKANIM.Settings.trigger.accuracy",
      use: "PKANIM.Settings.trigger.use",
      damage: "PKANIM.Settings.trigger.damage"
    }
  });
  reg("damageScale", {
    scope: "world", config: true, type: Number, default: 6,
    range: { min: 2, max: 12, step: 1 }
  });
  reg("critEffect", { scope: "world", config: true, type: Boolean, default: true });
  reg("critMinDamage", {
    scope: "world", config: true, type: Number, default: 3,
    range: { min: 1, max: 10, step: 1 }
  });
  reg("statusEffects", { scope: "world", config: true, type: Boolean, default: true, onChange: () => refreshStatusAuras() });
  reg("traitEffects", { scope: "world", config: true, type: Boolean, default: true });
  reg("healEffect", { scope: "world", config: true, type: Boolean, default: true });
  reg("healScale", {
    scope: "world", config: true, type: Number, default: 5,
    range: { min: 2, max: 10, step: 1 }
  });
  reg("showMiss", { scope: "world", config: true, type: Boolean, default: true });
  reg("tokenMotion", { scope: "world", config: true, type: Boolean, default: true });

  reg("soundsEnabled", { scope: "world", config: true, type: Boolean, default: true });
  reg("synthSounds", { scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "soundMap", { scope: "world", config: false, type: Object, default: {} });

  reg("soundVolume", {
    scope: "client", config: true, type: Number, default: 0.7,
    range: { min: 0, max: 1, step: 0.05 }
  });
  reg("fxLayer", {
    scope: "client", config: true, type: String, default: "primary",
    choices: {
      primary: "PKANIM.Settings.fxLayer.primary",
      overlay: "PKANIM.Settings.fxLayer.overlay",
      interface: "PKANIM.Settings.fxLayer.interface"
    },
    onChange: () => { stopAll(); destroyRoot(); }
  });
  reg("statusAmbient", { scope: "client", config: true, type: Boolean, default: true, onChange: () => refreshStatusAuras() });
  reg("debug", { scope: "client", config: true, type: Boolean, default: false });
  reg("clientEnabled", { scope: "client", config: true, type: Boolean, default: true });
  reg("intensity", {
    scope: "client", config: true, type: Number, default: 1,
    range: { min: 0.25, max: 2, step: 0.25 }
  });
  reg("speed", {
    scope: "client", config: true, type: Number, default: 1,
    range: { min: 0.5, max: 2, step: 0.25 }
  });

  game.settings.registerMenu(MODULE_ID, "sounds", {
    name: "PKANIM.Sounds.MenuName",
    label: "PKANIM.Sounds.MenuLabel",
    hint: "PKANIM.Sounds.MenuHint",
    icon: "fas fa-volume-high",
    type: SoundMapApp,
    restricted: true
  });

  game.settings.registerMenu(MODULE_ID, "preview", {
    name: "PKANIM.Preview.MenuName",
    label: "PKANIM.Preview.MenuLabel",
    hint: "PKANIM.Preview.MenuHint",
    icon: "fas fa-wand-magic-sparkles",
    type: PreviewApp,
    restricted: false
  });
});

Hooks.once("ready", () => {
  if (game.system.id !== "pokerole") {
    console.warn(`${MODULE_ID} | This module is made for the Pokérole system.`);
  }

  document.addEventListener("click", ev => {
    const btn = ev.target?.closest?.(".chat-card button[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    if (!(action in pending)) return;
    const card = btn.closest(".chat-card");
    pending[action] = {
      itemId: card.dataset.itemId,
      actorId: card.dataset.actorId,
      tokenUuid: card.dataset.tokenId,
      messageId: card.closest("[data-message-id]")?.dataset.messageId,
      hp: snapshotHp(card),
      time: Date.now()
    };
  }, true);

  game.socket.on(SOCKET, data => {
    if (data?.action !== "play" || !setting("clientEnabled")) return;
    const p = data.payload;
    if (!canvas.ready || (p.sceneId && canvas.scene?.id !== p.sceneId)) return;
    playAnimation(p);
  });

  game.modules.get(MODULE_ID).api = {
    play: playAnimation,
    playForAll: p => {
      game.socket.emit(SOCKET, { action: "play", payload: p });
      if (setting("clientEnabled")) playAnimation(p);
    },
    deliveryFor,
    themes: THEMES,
    getTheme,
    themeFromConfig,
    kinds: KINDS,
    shapes: SHAPES,
    registerTheme,
    stopAll,
    previewSound,
    playStatus,
    openPreview: () => new PreviewApp().render(true)
  };
});

Hooks.on("canvasTearDown", () => { stopAll(); destroyTextures(); destroyRoot(); });

const hpOf = td => td?.actor?.system?.hp?.value;

function snapshotHp(card) {
  try {
    const out = {};
    const td = card.dataset.tokenId ? uuidSync(card.dataset.tokenId) : null;
    const actor = td?.actor ?? game.actors.get(card.dataset.actorId);
    const srcTok = td?.object ?? actor?.getActiveTokens()?.[0];
    for (const t of [srcTok, ...game.user.targets]) {
      if (t?.document && Number.isFinite(hpOf(t.document))) out[t.id] = hpOf(t.document);
    }
    return out;
  } catch (e) { return {}; }
}

function healedSince(snapshot) {
  const out = {};
  for (const [id, old] of Object.entries(snapshot ?? {})) {
    const now = hpOf(canvas.scene?.tokens.get(id));
    if (Number.isFinite(now) && now > old) out[id] = now - old;
  }
  return out;
}

const hasHealButton = item => ["basic", "complete", "custom"].includes(item.system?.heal?.type);

function takePending(kind) {
  const p = pending[kind];
  pending[kind] = null;
  if (!p || Date.now() - p.time > PENDING_MS) return null;
  return p;
}

function resolveActor(ref, speaker) {
  if (ref?.tokenUuid) {
    const td = uuidSync(ref.tokenUuid);
    if (td?.actor) return { actor: td.actor, tokenDoc: td };
  }
  if (ref?.actorId) {
    const a = game.actors.get(ref.actorId);
    if (a) return { actor: a, tokenDoc: null };
  }
  const a = ChatMessage.implementation.getSpeakerActor(speaker ?? {});
  return { actor: a ?? null, tokenDoc: null };
}

function resolveSourceToken(actor, tokenDoc, speaker) {
  if (tokenDoc?.parent?.id === canvas.scene?.id) return tokenDoc;
  if (speaker?.token && speaker?.scene) {
    const td = game.scenes.get(speaker.scene)?.tokens.get(speaker.token);
    if (td) return td;
  }
  const controlled = canvas.tokens?.controlled.find(t => t.actor?.id === actor?.id);
  if (controlled) return controlled.document;
  return actor?.getActiveTokens(false, true)?.[0] ?? null;
}

function findMove(actor, itemId, name, message) {
  if (!actor) return null;
  let item = itemId ? actor.items.get(itemId) : null;
  if (!item && name) item = actor.items.find(i => i.type === "move" && i.name === name);
  if (!item && message) {
    const data = foundry.utils.getProperty(message, "flags.pokerole.itemData");
    if (data?.type === "move") item = data;
  }
  return item?.type === "move" ? item : null;
}

function parseHit(content) {
  const got = content.match(/<b>\s*(-?\d+)\s+successes/i);
  const req = content.match(/\((\d+)\s+success(?:es)?\s+required\)/i);
  if (!got || !req) return true;
  return Number(got[1]) >= Number(req[1]);
}

function parseDamage(content, sceneId) {
  const full = Math.max(1, setting("damageScale"));
  const toPower = dmg => Math.max(0, Math.min(1, dmg / full));
  const out = { power: {}, ko: [], crit: [] };
  const isCrit = /A critical hit!/i.test(content) && setting("critEffect");
  const critMin = Math.max(1, setting("critMinDamage"));

  const m = content.match(/data-damage-updates='([^']*)'/);
  if (m) {
    try {
      for (const u of JSON.parse(m[1])) {
        const td = u.tokenUuid ? uuidSync(u.tokenUuid) : null;
        if (!td || td.parent?.id !== sceneId) continue;
        out.power[td.id] = toPower(u.damage);
        const hp = td.actor?.system?.hp?.value;
        if (Number.isFinite(hp) && u.damage >= hp) out.ko.push(td.id);
        if (isCrit && u.damage >= critMin) out.crit.push(td.id);
      }
    } catch (e) {  }
  }
  for (const t of game.user.targets) {
    if (t.document?.parent?.id === sceneId && !(t.id in out.power)) out.power[t.id] = 0;
  }
  const deals = content.match(/deals\s+(\d+)\s+damage/i);
  if (deals) out.powerAll = toPower(Number(deals[1]));
  return out;
}

function buildPayload(item, tokenDoc, hit) {
  const sys = item.system ?? {};
  const sceneId = tokenDoc.parent?.id;
  const targets = Array.from(game.user.targets)
    .filter(t => t.document?.parent?.id === sceneId && t.id !== tokenDoc.id)
    .map(t => t.id);
  return {
    v: 1,
    sceneId,
    source: tokenDoc.id,
    targets,
    name: item.name,
    type: sys.type ?? "none",
    category: sys.category ?? "special",
    target: sys.target ?? "Foe",
    hit,
    ranged: !!sys.attributes?.physicalRanged,
    sound: !!sys.attributes?.soundBased,
    double: !!sys.attributes?.doubleAction,
    traits: Object.entries(sys.attributes ?? {}).filter(([, v]) => v === true).map(([k]) => k)
  };
}

function dealsDamage(item) {
  const sys = item.system ?? {};
  return !!(sys.power || sys.dmgMod1 || sys.dmgMod1var);
}

function decide(kind, trigger, item, { hit, hasAccuracy, hasDamage }) {
  const damaging = dealsDamage(item);
  if (kind === "heal") return setting("healEffect") ? { hit: true, healOnly: true } : null;
  const healLater = !damaging && hasHealButton(item) && setting("healEffect") && trigger !== "use";
  if (healLater && hit && (kind === "accuracy" || kind === "card")) return null;
  switch (trigger) {
    case "smart":
      if (kind === "accuracy") return (!hit || !damaging) ? { hit } : null;
      if (kind === "damage") return { hit: true };
      if (kind === "card") return (!hasAccuracy && !hasDamage) ? { hit: true } : null;
      return null;
    case "accuracy":
      if (kind === "accuracy") return { hit };
      if (kind === "card") return !hasAccuracy ? { hit: true } : null;
      return null;
    case "damage":
      if (kind === "damage") return { hit: true };
      if (kind === "card") return (!hasAccuracy && !hasDamage) ? { hit: true } : null;
      return null;
    case "use":
      return kind === "card" ? { hit: true } : null;
  }
  return null;
}

const stripTags = s => String(s ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

function rollName(text, label) {
  const plain = stripTags(text);
  const m = plain.match(new RegExp(`${label} roll:\\s*(.+?)(?:\\s+\\d+ successes?\\b|$)`, "i"));
  return m?.[1]?.trim() || null;
}

function isDamageMessage(flavor, content) {
  if (/Damage roll:/i.test(stripTags(flavor))) return true;
  if (/data-action="applyDamage"/.test(content)) return true;
  const text = stripTags(content);
  if (/from recoil/i.test(text)) return false;
  return /\btook \d+ damage!|deals \d+ damage!|didn't take any damage|deals no damage|didn't deal any damage/i.test(text);
}

function dbg(...args) {
  if (setting("debug")) console.log(`${MODULE_ID} |`, ...args);
}

const ACC_FLAG = "acc";

function accuracyTargets(item, actor) {
  const msgs = game.messages.contents;
  for (let i = msgs.length - 1, n = 0; i >= 0 && n < 40; i--, n++) {
    const acc = msgs[i].getFlag(MODULE_ID, ACC_FLAG);
    if (!acc) continue;
    if (acc.item === item.id && acc.actor === actor?.id) {
      if (Date.now() - (acc.time ?? 0) > 30 * 60 * 1000) return null;
      return acc;
    }
  }
  return null;
}

Hooks.on("preCreateChatMessage", (message, data, options, userId) => {
  try {
    if (userId !== game.user.id || !setting("enabled")) return;
    const content = data.content ?? "";
    const flavor = data.flavor ?? "";
    const trigger = setting("trigger");
    const speaker = data.speaker;

    let kind, ref = null, name = null;
    const info = { hit: true, hasAccuracy: false, hasDamage: false };

    if (foundry.utils.getProperty(data, "flags.pokerole.accuracyData")) {
      kind = "accuracy";
      ref = takePending("accuracy");
      name = rollName(flavor, "Accuracy") ?? rollName(content, "Accuracy");
      info.hit = parseHit(content);
    }
    else if (isDamageMessage(flavor, content)) {
      kind = "damage";
      ref = takePending("damage");
      name = rollName(flavor, "Damage") ?? rollName(content, "Damage");
    }
    else if (pending.heal && Date.now() - pending.heal.time < PENDING_MS
      && /healed \d+ HP|already has full HP|didn't heal any HP/i.test(content)) {
      kind = "heal";
      ref = takePending("heal");
    }
    else if (/chat-card item-card/.test(content) && /data-item-id=/.test(content)) {
      kind = "card";
      const attr = key => content.match(new RegExp(`${key}="([^"]+)"`))?.[1];
      info.hasAccuracy = /data-action="accuracy"/.test(content);
      info.hasDamage = /data-action="damage"/.test(content);
      ref = { itemId: attr("data-item-id"), actorId: attr("data-actor-id"), tokenUuid: attr("data-token-id") };
    }
    else {
      if (setting("debug")) dbg("message not recognized", {
        flavor: stripTags(flavor).slice(0, 80), text: stripTags(content).slice(0, 120), flags: Object.keys(data.flags ?? {})
      });
      return;
    }

    dbg(`${kind} message detected`, { name, button: !!ref, user: game.user.name });

    const { actor, tokenDoc } = resolveActor(ref, speaker);
    const item = findMove(actor, ref?.itemId, name, data);
    if (!item) return dbg("skipped: move not found", { actor: actor?.name, name, itemId: ref?.itemId });
    if (item.flags?.[MODULE_ID]?.disabled) return dbg("skipped: animation disabled on move", item.name);

    const src = resolveSourceToken(actor, tokenDoc, speaker);

    if (kind === "accuracy" && src) {
      const sceneId = src.parent?.id;
      const targets = Array.from(game.user.targets)
        .filter(t => t.document?.parent?.id === sceneId && t.id !== src.id).map(t => t.id);
      message.updateSource({ [`flags.${MODULE_ID}.${ACC_FLAG}`]: { item: item.id, actor: actor?.id, sceneId, targets, hit: info.hit, time: Date.now() } });
    }

    let result = decide(kind, trigger, item, info);

    let leech = null;
    if (kind === "damage" && item.system?.heal?.type === "leech" && setting("healEffect")) {
      const healed = healedSince(ref?.hp);
      if (Object.keys(healed).length) leech = healed;
      if (leech && !result) result = { hit: true, healOnly: true };
    }
    if (!result) return dbg(`no animation for ${kind} with trigger "${trigger}" (by design)`, item.name);
    if (!src) return dbg("skipped: no token of the user found on the current scene", actor?.name);

    const payload = buildPayload(item, src, result.hit);
    if (kind === "damage") {
      Object.assign(payload, parseDamage(content, payload.sceneId));
      if (!payload.targets.length) {
        const acc = accuracyTargets(item, actor);
        const ids = (acc?.sceneId === payload.sceneId ? acc.targets : []).filter(id => canvas.scene?.tokens.get(id));
        if (ids.length) {
          payload.targets = ids;
          const pw = payload.powerAll ?? 0.5;
          payload.power = Object.fromEntries(ids.map(id => [id, pw]));
          const dealt = Number(content.match(/deals\s+(\d+)\s+damage/i)?.[1] ?? 0);
          if (/A critical hit!/i.test(content) && setting("critEffect") && dealt >= setting("critMinDamage")) payload.crit = [...ids];
          dbg("damage roll without targets: using targets of the accuracy roll", ids);
        } else {
          dbg("damage roll without targets and no earlier accuracy targets: the hit plays at the user only");
        }
      }
    }
    if (kind === "heal") {
      payload.heals = healedSince(ref?.hp);
      payload.healOnly = true;
      if (!Object.keys(payload.heals).length) return dbg("skipped: nobody was healed (HP already full?)");
    }
    if (leech) {
      payload.heals = leech;
      payload.drainFrom = Object.entries(payload.power ?? {}).filter(([, v]) => v > 0).map(([id]) => id);
      if (result.healOnly) payload.healOnly = true;
    }
    message.updateSource({ [`flags.${MODULE_ID}.${FLAG}`]: payload });
    dbg("animation prepared", payload);
  } catch (err) {
    console.error(`${MODULE_ID} | could not prepare animation`, err);
  }
});

Hooks.on("createChatMessage", message => {
  const p = message.getFlag(MODULE_ID, FLAG);
  if (!p) return;
  if (!setting("clientEnabled")) return dbg("not played: animations are turned off for this client");
  if (!message.visible) return dbg("not played: message is not visible to this user");
  if (!canvas.ready || canvas.scene?.id !== p.sceneId) return dbg("not played: viewing a different scene");
  dbg("playing", p.name);
  playAnimation(p);
});
