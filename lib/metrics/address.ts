// Hitap ve resmiyet: kullanıcı karşısındakine "siz" mi "sen" mi diyor, ikisini karıştırıyor mu,
// "Ayşe Hanım / Burak Bey" gibi Türkçe hitabı doğru kullanıyor mu, iş ortamına fazla samimi sözler ("abi", "kanka") var mı.
// Kural tabanlıdır: Türkçede ikinci tekil/çoğul kişi ekleri ve zamirlerden sayılır; dil modeli çağrılmaz.
import type { DialogueLine, Metrics } from "@/lib/types";
import { splitSentences, tokenizeTr } from "./normalize";

type Address = NonNullable<Metrics["address"]>;
type Issue = Address["issues"][number];

// "siz": zamir ve çoğul 2. kişi ekleri (misiniz, -yorsunuz, -acaksınız, -dınız).
const SIZ_PRONOUNS = new Set(["siz", "size", "sizi", "sizin", "sizde", "sizden", "sizinle", "sizce", "sizler"]);
const SIZ_SUFFIX = /(?:m[ıiuü]s[ıiuü]n[ıiuü]z|yorsunuz|(?:acak|ecek)s[ıi]n[ıi]z|[dt][ıiuü]n[ıiuü]z)$/;
// "sen": zamir ve tekil 2. kişi ekleri. "-sin" tek başına sayılmaz ("gelsin" 3. kişi emirdir; "yapmasın" da).
const SEN_PRONOUNS = new Set(["sen", "sana", "seni", "senin", "sende", "senden", "senle", "seninle", "sence", "misin", "mısın", "musun", "müsün"]);
const SEN_SUFFIX = /(?:m[ıiuü]s[ıiuü]n|yorsun|(?:acak|ecek)s[ıi]n)$/;

/** İş görüşmesinde fazla samimi kaçan hitaplar ve önerisi. */
const INFORMAL: Record<string, string> = {
  abi: "Adıyla ve \"Bey\" ile hitap edin.",
  abla: "Adıyla ve \"Hanım\" ile hitap edin.",
  kanka: "İş görüşmesinde kullanılmaz.",
  kanki: "İş görüşmesinde kullanılmaz.",
  canım: "İş görüşmesinde kullanılmaz.",
  kardeşim: "İş görüşmesinde kullanılmaz.",
  dostum: "İş görüşmesinde kullanılmaz.",
  reis: "İş görüşmesinde kullanılmaz.",
  birader: "İş görüşmesinde kullanılmaz.",
  hocam: "Mülakatta adıyla \"Hanım/Bey\" demek daha uygun.",
};

export interface Counterpart {
  /** Adı soyadı: "Ayşe Korkmaz". */
  name: string;
  /** Seçilen kişiye göre (kadın → Hanım, erkek → Bey). Adından tahmin edilmez. */
  honorific?: "Hanım" | "Bey";
}

