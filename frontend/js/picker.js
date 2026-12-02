/**
 * Konum seçici: kullanıcı haritaya tıklayana kadar "seçim moduna" geçer.
 * Form hakkında hiçbir şey bilmez; seçilen noktayı geri çağırma (callback) ile bildirir.
 */
export function createLocationPicker(map) {
  const banner = document.getElementById("pick-banner");
  let onPick = null;
  let onCancel = null;

  banner.querySelector('[data-action="cancel-pick"]').addEventListener("click", cancel);

  function handleMapClick(e) {
    const callback = onPick;
    stop();
    callback?.(e.latlng);
  }

  function handleKeydown(e) {
    if (e.key === "Escape") cancel();
  }

  /**
   * Seçim modunu başlatır.
   * @param {{onPick: Function, onCancel?: Function}} callbacks
   */
  function start({ onPick: pick, onCancel: cancelCallback } = {}) {
    stop();
    onPick = pick;
    onCancel = cancelCallback;
    map.closePopup();
    document.body.classList.add("is-picking");
    banner.hidden = false;
    map.on("click", handleMapClick);
    document.addEventListener("keydown", handleKeydown);
  }

  function stop() {
    document.body.classList.remove("is-picking");
    banner.hidden = true;
    map.off("click", handleMapClick);
    document.removeEventListener("keydown", handleKeydown);
    onPick = null;
    onCancel = null;
  }

  function cancel() {
    const callback = onCancel;
    stop();
    callback?.();
  }

  return {
    start,
    cancel,
    get active() {
      return !banner.hidden;
    },
  };
}
