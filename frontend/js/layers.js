/**
 * Katman modülü: İSPARK ve kullanıcı otoparkı katmanlarını oluşturur ve doldurur.
 * Form hakkında hiçbir şey bilmez; tıklama olayını dışarıya (main.js) bildirir.
 */
import { getIsparkParks, getUserParks } from "./api.js";

// 1. katman: İSPARK - mavi daire
const ISPARK_STYLE = {
  radius: 7,
  color: "#ffffff",
  weight: 2,
  fillColor: "#1f6feb",
  fillOpacity: 0.9,
};

// 2. katman: kullanıcı - turuncu karo (renk + farklı şekil: renk körü dostu)
const USER_ICON = L.divIcon({
  className: "user-marker",
  html: '<span class="user-marker__shape"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  tooltipAnchor: [0, -10],
});

/**
 * @param {L.Map} map
 * @param {{onParkClick?: Function}} handlers - Bir otoparka tıklanınca çağrılır
 */
export function createParkLayers(map, { onParkClick } = {}) {
  const isparkLayer = L.geoJSON(null, {
    pointToLayer: (feature, latlng) => L.circleMarker(latlng, ISPARK_STYLE),
    onEachFeature: (feature, layer) => bindFeature(feature, layer, "ispark", onParkClick),
  }).addTo(map);

  const userLayer = L.geoJSON(null, {
    pointToLayer: (feature, latlng) =>
      L.marker(latlng, { icon: USER_ICON, title: feature.properties.name, riseOnHover: true }),
    onEachFeature: (feature, layer) => bindFeature(feature, layer, "user", onParkClick),
  }).addTo(map);

  /** API'den İSPARK verisini çeker, katmanı yeniler, kayıt sayısını döndürür. */
  async function loadIspark() {
    const collection = await getIsparkParks();
    isparkLayer.clearLayers();
    isparkLayer.addData(collection);
    return collection.features.length;
  }

  /** API'den kullanıcı otoparklarını çeker, katmanı yeniler, kayıt sayısını döndürür. */
  async function loadUser() {
    const collection = await getUserParks();
    userLayer.clearLayers();
    userLayer.addData(collection);
    return collection.features.length;
  }

  return { isparkLayer, userLayer, loadIspark, loadUser };
}

/** Her noktaya üzerine gelince ad gösteren tooltip ve tıklama olayı bağlar. */
function bindFeature(feature, layer, source, onParkClick) {
  layer.bindTooltip(feature.properties.name, { direction: "top", offset: [0, -6] });

  layer.on("click", (e) => {
    L.DomEvent.stopPropagation(e);   // Tıklama haritaya geçmesin (4. parçada önemli)
    onParkClick?.({ source, id: feature.properties.id, latlng: e.latlng, layer });
  });
}