/** Bir cümledeki siz/sen işaretleri. */
export function addressMarks(sentence: string): { siz: number; sen: number } {
  let siz = 0;
  let sen = 0;
  for (const t of tokenizeTr(sentence)) {
    if (SIZ_PRONOUNS.has(t) || (t.length > 6 && SIZ_SUFFIX.test(t))) siz++;
    else if (SEN_PRONOUNS.has(t) || (t.length > 5 && SEN_SUFFIX.test(t))) sen++;
  }
  return { siz, sen };
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const lower = (s: string | undefined) => (s ?? "").toLocaleLowerCase("tr-TR");
/** Büyük harfle yazılmış ad (ekli de olabilir: "Ayşe'ye"); sonrasındaki ve önceki kelime. Küçük harfli "can" kelimesi ad sayılmaz. */
function nameHits(sentence: string, name: string) {
  const re = new RegExp(`(?<![\\p{L}])${esc(name)}(?:['’]\\p{L}+)?(?![\\p{L}])`, "gu");
  return [...sentence.matchAll(re)].map((m) => {
    const before = sentence.slice(0, m.index).trim().split(/\s+/).pop();
    const after = sentence.slice(m.index + m[0].length).trim().split(/\s+/)[0]?.replace(/[^\p{L}]/gu, "");
    return { before: lower(before?.replace(/[^\p{L}]/gu, "")), after: lower(after) };
  });
}
const isHonorific = (w: string) => /^(hanım|bey)/.test(w);

/** Kullanıcı satırlarından hitap özeti. counterpart verilirse ad kullanımı da denetlenir. */
export function computeAddress(dialogue: DialogueLine[], counterpart?: Counterpart): Address {
  let siz = 0;
  let sen = 0;
  let honorific = 0;
  const issues: Issue[] = [];
  const parts = (counterpart?.name ?? "").split(/\s+/).filter((p) => p && p !== "Mülakatçı");
  const first = parts[0];
  const last = parts.length > 1 ? parts[parts.length - 1] : undefined;
  const proper = first ? `${first} ${counterpart?.honorific ?? "Hanım/Bey"}` : "adıyla Hanım/Bey";

  for (const line of dialogue) {
    if (line.speaker !== "user") continue;
    const at = line.t / 1000;
    for (const sentence of splitSentences(line.text)) {
      const m = addressMarks(sentence);
      siz += m.siz;
      sen += m.sen;
      if (m.sen > 0) issues.push({ kind: "sen", term: "sen", at, sentence, tip: "Karşınızdakine \"siz\" diye hitap edin." });

      for (const t of tokenizeTr(sentence)) {
        const base = Object.keys(INFORMAL).find((k) => t === k || (t.startsWith(k) && /^(cığım|ciğim|çığım|çiğim)$/.test(t.slice(k.length))));
        if (base) issues.push({ kind: "samimi", term: base, at, sentence, tip: INFORMAL[base]! });
      }

      if (first) {
        for (const h of nameHits(sentence, first)) {
          if (isHonorific(h.after)) honorific++;
          else if (h.before === "bay" || h.before === "bayan") {
            issues.push({ kind: "bay-bayan", term: h.before, at, sentence, tip: `"Bay/Bayan" konuşmada resmî ve soğuk durur; "${proper}" deyin.` });
          } else if (!(last && h.after === lower(last))) {
            issues.push({ kind: "yalin-ad", term: first, at, sentence, tip: `İş görüşmesinde ad tek başına samimi kaçar; "${proper}" deyin.` });
          }
        }
      }
      if (last) {
        for (const h of nameHits(sentence, last)) {
          if (isHonorific(h.after) && h.before !== lower(first)) {
            issues.push({ kind: "soyad", term: last, at, sentence, tip: `Türkçede "Hanım/Bey" soyadla değil adla kullanılır: "${proper}".` });
          } else if (h.before === "bay" || h.before === "bayan") {
            issues.push({ kind: "bay-bayan", term: h.before, at, sentence, tip: `"Bay/Bayan" konuşmada resmî ve soğuk durur; "${proper}" deyin.` });
          }
        }
      }
    }
  }
  return { siz, sen, honorific, issues: dedupe(issues) };
}

/** Aynı cümle ve aynı türde tek uyarı. */
function dedupe(items: Issue[]): Issue[] {
  const seen = new Set<string>();
  return items.filter((i) => {
    const k = `${i.kind}|${i.sentence}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Hitap özeti: yalnız "siz" → tutarlı; "sen" de var → karışık; yalnız "sen" → sen; hiç işaret yok → belirsiz. */
export function addressVerdict(a: Address): "tutarli-siz" | "karisik" | "sen" | "belirsiz" {
  if (a.siz === 0 && a.sen === 0) return "belirsiz";
  if (a.sen === 0) return "tutarli-siz";
  return a.siz > 0 ? "karisik" : "sen";
}
