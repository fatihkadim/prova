import Link from "next/link";
import type { Metadata } from "next";
import { TopBar } from "@/components/TopBar";
import { LegalDoc, type LegalSection } from "@/components/LegalDoc";
import { Fill, LegalSectionCard, LegalTable, Note } from "@/components/LegalBits";
import { controllerInfo } from "@/lib/legal/controller";
import { CONSENT_VERSION } from "@/lib/privacy/consent";
import { serverConfig } from "@/lib/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Gizlilik Politikası — Prova" };

const SECTIONS: LegalSection[] = [
  { id: "ozet", title: "Kısaca" },
  { id: "ilkeler", title: "Temel ilkeler" },
  { id: "akis", title: "Bir provada verinin yolculuğu" },
  { id: "minimizasyon", title: "Veri en aza indirme" },
  { id: "ajanlar", title: "Yapay zekâ ajanları için güvenceler" },
  { id: "guvenlik", title: "Güvenlik tedbirleri" },
  { id: "erisim", title: "Kim neyi görebilir" },
  { id: "ihlal", title: "Veri ihlali" },
  { id: "kontrol", title: "Kontrol sizde" },
  { id: "egitmen", title: "Eğitmenlerin sorumlulukları" },
  { id: "cocuklar", title: "18 yaş altı kullanıcılar" },
  { id: "baglantilar", title: "Dış bağlantılar ve sağlayıcılar" },
  { id: "degisiklik", title: "Değişiklikler ve iletişim" },
];

