import { TopBar } from "@/components/TopBar";
import { ConsentForm } from "@/components/ConsentForm";
import { CONSENT_VERSION } from "@/lib/privacy/consent";
import { serverConfig } from "@/lib/config";
import Link from "next/link";
import { Fill } from "@/components/LegalBits";
import { controllerInfo } from "@/lib/legal/controller";
import { activeProcessors } from "@/lib/privacy/processors";
import { safeNext } from "@/lib/safe-next";

export const dynamic = "force-dynamic";

/** Aydınlatma metni + açık rıza (KVKK m.10 aydınlatma, m.5/6/9 açık rıza). İlk provadan önce bir kez gösterilir. */
export default async function OnayPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  // Yalnızca site içi yönlendirme (açık yönlendirme açığı olmasın)
  const target = safeNext(next);
  const days = serverConfig.retentionDays();
  const c = controllerInfo();
  // Kullanıcının sesi ya da sözleri giden yurt dışı (ya da yeri teyit edilmemiş) sağlayıcılar
  const abroad = activeProcessors().filter((p) => p.receivesUserContent && p.abroad !== false);

  return (
    <>
      <TopBar />
      <main className="mx-auto box-content max-w-3xl px-6 pb-24 pt-12">
        <h1 className="text-shine text-4xl font-semibold tracking-tight">Verileriniz ve onayınız</h1>
        <p className="mt-3 text-muted">İlk provanızdan önce verilerinizin nasıl işlendiğini okuyun. Bu ekran bir kez gösterilir.</p>

        <section className="card mt-8 p-6 text-sm leading-relaxed" data-testid="privacy-notice">
          <h2 className="text-base font-semibold">Aydınlatma metninin özeti</h2>
          <p className="mt-2 text-muted">
            Aşağıdaki özet bilgilendirme amaçlıdır; bağlayıcı metin <Link href="/kvkk" className="underline" data-testid="onay-kvkk-link">KVKK Aydınlatma Metni</Link>&apos;dir.
            Ayrıca <Link href="/gizlilik" className="underline">Gizlilik Politikası</Link> ve <Link href="/cerezler" className="underline">Çerez Politikası</Link>&apos;nı okuyabilirsiniz.
          </p>
          <dl className="mt-4 grid gap-4">
            <div>
              <dt className="font-semibold">Veri sorumlusu</dt>
              <dd className="text-muted">Prova&apos;yı size sunan kurum: <Fill value={c.name} />. <Link href="/kvkk#sorumlu" className="underline">Ayrıntı</Link></dd>
            </div>
            <div>
              <dt className="font-semibold">Hangi veriler, hangi amaçla?</dt>
              <dd className="text-muted">
                Prova sırasında söyledikleriniz ya da yazdıklarınız (konuşma metni), sesinizden çıkarılan ölçümler (konuşma hızı, duraklama,
                dolgu kelimeleri), yapay zekânın hazırladığı karne ve eğitmen notları; iletişim becerilerinizi geliştirmek ve size geri bildirim vermek için.
                Ad, e-posta ya da telefon istenmez; karneler rastgele bir cihaz kimliğine bağlıdır. Kamerayı açarsanız yalnızca &quot;kameraya bakma oranı&quot;
                hesaplanır. <Link href="/kvkk#veriler" className="underline">Ayrıntı</Link>
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Neler saklanmaz?</dt>
              <dd className="text-muted">
                Ses kaydınız sunucuya yazılmaz; yalnızca prova sırasında tarayıcınızın belleğinde durur. Kamera görüntüsü tarayıcınızdan hiç çıkmaz.
                Konuşma metninde geçen T.C. kimlik numarası, telefon, e-posta ve IBAN, kaydedilmeden ve yapay zekâya gönderilmeden önce maskelenir
                (sesiniz yazıya çevrilmek üzere olduğu gibi gönderilir; maskeleme yazıya dökülmüş metne uygulanır).
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Otomatik değerlendirme</dt>
              <dd className="text-muted">
                Karneniz yapay zekâ tarafından hazırlanır; her alıntı konuşma metninde aranır, ikinci bir yapay zekâ karneyi denetler ve eğitmen
                düzeltip onaylar. Yalnızca otomatik analize dayanan bir sonuca itiraz etme hakkınız vardır. <Link href="/kvkk#yapay-zeka" className="underline">Ayrıntı</Link>
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Nerede ve ne kadar saklanır, kim görür?</dt>
              <dd className="text-muted">
                Karneler kurumun sunucusunda şifreli (AES-256-GCM) saklanır ve {days} gün sonra kendiliğinden silinir. Karnenizi siz (bu cihaz ve
                tarayıcıdan) ve kurumun yetkilendirdiği eğitmenler görebilir; her erişim kayıt altına alınır.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Yurt dışına aktarım</dt>
              <dd className="text-muted" data-testid="onay-abroad">
                {abroad.length ? (
                  <>Prova sırasında sesiniz ve maskelenmiş konuşma metniniz yurt dışındaki hizmet sağlayıcılara gönderilir: {abroad.map((p) => p.name).join(", ")}.</>
                ) : (
                  <>Bu kurulum şu an deneme modunda çalıştığı için dışarıya veri gönderilmiyor. Gerçek yapay zekâ hizmetleri açıldığında sesiniz ve maskelenmiş konuşma metniniz yurt dışındaki sağlayıcılara gönderilir; bu yüzden onay yine de istenir.</>
                )}{" "}
                Karakter seslendirme hizmetlerine yalnızca karakterin cümleleri gider. Bu ülkelerde Türkiye&apos;deki kadar koruma bulunmayabilir; ayrıntı ve riskler
                için <Link href="/kvkk#yurt-disi" className="underline">Aydınlatma Metni bölüm 10</Link>.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Haklarınız (KVKK m.11)</dt>
              <dd className="text-muted">
                Verilerinizin işlenip işlenmediğini öğrenme, bilgi isteme, düzeltilmesini ya da silinmesini isteme, itiraz etme ve zararın giderilmesini
                isteme haklarınız vardır. &quot;Karnelerim&quot; sayfasından karnelerinizi tek tek silebilir ya da onayınızı geri çekip bütün kayıtlarınızı
                tek seferde silebilirsiniz. <Link href="/kvkk#basvuru" className="underline">Başvuru yolları</Link>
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
