import { notFound } from "next/navigation";
import { characterName, getScenario, startMood } from "@/lib/scenarios";
import { serverConfig } from "@/lib/config";
import { SessionRunner } from "@/components/SessionRunner";

export default async function SessionPage({ params, searchParams }: {
  params: Promise<{ scenarioId: string }>;
  searchParams: Promise<{ giris?: string; mockFail?: string; kamera?: string }>;
}) {
  const { scenarioId } = await params;
  const { giris, mockFail, kamera } = await searchParams;
  const s = getScenario(scenarioId);
  if (!s) notFound();
  const input = giris === "yazi" ? "text" : giris === "ses" ? "voice" : serverConfig.defaultInputMode();
  const provider = serverConfig.liveSttProvider();

  return (
    <SessionRunner
      scenario={s}
      initialInput={input}
      // Kamera her senaryoda sesli modda açılır (vaka sayfası kamera iznini zorunlu ister).
      // Göz teması metriği karnede şimdilik yalnızca Sahne'de raporlanır.
      camera={kamera === "1"}
      startMood={startMood(s)}
      characterName={characterName(s)}
      live={{
        provider,
        wsProxyPort: serverConfig.wsProxyPort(),
        freyaTurnSettleMs: serverConfig.freyaTurnSettleMs(),
        // E2E-4: yalnızca mock sağlayıcıda bağlantı kopması simülasyonu
        mockFailAfterMs: provider === "mock" && mockFail ? Number(mockFail) : undefined,
      }}
    />
  );
}
