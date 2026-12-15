import { MODULE_ID, playAnimation } from "./engine.mjs";
import { THEMES } from "./themes.mjs";
import { TRAITS } from "./traits.mjs";
import { STATUS_TYPES, playStatus } from "./status.mjs";

const { ApplicationV2 } = foundry.applications.api;

const DELIVERY_TARGET = {
  single: "Foe",
  multi: "All Foes",
  area: "Area",
  battlefield: "Battlefield",
  self: "Self"
};

export class PreviewApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "pokerole-animations-preview",
    tag: "form",
    classes: ["pkanim-preview"],
    window: { title: "PKANIM.Preview.Title", icon: "fas fa-wand-magic-sparkles", resizable: false },
    position: { width: 380, height: "auto" },
    form: { handler: PreviewApp.#onSubmit, submitOnChange: false, closeOnSubmit: false },
    actions: { status: PreviewApp.#onStatus }
  };

  static last = { type: "fire", category: "special", delivery: "single", hit: true, forAll: false };

  async _renderHTML() {
    const L = k => game.i18n.localize(k);
    const i18nTypes = CONFIG.POKEROLE?.i18n?.types ?? {};
    const types = [...new Set([...(CONFIG.POKEROLE?.types ?? []), ...Object.keys(THEMES)])].filter(t => t !== "none");
    const opt = (value, label, sel) => `<option value="${value}" ${value === sel ? "selected" : ""}>${label}</option>`;
    const v = PreviewApp.last;
    const cats = ["physical", "special", "support"];
    const catLabel = c => L(CONFIG.POKEROLE?.i18n?.moveCategories?.[c] ?? `PKANIM.Category.${c}`);
    const deliveries = Object.keys(DELIVERY_TARGET);

    return `
      <p class="hint">${L("PKANIM.Preview.Hint")}</p>
      <div class="form-group">
        <label>${L("PKANIM.Preview.Type")}</label>
        <select name="type">${types.map(t => opt(t, i18nTypes[t] ? L(i18nTypes[t]) : t, v.type)).join("")}</select>
      </div>
      <div class="form-group">
        <label>${L("PKANIM.Preview.Category")}</label>
        <select name="category">${cats.map(c => opt(c, catLabel(c), v.category)).join("")}</select>
      </div>
      <div class="form-group">
        <label>${L("PKANIM.Preview.Delivery")}</label>
        <select name="delivery">${deliveries.map(d => opt(d, L(`PKANIM.Delivery.${d}`), v.delivery)).join("")}</select>
      </div>
      <div class="form-group">
        <label>${L("PKANIM.Preview.Trait")}</label>
        <select name="trait">${opt("", L("PKANIM.Preview.NoTrait"), v.trait ?? "")}${TRAITS.map(t => opt(t, L(`PKANIM.Trait.${t}`), v.trait)).join("")}</select>
      </div>
      <div class="form-group">
        <label>${L("PKANIM.Preview.Hit")}</label>
        <input type="checkbox" name="hit" ${v.hit ? "checked" : ""}>
      </div>
      <div class="form-group">
        <label>${L("PKANIM.Preview.Damage")}</label>
        <input type="number" name="damage" min="0" max="20" step="1" value="${v.damage ?? ""}">
      </div>
      <div class="form-group">
        <label>${L("PKANIM.Preview.KO")}</label>
        <input type="checkbox" name="ko" ${v.ko ? "checked" : ""}>
      </div>
      <div class="form-group">
        <label>${L("PKANIM.Preview.Crit")}</label>
        <input type="checkbox" name="crit" ${v.crit ? "checked" : ""}>
      </div>
      <div class="form-group">
        <label>${L("PKANIM.Preview.Heal")}</label>
        <input type="number" name="heal" min="0" max="20" step="1" value="${v.heal ?? ""}">
      </div>
      <div class="form-group">
        <label>${L("PKANIM.Preview.Leech")}</label>
        <input type="checkbox" name="leech" ${v.leech ? "checked" : ""}>
      </div>
      <fieldset class="pkanim-group">
        <legend>${L("PKANIM.Preview.StatusLegend")}</legend>
        <div class="form-group">
          <label>${L("PKANIM.Preview.Status")}</label>
          <select name="status">${STATUS_TYPES.map(t => opt(t, game.i18n.localize(CONFIG.POKEROLE?.i18n?.ailments?.[t] ?? t), v.status ?? "burn1")).join("")}</select>
        </div>
        <div class="pkanim-row">
          <button type="button" data-action="status" data-cure="0"><i class="fas fa-bolt"></i> ${L("PKANIM.Preview.StatusGain")}</button>
          <button type="button" data-action="status" data-cure="1"><i class="fas fa-sparkles"></i> ${L("PKANIM.Preview.StatusCure")}</button>
        </div>
        <p class="hint">${L("PKANIM.Preview.StatusHint")}</p>
      </fieldset>
      ${game.user.isGM ? `
      <div class="form-group">
        <label>${L("PKANIM.Preview.ForAll")}</label>
        <input type="checkbox" name="forAll" ${v.forAll ? "checked" : ""}>
      </div>` : ""}
      <footer class="form-footer">
        <button type="submit"><i class="fas fa-play"></i> ${L("PKANIM.Preview.Play")}</button>
      </footer>`;
  }

  static #onStatus(event, target) {
    const type = this.element.querySelector('select[name="status"]')?.value;
    PreviewApp.last.status = type;
    const toks = canvas.tokens.controlled;
    if (!toks.length) return ui.notifications.warn(game.i18n.localize("PKANIM.Preview.NoSource"));
    for (const t of toks) playStatus(t, type, { cure: target.dataset.cure === "1" });
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
  }

  static async #onSubmit(event, form, formData) {
    const d = formData.object;
    PreviewApp.last = { type: d.type, category: d.category, delivery: d.delivery, hit: !!d.hit, forAll: !!d.forAll,
      damage: Number.isFinite(d.damage) ? d.damage : null, ko: !!d.ko, crit: !!d.crit,
      heal: Number.isFinite(d.heal) && d.heal > 0 ? d.heal : null, leech: !!d.leech,
      trait: d.trait || "" };
    const src = canvas.tokens.controlled[0];
    if (!src) return ui.notifications.warn(game.i18n.localize("PKANIM.Preview.NoSource"));
    const payload = {
      sceneId: canvas.scene.id,
      source: src.id,
      targets: Array.from(game.user.targets).filter(t => t.id !== src.id).map(t => t.id),
      type: d.type,
      category: d.category,
      target: DELIVERY_TARGET[d.delivery],
      delivery: d.delivery,
      hit: !!d.hit
    };
    const last = PreviewApp.last;
    if (last.trait) payload.traits = [last.trait];
    if (last.damage !== null || last.ko) {
      const full = Math.max(1, game.settings.get(MODULE_ID, "damageScale"));
      const pw = last.damage === null ? 0.5 : Math.min(1, last.damage / full);
      payload.power = Object.fromEntries(payload.targets.map(id => [id, pw]));
      if (last.ko) payload.ko = [...payload.targets];
    }
    if (last.crit) payload.crit = [...payload.targets];
    if (last.heal) {
      payload.heals = { [src.id]: last.heal };
      if (last.leech && payload.targets.length) payload.drainFrom = [...payload.targets];
      else payload.healOnly = true;
    }
    if (d.forAll && game.user.isGM) game.modules.get(MODULE_ID).api.playForAll(payload);
    else playAnimation(payload);
  }
}
