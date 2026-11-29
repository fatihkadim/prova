import { redirect } from "next/navigation";
import { getRole } from "@/lib/role-server";
import { getViewer } from "@/lib/privacy/viewer-server";
import { activeConsent } from "@/lib/privacy/consent";
import { allScenarios, applyCounterpart, characterName, startMood } from "@/lib/scenarios";
import { serverConfig } from "@/lib/config";
import { TopBar } from "@/components/TopBar";
import { InstructorOnly } from "@/components/InstructorOnly";
import { PhoneBot, type PhoneScenarioOption } from "@/components/PhoneBot";
import type { Scenario } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Telefon botu: bu sekme santrale WebRTC dahilisi olarak kaydolur, gelen çağrıyı açar ve seçili senaryoyu telefonda oynatır.
 * Yalnızca eğitmen açabilir (SIP şifresi bu sekmeye gelir). Sekme açık kaldıkça dahili aranabilir.
 */
export default async function TelefonBotuPage() {
  const { role } = await getRole();
  if (role !== "egitmen") return <InstructorOnly />;
  const viewer = await getViewer();
  // Bot, karakter/ses/karne uçlarını bu cihaz adına çağırır: cihazın rızası gerekir.
  if (!activeConsent(viewer.owner)) redirect(`/onay?next=${encodeURIComponent("/telefon-botu")}`);

  // Yalnızca telefon görüşmesi olarak yazılmış senaryolar (yüz yüze geçenler telefonda anlamsız: hastane koridoru, galeri…);
  // kullanıcıya özel olanlar yok. Karşı kişi seçenekleri ayrı satır olur.
  const options: PhoneScenarioOption[] = allScenarios()
    .filter((s) => s.channel === "telefon" && !s.needsCv && !s.custom?.owner)
    .flatMap((base): Scenario[] => (base.counterparts?.length ? base.counterparts.map((o) => applyCounterpart(base, o)) : [base]))
    .map((s) => ({ scenario: s, characterName: characterName(s), startMood: startMood(s) }));

  const provider = serverConfig.liveSttProvider();
  const configured = !!serverConfig.santralSipUsername() && !!serverConfig.santralSipPassword();

  return (
    <>
      <TopBar />
      <PhoneBot
        options={options}
        configured={configured}
        extension={serverConfig.santralExtension() || serverConfig.santralSipUsername().split("-")[0] || ""}
        live={{ provider, wsProxyPort: serverConfig.wsProxyPort(), freyaTurnSettleMs: serverConfig.freyaTurnSettleMs() }}
      />
    </>
  );
}
