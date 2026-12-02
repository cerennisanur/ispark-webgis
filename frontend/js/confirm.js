/**
 * Onay penceresi: tarayıcının confirm() kutusu yerine uygulamanın tasarımıyla uyumlu <dialog>.
 * Kullanım:  const ok = await confirmDialog({ title, message, confirmText, danger: true });
 */
let dialog = null;

function ensureDialog() {
  if (dialog) return dialog;

  dialog = document.createElement("dialog");
  dialog.className = "modal modal--confirm";
  dialog.setAttribute("aria-labelledby", "confirm-title");
  dialog.setAttribute("aria-describedby", "confirm-message");
  dialog.innerHTML = `
    <div class="confirm">
      <h2 id="confirm-title" class="modal__title"></h2>
      <p id="confirm-message" class="confirm__message"></p>
      <div class="confirm__actions">
        <button type="button" class="btn btn--secondary" data-action="cancel"></button>
        <button type="button" class="btn" data-action="confirm"></button>
      </div>
    </div>`;
  document.body.appendChild(dialog);
  return dialog;
}

/**
 * @param {{title: string, message: string, confirmText?: string, cancelText?: string, danger?: boolean}} options
 * @returns {Promise<boolean>} Onaylandıysa true
 */
export function confirmDialog({ title, message, confirmText = "Onayla", cancelText = "Vazgeç", danger = false }) {
  const d = ensureDialog();
  const okBtn = d.querySelector('[data-action="confirm"]');
  const cancelBtn = d.querySelector('[data-action="cancel"]');

  // textContent kullanıyoruz: otopark adı HTML olarak yorumlanmaz (XSS koruması)
  d.querySelector("#confirm-title").textContent = title;
  d.querySelector("#confirm-message").textContent = message;
  okBtn.textContent = confirmText;
  cancelBtn.textContent = cancelText;
  okBtn.className = `btn ${danger ? "btn--danger-solid" : "btn--primary"}`;

  return new Promise((resolve) => {
    const finish = (result) => {
      okBtn.removeEventListener("click", onOk);
      cancelBtn.removeEventListener("click", onCancel);
      d.removeEventListener("close", onClose);
      d.removeEventListener("click", onBackdrop);
      if (d.open) d.close();
      resolve(result);
    };
    const onOk = () => finish(true);
    const onCancel = () => finish(false);
    const onClose = () => finish(false);                  // Esc tuşu
    const onBackdrop = (e) => e.target === d && finish(false);

    okBtn.addEventListener("click", onOk);
    cancelBtn.addEventListener("click", onCancel);
    d.addEventListener("close", onClose);
    d.addEventListener("click", onBackdrop);

    d.showModal();
    cancelBtn.focus();   // Güvenli varsayılan: Enter'a yanlışlıkla basılırsa silinmesin
  });
}
