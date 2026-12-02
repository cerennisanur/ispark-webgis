/**
 * Tema modülü: işaretçi ve küme sembollerini temaya göre üretir.
 *
 * Temalar:
 *   layer     - kaynağa göre renk (İSPARK mavi, kullanıcı turuncu)
 *   type      - otopark türüne göre renk + ikon (açık / kapalı / yol üstü)
 *   occupancy - doluluk oranına göre renk skalası
 *
 * Şekil her temada kaynağı gösterir: daire = İSPARK, kare = kullanıcı.
 */

export const THEMES = {
  layer: "Katman",
  type: "Otopark türü",
  occupancy: "Doluluk oranı",
};

const SOURCE_COLORS = {
  ispark: "#1f6feb",
  user: "#e8590c",
};

// Beyaz SVG ikonlar (24x24 görünüm kutusu)
const GLYPHS = {
  // "P" harfi: açık otopark
  open: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M7 3h6.5a5.5 5.5 0 0 1 0 11H10.5v7H7zm3.5 3.2v4.6h3a2.3 2.3 0 0 0 0-4.6z"/></svg>',
  // Garaj: kapalı otopark
  closed: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 2.5 2 9.5V12h2v9h16v-9h2V9.5zM7 13h10v2H7zm0 4h10v2H7z"/></svg>',
  // Yol: yol üstü otopark
  street: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8.5 3h2.2L9.6 21H4.8zm4.8 0h2.2l3.7 18h-4.8zM11.3 4h1.4v3.2h-1.4zm0 6.4h1.4v3.2h-1.4zm0 6.4h1.4V20h-1.4z"/></svg>',
  // Soru işareti: tür bilinmiyor
  unknown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11 17h2v2h-2zm1-13a4.5 4.5 0 0 0-4.5 4.5h2a2.5 2.5 0 1 1 3.4 2.3c-1.1.5-1.9 1.4-1.9 2.6V15h2v-.6c0-.4.3-.8.7-1A4.5 4.5 0 0 0 12 4z"/></svg>',
};

export const TYPE_STYLES = {
  open:    { label: "Açık otopark",     color: "#0e8a83", glyph: GLYPHS.open },
  closed:  { label: "Kapalı otopark",   color: "#6639ba", glyph: GLYPHS.closed },
  street:  { label: "Yol üstü otopark", color: "#9a6700", glyph: GLYPHS.street },
  unknown: { label: "Bilinmiyor",       color: "#6e7781", glyph: GLYPHS.unknown },
};

export const OCCUPANCY_STYLES = {
  low:  { label: "%50 altı",      color: "#2da44e" },
  mid:  { label: "%50 – 85",      color: "#d4a72c" },
  high: { label: "%85 ve üzeri",  color: "#cf222e" },
  none: { label: "Veri yok",      color: "#8c959f" },
};

/**
 * İSPARK ("AÇIK OTOPARK", "KAPALI OTOPARK", "YOL ÜSTÜ") ve kullanıcı
 * ("ACIK", "KAPALI", "YOL_USTU") tür değerlerini ortak koda çevirir.
 */
export function normalizeParkType(raw) {
  const s = String(raw ?? "").toLocaleUpperCase("tr-TR");
  if (s.startsWith("AÇIK") || s.startsWith("ACIK")) return "open";
  if (s.startsWith("KAPALI")) return "closed";
  if (s.startsWith("YOL")) return "street";
  return "unknown";
}

export function occupancyClass(pct) {
  if (pct === null || pct === undefined) return "none";
  if (pct < 50) return "low";
  if (pct < 85) return "mid";
  return "high";
}

/** Bir noktanın temaya göre görünümü: renk, ikon ve önbellek anahtarı. */
function appearance(source, props, theme) {
  if (theme === "type") {
    const t = normalizeParkType(props.park_type);
    return { key: `type-${t}`, fill: TYPE_STYLES[t].color, glyph: TYPE_STYLES[t].glyph };
  }
  if (theme === "occupancy") {
    const c = occupancyClass(props.occupancy_pct);
    return { key: `occ-${c}`, fill: OCCUPANCY_STYLES[c].color, glyph: "" };
  }
  return { key: "layer", fill: SOURCE_COLORS[source], glyph: "" };
}

function markerHtml(source, fill, glyph) {
  return `<span class="pm pm--${source}${glyph ? " pm--glyph" : ""}" style="--pm-fill:${fill}">${glyph}</span>`;
}

// Aynı görünümdeki işaretçiler aynı ikon nesnesini paylaşsın
const iconCache = new Map();

/** Bir otopark için temaya uygun Leaflet ikonu döndürür. */
export function getMarkerIcon(source, props, theme) {
  const { key, fill, glyph } = appearance(source, props, theme);
  const cacheKey = `${source}|${key}`;
  if (!iconCache.has(cacheKey)) {
    const size = glyph ? 26 : 18;
    iconCache.set(cacheKey, L.divIcon({
      className: "park-marker",
      html: markerHtml(source, fill, glyph),
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
      tooltipAnchor: [0, -size / 2],
    }));
  }
  return iconCache.get(cacheKey);
}

/**
 * Küme ikonu. Doluluk temasında kümenin rengi, içindeki otoparkların
 * ortalama doluluğunu gösterir.
 */
export function createClusterIcon(cluster, source, theme) {
  const count = cluster.getChildCount();
  const size = count < 10 ? 34 : count < 50 ? 40 : 48;
  let fill = SOURCE_COLORS[source];
  let title = `${count} otopark`;

  if (theme === "occupancy") {
    const values = cluster.getAllChildMarkers()
      .map((m) => m.feature?.properties?.occupancy_pct)
      .filter((v) => v !== null && v !== undefined);
    if (values.length) {
      const avg = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
      fill = OCCUPANCY_STYLES[occupancyClass(avg)].color;
      title += ` · ortalama doluluk %${avg}`;
    } else {
      fill = OCCUPANCY_STYLES.none.color;
    }
  }

  return L.divIcon({
    className: "park-cluster",
    html: `<span class="pc pc--${source}" style="--pc-fill:${fill}" title="${title}">${count}</span>`,
    iconSize: L.point(size, size),
  });
}

/** Lejant satırları. "layer" temasında lejant katman satırlarının kendisidir (null döner). */
export function legendFor(theme) {
  if (theme === "type") {
    return Object.values(TYPE_STYLES)
      .filter((s) => s.label !== "Bilinmiyor")
      .map((s) => ({ label: s.label, html: markerHtml("ispark", s.color, s.glyph) }));
  }
  if (theme === "occupancy") {
    return Object.values(OCCUPANCY_STYLES)
      .map((s) => ({ label: s.label, html: markerHtml("ispark", s.color, "") }));
  }
  return null;
}

/** Katman satırlarındaki kaynak sembolü. */
export function sourceSwatch(source) {
  return markerHtml(source, SOURCE_COLORS[source], "");
}
