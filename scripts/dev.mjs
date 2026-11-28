// `npm run dev`: gerçek sağlayıcılarla geliştirme sunucusu + açılışta rota ısınması (scripts/dev-warmup.mjs).
// Isınma ücretli API çağırmaz. Kapatmak için: PROVA_WARMUP=0 npm run dev
import { runNextDev } from "./dev-warmup.mjs";

runNextDev();
