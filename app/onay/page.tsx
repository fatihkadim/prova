import { TopBar } from "@/components/TopBar";
import { ConsentForm } from "@/components/ConsentForm";
import { CONSENT_VERSION } from "@/lib/privacy/consent";
import { serverConfig } from "@/lib/config";

export const dynamic = "force-dynamic";

/** Aydınlatma metni + açık rıza (KVKK m.10 aydınlatma, m.5/6/9 açık rıza). İlk provadan önce bir kez gösterilir. */
export default async function OnayPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  // Yalnızca site içi yönlendirme (açık yönlendirme açığı olmasın)
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const days = serverConfig.retentionDays();

  return (
    <>
      <TopBar />
      <main className="mx-auto box-content max-w-3xl px-6 pb-24 pt-12">
        <h1 className="text-shine text-4xl font-semibold tracking-tight">Verileriniz ve onayınız</h1>
        <p className="mt-3 text-muted">İlk provanızdan önce verilerinizin nasıl işlendiğini okuyun. Bu ekran bir kez gösterilir.</p>

        <section className="card mt-8 p-6 text-sm leading-relaxed" data-testid="privacy-notice">
          <h2 className="text-base font-semibold">Aydınlatma metni</h2>
          <dl className="mt-4 grid gap-4">
            <div>
              <dt className="font-semibold">Hangi veriler işlenir?</dt>
              <dd className="text-muted">
                Prova sırasında söyledikleriniz ya da yazdıklarınız (konuşma metni), konuşma hızınız ve duraklamalarınız gibi ölçümler,
                karne ve eğitmen notları. Kamerayı açarsanız yalnızca &quot;kameraya bakma oranı&quot; hesaplanır.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Neler saklanmaz?</dt>
              <dd className="text-muted">
                Ses kaydınız sunucuya yazılmaz; yalnızca prova sırasında tarayıcınızın belleğinde durur. Kamera görüntüsü
                tarayıcınızdan hiç çıkmaz. Konuşmada geçen TC kimlik numarası, telefon, e-posta ve IBAN kaydedilmeden ve yapay zekâya
                gönderilmeden önce maskelenir.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Nerede ve ne kadar saklanır?</dt>
              <dd className="text-muted">
                Karneler bu kurumun kendi sunucusundaki yerel veritabanında, şifreli olarak (AES-256) saklanır ve {days} gün sonra
                kendiliğinden silinir. Karnenizi yalnızca siz (bu cihazdan) ve eğitmeniniz görebilir; kimin ne zaman görüntülediği kayıt altına alınır.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Yurt dışına aktarım</dt>
              <dd className="text-muted">
                Konuşmanın canlı yazıya çevrilmesi ve sanal karakterin cevap vermesi için sesiniz ve konuşma metniniz, prova sırasında
                yurt dışındaki yapay zekâ hizmet sağlayıcısına (OpenAI, ABD) gönderilir. Karakterin sesi ayrı ses hizmetleriyle
                (kadın karakterlerde Freya, erkek karakterlerde ElevenLabs; biri çalışmazsa diğeri ya da OpenAI) üretilir; oralara yalnızca karakterin cümleleri gider,
                sizin sesiniz ya da sözleriniz gitmez.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Haklarınız (KVKK m.11)</dt>
              <dd className="text-muted">
                Verilerinizin işlenip işlenmediğini öğrenme, düzeltilmesini ya da silinmesini isteme haklarınız vardır. &quot;Karnelerim&quot;
                sayfasından istediğiniz karneyi silebilir ya da onayınızı geri çekip bütün kayıtlarınızı tek seferde silebilirsiniz.
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-muted">Metin sürümü: {CONSENT_VERSION}</p>
        </section>

        <ConsentForm next={target} version={CONSENT_VERSION} />
      </main>
    </>
  );
}
