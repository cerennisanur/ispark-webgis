/**
 * Uygulama giriş noktası. Modülleri başlatır ve birbirine bağlar.
 */
import { createMap } from "./map.js";
import { createParkLayers } from "./layers.js";
import { createLayerPanel } from "./layerPanel.js";
import { notify } from "./notify.js";

// ---- Harita ----
const map = createMap("map");

// ---- Katmanlar ----
const layers = createParkLayers(map, {
  onParkClick: ({ source, id }) => {
    // 3. parçada burada popup açılacak
    console.info("Tıklanan otopark:", source, id);
  },
});

// ---- Katman paneli ----
const layerPanel = createLayerPanel(map, [
  { key: "ispark", label: "İSPARK otoparkları", layer: layers.isparkLayer, swatchClass: "swatch--ispark" },
  { key: "user", label: "Kullanıcı otoparkları", layer: layers.userLayer, swatchClass: "swatch--user" },
]);

// ---- Veriyi yükle ----
async function loadLayers() {
  const keys = ["ispark", "user"];
  const results = await Promise.allSettled([layers.loadIspark(), layers.loadUser()]);
  const errors = new Set();

  results.forEach((result, i) => {
    if (result.status === "fulfilled") {
      layerPanel.setCount(keys[i], result.value);
    } else {
      layerPanel.setCount(keys[i], "!");
      errors.add(result.reason.message);
    }
  });

  // Aynı hata iki katmanda da olduysa tek bildirim göster
  errors.forEach((message) => notify(message, "error", 6000));
}

loadLayers();

// Geliştirme sırasında tarayıcı konsolundan erişmek için
window.app = { map, layers };
