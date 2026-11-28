// Sayfa geçişi göstergesi (components/NavProgress.tsx) için ortak olay.
// <Link>/<a> tıklamaları kendiliğinden yakalanır; router.push kullanan düğmeler bunu çağırır.

export const NAV_START_EVENT = "prova:nav-start";

export function startNavProgress() {
  window.dispatchEvent(new Event(NAV_START_EVENT));
}
