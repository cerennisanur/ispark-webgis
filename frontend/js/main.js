/**
 * Uygulama giriş noktası. Modülleri başlatır ve birbirine bağlar.
 */
import { createMap } from "./map.js";

const map = createMap("map");

// Geliştirme sırasında tarayıcı konsolundan haritaya erişmek için
window.appMap = map;

console.info("İSPARK Web GIS başlatıldı");