export default function GizlilikPage() {
  const c = controllerInfo();
  const days = serverConfig.retentionDays();
  let n = 0;
  const S = (id: string) => ({ id, n: ++n, title: SECTIONS.find((s) => s.id === id)!.title });

  return (
    <>
      <TopBar />
      <LegalDoc
        kicker="Gizlilik"
        title="Gizlilik Politikası"
        intro={<p>Bu politika, Prova&apos;nın verilerinizi nasıl koruduğunu teknik ayrıntısıyla anlatır. Hangi verilerin hangi hukuki sebeple işlendiği ve haklarınız <Link href="/kvkk" className="underline">KVKK Aydınlatma Metni</Link>&apos;nde; tarayıcınızda saklananlar <Link href="/cerezler" className="underline">Çerez Politikası</Link>&apos;ndadır. Bu üç metin birlikte okunmalıdır.</p>}
        sections={SECTIONS}
        version={CONSENT_VERSION}
        effectiveDate={c.effectiveDate}
        related={[{ href: "/kvkk", label: "KVKK Aydınlatma Metni" }, { href: "/cerezler", label: "Çerez Politikası" }, { href: "/sss", label: "Sıkça sorulan sorular" }]}
      >
        <LegalSectionCard {...S("ozet")}>
          <ul className="list-disc space-y-1 pl-6">
            <li>Sizden ad, e-posta ya da telefon <strong>istemiyoruz</strong>; karneleriniz rastgele bir cihaz kimliğine bağlıdır.</li>
            <li>Ses kaydınız <strong>sunucuda saklanmaz</strong>; kamera görüntünüz <strong>tarayıcınızdan çıkmaz</strong>.</li>
            <li>Karneler <strong>şifreli</strong> saklanır ve <strong>{days} gün</strong> sonra kendiliğinden silinir; dilediğiniz an kendiniz silebilirsiniz.</li>
            <li>Konuşma metnindeki kimlik, telefon, e-posta ve IBAN bilgileri yapay zekâya gitmeden <strong>maskelenir</strong>.</li>
            <li>Reklam, analiz ya da izleme çerezi <strong>kullanmıyoruz</strong>; verilerinizi satmıyoruz.</li>
          </ul>
        </LegalSectionCard>

        <LegalSectionCard {...S("ilkeler")}>
          <p>Verileriniz KVKK m.4&apos;teki genel ilkelere uygun işlenir: hukuka ve dürüstlük kurallarına uygunluk; doğruluk ve gerektiğinde güncellik; belirli, açık ve meşru amaçlar; amaçla bağlantılı, sınırlı ve ölçülü olma; ilgili mevzuatta öngörülen ya da amacın gerektirdiği süre kadar saklama.</p>
          <p>Uygulama &quot;tasarımdan itibaren gizlilik&quot; yaklaşımıyla geliştirilmiştir: bir özelliğin çalışması için gereken en az veri kullanılır, hassas işlemler mümkün olduğunca cihazınızda yapılır ve hizmet sağlayıcılara giden veri en aza indirilir.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("akis")}>
          <ol className="list-decimal space-y-2 pl-6">
            <li><strong>Başlamadan:</strong> aydınlatma metnini okursunuz ve iki ayrı açık rıza verirsiniz. Tarayıcınıza rastgele bir cihaz kimliği çerezi yerleştirilir; sunucuda yalnızca bunun geri döndürülemez özeti tutulur.</li>
            <li><strong>Konuşurken:</strong> sesiniz, yazıya çevrilmek üzere konuşma tanıma hizmetine iletilir. Çıkan yazı ekranda görünür; kimlik, telefon, e-posta ve IBAN bilgileri maskelendikten sonra sanal karaktere ve yardımcı ajanlara gönderilir. Karakterin cümlesi seslendirme hizmetine gider; size ses olarak döner. Ses kaydınız yalnızca sekmenizin belleğinde tutulur.</li>
            <li><strong>Kamera açıksa:</strong> görüntünüz cihazınızda işlenir; yalnızca &quot;kameraya bakma oranı&quot; hesaplanır.</li>
            <li><strong>Bitirince:</strong> ses ölçümleri için kayıt bir kez yazıya çevrilir ve atılır. Değerlendirici karneyi yazar, kanıt denetçisi karneyi konuşma metniyle karşılaştırır. Karne şifrelenip kurumun sunucusuna kaydedilir.</li>
            <li><strong>Sonra:</strong> karnenizi siz ve kurumun yetkilendirdiği eğitmenler görebilir; her erişim kaydedilir. {days} gün sonunda karne ve erişim kayıtları kalıcı olarak silinir.</li>
          </ol>
        </LegalSectionCard>

        <LegalSectionCard {...S("minimizasyon")}>
          <LegalTable head={["Özellik", "Ne yapılıyor", "Ne yapılmıyor"]} rows={[
            ["Kimlik", "Rastgele cihaz kimliği; sunucuda yalnızca özeti", "Ad, e-posta, telefon, T.C. kimlik istenmez"],
            ["Ses", "Yazıya çevirme ve ölçüm için geçici kullanım", "Sunucuya kaydedilmez, ses biyometrisi yapılmaz"],
            ["Kamera", "Cihazda bakış oranı hesabı", "Görüntü gönderilmez, kaydedilmez, yüz tanıma yapılmaz"],
            ["Konuşma metni", "Kişisel bilgiler maskelenir, şifreli saklanır", "Reklam ya da profil çıkarma için kullanılmaz"],
            ["Antrenör", "Yalnızca toplu sayılar yapay zekâya gider", "Konuşma metni ya da alıntı gönderilmez"],
            ["Canlı koç", "Yalnızca açarsanız, yalnızca son 12 satır (maskelenmiş)", "Varsayılan olarak kapalıdır"],
            ["Karakter sesi", "Yalnızca karakterin cümleleri seslendirme hizmetine gider", "Sizin sesiniz ve sözleriniz gitmez"],
            ["Öz değerlendirme", "Yalnızca kendi tarayıcınızda", "Sunucuya gönderilmez"],
          ]} />
        </LegalSectionCard>

        <LegalSectionCard {...S("ajanlar")}>
          <ul className="list-disc space-y-1 pl-6">
            <li><strong>Kanıta dayalı karne:</strong> karnedeki her alıntı konuşma metninde otomatik aranır; bulunamazsa &quot;kanıt doğrulanamadı&quot; olarak işaretlenir ve puana katılmaz. İkinci bir yapay zekâ (kanıt denetçisi) karneyi bağımsız olarak kontrol eder; yaptığı her düzeltme gerekçesiyle karnede gösterilir.</li>
            <li><strong>İnsan denetimi:</strong> eğitmen karneyi düzeltebilir ve onaylar. Eğitmen asistanı yalnızca taslak ve öneri hazırlar; eğitmen onaylamadan hiçbir şey değişmez.</li>
            <li><strong>Talimat enjeksiyonuna karşı:</strong> konuşmanızdan ya da eğitmen tariflerinden gelen metin, yapay zekâ talimatlarından ayrı tutulur; satır sonları ve kontrol karakterleri temizlenir, uzunluklar sınırlanır. Yapay zekâ çıktıları kullanılmadan önce katı veri şemalarıyla doğrulanır.</li>
            <li><strong>Hata toleransı:</strong> bir ajan çalışamazsa (zaman aşımı, hata) uygulama o ajan olmadan devam eder; sizin verileriniz başka bir yere yönlendirilmez.</li>
            <li><strong>Ajanlar kapatılabilir:</strong> kurum her ajanı ayarlardan ayrı ayrı kapatabilir.</li>
            <li><strong>Senaryolar kurgusaldır:</strong> eğitmenlerin ürettiği senaryolar yayından önce eğitmen tarafından incelenir; gerçek kişi, kurum ve marka adı kullanılmaması istenir.</li>
          </ul>
        </LegalSectionCard>

        <LegalSectionCard {...S("guvenlik")}>
          <p><strong>Teknik tedbirler</strong></p>
          <ul className="list-disc space-y-1 pl-6">
            <li>Karne içerikleri (konuşma metni, kelime zamanları, ölçümler, değerlendirme, eğitmen notu) veritabanında AES-256-GCM ile şifrelenir; anahtar veritabanından ayrı tutulur.</li>
            <li>Silinen kayıtlar veritabanı dosyasından da temizlenir (güvenli silme).</li>
            <li>Cihaz kimliği tarayıcıda yalnızca sunucunun okuyabildiği (httpOnly) bir çerezdedir; sunucuda SHA-256 özeti tutulur.</li>
            <li>Başkasına ait bir karne istendiğinde sistem &quot;bulunamadı&quot; yanıtı verir; karnenin var olduğu bile sızmaz.</li>
            <li>Yönlendirmeler yalnızca site içi adreslere yapılır; girişler sunucuda doğrulanır ve boyutları sınırlanır.</li>
            <li>Ücretli yapay zekâ işlemlerinde (senaryo üretme, deneme konuşması, eğitmen asistanı) kötüye kullanım sınırı vardır.</li>
            <li>Canlı yayında bağlantılar HTTPS üzerinden şifrelenir; çerezler &quot;Secure&quot; ve &quot;SameSite&quot; özellikleriyle gönderilir.</li>
          </ul>
          <p><strong>İdari tedbirler</strong></p>
          <ul className="list-disc space-y-1 pl-6">
            <li>Karnelere erişim yetkisi yalnızca kurumun yetkilendirdiği eğitmenlere verilir; her görüntüleme, indirme, onay, silme ve asistan kullanımı kayıt altına alınır.</li>
            <li>Hizmet sağlayıcılarla veri işleme ve yurt dışı aktarım sözleşmeleri yapılır.</li>
            <li>Kişisel veri saklama ve imha politikası uygulanır; saklama süresi dolan kayıtlar otomatik silinir.</li>
            <li>Eğitmenler ve sistem yöneticileri kişisel verilerin korunması konusunda bilgilendirilir.</li>
          </ul>
          <Note>Kurum, uygulamayı canlı kullanıma almadan önce eğitmen girişini güçlü bir kimlik doğrulamayla (parola, tek oturum açma vb.) korumakla yükümlüdür. Deneme sürümündeki rol seçimi bir güvenlik önlemi değildir.</Note>
        </LegalSectionCard>

        <LegalSectionCard {...S("erisim")}>
          <LegalTable head={["Kim", "Neyi görür"]} rows={[
            ["Siz (aynı cihaz ve tarayıcıdan)", "Kendi karneleriniz, transkriptiniz, eğitmen notu ve karnenize kimin eriştiği"],
            ["Kurumun yetkilendirdiği eğitmen", "Bütün karneler (inceleme ve onay için); her erişim kayıt altına alınır"],
            ["Diğer öğrenciler", "Hiçbir şey"],
            ["Hizmet sağlayıcılar", "Yalnızca işlem sırasında kendilerine gönderilen veri (bkz. Aydınlatma Metni bölüm 10)"],
          ]} />
          <p>Cihaz kimliği tarayıcıya bağlı olduğundan, çerezleri silerseniz ya da başka bir cihaz/tarayıcı kullanırsanız eski karnelerinizi o cihazdan göremezsiniz; bu karneler saklama süresi sonunda kendiliğinden silinir. Ortak kullanılan bir bilgisayardaysanız provadan sonra karnelerinizi silmenizi ya da tarayıcı verilerini temizlemenizi öneririz.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("ihlal")}>
          <p>Kişisel verilerinizin kanuni olmayan yollarla başkalarınca elde edildiğinin öğrenilmesi hâlinde kurum, KVKK m.12/5 ve Kişisel Verileri Koruma Kurulunun ilgili kararı uyarınca durumu gecikmeksizin ve en geç 72 saat içinde Kurula, etkilenen kişilere ise en kısa sürede bildirir.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("kontrol")}>
          <ul className="list-disc space-y-1 pl-6">
            <li><Link href="/karneler" className="underline">Karnelerim</Link>: karnelerinizi görüntüleyin, transkripti indirin, tek tek silin.</li>
            <li>Rızanızı geri alın: bu cihazdaki bütün karneleriniz anında kalıcı olarak silinir.</li>
            <li>Canlı koçu açıp kapatın; kamerayı kullanmadan prova yapın; yazılı moda geçin.</li>
            <li>Tarayıcınızdaki çerez ve depolama kayıtlarını ayarlardan silin.</li>
            <li>KVKK m.11 kapsamındaki diğer talepleriniz için <Link href="/kvkk#basvuru" className="underline">başvuru yollarını</Link> kullanın.</li>
          </ul>
        </LegalSectionCard>

        <LegalSectionCard {...S("egitmen")}>
          <ul className="list-disc space-y-1 pl-6">
            <li>Karnelere yalnızca eğitim amacıyla erişin; içerikleri kurum dışına çıkarmayın, ekran görüntüsü almayın.</li>
            <li>İndirdiğiniz transkriptleri işiniz bitince silin; ortak bilgisayarda saklamayın.</li>
            <li>Senaryo tariflerinde gerçek hasta, müşteri ya da çalışan bilgisi kullanmayın; senaryoları yayımlamadan önce inceleyin.</li>
            <li>Eğitmen asistanının taslağını öğrenciye göndermeden önce okuyup düzenleyin; nihai değerlendirme sizin sorumluluğunuzdadır.</li>
          </ul>
        </LegalSectionCard>

        <LegalSectionCard {...S("cocuklar")}>
          <p>Prova 18 yaş ve üzeri kullanıcılar için tasarlanmıştır. 18 yaşından küçükler uygulamayı veli ya da vasilerinin bilgisi ve onayıyla, kurumun gözetiminde kullanmalıdır. Kurum, reşit olmayan öğrencilerle kullanım öncesinde veli onayını kendi süreçleriyle almakla yükümlüdür.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("baglantilar")}>
          <p>Uygulama reklam ya da sosyal medya eklentisi içermez. Kullanılan yapay zekâ, ses ve içerik dağıtım hizmetleri Aydınlatma Metni bölüm 9 ve 10&apos;da listelenmiştir; bu hizmetlerin kendi gizlilik politikaları da geçerlidir.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("degisiklik")}>
          <p>Bu politika gerektiğinde güncellenir; işlemeyi etkileyen değişikliklerde açık rızanız yeniden istenir. Sorularınız için: <Fill value={c.email} /> · <Fill value={c.kep} />.</p>
        </LegalSectionCard>
      </LegalDoc>
    </>
  );
}
