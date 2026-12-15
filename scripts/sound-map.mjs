import { MODULE_ID } from "./constants.mjs";
import { previewSound, SOUND_EVENTS } from "./sound.mjs";

const { ApplicationV2 } = foundry.applications.api;
const CATS = ["physical", "special", "support"];

export class SoundMapApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "pokerole-animations-sounds",
    tag: "form",
    classes: ["pkanim-sounds"],
    window: { title: "PKANIM.Sounds.Title", icon: "fas fa-volume-high", resizable: true },
    position: { width: 760, height: 680 },
    form: { handler: SoundMapApp.#onSubmit, submitOnChange: false, closeOnSubmit: true },
    actions: {
      pick: SoundMapApp.#onPick,
      play: SoundMapApp.#onPlay,
      clear: SoundMapApp.#onClear
    }
  };

  async _renderHTML() {
    const L = k => game.i18n.localize(k);
    const map = game.settings.get(MODULE_ID, "soundMap") ?? {};
    const esc = foundry.utils.escapeHTML;
    const i18nTypes = CONFIG.POKEROLE?.i18n?.types ?? {};
    const types = (CONFIG.POKEROLE?.types ?? []).filter(t => t !== "none");
    const catLabel = c => L(CONFIG.POKEROLE?.i18n?.moveCategories?.[c] ?? `PKANIM.Category.${c}`);

    const cell = (key, type, category, event) => `
      <div class="pkanim-cell">
        <input type="text" name="${key}" value="${esc(map[key] ?? "")}" placeholder="${L("PKANIM.Sounds.Builtin")}">
        <button type="button" class="icon" data-action="pick" data-key="${key}" data-tooltip="${L("PKANIM.Sounds.Pick")}"><i class="fas fa-file-audio"></i></button>
        <button type="button" class="icon" data-action="play" data-key="${key}" data-type="${type ?? ""}" data-category="${category ?? ""}" data-event="${event ?? ""}" data-tooltip="${L("PKANIM.Sounds.Play")}"><i class="fas fa-play"></i></button>
        <button type="button" class="icon" data-action="clear" data-key="${key}" data-tooltip="${L("PKANIM.Sounds.Clear")}"><i class="fas fa-eraser"></i></button>
      </div>`;

    const typeRows = types.map(t => {
      const img = CONFIG.POKEROLE.typeMatchups?.[t]?.image;
      const label = i18nTypes[t] ? L(i18nTypes[t]) : t;
      return `<tr>
        <th>${img ? `<img src="${img}" alt="">` : ""} ${esc(label)}</th>
        ${CATS.map(c => `<td>${cell(`${t}.${c}`, t, c)}</td>`).join("")}
      </tr>`;
    }).join("");

    const sharedRows = SOUND_EVENTS.map(e => `<tr>
        <th>${L(`PKANIM.Sounds.Event.${e}`)}</th>
        <td colspan="3">${cell(e, "normal", "special", e)}</td>
      </tr>`).join("");

    return `
      <p class="hint">${L("PKANIM.Sounds.Hint")}</p>
      <div class="pkanim-scroll">
        <table class="pkanim-table">
          <thead><tr><th>${L("PKANIM.Preview.Type")}</th>${CATS.map(c => `<th>${catLabel(c)}</th>`).join("")}</tr></thead>
          <tbody>${typeRows}</tbody>
          <thead><tr><th colspan="4">${L("PKANIM.Sounds.Shared")}</th></tr></thead>
          <tbody>${sharedRows}</tbody>
        </table>
      </div>
      <footer class="form-footer">
        <button type="submit"><i class="fas fa-save"></i> ${L("PKANIM.Sounds.Save")}</button>
      </footer>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
  }

  #input(key) {
    return this.element.querySelector(`input[name="${CSS.escape(key)}"]`);
  }

  static #onPick(event, target) {
    const input = this.#input(target.dataset.key);
    const FP = foundry.applications.apps.FilePicker.implementation;
    new FP({ type: "audio", current: input.value, callback: path => { input.value = path; } }).render(true);
  }

  static #onPlay(event, target) {
    const { key, type, category, event: ev } = target.dataset;
    const src = this.#input(key)?.value?.trim();
    previewSound({ type, category, event: ev || null, src: src || null });
  }

  static #onClear(event, target) {
    const input = this.#input(target.dataset.key);
    if (input) input.value = "";
  }

  static async #onSubmit(event, form, formData) {
    const map = {};
    for (const [k, v] of Object.entries(foundry.utils.flattenObject(formData.object))) {
      if (typeof v === "string" && v.trim()) map[k] = v.trim();
    }
    await game.settings.set(MODULE_ID, "soundMap", map);
    ui.notifications.info(game.i18n.localize("PKANIM.Sounds.Saved"));
  }
}
