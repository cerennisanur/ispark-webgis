/**
 * Form modülü: otopark ekleme/düzenleme modal formu.
 * Harita veya API hakkında hiçbir şey bilmez; olayları geri çağırmalarla (callback) bildirir.
 */
import { validateAll, validateField } from "./validation.js";

const FIELDS = ["name", "park_type", "capacity", "description", "lat", "lng"];

/**
 * @param {Object} handlers
 * @param {Function} handlers.onSubmit         - ({mode, id, data}) => Promise
 * @param {Function} handlers.onPickLocation   - "Haritadan konum seç" düğmesine basıldı
 * @param {Function} handlers.onLocationChange - ({lat, lng}) geçerli bir konum girildi
 * @param {Function} handlers.onClose          - Form kapandı
 */
export function createParkForm({ onSubmit, onPickLocation, onLocationChange, onClose } = {}) {
  const dialog = document.getElementById("park-dialog");
  const form = document.getElementById("park-form");
  const title = document.getElementById("park-dialog-title");
  const submitBtn = form.querySelector('[data-role="submit"]');
  const summary = form.querySelector(".form-error-summary");
  const counter = form.querySelector('[data-counter="description"]');

  let mode = "create";
  let editId = null;
  let submitting = false;
  let hiddenForPick = false;   // Konum seçmek için geçici olarak gizlendi mi?

  // ---- Olaylar ----
  form.addEventListener("submit", handleSubmit);

  form.querySelectorAll('[data-action="close"]').forEach((btn) =>
    btn.addEventListener("click", () => !submitting && close())
  );

  form.querySelector('[data-action="pick"]').addEventListener("click", () => {
    hiddenForPick = true;
    dialog.close();
    onPickLocation?.();
  });

  // Arka plana (formun dışına) tıklayınca kapat
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog && !submitting) close();
  });

  // Esc tuşu: kayıt sırasında kapanmasın
  dialog.addEventListener("cancel", (e) => {
    if (submitting) e.preventDefault();
  });

  dialog.addEventListener("close", () => {
    if (!hiddenForPick) onClose?.();
  });

  for (const name of FIELDS) {
    const el = field(name);
    // Alandan çıkınca doğrula
    el.addEventListener("blur", () => showFieldError(name, validateField(name, el.value)));
    // Hatalı alan düzeltildikçe mesaj anında kaybolsun
    el.addEventListener("input", () => {
      if (el.classList.contains("is-invalid")) {
        showFieldError(name, validateField(name, el.value));
      }
      if (name === "description") updateCounter();
      if (name === "lat" || name === "lng") emitLocationIfValid();
    });
  }

  // ---- Yardımcılar ----
  function field(name) {
    return form.elements.namedItem(name);
  }

  function getValues() {
    return Object.fromEntries(FIELDS.map((name) => [name, field(name).value]));
  }

  function toPayload(v) {
    return {
      name: v.name.trim(),
      park_type: v.park_type,
      capacity: Number(v.capacity),
      description: v.description.trim() || null,
      lat: Number(v.lat),
      lng: Number(v.lng),
    };
  }

  function showFieldError(name, message) {
    const el = field(name);
    const errorEl = form.querySelector(`[data-error-for="${name}"]`);
    el.classList.toggle("is-invalid", Boolean(message));
    el.setAttribute("aria-invalid", message ? "true" : "false");
    if (errorEl) errorEl.textContent = message ?? "";
  }

  function showSummary(message) {
    summary.textContent = message;
    summary.hidden = false;
  }

  function clearErrors() {
    FIELDS.forEach((name) => showFieldError(name, null));
    summary.hidden = true;
    summary.textContent = "";
  }

  function updateCounter() {
    counter.textContent = field("description").value.length;
  }

  function emitLocationIfValid() {
    const lat = field("lat").value;
    const lng = field("lng").value;
    if (!validateField("lat", lat) && !validateField("lng", lng)) {
      onLocationChange?.({ lat: Number(lat), lng: Number(lng) });
    }
  }

  function setSubmitting(value) {
    submitting = value;
    submitBtn.disabled = value;
    submitBtn.textContent = value ? "Kaydediliyor…" : "Kaydet";
    form.setAttribute("aria-busy", String(value));
  }

  // ---- Gönderim ----
  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    summary.hidden = true;
    const values = getValues();
    const errors = validateAll(values);
    FIELDS.forEach((name) => showFieldError(name, errors[name] ?? null));

    const firstInvalid = FIELDS.find((name) => errors[name]);
    if (firstInvalid) {
      field(firstInvalid).focus();
      return;   // Hata varsa API'ye istek gönderme
    }

    setSubmitting(true);
    try {
      await onSubmit?.({ mode, id: editId, data: toPayload(values) });
    } finally {
      setSubmitting(false);
    }
  }

  // ---- Dışarıya açılan fonksiyonlar ----
  function show() {
    hiddenForPick = false;
    if (!dialog.open) dialog.showModal();
  }

  function close() {
    hiddenForPick = false;
    if (dialog.open) dialog.close();   // "close" olayı onClose'u çağırır
    else onClose?.();
  }

  function setLocation({ lat, lng }) {
    field("lat").value = lat.toFixed(6);
    field("lng").value = lng.toFixed(6);
    showFieldError("lat", null);
    showFieldError("lng", null);
    onLocationChange?.({ lat, lng });
  }

  function openCreate(latlng) {
    mode = "create";
    editId = null;
    form.reset();
    clearErrors();
    title.textContent = "Yeni Otopark";
    setLocation(latlng);
    updateCounter();
    show();
    field("name").focus();
  }

  function openEdit(park) {
    mode = "edit";
    editId = park.id;
    form.reset();
    clearErrors();
    title.textContent = "Otoparkı Düzenle";
    field("name").value = park.name;
    field("park_type").value = park.park_type;
    field("capacity").value = park.capacity;
    field("description").value = park.description ?? "";
    setLocation({ lat: park.coordinates.wgs84.lat, lng: park.coordinates.wgs84.lng });
    updateCounter();
    show();
    field("name").focus();
  }

  /** API'nin 422 yanıtındaki hataları ilgili alanların altına yazar. */
  function showServerErrors(detail) {
    if (!Array.isArray(detail)) {
      showSummary(typeof detail === "string" ? detail : "Kayıt sırasında bir hata oluştu");
      return;
    }
    const general = [];
    let firstField = null;
    for (const err of detail) {
      const name = err.loc?.[err.loc.length - 1];
      if (FIELDS.includes(name)) {
        showFieldError(name, err.msg);
        firstField ??= name;
      } else {
        general.push(err.msg);
      }
    }
    if (general.length) showSummary(general.join(" "));
    if (firstField) field(firstField).focus();
  }

  return { openCreate, openEdit, setLocation, show, close, showServerErrors };
}
