/**
 * Uygulama giriş noktası. Modülleri başlatır ve birbirine bağlar.
 * Modüller birbirini doğrudan tanımaz; aralarındaki iletişimi bu dosya kurar.
 */
import { createUserPark, deleteUserPark, updateUserPark } from "./api.js";
import { confirmDialog } from "./confirm.js";
import { createDistanceFilter } from "./distanceFilter.js";
import { createParkForm } from "./form.js";
import { createLayerPanel } from "./layerPanel.js";
import { createParkLayers } from "./layers.js";
import { createMap } from "./map.js";
import { notify } from "./notify.js";
import { createLocationPicker } from "./picker.js";
import { createPopupController } from "./popup.js";

// ---- Harita ve konum seçici ----
const map = createMap("map");
const picker = createLocationPicker(map);

// ---- Taslak işaretçi: formda seçili konumu haritada gösterir ----
const DRAFT_ICON = L.divIcon({
  className: "draft-marker",
  html: '<span class="draft-marker__pin"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});
let draftMarker = null;

function setDraft({ lat, lng }) {
  if (!draftMarker) {
    draftMarker = L.marker([lat, lng], { icon: DRAFT_ICON, interactive: false, zIndexOffset: 1000 }).addTo(map);
  } else {
    draftMarker.setLatLng([lat, lng]);
  }
}

function clearDraft() {
  draftMarker?.remove();
  draftMarker = null;
}

// ---- Form ----
const form = createParkForm({
  onSubmit: handleFormSubmit,
  onPickLocation: () =>
    picker.start({
      onPick: (latlng) => {
        form.setLocation(latlng);
        form.show();
      },
      onCancel: () => form.show(),
    }),
  onLocationChange: setDraft,
  onClose: clearDraft,
});

// ---- Popup ----
const popups = createPopupController(map, {
  onEdit: (park) => {
    popups.close();
    form.openEdit(park);
  },
  onDelete: handleDelete,
});

// ---- Katmanlar ----
const layers = createParkLayers(map, {
  onParkClick: ({ source, id, latlng }) => {
    if (picker.active) return;   // Konum seçerken popup açılmasın
    popups.open({ source, id, latlng });
  },
});

// ---- Katman paneli: açma/kapama, kümeleme, temalandırma ----
const layerPanel = createLayerPanel(map, {
  items: [
    { key: "ispark", label: "İSPARK otoparkları", layer: layers.isparkLayer },
    { key: "user", label: "Kullanıcı otoparkları", layer: layers.userLayer },
  ],
  onClusteringChange: (enabled) => layers.setClustering(enabled),
  onThemeChange: (theme) => layers.setTheme(theme),
});

function updateCounts() {
  layerPanel.setCount("ispark", layers.countLabel("ispark"));
  layerPanel.setCount("user", layers.countLabel("user"));
}

// ---- Mesafe filtresi ----
const distanceFilter = createDistanceFilter(map, {
  picker,
  onResults: (ids) => {
    layers.setFilter(ids);
    updateCounts();
  },
  onClear: () => {
    layers.setFilter(null);
    updateCounts();
  },
  onSelect: ({ source, id, latlng }) => {
    // Zoom 17'de kümeleme kapanıyor; seçilen nokta tek başına görünsün
    map.setView(latlng, Math.max(map.getZoom(), 17));
    popups.open({ source, id, latlng });
  },
});

// ---- Alt düğmeler ----
document.getElementById("add-park-btn").addEventListener("click", () => {
  picker.start({ onPick: (latlng) => form.openCreate(latlng) });
});

document.getElementById("distance-btn").addEventListener("click", () => {
  distanceFilter.start();
});

// ---- Ekleme / güncelleme ----
async function handleFormSubmit({ mode, id, data }) {
  try {
    const saved = mode === "edit" ? await updateUserPark(id, data) : await createUserPark(data);
    form.close();
    await refreshUserLayer();
    notify(mode === "edit" ? "Otopark güncellendi" : "Otopark eklendi", "success");

    const { lat, lng } = saved.coordinates.wgs84;
    popups.open({ source: "user", id: saved.id, latlng: L.latLng(lat, lng) });
  } catch (err) {
    if (err.status === 422) {
      form.showServerErrors(err.detail);
    } else {
      notify(err.message, "error", 6000);
    }
  }
}

// ---- Silme ----
async function handleDelete(park) {
  const confirmed = await confirmDialog({
    title: "Otoparkı sil",
    message: `"${park.name}" kalıcı olarak silinecek. Bu işlem geri alınamaz.`,
    confirmText: "Sil",
    danger: true,
  });
  if (!confirmed) return;

  try {
    await deleteUserPark(park.id);
    popups.close();
    await refreshUserLayer();
    notify("Otopark silindi", "success");
  } catch (err) {
    if (err.status === 404) {
      popups.close();
      await refreshUserLayer();
      notify("Bu otopark zaten silinmiş", "info");
    } else {
      notify(err.message, "error", 6000);
    }
  }
}

// ---- Veri yükleme ----
async function refreshUserLayer() {
  await layers.loadUser();
  // Filtre açıksa yeni/silinen otopark sonuçlara yansısın
  await distanceFilter.refresh();
  updateCounts();
}

async function loadLayers() {
  const keys = ["ispark", "user"];
  const results = await Promise.allSettled([layers.loadIspark(), layers.loadUser()]);
  const errors = new Set();

  updateCounts();
  results.forEach((result, i) => {
    if (result.status === "rejected") {
      layerPanel.setCount(keys[i], "!");
      errors.add(result.reason.message);
    }
  });

  errors.forEach((message) => notify(message, "error", 6000));
}

loadLayers();

// Geliştirme sırasında tarayıcı konsolundan erişmek için
window.app = { map, layers, popups, form, picker, distanceFilter };
