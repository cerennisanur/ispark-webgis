/**
 * Uygulama giriş noktası. Modülleri başlatır ve birbirine bağlar.
 */
import { createMap } from "./map.js";
import { createParkLayers } from "./layers.js";
import { createLayerPanel } from "./layerPanel.js";
import { createPopupController } from "./popup.js";
import { notify } from "./notify.js";

// ---- Harita ----
const map = createMap("map");

// ---- Popup ----
const popups = createPopupController(map, {
  onEdit: (park) => {
    // 5. parçada burada düzenleme formu açılacak
    notify(`"${park.name}" için düzenleme 5. parçada eklenecek`);
  },
  onDelete: (park) => {
    // 5. parçada burada silme onayı açılacak
    notify(`"${park.name}" için silme 5. parçada eklenecek`);
  },
});

// ---- Katmanlar ----
const layers = createParkLayers(map, {
  onParkClick: ({ source, id, latlng }) => popups.open({ source, id, latlng }),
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
window.app = { map, layers, popups };
