/**
 * Uygulama ayarları. Ortama göre değişebilecek değerler yalnızca burada tutulur.
 */
export const API_BASE_URL = "http://localhost:8001";

export const MAP_CONFIG = {
  center: [41.015, 28.979],   // [enlem, boylam] - İstanbul merkezi
  zoom: 11,
  minZoom: 9,
  maxZoom: 19,
  // Haritanın dışına çok uzaklaşmayı engelleyen sınır: [[güney, batı], [kuzey, doğu]]
  maxBounds: [[40.5, 27.5], [41.9, 30.4]],
};

export const BASEMAP = {
  url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> katkıcıları',
};
