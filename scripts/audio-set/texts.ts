// proje.md Ek B — okunacak metinler (yalnızca söylenecek kelimeler; sessizlik notları çıkarıldı).
// Kontrol script'i .txt dosyalarını bunlarla karşılaştırır: büyük sapma = yanlış dosya ya da eksik metin.

const FILLERS_HEAVY =
  "Iıı, şey, babanızın durumu hakkında, yani, biraz konuşmamız gerekiyor. Hani dün akşam, ııı, nefes almakta zorlanmaya başladı. Aslında biz de, şey, beklemiyorduk yani. Eee, şimdi doktorumuz, ııı, sizinle görüşecek.";
const STAR =
  "Bitirme projemizde veri setimiz yetersizdi. Ben ekipte veri toplamaktan sorumluydum. Üç hastaneyle görüştüm ve iki ayda veriyi üç katına çıkardık. Sonunda modelimizin doğruluğu yüzde on iki arttı.";

export const AUDIO_SET = {
  "clean-short": {
    text: "Merhaba, ben servis hemşiresiyim. Babanızın durumu hakkında sizinle konuşmak istiyorum. Uygunsanız şuraya oturalım.",
    durationSec: [5, 20],
  },
  "fillers-heavy": { text: FILLERS_HEAVY, durationSec: [10, 45] },
  "long-pauses": {
    text: "Size söylemem gereken bir şey var. Babanızın durumu bu gece kötüleşti. Şu an yoğun bakımda, bir makine nefes almasına yardım ediyor. Önümüzdeki iki gün çok önemli.",
    durationSec: [12, 45],
  },
  jargon: {
    text: "Hastamızı gece entübe ettik, şu an ventilatöre bağlı. Sepsis tablosu var, prognoz şimdilik belirsiz. Sedasyon altında, hemodinamisi stabil değil.",
    durationSec: [6, 25],
  },
  fast: {
    text: "Babanız iki gün önce zatürreyle yattı, bu gece durumu kötüleşti, yoğun bakıma aldık, makineye bağladık, doktor ameliyatta, çıkınca sizinle görüşecek, sorunuz varsa bana sorabilirsiniz.",
    durationSec: [4, 14],
  },
  monotone: { text: STAR, durationSec: [8, 35] },
  lively: { text: STAR, durationSec: [8, 35] },
  "zk-demo": {
    text: "Merhaba, ben Ayşe, babanızın hemşiresiyim. Şöyle oturalım mı? Babanızın durumu hakkında size ne anlatıldı? Iıı, size üzücü bir haber vermem gerekiyor. Babanız bu gece kendi başına yeterince nefes alamadı, şu an bir makine nefes almasına yardım ediyor. Bunu duymak çok zor, biliyorum. Buradayım. Doktorumuz saat beşte sizinle görüşecek. Aklınıza takılan bir şey var mı?",
    durationSec: [30, 150],
  },
  noisy: { text: FILLERS_HEAVY, durationSec: [10, 45] },
} as const satisfies Record<string, { text: string; durationSec: readonly [number, number] }>;

export type AudioBase = keyof typeof AUDIO_SET;
export const AUDIO_BASES = Object.keys(AUDIO_SET) as AudioBase[];
export const isAudioBase = (s: string): s is AudioBase => s in AUDIO_SET;

/** Ek B madde 5: dolgular hep bu yazımla. */
export const CANONICAL_FILLERS = ["ııı", "şey", "yani", "hani", "eee"] as const;
