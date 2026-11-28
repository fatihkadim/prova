// DEMO_REPLAY verisi: fixture kelimeleri + mock değerlendirici → data/demo/demo.json
// Çalıştır: npx tsx scripts/make-demo-session.ts  (Gerçek bir prova oturumuyla değiştirmeniz önerilir: M6.)
import { mkdirSync, writeFileSync } from "node:fs";
import { computeMetrics } from "../lib/metrics";
import { mockEvaluation } from "../lib/llm/mock";
import { validateEvidence } from "../lib/evidence";
import { getScenario } from "../lib/scenarios";
import type { DialogueLine, Session, TimelineEvent, WhisperWord } from "../lib/types";
import fixture from "../tests/fixtures/whisper-zk-1.json";
import timeline from "../tests/fixtures/timeline-zk-1.json";

const scenario = getScenario("zk-kritik-baba")!;
const dialogue: DialogueLine[] = [
  { speaker: "user", text: "Merhaba, ben Ayşe, babanızın hemşiresiyim. Şöyle oturalım mı?", t: 4000 },
  { speaker: "character", text: "Tamam… Babam nasıl? Dün akşam konuştuk, iyiydi.", t: 4800, emotion: "endiseli" },
  { speaker: "user", text: "Babanızın durumu hakkında size ne anlatıldı?", t: 10500 },
  { speaker: "character", text: "Biraz nefes darlığı dediler. Neden soruyorsunuz?", t: 11000, emotion: "endiseli" },
  { speaker: "user", text: "Iıı, size üzücü bir haber vermem gerekiyor. Babanız bu gece kendi başına yeterince nefes alamadı, şey, şu an bir makine nefes almasına yardım ediyor.", t: 25600 },
  { speaker: "character", text: "Hayır… Olamaz…", t: 26000, emotion: "agliyor" },
  { speaker: "user", text: "Bunu duymak çok zor.", t: 33300 },
];
const characterTurns = [
  { turn: 1, mood: 45, emotion: "endiseli" as const, t: 4800 },
  { turn: 2, mood: 40, emotion: "endiseli" as const, t: 11000 },
  { turn: 3, mood: 18, emotion: "agliyor" as const, t: 26000 },
];
const metrics = computeMetrics({
  mode: "zor-konusma", inputMode: "voice", words: fixture.words as WhisperWord[],
  timeline: timeline as TimelineEvent[], dialogue, characterTurns,
});
const evaluation = validateEvidence(mockEvaluation({ kind: "evaluator", scenario, dialogue }), dialogue);
const session: Session = {
  id: "demo", scenarioId: scenario.id, mode: scenario.mode, inputMode: "voice", createdAt: new Date().toISOString(),
  dialogue, words: fixture.words as WhisperWord[], timeline: timeline as TimelineEvent[], metrics, evaluation,
};
mkdirSync("data/demo", { recursive: true });
writeFileSync("data/demo/demo.json", JSON.stringify(session, null, 2));
console.log("data/demo/demo.json yazıldı");
