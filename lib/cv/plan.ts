// CV'ye dayalı mülakat: yüklenen CV'den mülakatçının soru planı çıkarılır.
// Hem sunucuda (plan üretimi, karakter prompt'u) hem istemcide (oturum deposu) kullanılan ortak tipler burada.
import { z } from "zod";

const line = (max: number) => z.string().trim().min(1).max(max);

/** Mülakatçının CV'den çıkardığı plan. İstemcide yalnızca bu sekmede tutulur; sunucuda saklanmaz. */
export const CvPlanSchema = z.object({
  /** Adayın kısa profili (ör. "Bilgisayar mühendisliği son sınıf, fintech stajı, test otomasyonu"). */
  headline: line(240),
  /** CV'de öne çıkan, sorulabilecek somut maddeler. */
  highlights: z.array(line(200)).min(1).max(8),
  /** CV'deki somut deneyimlere dayanan mülakat soruları (sırayla). */
  questions: z.array(line(240)).min(3).max(8),
  /** Mülakatçının ilk repliği: kendini tanıtır, CV'ye değinir, ilk soruyu sorar. */
  opening: line(400),
});
export type CvPlan = z.infer<typeof CvPlanSchema>;

/** CV metninin dil modeline giden en fazla uzunluğu (karakter). Uzun CV'ler kesilir. */
export const CV_TEXT_MAX = 12_000;
/** Yüklenebilecek en büyük dosya. */
export const CV_FILE_MAX = 5 * 1024 * 1024;
