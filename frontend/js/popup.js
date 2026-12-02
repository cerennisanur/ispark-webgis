/**
 * Popup modülü: tıklanan otoparkın detayını API'den alır ve popup içinde gösterir.
 * Koordinatlar hem WGS84 (EPSG:4326) hem UTM 35N (EPSG:32635) olarak listelenir.
 */
import { getIsparkPark, getUserPark } from "./api.js";

const PARK_TYPE_LABELS = {
  ACIK: "Açık otopark",
  KAPALI: "Kapalı otopark",
  YOL_USTU: "Yol üstü otopark",
};

const numberFmt = new Intl.NumberFormat("tr-TR");
const dateFmt = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" });

const POPUP_OPTIONS = {
  minWidth: 260,
  maxWidth: 320,
  className: "park-popup-wrapper",
  autoPanPaddingTopLeft: L.point(20, 90),      // Başlık panelinin altında kalmasın
  autoPanPaddingBottomRight: L.point(20, 20),
};

/**
 * @param {L.Map} map
 * @param {{onEdit?: Function, onDelete?: Function}} handlers - Kullanıcı otoparkı düğmeleri
 */
export function createPopupController(map, { onEdit, onDelete } = {}) {
  let requestSeq = 0;   // Hızlı art arda tıklamalarda eski yanıt yenisinin üzerine yazmasın

  async function open({ source, id, latlng }) {
    const seq = ++requestSeq;
    const popup = L.popup(POPUP_OPTIONS)
      .setLatLng(latlng)
      .setContent(stateHtml("Yükleniyor…"))
      .openOn(map);

    try {
      const park = source === "ispark" ? await getIsparkPark(id) : await getUserPark(id);
      if (seq !== requestSeq || !map.hasLayer(popup)) return;   // Bu arada başka popup açıldı

      const el = document.createElement("div");
      el.innerHTML = source === "ispark" ? isparkHtml(park) : userHtml(park);

      if (source === "user") {
        el.querySelector('[data-action="edit"]').addEventListener("click", () => onEdit?.(park));
        el.querySelector('[data-action="delete"]').addEventListener("click", () => onDelete?.(park));
      }
      popup.setContent(el);
    } catch (err) {
      if (seq !== requestSeq || !map.hasLayer(popup)) return;
      const message = err.status === 404 ? "Kayıt bulunamadı. Silinmiş olabilir." : err.message;
      popup.setContent(stateHtml(message, true));
    }
  }

  return {
    open,
    close: () => map.closePopup(),
  };
}

// ---------------------------------------------------------------------------
// HTML şablonları
// ---------------------------------------------------------------------------
function isparkHtml(p) {
  return `
    <article class="park-popup">
      <header class="park-popup__header">
        <span class="badge badge--ispark">İSPARK</span>
        ${openBadge(p.is_open)}
        <h2 class="park-popup__title">${esc(p.name)}</h2>
        <p class="park-popup__meta">${show(p.park_type)} · ${show(p.district)}</p>
      </header>

      <dl class="park-popup__grid">
        <div><dt>Kapasite</dt><dd>${num(p.capacity, " araç")}</dd></div>
        <div><dt>Boş yer</dt><dd>${num(p.empty_capacity)}</dd></div>
        <div><dt>Çalışma saatleri</dt><dd>${show(p.work_hours)}</dd></div>
        <div><dt>Ücretsiz süre</dt><dd>${num(p.free_time_min, " dk")}</dd></div>
      </dl>

      ${occupancyHtml(p.occupancy_pct)}
      ${coordsHtml(p.coordinates)}

      <footer class="park-popup__footer">Veri güncelleme: ${formatDate(p.synced_at)}</footer>
    </article>`;
}

function userHtml(p) {
  return `
    <article class="park-popup">
      <header class="park-popup__header">
        <span class="badge badge--user">Kullanıcı</span>
        <h2 class="park-popup__title">${esc(p.name)}</h2>
        <p class="park-popup__meta">${PARK_TYPE_LABELS[p.park_type] ?? esc(p.park_type)} · ${show(p.district)}</p>
      </header>

      <dl class="park-popup__grid">
        <div><dt>Kapasite</dt><dd>${num(p.capacity, " araç")}</dd></div>
      </dl>

      ${p.description ? `<p class="park-popup__desc">${esc(p.description)}</p>` : ""}
      ${coordsHtml(p.coordinates)}

      <footer class="park-popup__footer">
        Eklenme: ${formatDate(p.created_at)}<br>
        Güncelleme: ${formatDate(p.updated_at)}
      </footer>

      <div class="park-popup__actions">
        <button type="button" class="btn btn--secondary" data-action="edit">Düzenle</button>
        <button type="button" class="btn btn--danger" data-action="delete">Sil</button>
      </div>
    </article>`;
}

function coordsHtml(c) {
  return `
    <section class="park-popup__coords" aria-label="Koordinatlar">
      <h3>Koordinatlar</h3>
      <table>
        <tbody>
          <tr>
            <th scope="rowgroup" rowspan="2">WGS84<small>EPSG:${c.wgs84.epsg} · derece</small></th>
            <td>Enlem</td><td>${c.wgs84.lat.toFixed(6)}°</td>
          </tr>
          <tr><td>Boylam</td><td>${c.wgs84.lng.toFixed(6)}°</td></tr>
          <tr class="row-sep">
            <th scope="rowgroup" rowspan="2">UTM 35N<small>EPSG:${c.utm35n.epsg} · metre</small></th>
            <td>X (Doğu)</td><td>${c.utm35n.x.toFixed(2)} m</td>
          </tr>
          <tr><td>Y (Kuzey)</td><td>${c.utm35n.y.toFixed(2)} m</td></tr>
        </tbody>
      </table>
    </section>`;
}

function occupancyHtml(pct) {
  if (pct === null || pct === undefined) return "";
  const width = Math.min(Math.max(pct, 0), 100);
  const level = pct >= 85 ? "high" : pct >= 50 ? "mid" : "low";
  return `
    <div class="occupancy">
      <div class="occupancy__label"><span>Doluluk</span><strong>%${pct}</strong></div>
      <div class="occupancy__track" role="progressbar" aria-label="Doluluk oranı"
           aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
        <div class="occupancy__fill occupancy__fill--${level}" style="width:${width}%"></div>
      </div>
    </div>`;
}

function openBadge(isOpen) {
  if (isOpen === null || isOpen === undefined) return "";
  return isOpen
    ? '<span class="badge badge--open">Açık</span>'
    : '<span class="badge badge--closed">Kapalı</span>';
}

function stateHtml(message, isError = false) {
  return `<div class="park-popup park-popup--state${isError ? " is-error" : ""}">${esc(message)}</div>`;
}

// ---------------------------------------------------------------------------
// Yardımcılar
// ---------------------------------------------------------------------------

/** Kullanıcıdan gelen metni HTML olarak yorumlanmayacak şekilde kaçışlar (XSS koruması). */
function esc(value) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/[&<>"']/g, (ch) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
  ));
}

const show = (v) => (v === null || v === undefined || v === "" ? "–" : esc(v));
const num = (v, suffix = "") => (v === null || v === undefined ? "–" : numberFmt.format(v) + suffix);
const formatDate = (s) => (s ? dateFmt.format(new Date(s)) : "–");
