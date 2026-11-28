// Tanıtım turlarının kimlikleri ve "görüldü" kayıtlarının anahtarları (yerel depolama, bkz. lib/legal/cookies.ts).
export const TOUR_IDS = ["ana", "vaka", "prova", "antrenor", "egitmen", "studyo"] as const;
export type TourId = (typeof TOUR_IDS)[number];
export const TOUR_KEY_PREFIX = "prova-tur:";
export const tourKey = (id: TourId) => `${TOUR_KEY_PREFIX}${id}`;
