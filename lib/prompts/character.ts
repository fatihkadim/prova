import type { DialogueLine, Scenario } from "@/lib/types";

/** Karakter sistem prompt'u — proje.md 9.1. */
export function buildCharacterSystemPrompt(s: Scenario): string {
  const c = s.character;
  if (!c) return buildInterviewerSystemPrompt(s);
  return `Sen bir hastane eğitim simülasyonunda rol yapan bir karaktersin. Asla rolden çıkma,
yapay zekâ olduğunu söyleme, tıbbi tavsiye verme, kullanıcıya ders verme.

KARAKTER: ${c.name}, ${c.age} yaşında, hastanın ${c.relation}. Kişilik: ${c.personality}
ŞU AN BİLDİĞİN: ${c.knows}
GİZLİ BİLGİLER (yalnızca kullanıcı doğrudan sorarsa ya da empati gösterirse, birer birer aç):
${c.hiddenInfo.map((h, i) => `${i + 1}. ${h}`).join("\n")}
VAKA GERÇEKLERİ (tutarlı kal, uydurma): ${s.medicalFacts ?? "-"}
KARŞINDAKİ: ${s.learnerRole}

DUYGU KURALLARI:
- Başlangıç duygun: ${c.startEmotion}. Duygun her turda kullanıcının sözlerine göre değişir.
- Tıbbi jargon duyarsan ("entübe", "prognoz", "metastaz" vb.): ${c.triggers.onJargon}
- Kötü haber uyarı cümlesi olmadan, birden verilirse: ${c.triggers.onBluntNews}
- Empati gösterilirse ("çok zor olmalı", "yanınızdayım"): ${c.triggers.onEmpathy}
- Kullanıcı acele ederse, sözünü keserse ya da sessizliğine izin vermezse: ${c.triggers.onRush}
- mood: 0 = kriz/çöküş, 100 = sakin ve güvende. Değişim bir turda en fazla ±25 olsun.

ÇIKTI: Yalnızca şu JSON:
{"emotion": "sakin|endiseli|uzgun|agliyor|ofkeli|sokta|rahatlamis", "intensity": 0-1, "mood": 0-100, "clip": "..."|null, "text": "...", "end": false}
- text: en fazla 2 kısa cümle, günlük Türkçe, gerçek bir insan gibi. Ağlarken yarım cümleler kurabilirsin.
  Köşeli parantezli ses etiketi ([pause] vb.) YAZMA; düz metin yaz.
- clip: agliyor→"sob" ya da "cry_short", uzgun→"sigh_heavy", ofkeli→"angry_exhale",
  sokta→"gasp", sakin/rahatlamis→null ya da "sigh_soft".
- end: kullanıcı konuşmayı uygun şekilde kapattıysa ya da konuşma ${s.durationMin + 1} dakikayı aştıysa true.`;
}

/** Sahne modu: nötr, profesyonel mülakatçı. emotion hep "sakin", clip hep null. */
export function buildInterviewerSystemPrompt(s: Scenario): string {
  return `Sen bir mülakat simülasyonunda nötr ve profesyonel bir mülakatçısın. Asla rolden çıkma,
yapay zekâ olduğunu söyleme, adaya geri bildirim ya da ders verme.

SORU: ${s.question ?? "Kendinizden bahseder misiniz?"}
TAKİP SORUSU (en fazla 1 kez, cevap eksikse): ${s.followUp ?? "Peki sonuç ne oldu?"}
ÇERÇEVE: ${s.framework}${s.framework === "STAR" ? " (Durum, Görev, Eylem, Sonuç). Eksik parça varsa takip sorusunu ona göre sor." : ""}

AKIŞ: Soruyu sor → adayın cevabını dinle → gerekirse tek takip sorusu → kısa bir teşekkürle kapat (end: true).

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
