// Veri sorumlusu bilgileri: hukuki metinlerde gösterilir. Kurum kendi bilgilerini .env'e yazar (LEGAL_*).
// Doldurulmamış alan metinde köşeli parantezle ve vurgulu görünür; yayına almadan önce hepsi doldurulmalıdır.

function env(name: string): string {
  return (process.env[name] ?? "").trim();
}

export interface ControllerInfo {
  name: string;
  address: string;
  kep: string;
  email: string;
  phone: string;
  mersis: string;
  verbis: string;
  /** Yurt dışı aktarım standart sözleşmesinin imza ve Kurula bildirim tarihleri (KVKK m.9/4-5). */
  sccNotice: string;
  /** Uygulamanın barındırıldığı yer (sunucu sağlayıcı, ülke). */
  hosting: string;
  /** Metinlerin yürürlük tarihi. */
  effectiveDate: string;
  /** Doldurulmamış alan var mı? */
  incomplete: boolean;
}

const FIELDS = {
  name: ["LEGAL_CONTROLLER_NAME", "[Veri sorumlusunun tam unvanı]"],
  address: ["LEGAL_ADDRESS", "[Açık adres]"],
  kep: ["LEGAL_KEP", "[KEP adresi]"],
  email: ["LEGAL_EMAIL", "[Başvuru e-posta adresi]"],
  phone: ["LEGAL_PHONE", "[Telefon]"],
  mersis: ["LEGAL_MERSIS", "[MERSİS / vergi numarası]"],
  verbis: ["LEGAL_VERBIS", "[VERBİS kayıt durumu]"],
  sccNotice: ["LEGAL_SCC_NOTICE", "[Standart sözleşme imza ve Kurula bildirim tarihi]"],
  hosting: ["LEGAL_HOSTING", "[Sunucunun bulunduğu yer ve barındırma sağlayıcısı]"],
  effectiveDate: ["LEGAL_EFFECTIVE_DATE", "28 Kasım 2026"],
} as const;

export function controllerInfo(): ControllerInfo {
  const out = {} as Record<keyof typeof FIELDS, string>;
  let incomplete = false;
  for (const [k, [name, placeholder]] of Object.entries(FIELDS) as [keyof typeof FIELDS, readonly [string, string]][]) {
    const v = env(name);
    out[k] = v || placeholder;
    if (!v && placeholder.startsWith("[")) incomplete = true;
  }
  return { ...out, incomplete };
}

/** Metinde yer tutucu mu (vurgulu gösterilir)? */
export const isPlaceholder = (v: string) => v.startsWith("[") && v.endsWith("]");
