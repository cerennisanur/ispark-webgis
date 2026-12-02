/**
 * Doğrulama modülü: form alanlarının kuralları.
 * Kurallar backend'deki Pydantic şemasıyla (UserParkInput) birebir aynıdır.
 */
export const PARK_TYPES = ["ACIK", "KAPALI", "YOL_USTU"];

export const LIMITS = {
  name: { min: 3, max: 200 },
  capacity: { min: 1, max: 10000 },
  description: { max: 500 },
  lat: { min: 40.7, max: 41.7 },
  lng: { min: 27.9, max: 30.0 },
};

const rules = {
  name(value) {
    const v = value.trim();
    if (!v) return "Otopark adı zorunludur";
    if (v.length < LIMITS.name.min) return `Otopark adı en az ${LIMITS.name.min} karakter olmalı`;
    if (v.length > LIMITS.name.max) return `Otopark adı en fazla ${LIMITS.name.max} karakter olabilir`;
    return null;
  },

  park_type(value) {
    if (!value) return "Otopark tipi seçin";
    if (!PARK_TYPES.includes(value)) return "Geçersiz otopark tipi";
    return null;
  },

  capacity(value) {
    const v = String(value).trim();
    if (!v) return "Kapasite zorunludur";
    if (!/^\d+$/.test(v)) return "Kapasite pozitif bir tam sayı olmalı";
    const n = Number(v);
    if (n < LIMITS.capacity.min || n > LIMITS.capacity.max) {
      return "Kapasite 1 ile 10.000 arasında olmalı";
    }
    return null;
  },

  description(value) {
    if (value.trim().length > LIMITS.description.max) {
      return `Açıklama en fazla ${LIMITS.description.max} karakter olabilir`;
    }
    return null;
  },

  lat: (value) => coordinate(value, LIMITS.lat, "Enlem"),
  lng: (value) => coordinate(value, LIMITS.lng, "Boylam"),
};

function coordinate(value, { min, max }, label) {
  const v = String(value).trim();
  if (!v) return "Haritadan bir konum seçin";
  const n = Number(v);
  if (!Number.isFinite(n)) return `${label} sayı olmalı`;
  if (n < min || n > max) return `${label} İstanbul aralığı dışında (${min} – ${max})`;
  return null;
}

/** Tek bir alanı doğrular. Hata varsa mesajı, yoksa null döndürür. */
export function validateField(name, value) {
  const rule = rules[name];
  return rule ? rule(value ?? "") : null;
}

/** Tüm alanları doğrular. { alanAdı: mesaj } biçiminde yalnızca hatalı alanları döndürür. */
export function validateAll(values) {
  const errors = {};
  for (const name of Object.keys(rules)) {
    const message = validateField(name, values[name]);
    if (message) errors[name] = message;
  }
  return errors;
}
