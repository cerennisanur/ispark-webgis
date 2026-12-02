/**
 * Katman paneli: katmanları açıp kapatır, lejant ve kayıt sayısı gösterir.
 * HTML5 <details>/<summary> sayesinde mobilde tek dokunuşla daraltılabilir.
 */

/**
 * @param {L.Map} map
 * @param {Array<{key: string, label: string, layer: L.Layer, swatchClass: string}>} items
 */
export function createLayerPanel(map, items) {
  const LayerPanel = L.Control.extend({
    options: { position: "topright" },

    onAdd() {
      const panel = L.DomUtil.create("details", "layer-panel");
      // Masaüstünde açık, mobilde kapalı başlasın
      panel.open = window.matchMedia("(min-width: 769px)").matches;

      // Panel üzerindeki tıklama ve kaydırma haritaya geçmesin
      L.DomEvent.disableClickPropagation(panel);
      L.DomEvent.disableScrollPropagation(panel);

      const summary = L.DomUtil.create("summary", "layer-panel__title", panel);
      summary.textContent = "Katmanlar";

      const list = L.DomUtil.create("ul", "layer-panel__list", panel);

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

        L.DomUtil.create("span", `swatch ${item.swatchClass}`, label);

        const text = L.DomUtil.create("span", "layer-panel__text", label);
        text.textContent = item.label;

        const count = L.DomUtil.create("span", "layer-panel__count", label);
        count.dataset.count = item.key;
        count.textContent = "…";
      }

      return panel;
    },
  });

  const control = new LayerPanel().addTo(map);

  return {
    /** Katman adının yanındaki kayıt sayısını günceller. */
    setCount(key, value) {
      const el = control.getContainer().querySelector(`[data-count="${key}"]`);
      if (el) el.textContent = value;
    },
  };
}
