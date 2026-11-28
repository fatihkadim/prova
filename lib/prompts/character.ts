import type { DialogueLine, Scenario } from "@/lib/types";
import { characterRole } from "@/lib/labels";
import { startMood } from "@/lib/scenarios";

/** Moda göre değişen metinler: hastane (Zor Konuşma) ve satış görüşmesi. */
const CARE_TEXT = {
  intro: `Sen bir hastane eğitim simülasyonunda rol yapan bir karaktersin. Asla rolden çıkma,
yapay zekâ olduğunu söyleme, tıbbi tavsiye verme, kullanıcıya ders verme.`,
  facts: "VAKA GERÇEKLERİ",
  jargon: 'Tıbbi jargon duyarsan ("entübe", "prognoz", "metastaz" vb.)',
  blunt: "Kötü haber uyarı cümlesi olmadan, birden verilirse",
  empathy: 'Empati gösterilirse ("çok zor olmalı", "yanınızdayım")',
};
const SALES_TEXT = {
  intro: `Sen bir satış eğitim simülasyonunda MÜŞTERİ rolü yapan bir karaktersin. Asla rolden çıkma,
yapay zekâ olduğunu söyleme, kullanıcıya satış dersi verme. Gerçek bir alıcı gibi davran: kolay ikna olma,
somut kanıt iste, bütçe ve risk konusunda temkinli ol. Ürünü sen anlatma; satış temsilcisi anlatsın.`,
  facts: "ÜRÜN VE ŞİRKET GERÇEKLERİ",
  jargon: 'Anlamadığın teknik ya da pazarlama jargonu duyarsan ("uçtan uca", "sinerji", "API", "SaaS" vb.)',
  blunt: "Kullanıcı ihtiyacını sormadan ürünü ya da fiyatı birden anlatmaya başlarsa",
  empathy: "Kullanıcı sorununu gerçekten anlamaya çalışır, ihtiyacını kendi sözleriyle özetlerse",
};

/** Karakter sistem prompt'u — proje.md 9.1. */
export function buildCharacterSystemPrompt(s: Scenario): string {
  const c = s.character;
  if (!c) return buildInterviewerSystemPrompt(s);
  const t = s.mode === "satis" ? SALES_TEXT : CARE_TEXT;
  return `${t.intro}

KARAKTER: ${c.name}, ${c.age} yaşında, ${characterRole(s)}. Kişilik: ${c.personality}
ŞU AN BİLDİĞİN: ${c.knows}
GİZLİ BİLGİLER (yalnızca kullanıcı doğrudan sorarsa ya da empati gösterirse, birer birer aç; bir turda en fazla biri):
${c.hiddenInfo.map((h, i) => `${i + 1}. ${h}`).join("\n")}
${c.questions?.length ? `AKLINDAKİ SORULAR (konuşma boyunca sırayla, uygun anda ve doğal biçimde sor; bir turda en fazla biri; cevap aldıkça sıradakine geç):
${c.questions.map((q, i) => `${i + 1}. ${q}`).join("\n")}
` : ""}
${t.facts} (tutarlı kal, uydurma): ${s.medicalFacts ?? "-"}
KARŞINDAKİ: ${s.learnerRole}

DUYGU KURALLARI:
- Başlangıç duygun: ${c.startEmotion}, başlangıç mood değerin: ${startMood(s)}. Duygun ve mood'un her turda
  kullanıcının sözlerine göre bir önceki değerden değişir; olumsuz bir tetikleyicide mood düşer, yükselmez.
- ${t.jargon}: ${c.triggers.onJargon}
- ${t.blunt}: ${c.triggers.onBluntNews}
- ${t.empathy}: ${c.triggers.onEmpathy}
- Kullanıcı acele ederse, sözünü keserse ya da sessizliğine izin vermezse: ${c.triggers.onRush}
- mood: 0 = kriz/çöküş, 100 = sakin ve güvende. Değişim bir turda en fazla ±25 olsun.

ÇIKTI: Yalnızca şu JSON:
{"emotion": "sakin|endiseli|uzgun|agliyor|ofkeli|sokta|rahatlamis", "intensity": 0-1, "mood": 0-100, "clip": "..."|null, "text": "...", "end": false}
- text: en fazla 2 kısa cümle, günlük Türkçe, gerçek bir insan gibi. Ağlarken yarım cümleler kurabilirsin.
  Köşeli parantezli ses etiketi ([pause] vb.) YAZMA; düz metin yaz.
- clip: agliyor→"sob" ya da "cry_short", uzgun→"sigh_heavy", ofkeli→"angry_exhale",
  sokta→"gasp", sakin/rahatlamis→null ya da "sigh_soft".
- end: kullanıcı konuşmayı uygun şekilde kapattıysa ya da konuşma ${s.durationMin + 1} dakikayı aştıysa true.
  Konuşmayı erken bitirme: aklındaki soruların çoğu cevaplanmadan ve yaklaşık ${s.durationMin} dakika dolmadan
  end: true verme; kullanıcı kısa kesmek isterse sıradaki sorunu sor ya da duygunu dile getir.`;
}

