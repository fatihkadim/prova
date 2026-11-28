import Link from "next/link";
import type { Metadata } from "next";
import { TopBar } from "@/components/TopBar";
import { LegalDoc, type LegalSection } from "@/components/LegalDoc";
import { Fill, LegalSectionCard, LegalTable, Note } from "@/components/LegalBits";
import { controllerInfo } from "@/lib/legal/controller";
import { STORED_ITEMS, COOKIE_NOTICE_VERSION } from "@/lib/legal/cookies";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Çerez Politikası — Prova" };

const SECTIONS: LegalSection[] = [
  { id: "nedir", title: "Çerez ve yerel depolama nedir" },
  { id: "ozet", title: "Kısaca" },
  { id: "liste", title: "Kullandığımız çerezler ve kayıtlar" },
  { id: "kullanmadiklarimiz", title: "Kullanmadıklarımız" },
  { id: "hukuki", title: "Hukuki dayanak ve rıza" },
  { id: "ucuncu", title: "Üçüncü taraf bağlantılar" },
  { id: "yonetim", title: "Çerezleri nasıl silebilir ya da engelleyebilirsiniz" },
  { id: "degisiklik", title: "Değişiklikler ve iletişim" },
];

export default function CerezlerPage() {
  const c = controllerInfo();
  let n = 0;
  const S = (id: string) => ({ id, n: ++n, title: SECTIONS.find((s) => s.id === id)!.title });

  return (
    <>
      <TopBar />
      <LegalDoc
        kicker="Çerezler"
        title="Çerez Politikası"
        intro={<p>Prova yalnızca çalışması için gereken birkaç çerez ve tarayıcı kaydı kullanır. Reklam, analiz ya da izleme çerezi yoktur. Bu politika Kişisel Verileri Koruma Kurumunun <em>Çerez Uygulamaları Hakkında Rehber</em>&apos;i dikkate alınarak hazırlanmıştır ve <Link href="/kvkk" className="underline">KVKK Aydınlatma Metni</Link>&apos;nin parçasıdır.</p>}
        sections={SECTIONS}
        version={COOKIE_NOTICE_VERSION}
        effectiveDate={c.effectiveDate}
        related={[{ href: "/kvkk", label: "KVKK Aydınlatma Metni" }, { href: "/gizlilik", label: "Gizlilik Politikası" }, { href: "/sss", label: "Sıkça sorulan sorular" }]}
      >
        <LegalSectionCard {...S("nedir")}>
          <p><strong>Çerez</strong>, bir web sitesinin tarayıcınıza bıraktığı ve sonraki isteklerde geri okuyabildiği küçük bir metin dosyasıdır. <strong>Yerel depolama</strong> (localStorage) ve <strong>oturum depolaması</strong> (sessionStorage) benzer amaçla kullanılan tarayıcı kayıtlarıdır; farkı, sunucuya kendiliğinden gönderilmemeleridir. Oturum depolaması sekme kapanınca silinir. Bu politikada &quot;çerez&quot; dediğimizde bu üçünü birlikte kastediyoruz.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("ozet")}>
          <ul className="list-disc space-y-1 pl-6">
            <li>Bütün kayıtlar <strong>birinci taraftır</strong>: yalnızca Prova okur, başka sitelerle paylaşılmaz.</li>
            <li>Kullanılan {STORED_ITEMS.length} kaydın {STORED_ITEMS.filter((i) => i.category === "Zorunlu").length} tanesi hizmetin çalışması için <strong>zorunlu</strong>, kalanı yalnızca sizin seçtiğiniz <strong>tercihleri</strong> hatırlar.</li>
            <li>Sizi siteler arasında izleyen, profil çıkaran ya da reklam gösteren hiçbir çerez yoktur.</li>
          </ul>
        </LegalSectionCard>

        <LegalSectionCard {...S("liste")}>
          <LegalTable
            testId="cookie-table"
            head={["Ad", "Tür / kategori", "Amaç", "İçerik", "Süre"]}
            rows={STORED_ITEMS.map((i) => [
              <code key="n" className="whitespace-nowrap text-xs">{i.name}</code>,
              <span key="k">{i.kind}<br /><span className="text-muted">{i.category}{i.personal ? " · kişisel veri içerir" : ""}</span></span>,
              i.purpose,
              i.content,
              i.duration,
            ])}
          />
          <Note>Adında &quot;&lt;karne&gt;&quot; ya da &quot;&lt;sayfa&gt;&quot; geçen kayıtlar her karne ya da sayfa için ayrı tutulur. Bu listenin tamamı uygulama koduyla otomatik testlerle karşılaştırılır; listede olmayan bir kayıt eklenirse test başarısız olur.</Note>
        </LegalSectionCard>

        <LegalSectionCard {...S("kullanmadiklarimiz")}>
          <ul className="list-disc space-y-1 pl-6">
            <li>Analiz ve istatistik çerezleri (ör. ziyaretçi sayacı, ısı haritası)</li>
            <li>Reklam, yeniden hedefleme ve sosyal medya çerezleri</li>
            <li>Cihaz parmak izi ve benzeri gizli izleme teknikleri</li>
            <li>Üçüncü taraf gömülü içerik (video, harita, yorum eklentisi)</li>
          </ul>
          <p>Bunlardan birini ileride kullanmaya karar verirsek önce bu politikayı güncelleyecek, kullanmadan önce açık rızanızı ayrıca isteyeceğiz; reddetmeniz uygulamayı kullanmanıza engel olmayacaktır.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("hukuki")}>
          <ul className="list-disc space-y-1 pl-6">
            <li><strong>Zorunlu çerezler</strong> (prova-cihaz, prova-rol, prova-ad): talep ettiğiniz hizmetin sunulması için kesinlikle gereklidir. KVKK m.5/2-c (sözleşmenin kurulması veya ifası) ve m.5/2-f (meşru menfaat) kapsamında işlenir; Kurum Rehberine göre bu tür çerezler için açık rıza aranmaz. <code>prova-cihaz</code> çerezi ayrıca açık rızanızı kaydetmek ve karnelerinizi size göstermek için kullanılır; rızanızı geri alırsanız silinir.</li>
            <li><strong>Tercih kayıtları</strong> (tema, öz değerlendirme, tur, bilgilendirme, animasyon): yalnızca sizin bir seçim yaptığınızda oluşur, tarayıcınızdan çıkmaz ve sunucuya gönderilmez. Kurum Rehberinde işlevsel çerezler için öngörülen değerlendirme gereği, kullanıcı tarafından açıkça istenen işlevi yerine getirmeye yöneliktir.</li>
          </ul>
          <p>Kurum Rehberine uygun olarak çerez bildirimimiz uygulamaya girişi engelleyen bir &quot;çerez duvarı&quot; değildir; zorunlu olmayan bir çerez için önceden işaretlenmiş onay kutusu kullanılmaz.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("ucuncu")}>
          <p>Kamera ile bakış ölçümü açıldığında, yüz noktalarını cihazınızda hesaplayan model dosyaları içerik dağıtım ağlarından (jsDelivr, Google Cloud Storage) indirilir. Bu indirme sırasında tarayıcınız bu hizmetlere IP adresinizi ve tarayıcı bilgilerinizi iletir; Prova bu hizmetlerde çerez yerleştirmez. Ayrıntı için <Link href="/kvkk#yurt-disi" className="underline">Aydınlatma Metni bölüm 10</Link>.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("yonetim")}>
          <p>Kayıtları dilediğiniz zaman tarayıcınızdan silebilirsiniz. Zorunlu çerezleri silmeniz ya da engellemeniz hâlinde açık rıza yeniden istenir ve bu cihazdaki eski karnelerinizi göremezsiniz (karneler saklama süresi sonunda kendiliğinden silinir).</p>
          <LegalTable head={["Tarayıcı", "Yol"]} rows={[
            ["Google Chrome", "Ayarlar → Gizlilik ve güvenlik → Üçüncü taraf çerezleri / Site verileri → Tüm site verilerini ve izinleri görün"],
            ["Microsoft Edge", "Ayarlar → Çerezler ve site izinleri → Çerezleri ve site verilerini yönetin ve silin"],
            ["Mozilla Firefox", "Ayarlar → Gizlilik ve Güvenlik → Çerezler ve Site Verileri → Verileri yönet"],
            ["Safari (macOS)", "Ayarlar → Gizlilik → Web Sitesi Verilerini Yönet"],
            ["Safari (iOS)", "Ayarlar → Safari → Geçmişi ve Web Sitesi Verilerini Temizle"],
          ]} />
          <p>Yalnızca Prova&apos;nın kayıtlarını silmek için adres çubuğundaki kilit simgesine tıklayıp site verilerini temizleyebilirsiniz. Karnelerinizi silmek için <Link href="/karneler" className="underline">Karnelerim</Link> sayfasını kullanın.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("degisiklik")}>
          <p>Kullandığımız çerezler değiştiğinde bu politika ve sürüm numarası güncellenir; çerez bilgilendirmesi size yeniden gösterilir. Sorularınız için: <Fill value={c.email} /> · <Fill value={c.kep} />.</p>
        </LegalSectionCard>
      </LegalDoc>
    </>
  );
}
