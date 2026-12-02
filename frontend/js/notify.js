/**
 * Bildirim modülü: ekranın üst ortasında kısa süreli mesajlar gösterir.
 */
const container = document.createElement("div");
container.className = "toast-container";
container.setAttribute("aria-live", "polite");   // Ekran okuyucular mesajı seslendirsin
document.body.appendChild(container);

/**
 * @param {string} message
 * @param {"info"|"success"|"error"} type
 * @param {number} duration - Milisaniye
 */
export function notify(message, type = "info", duration = 3500) {
  const toast = document.createElement("div");
  toast.className = `toast toast--${type}`;
  toast.setAttribute("role", type === "error" ? "alert" : "status");
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add("toast--hide");
    setTimeout(() => toast.remove(), 400);
  }, duration);
}
