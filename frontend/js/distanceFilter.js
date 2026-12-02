/**
 * Mesafe filtresi modülü: haritada seçilen merkezin belirli yarıçapı içindeki
 * otoparkları API'den (PostGIS ST_DWithin) alır ve sonuç panelinde listeler.
 *
 * "Canlı": merkez işaretçisi sürüklendikçe veya yarıçap değiştikçe sonuçlar güncellenir.
 * Katmanları doğrudan bilmez; sonuçları geri çağırmalarla (callback) main.js'e bildirir.
 */
import { getNearbyParks } from "./api.js";
import { notify } from "./notify.js";
import { sourceSwatch } from "./theme.js";

const DEFAULT_RADIUS = 1000;
const MIN_RADIUS = 250;
const MAX_RADIUS = 3000;
const RADIUS_STEP = 50;
const RESULT_LIMIT = 100;
const DEBOUNCE_MS = 250;
const BOUNDS = { lat: [40.7, 41.7], lng: [27.9, 30.0] };   // API'nin kabul ettiği aralık

const SOURCE_LABELS = { ispark: "İSPARK", user: "Kullanıcı" };

const CENTER_ICON = L.divIcon({
  className: "distance-center",
  html: '<span class="distance-center__ring"></span>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const numberFmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });

/** 340 -> "340 m", 1250 -> "1,3 km" */
export function formatDistance(meters) {
  return meters < 1000 ? `${Math.round(meters)} m` : `${numberFmt.format(meters / 1000)} km`;
}

/**
 * @param {L.Map} map
 * @param {Object} options
 * @param {Object} options.picker      - createLocationPicker() nesnesi
 * @param {Function} options.onResults - ({ispark: id[], user: id[]}) yeni sonuçlar geldi
 * @param {Function} options.onClear   - Filtre kapatıldı
 * @param {Function} options.onSelect  - ({source, id, latlng}) listeden bir otopark seçildi
 */
export function createDistanceFilter(map, { picker, onResults, onClear, onSelect }) {
  const ui = buildPanel();
  document.body.appendChild(ui.root);

  let active = false;
  let center = null;
  let radius = DEFAULT_RADIUS;
  let marker = null;
  let circle = null;
  let timer = null;
  let requestSeq = 0;

  // ---- Panel olayları ----
  ui.slider.addEventListener("input", () => {
    radius = Number(ui.slider.value);
    ui.radiusOut.textContent = formatDistance(radius);
    circle?.setRadius(radius);   // Daire anında değişsin
    scheduleSearch();            // İstek kullanıcı durunca gitsin
  });
  ui.pickBtn.addEventListener("click", pickCenter);
  ui.clearBtns.forEach((btn) => btn.addEventListener("click", clear));

  // ---- Merkez ----
  function pickCenter() {
    picker.start({ onPick: (latlng) => setCenter(latlng, true) });
  }

  function setCenter(latlng, fit = false) {
    center = latlng;

    if (!marker) {
      circle = L.circle(latlng, {
        radius,
        interactive: false,
        color: "#1f2328",
        weight: 2,
        dashArray: "6 6",
        fillColor: "#1f6feb",
        fillOpacity: 0.06,
      }).addTo(map);

      marker = L.marker(latlng, {
        icon: CENTER_ICON,
        draggable: true,
        zIndexOffset: 2000,
        title: "Merkez: sürükleyerek değiştirin",
      }).addTo(map);

      marker.on("drag", (e) => {
        center = e.target.getLatLng();
        circle.setLatLng(center);    // Daire işaretçiyle birlikte hareket etsin
        scheduleSearch();
      });
      marker.on("dragend", search);  // Bırakınca beklemeden ara
    } else {
      marker.setLatLng(latlng);
      circle.setLatLng(latlng);
    }

    active = true;
    ui.root.hidden = false;
    document.body.classList.add("has-distance-filter");
    if (fit) fitToCircle();
    search();
  }

  function fitToCircle() {
    const desktop = window.matchMedia("(min-width: 769px)").matches;
    map.fitBounds(circle.getBounds(), desktop
      ? { paddingTopLeft: [340, 90], paddingBottomRight: [40, 90] }   // Sol panel payı
      : { paddingTopLeft: [20, 70], paddingBottomRight: [20, Math.round(window.innerHeight * 0.5) + 20] });
  }

  // ---- Arama ----
  function scheduleSearch() {
    clearTimeout(timer);
    ui.root.classList.add("is-loading");
    timer = setTimeout(search, DEBOUNCE_MS);
  }

  async function search() {
    clearTimeout(timer);
    if (!center) return;
    const seq = ++requestSeq;

    if (!inBounds(center)) {
      ui.root.classList.remove("is-loading");
      renderMessage("Merkez İstanbul sınırları dışında. İşaretçiyi kara üzerine taşıyın.");
      onResults?.({ ispark: [], user: [] });
      return;
    }

    ui.root.classList.add("is-loading");
    try {
      const collection = await getNearbyParks({
        lat: center.lat.toFixed(6),
        lng: center.lng.toFixed(6),
        radius,
        limit: RESULT_LIMIT,
        source: "all",
      });
      if (seq !== requestSeq || !active) return;   // Daha yeni bir istek var veya filtre kapandı

      const ids = { ispark: [], user: [] };
      for (const f of collection.features) ids[f.properties.source].push(f.properties.id);

      renderResults(collection.features);
      onResults?.(ids);
    } catch (err) {
      if (seq !== requestSeq) return;
      notify(err.message, "error", 6000);
    } finally {
      if (seq === requestSeq) ui.root.classList.remove("is-loading");
    }
  }

  // ---- Sonuç paneli ----
  function renderMessage(text) {
    ui.summary.textContent = text;
    ui.list.innerHTML = "";
  }

  function renderResults(features) {
    const label = formatDistance(radius);
    if (!features.length) {
      renderMessage(`${label} içinde otopark bulunamadı. Yarıçapı büyütmeyi deneyin.`);
      return;
    }

    const counts = { ispark: 0, user: 0 };
    features.forEach((f) => counts[f.properties.source]++);
    const limited = features.length >= RESULT_LIMIT ? ` (en yakın ${RESULT_LIMIT})` : "";
    ui.summary.textContent =
      `${label} içinde ${features.length} otopark${limited} · İSPARK ${counts.ispark} · Kullanıcı ${counts.user}`;

    ui.list.innerHTML = "";
    for (const f of features) {
      const p = f.properties;
      const [lng, lat] = f.geometry.coordinates;   // GeoJSON sırası: [boylam, enlem]

      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "distance-item";

      const symbol = document.createElement("span");
      symbol.className = "distance-item__symbol";
      symbol.innerHTML = sourceSwatch(p.source);   // Sabit SVG/HTML, kullanıcı verisi değil

      const body = document.createElement("span");
      body.className = "distance-item__body";
      const name = document.createElement("strong");
      name.textContent = p.name;                   // textContent: XSS koruması
      const meta = document.createElement("small");
      const parts = [SOURCE_LABELS[p.source], p.district ?? "–"];
      if (p.empty_capacity !== null && p.empty_capacity !== undefined) parts.push(`Boş: ${p.empty_capacity}`);
      meta.textContent = parts.join(" · ");
      body.append(name, meta);

      const dist = document.createElement("span");
      dist.className = "distance-item__dist";
      dist.textContent = formatDistance(p.distance_m);

      btn.append(symbol, body, dist);
      btn.addEventListener("click", () =>
        onSelect?.({ source: p.source, id: p.id, latlng: L.latLng(lat, lng) })
      );
      li.appendChild(btn);
      ui.list.appendChild(li);
    }
  }

  // ---- Kapatma ----
  function clear() {
    requestSeq++;   // Yoldaki yanıtlar yok sayılsın
    clearTimeout(timer);
    marker?.remove();
    circle?.remove();
    marker = null;
    circle = null;
    center = null;
    active = false;
    ui.root.hidden = true;
    ui.root.classList.remove("is-loading");
    document.body.classList.remove("has-distance-filter");
    onClear?.();
  }

  return {
    start: pickCenter,
    clear,
    /** Veri değiştiğinde (ekleme/silme) sonuçları yenile. */
    refresh: () => (active ? search() : Promise.resolve()),
    get active() {
      return active;
    },
  };
}

function inBounds({ lat, lng }) {
  return lat >= BOUNDS.lat[0] && lat <= BOUNDS.lat[1] && lng >= BOUNDS.lng[0] && lng <= BOUNDS.lng[1];
}

function buildPanel() {
  const root = document.createElement("aside");
  root.className = "distance-panel";
  root.hidden = true;
  root.setAttribute("aria-label", "Mesafe filtresi sonuçları");
  root.innerHTML = `
    <header class="distance-panel__header">
      <h2 class="distance-panel__title">Mesafe filtresi</h2>
      <button type="button" class="modal__close" data-action="clear" aria-label="Filtreyi kapat">&times;</button>
    </header>

    <div class="distance-panel__controls">
      <label class="distance-panel__label" for="distance-radius">
        Yarıçap <output id="distance-radius-out" for="distance-radius">${formatDistance(DEFAULT_RADIUS)}</output>
      </label>
      <input id="distance-radius" type="range"
             min="${MIN_RADIUS}" max="${MAX_RADIUS}" step="${RADIUS_STEP}" value="${DEFAULT_RADIUS}">
      <div class="distance-panel__scale" aria-hidden="true">
        <span>${formatDistance(MIN_RADIUS)}</span><span>${formatDistance(MAX_RADIUS)}</span>
      </div>
      <p class="distance-panel__hint">Merkezi haritada sürükleyerek değiştirebilirsiniz.</p>
    </div>

    <p class="distance-panel__summary" aria-live="polite"></p>
    <ol class="distance-panel__list"></ol>

    <footer class="distance-panel__footer">
      <button type="button" class="btn btn--secondary" data-action="pick">Merkezi yeniden seç</button>
      <button type="button" class="btn btn--secondary" data-action="clear">Filtreyi temizle</button>
    </footer>`;

  return {
    root,
    slider: root.querySelector("#distance-radius"),
    radiusOut: root.querySelector("#distance-radius-out"),
    summary: root.querySelector(".distance-panel__summary"),
    list: root.querySelector(".distance-panel__list"),
    pickBtn: root.querySelector('[data-action="pick"]'),
    clearBtns: root.querySelectorAll('[data-action="clear"]'),
  };
}
