import { notFound, redirect } from "next/navigation";
import { activeConsent } from "@/lib/privacy/consent";
import { getViewer } from "@/lib/privacy/viewer-server";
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
  // Kayıt ve yurt dışı aktarım için açık rıza yoksa prova başlamadan aydınlatma/onay ekranına gidilir.
  if (!activeConsent((await getViewer()).owner)) {
    const qs = new URLSearchParams(Object.entries({ giris, mockFail, kamera }).filter(([, v]) => v) as [string, string][]).toString();
    redirect(`/onay?next=${encodeURIComponent(`/session/${scenarioId}${qs ? `?${qs}` : ""}`)}`);
  }
  const input = giris === "yazi" ? "text" : giris === "ses" ? "voice" : serverConfig.defaultInputMode();
  const provider = serverConfig.liveSttProvider();

  return (
    <SessionRunner
      scenario={s}
      initialInput={input}
      // Kamera isteğe bağlıdır: vaka sayfasında kamera izni verildiyse ?kamera=1 gelir.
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
