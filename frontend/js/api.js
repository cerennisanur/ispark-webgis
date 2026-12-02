/**
 * API modülü: REST API ile konuşan TEK modül.
 * Diğer modüller fetch kullanmaz; bu dosyadaki fonksiyonları çağırır.
 */
import { API_BASE_URL } from "./config.js";

/** API'den gelen hataları taşıyan hata türü. */
export class ApiError extends Error {
  /**
   * @param {number} status - HTTP durum kodu (sunucuya ulaşılamazsa 0)
   * @param {string|Array} detail - API'nin "detail" alanı (422'de alan hataları listesi)
   */
  constructor(status, detail) {
    super(typeof detail === "string" ? detail : `İstek başarısız (HTTP ${status})`);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

/**
 * Ortak istek fonksiyonu.
 * @param {string} path - Ör. "/api/ispark-parks"
 * @param {{method?: string, body?: object, params?: object}} options
 */
async function request(path, { method = "GET", body, params } = {}) {
  const url = new URL(path, API_BASE_URL);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== null && value !== undefined && value !== "") {
        url.searchParams.set(key, value);
      }
    }
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Sunucuya ulaşılamadı. API çalışıyor mu?");
  }

  if (response.status === 204) return null;   // DELETE başarılı, gövde yok

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, data?.detail ?? response.statusText);
  }
  return data;
}

// ---- İSPARK otoparkları (salt okunur) ----
export const getIsparkParks = (filters = {}) => request("/api/ispark-parks", { params: filters });
export const getIsparkPark = (id) => request(`/api/ispark-parks/${id}`);

// ---- Kullanıcı otoparkları (CRUD) ----
export const getUserParks = () => request("/api/user-parks");
export const getUserPark = (id) => request(`/api/user-parks/${id}`);
export const createUserPark = (data) => request("/api/user-parks", { method: "POST", body: data });
export const updateUserPark = (id, data) => request(`/api/user-parks/${id}`, { method: "PUT", body: data });
export const deleteUserPark = (id) => request(`/api/user-parks/${id}`, { method: "DELETE" });

// ---- Mekânsal arama ve istatistik ----
export const getNearbyParks = (params) => request("/api/parks/nearby", { params });
export const getDistrictStats = () => request("/api/stats/districts");