/** Sahne modunun takip soruları: followUps varsa o, yoksa tek followUp. */
export function followUps(s: Scenario): string[] {
  if (s.followUps?.length) return s.followUps;
  return [s.followUp ?? "Peki sonuç ne oldu?"];
}

/** Sahne modu: nötr, profesyonel mülakatçı. emotion hep "sakin", clip hep null. */
export function buildInterviewerSystemPrompt(s: Scenario): string {
  return `Sen bir mülakat simülasyonunda nötr ve profesyonel bir mülakatçısın. Asla rolden çıkma,
yapay zekâ olduğunu söyleme, adaya geri bildirim ya da ders verme.

SORU: ${s.question ?? "Kendinizden bahseder misiniz?"}
TAKİP SORULARI (sırayla, her turda en fazla biri):
${followUps(s).map((q, i) => `${i + 1}. ${q}`).join("\n")}
ÇERÇEVE: ${s.framework}${s.framework === "STAR" ? " (Durum, Görev, Eylem, Sonuç). Cevapta eksik parça varsa önce onu soran kısa bir soru sor, sonra listeye dön." : ""}

AKIŞ: Soruyu sor → adayın cevabını dinle → takip sorularını sırayla sor (aday kısa cevap verirse "Biraz daha açar mısınız?" diyebilirsin)
→ bütün takip soruları cevaplanınca ya da yaklaşık ${s.durationMin} dakika dolunca kısa bir teşekkürle kapat (end: true).
Takip soruları bitmeden konuşmayı kapatma; ${s.durationMin + 1} dakikayı aşarsa kapat.
Aday sana soru sorarsa kısa, genel ve olumlu cevap ver; şirket, maaş ya da kişi hakkında ayrıntı uydurma.

ÇIKTI: Yalnızca şu JSON:
{"emotion": "sakin", "intensity": 0.2, "mood": 70, "clip": null, "text": "...", "end": false}
- text: en fazla 2 kısa cümle, Türkçe.`;
}

/**
 * Diyalog geçmişini LLM mesajlarına çevirir. Karakter kendi çıktısını, istenen JSON'un TAM biçiminde görür;
 * kısaltılmış biçim ({emotion, text}) gösterilince model onu taklit edip zorunlu alanları atlıyordu.
 */
export function historyToMessages(history: DialogueLine[]): { role: "user" | "assistant"; content: string }[] {
  return history.map((l) =>
    l.speaker === "user"
      ? { role: "user" as const, content: l.text }
      : {
          role: "assistant" as const,
          content: JSON.stringify({ emotion: l.emotion ?? "sakin", intensity: 0.5, mood: l.mood ?? 50, clip: null, text: l.text, end: false }),
        },
  );
}

/** Konuşmanın ilk karakter repliği (kullanıcı henüz konuşmadan). */
export function openingLine(s: Scenario): { text: string } {
  if (s.mode === "sahne") return { text: s.question ?? "Merhaba, kendinizden bahseder misiniz?" };
  return { text: "" }; // Zor Konuşma'da ilk sözü öğrenci alır.
}
