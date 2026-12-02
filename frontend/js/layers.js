/**
 * Katman modülü: İSPARK ve kullanıcı otoparkı katmanlarını yönetir.
 *   - Kümeleme açık/kapalı
 *   - Temaya göre semboloji
 *   - Filtre (mesafe filtresi için: yalnızca belirli ID'leri göster)
 * Form hakkında hiçbir şey bilmez; tıklama olayını dışarıya (main.js) bildirir.
 */
import { getIsparkParks, getUserParks } from "./api.js";
import { createClusterIcon, getMarkerIcon } from "./theme.js";

const SOURCES = ["ispark", "user"];
const LOADERS = { ispark: getIsparkParks, user: getUserParks };

/**
 * @param {L.Map} map
 * @param {{onParkClick?: Function}} handlers
 */
export function createParkLayers(map, { onParkClick } = {}) {
  const state = {
    theme: "layer",
    clustering: true,
    filter: null,                     // null veya { ispark: Set<id>, user: Set<id> }
  };
  const data = { ispark: null, user: null };   // Son yüklenen FeatureCollection'lar
  const visible = { ispark: 0, user: 0 };
  const groups = {};

  for (const source of SOURCES) {
    const clustered = L.markerClusterGroup({
      maxClusterRadius: 50,
      disableClusteringAtZoom: 17,    // Sokak ölçeğinde her nokta tek tek
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      chunkedLoading: true,
      iconCreateFunction: (cluster) => createClusterIcon(cluster, source, state.theme),
    });
    const plain = L.featureGroup();
    // Katman paneli bu kapsayıcıyı açıp kapatır; içinde kümeli veya düz grup durur
    const container = L.layerGroup([clustered]).addTo(map);
    groups[source] = { clustered, plain, container };
  }

  // ---- Çizim ----
  function render(source) {
    const { clustered, plain } = groups[source];
    clustered.clearLayers();
    plain.clearLayers();

    const collection = data[source];
    if (!collection) {
      visible[source] = 0;
      return;
    }

    const markers = L.geoJSON(collection, {
      filter: (feature) => !state.filter || state.filter[source]?.has(feature.properties.id),
      pointToLayer: (feature, latlng) =>
        L.marker(latlng, {
          icon: getMarkerIcon(source, feature.properties, state.theme),
          title: feature.properties.name,
          riseOnHover: true,
        }),
      onEachFeature: (feature, layer) => bindFeature(feature, layer, source, onParkClick),
    }).getLayers();

    visible[source] = markers.length;
    if (state.clustering) clustered.addLayers(markers);
    else markers.forEach((m) => plain.addLayer(m));
  }

  function renderAll() {
    SOURCES.forEach(render);
  }

  // ---- Veri yükleme ----
  async function load(source) {
    data[source] = await LOADERS[source]();
    render(source);
    return data[source].features.length;
  }

  // ---- Dışarıya açılan ayarlar ----
  function setClustering(enabled) {
    state.clustering = enabled;
    for (const source of SOURCES) {
      const { clustered, plain, container } = groups[source];
      container.clearLayers();
      container.addLayer(enabled ? clustered : plain);
    }
    renderAll();
  }

  function setTheme(theme) {
    state.theme = theme;
    renderAll();
  }

  /** @param {null | {ispark: Iterable<number>, user: Iterable<number>}} filter */
  function setFilter(filter) {
    state.filter = filter
      ? { ispark: new Set(filter.ispark ?? []), user: new Set(filter.user ?? []) }
      : null;
    renderAll();
  }

  /** Panelde gösterilecek sayı: filtre yoksa "233", varsa "7 / 233". */
  function countLabel(source) {
    const total = data[source]?.features.length;
    if (total === undefined) return "…";
    return state.filter ? `${visible[source]} / ${total}` : String(total);
  }

  return {
    isparkLayer: groups.ispark.container,
    userLayer: groups.user.container,
    loadIspark: () => load("ispark"),
    loadUser: () => load("user"),
    setClustering,
    setTheme,
    setFilter,
    countLabel,
  };
}

/** Her noktaya üzerine gelince ad gösteren tooltip ve tıklama olayı bağlar. */
function bindFeature(feature, layer, source, onParkClick) {
  layer.bindTooltip(feature.properties.name, { direction: "top" });

  layer.on("click", (e) => {
    L.DomEvent.stopPropagation(e);
    onParkClick?.({ source, id: feature.properties.id, latlng: e.latlng, layer });
  });
}
