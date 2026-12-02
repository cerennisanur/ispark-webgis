/**
 * Harita modülü: Leaflet haritasını ve temel kontrollerini kurar.
 * Bu modül form veya API hakkında hiçbir şey bilmez.
 */
import { BASEMAP, MAP_CONFIG } from "./config.js";

/**
 * Haritayı oluşturur ve döndürür.
 * @param {string} containerId - Haritanın çizileceği HTML elemanının id'si
 * @returns {L.Map}
 */
export function createMap(containerId) {
  const map = L.map(containerId, {
    center: MAP_CONFIG.center,
    zoom: MAP_CONFIG.zoom,
    minZoom: MAP_CONFIG.minZoom,
    maxZoom: MAP_CONFIG.maxZoom,
    maxBounds: MAP_CONFIG.maxBounds,
    maxBoundsViscosity: 0.8,   // Sınıra yaklaşınca yumuşakça durdur
    zoomControl: false,        // Varsayılan konumu yerine sağ alta ekleyeceğiz
  });

  // Altlık harita
  L.tileLayer(BASEMAP.url, {
    attribution: BASEMAP.attribution,
    maxZoom: MAP_CONFIG.maxZoom,
  }).addTo(map);

  // Kontroller: sol üst başlık paneline yer bırakmak için zoom sağ altta
  L.control.zoom({ position: "bottomright", zoomInTitle: "Yakınlaş", zoomOutTitle: "Uzaklaş" }).addTo(map);
  L.control.scale({ position: "bottomleft", metric: true, imperial: false }).addTo(map);
  addCursorCoordinates(map);

  return map;
}

/**
 * Sol altta, imlecin bulunduğu noktanın WGS84 koordinatını gösterir.
 */
function addCursorCoordinates(map) {
  const CursorControl = L.Control.extend({
    options: { position: "bottomleft" },
    onAdd() {
      const div = L.DomUtil.create("div", "cursor-coords");
      div.textContent = "Enlem: –  Boylam: –";
      map.on("mousemove", (e) => {
        div.textContent = `Enlem: ${e.latlng.lat.toFixed(5)}  Boylam: ${e.latlng.lng.toFixed(5)}`;
      });
      return div;
    },
  });
  new CursorControl().addTo(map);
}
