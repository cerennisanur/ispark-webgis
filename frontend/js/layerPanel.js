/**
 * Katman paneli: katman açma/kapama, kümeleme, temalandırma ve lejant.
 * HTML5 <details>/<summary> sayesinde mobilde tek dokunuşla daraltılabilir.
 */
import { legendFor, sourceSwatch, THEMES } from "./theme.js";

/**
 * @param {L.Map} map
 * @param {Object} options
 * @param {Array<{key: string, label: string, layer: L.Layer}>} options.items
 * @param {Function} options.onClusteringChange - (boolean)
 * @param {Function} options.onThemeChange      - (themeKey)
 */
export function createLayerPanel(map, { items, onClusteringChange, onThemeChange }) {
  const LayerPanel = L.Control.extend({
    options: { position: "topright" },

    onAdd() {
      const panel = L.DomUtil.create("details", "layer-panel");
      panel.open = window.matchMedia("(min-width: 769px)").matches;
      L.DomEvent.disableClickPropagation(panel);
      L.DomEvent.disableScrollPropagation(panel);

      const summary = L.DomUtil.create("summary", "layer-panel__title", panel);
      summary.textContent = "Katmanlar";

      const body = L.DomUtil.create("div", "layer-panel__body", panel);

      // ---- Katmanlar ----
      const list = L.DomUtil.create("ul", "layer-panel__list", body);
      for (const item of items) {
        const li = L.DomUtil.create("li", "layer-panel__item", list);
        const label = L.DomUtil.create("label", "layer-panel__label", li);

        const checkbox = L.DomUtil.create("input", "", label);
        checkbox.type = "checkbox";
        checkbox.checked = map.hasLayer(item.layer);
        checkbox.addEventListener("change", () => {
          if (checkbox.checked) map.addLayer(item.layer);
          else map.removeLayer(item.layer);
        });

        const swatch = L.DomUtil.create("span", "layer-panel__swatch", label);
        swatch.innerHTML = sourceSwatch(item.key);

        const text = L.DomUtil.create("span", "layer-panel__text", label);
        text.textContent = item.label;

        const count = L.DomUtil.create("span", "layer-panel__count", label);
        count.dataset.count = item.key;
        count.textContent = "…";
      }

      // ---- Kümeleme ----
      const clusterSection = L.DomUtil.create("div", "layer-panel__section", body);
      const clusterLabel = L.DomUtil.create("label", "layer-panel__label", clusterSection);
      const clusterBox = L.DomUtil.create("input", "", clusterLabel);
      clusterBox.type = "checkbox";
      clusterBox.checked = true;
      clusterBox.addEventListener("change", () => onClusteringChange?.(clusterBox.checked));
      const clusterText = L.DomUtil.create("span", "layer-panel__text", clusterLabel);
      clusterText.textContent = "Kümeleme";

      // ---- Temalandırma ----
      const themeSection = L.DomUtil.create("div", "layer-panel__section", body);
      const themeLabel = L.DomUtil.create("label", "layer-panel__field-label", themeSection);
      themeLabel.textContent = "Temalandırma";
      themeLabel.htmlFor = "theme-select";

      const select = L.DomUtil.create("select", "layer-panel__select", themeSection);
      select.id = "theme-select";
      for (const [key, label] of Object.entries(THEMES)) {
        const option = L.DomUtil.create("option", "", select);
        option.value = key;
        option.textContent = label;
      }

      const legend = L.DomUtil.create("ul", "legend", themeSection);
      legend.setAttribute("aria-label", "Lejant");

      select.addEventListener("change", () => {
        renderLegend(legend, select.value);
        onThemeChange?.(select.value);
      });
      renderLegend(legend, select.value);

      return panel;
    },
  });

  const control = new LayerPanel().addTo(map);

  return {
    /** Katman adının yanındaki sayıyı günceller ("233" veya "7 / 233"). */
    setCount(key, text) {
      const el = control.getContainer().querySelector(`[data-count="${key}"]`);
      if (el) el.textContent = text;
    },
  };
}

function renderLegend(container, theme) {
  const rows = legendFor(theme);
  container.innerHTML = "";
  container.hidden = !rows;
  if (!rows) return;

  for (const row of rows) {
    const li = document.createElement("li");
    li.className = "legend__item";
    li.innerHTML = `<span class="legend__symbol">${row.html}</span>`;
    const text = document.createElement("span");
    text.textContent = row.label;
    li.appendChild(text);
    container.appendChild(li);
  }

  const note = document.createElement("li");
  note.className = "legend__note";
  note.textContent = theme === "occupancy"
    ? "Daire: İSPARK · Kare: kullanıcı (doluluk verisi yok)"
    : "Daire: İSPARK · Kare: kullanıcı";
  container.appendChild(note);
}
