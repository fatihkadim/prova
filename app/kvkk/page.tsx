import Link from "next/link";
import type { Metadata } from "next";
import { TopBar } from "@/components/TopBar";
import { LegalDoc, type LegalSection } from "@/components/LegalDoc";
import { Fill, LegalSectionCard, LegalTable, Note } from "@/components/LegalBits";
import { controllerInfo } from "@/lib/legal/controller";
import { activeProcessors, CAMERA_CDNS } from "@/lib/privacy/processors";
import { CONSENT_VERSION } from "@/lib/privacy/consent";
import { serverConfig } from "@/lib/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "KVKK Aydınlatma Metni — Prova" };

const SECTIONS: LegalSection[] = [
  { id: "sorumlu", title: "Veri sorumlusu" },
  { id: "kapsam", title: "Bu metin kimi kapsar" },
  { id: "veriler", title: "İşlenen kişisel veriler" },
  { id: "ozel", title: "Özel nitelikli veriler, ses ve kamera" },
  { id: "amaclar", title: "İşleme amaçları" },
  { id: "sebepler", title: "Hukuki sebepler" },
  { id: "yontem", title: "Toplama yöntemi" },
  { id: "yapay-zeka", title: "Yapay zekâ ve otomatik değerlendirme" },
  { id: "aktarim", title: "Kimlere aktarılır" },
  { id: "yurt-disi", title: "Yurt dışına aktarım" },
  { id: "saklama", title: "Saklama ve imha" },
  { id: "guvenlik", title: "Güvenlik" },
  { id: "haklar", title: "Haklarınız (KVKK m.11)" },
  { id: "basvuru", title: "Başvuru yolları" },
  { id: "riza", title: "Rızanın geri alınması" },
  { id: "degisiklik", title: "Değişiklikler" },
];

/** KVKK m.10 ve Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ uyarınca aydınlatma metni. */
export default function KvkkPage() {
  const c = controllerInfo();
  const days = serverConfig.retentionDays();
  const processors = activeProcessors();
  let n = 0;
  const S = (id: string) => ({ id, n: ++n, title: SECTIONS.find((s) => s.id === id)!.title });

  return (
    <>
      <TopBar />
      <LegalDoc
        kicker="6698 sayılı KVKK · m.10"
        title="Kişisel Verilerin Korunması Aydınlatma Metni"
        intro={<p>Prova&apos;yı kullanırken hangi kişisel verilerinizin, hangi amaçla, hangi hukuki sebebe dayanarak işlendiğini, kimlere aktarıldığını, ne kadar saklandığını ve haklarınızı bu metinde bulabilirsiniz. Bu metin bir bilgilendirmedir; açık rıza ayrıca ve ayrı bir ekranda istenir.</p>}
        sections={SECTIONS}
        version={CONSENT_VERSION}
        effectiveDate={c.effectiveDate}
        related={[{ href: "/gizlilik", label: "Gizlilik Politikası" }, { href: "/cerezler", label: "Çerez Politikası" }, { href: "/onay", label: "Açık rıza ekranı" }]}
      >
        {c.incomplete && (
          <Note>Bu sürümde veri sorumlusuna ait bazı bilgiler henüz doldurulmamıştır (sarı ile işaretli alanlar). Kurum, metni yayına almadan önce bu alanları ve hukuki değerlendirmeyi tamamlamalıdır.</Note>
        )}

        <LegalSectionCard {...S("sorumlu")}>
          <p>6698 sayılı Kişisel Verilerin Korunması Kanunu (&quot;KVKK&quot;) uyarınca kişisel verileriniz, veri sorumlusu sıfatıyla aşağıdaki kurum tarafından işlenir:</p>
          <LegalTable head={["Bilgi", "Değer"]} rows={[
            ["Unvan", <Fill key="a" value={c.name} />],
            ["Adres", <Fill key="b" value={c.address} />],
            ["KEP adresi", <Fill key="c" value={c.kep} />],
            ["E-posta", <Fill key="d" value={c.email} />],
            ["Telefon", <Fill key="e" value={c.phone} />],
            ["MERSİS / vergi no", <Fill key="f" value={c.mersis} />],
            ["VERBİS", <Fill key="g" value={c.verbis} />],
          ]} />
          <p>Prova, kurumun eğitim faaliyetleri için kullandığı bir iletişim becerisi prova uygulamasıdır. Uygulamada kullanılan yapay zekâ ve ses hizmetlerinin sağlayıcıları, kurum adına ve kurumun talimatıyla işlem yapan <strong>veri işleyen</strong>lerdir (bkz. bölüm 9 ve 10).</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("kapsam")}>
          <p>Bu metin; uygulamayı <strong>öğrenci</strong> (prova yapan kişi) ya da <strong>eğitmen</strong> (karneleri inceleyen, onaylayan, senaryo hazırlayan kişi) olarak kullanan herkesi kapsar. Uygulama 18 yaşını doldurmuş kullanıcılar için tasarlanmıştır; 18 yaşından küçükseniz uygulamayı velinizin ya da vasinizin bilgisi ve onayıyla kullanın.</p>
          <p>Senaryolardaki hasta, hasta yakını, müşteri ve mülakatçı karakterleri <strong>kurgusaldır</strong>; gerçek kişilere ait değildir. Karakter görselleri yapay zekâyla üretilmiştir.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("veriler")}>
          <p>Yalnızca hizmetin gerektirdiği veriler işlenir. Ad, soyad, T.C. kimlik numarası, telefon ya da e-posta gibi kimlik bilgileri öğrenciden <strong>istenmez</strong>.</p>
          <LegalTable testId="data-table" head={["Veri kategorisi", "Hangi veriler", "Nerede tutulur"]} rows={[
            ["Konuşma içeriği", "Prova sırasında söyledikleriniz ya da yazdıklarınızın yazıya dökülmüş hâli (transkript), karakterin cevapları", `Kurumun sunucusunda, şifreli; ${days} gün`],
            ["Ses kaydı", "Prova sırasında mikrofonunuzdan alınan ses", "Yalnızca tarayıcı sekmenizin belleğinde; sunucuya yazılmaz. Ölçüm için yazıya çevrilirken geçici olarak işlenir (bölüm 4)"],
            ["Performans ve ölçüm verileri", "Konuşma hızı, uzun duraklamalar, dolgu kelimeleri, araya girme, jargon, ses tonunun değişkenliği, karşıdakinin duygu çizgisi, (kamera açıksa) kameraya bakma oranı", `Karneyle birlikte, şifreli; ${days} gün`],
            ["Değerlendirme verileri", "Yapay zekânın hazırladığı karne, kanıt denetimi sonuçları, eğitmen düzeltmeleri, eğitmen notu ve onayı", `Karneyle birlikte, şifreli; ${days} gün`],
            ["Öz değerlendirme", "Karneyi görmeden önce verdiğiniz 1–5 puan", "Yalnızca kendi tarayıcınızda (sunucuya gönderilmez)"],
            ["İşlem güvenliği verileri", "Rastgele cihaz kimliğinin geri döndürülemez özeti (SHA-256), karneye kimin ne zaman eriştiğine dair kayıtlar (görüntüleme, indirme, onay, silme, eğitmen asistanı)", `Erişim kayıtları karneyle birlikte silinir`],
            ["Rıza kayıtları", "Hangi metin sürümüne, ne zaman rıza verildiği ve geri çekildiği (cihaz özetine bağlı)", "Bölüm 11'deki süre boyunca"],
            ["Eğitmen bilgisi", "Eğitmenin giriş ekranında yazdığı ad; onayladığı karnelerde ve erişim kayıtlarında görünür", "Tarayıcı çerezinde ve ilgili karnede"],
            ["Eğitmen senaryoları", "Eğitmenin senaryo üreticiye yazdığı tarif ve üretilen kurgusal senaryo", "Kurumun sunucusunda; eğitmen silene kadar"],
            ["Teknik veriler", "IP adresi, tarayıcı türü, istek zamanı gibi bağlantı bilgileri", <span key="t">Sunucu ve barındırma kayıtlarında (<Fill value={c.hosting} />); hizmet sağlayıcılara doğrudan bağlantılarda o sağlayıcıda</span>],
          ]} />
          <p>Konuşma metninde geçen <strong>T.C. kimlik numarası, telefon numarası, e-posta adresi ve IBAN</strong>, yazıya çevrildikten hemen sonra, yapay zekâya gönderilmeden ve kaydedilmeden önce otomatik olarak maskelenir. Maskeleme yazı üzerinde yapıldığından <strong>sesiniz yazıya çevrilmek üzere maskelenmeden gönderilir</strong>; bu nedenle provada gerçek kişilere ait bilgi söylemeyin.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("ozel")}>
          <p><strong>Özel nitelikli kişisel veri (KVKK m.6).</strong> Uygulama sağlık, din, etnik köken gibi özel nitelikli verilerinizi istemez ve bu amaçla işlemez. Senaryolardaki hastalık bilgileri kurgusal karakterlere aittir. Buna rağmen prova sırasında kendinize ya da gerçek bir üçüncü kişiye ait özel nitelikli bir bilgiyi kendi isteğinizle söylerseniz, bu bilgi konuşma metninin parçası olarak işlenir. Bu durum için de açık rızanız istenir. Gerçek hasta bilgisi paylaşmayın; mesleki gizlilik yükümlülükleriniz ayrıca devam eder.</p>
          <p><strong>Ses.</strong> Sesiniz yalnızca söylediklerinizi yazıya çevirmek ve konuşma hızı gibi ölçümleri hesaplamak için kullanılır. Ses kaydınız sunucuda saklanmaz; sizi tanımak ya da kimliğinizi doğrulamak için (biyometrik amaçla) kullanılmaz. Karne sayfasındaki dinleme özelliği yalnızca aynı sekmede, sekme kapanana kadar çalışır.</p>
          <p><strong>Kamera (isteğe bağlı).</strong> Kamerayı açarsanız görüntünüz tarayıcınızdan <strong>hiç çıkmaz</strong>; kaydedilmez ve hiçbir yere gönderilmez. Tarayıcınız, yüzünüzdeki bazı noktaları cihazınızda hesaplayarak yalnızca &quot;kameraya bakma oranı&quot;nı (ör. %62) üretir; karneye yalnızca bu oran yazılır. Yüz tanıma yapılmaz. Bu hesaplama için gerekli model dosyaları şu adreslerden indirilir; bu sırada bu hizmetler yalnızca IP adresinizi görür:</p>
          <ul className="list-disc pl-6">{CAMERA_CDNS.map((x) => <li key={x.name}>{x.name}: {x.what}</li>)}</ul>
        </LegalSectionCard>

        <LegalSectionCard {...S("amaclar")}>
          <ul className="list-disc space-y-1 pl-6">
            <li>Sesli ya da yazılı iletişim provası hizmetinin sunulması: söylediklerinizin yazıya çevrilmesi, sanal karakterin cevap vermesi ve seslendirilmesi,</li>
            <li>Provanın değerlendirilmesi ve karne hazırlanması; karnedeki kanıtların konuşma metniyle karşılaştırılarak doğrulanması,</li>
            <li>İsteğe bağlı canlı koç ipuçları ve kişisel antrenör planı gibi öğrenmeyi destekleyen özelliklerin sunulması,</li>
            <li>Eğitmenin karneyi incelemesi, düzeltmesi, geri bildirim yazması ve onaylaması; eğitim senaryolarının hazırlanması,</li>
            <li>Karnelerin yalnızca yetkili kişilerce görülmesinin sağlanması, erişimlerin kayıt altına alınması, bilgi güvenliğinin sağlanması,</li>
            <li>İlgili kişi başvurularının yanıtlanması, rıza süreçlerinin yönetilmesi ve ispatı, mevzuattan doğan yükümlülüklerin yerine getirilmesi.</li>
          </ul>
          <p>Verileriniz reklam, pazarlama, profil satışı ya da yukarıdakilerle bağdaşmayan başka bir amaçla işlenmez.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("sebepler")}>
          <LegalTable head={["İşleme", "Hukuki sebep (KVKK)"]} rows={[
            ["Konuşma içeriğinin, ölçümlerin ve karnenin işlenmesi ve saklanması", "Açık rızanız (m.5/1; özel nitelikli veri söz konusu olursa m.6/2)"],
            ["Ses ve konuşma metninin yurt dışındaki hizmet sağlayıcılara aktarılması", "KVKK m.9: yeterlilik kararı yoksa uygun güvence (standart sözleşme); bunun sağlanamadığı arızi durumda olası riskler hakkında bilgilendirilmeniz kaydıyla açık rızanız (m.9/6-a). Bkz. bölüm 10"],
            ["Cihaz kimliği çerezi ve rol çerezleri", "Talep ettiğiniz hizmetin sunulması için zorunlu olması: sözleşmenin kurulması ve ifası (m.5/2-c) ve veri sorumlusunun meşru menfaati (m.5/2-f)"],
            ["Erişim kayıtları ve güvenlik kayıtları", "Veri güvenliğine ilişkin hukuki yükümlülük (m.12, m.5/2-ç) ve meşru menfaat (m.5/2-f)"],
            ["Rıza kayıtlarının saklanması", "Bir hakkın tesisi, kullanılması veya korunması (m.5/2-e) ve hukuki yükümlülük (m.5/2-ç)"],
            ["Eğitmen adının karnede ve erişim kaydında yer alması", "Sözleşmenin ifası / iş ilişkisi (m.5/2-c) ve meşru menfaat (m.5/2-f)"],
            ["Başvuruların yanıtlanması", "Hukuki yükümlülük (m.5/2-ç, m.13)"],
          ]} />
          <p>Açık rıza vermemeniz hâlinde sesli ve yazılı prova ile karne özelliği kullanılamaz; uygulamanın bilgi sayfaları erişilebilir kalır. Açık rıza, hizmetin başka bir bölümüne erişimin ön koşulu olarak dayatılmaz.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("yontem")}>
          <p>Verileriniz, tarayıcınız aracılığıyla elektronik ortamda ve kısmen otomatik yollarla toplanır: mikrofon (sesli provada), klavye (yazılı provada), isteğe bağlı kamera (yalnızca cihazınızda), tarayıcı çerezleri ve yerel depolama, uygulamanın ürettiği ölçüm ve değerlendirmeler ile eğitmenin girdiği bilgiler.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("yapay-zeka")}>
          <p>Prova, birden fazla yapay zekâ bileşeniyle çalışır. Hiçbiri sizin hakkınızda hukuki sonuç doğuran bir karar vermez; karneler eğitim amaçlıdır ve eğitmen tarafından incelenip düzeltilebilir.</p>
          <LegalTable testId="agents-table" head={["Bileşen", "Ne yapar", "Hangi veriyi görür", "Ne zaman"]} rows={[
            ["Sanal karakter", "Senaryodaki kişiyi canlandırır", "Maskelenmiş konuşma metni", "Prova boyunca"],
            ["Yönetmen ajanı", "Konuşmanın akışını yönetir (karakterin ne zaman bilgi açacağı, konuşmanın ne zaman bitebileceği)", "Maskelenmiş konuşma metni", "Karakterli provalarda, her turdan sonra"],
            ["Canlı koç", "Ekranda kısa ipucu gösterir", "Son 12 satırın maskelenmiş hâli", "Yalnızca siz açarsanız"],
            ["Değerlendirici", "Karneyi hazırlar", "Maskelenmiş konuşma metni ve ölçümler", "Prova bitince"],
            ["Kanıt denetçisi", "Karnedeki her adımı konuşma metniyle karşılaştırır; uydurma ya da abartılı değerlendirmeyi düzeltir", "Maskelenmiş konuşma metni ve karne", "Prova bitince"],
            ["Kişisel antrenör", "Geçmiş karnelerinizden çalışma planı önerir", "Yalnızca toplu sayılar (adım başarı oranları, ortalama puan); konuşma metni gitmez", "Antrenör sayfasını açtığınızda"],
            ["Eğitmen asistanı", "Eğitmene not taslağı, dikkat noktaları ve adım önerileri hazırlar; eğitmen onaylamadan hiçbir şey değişmez", "Kayıtlı (maskelenmiş) konuşma metni ve karne", "Eğitmen istediğinde; erişim kaydına yazılır"],
            ["Senaryo üretici", "Eğitmenin tarifinden kurgusal senaryo yazar ve simüle bir öğrenciyle dener", "Eğitmenin tarifi (maskelenmiş); öğrenci verisi kullanılmaz", "Eğitmen istediğinde"],
          ]} />
          <p><strong>Otomatik analize itiraz.</strong> Karne, konuşmanızın yapay zekâ ile otomatik olarak analiz edilmesiyle hazırlanır. KVKK m.11/1-g uyarınca, münhasıran otomatik sistemlerle analiz edilmesi sonucunda aleyhinize bir sonucun ortaya çıkmasına itiraz edebilirsiniz. Bu durumda karneniz eğitmen tarafından insan gözüyle yeniden incelenir. Karnelerdeki kanıt alıntıları otomatik olarak konuşma metninde aranır; bulunamayan alıntılar &quot;kanıt doğrulanamadı&quot; olarak işaretlenir ve puana katılmaz.</p>
          <p>Yapay zekâ çıktıları hatalı olabilir. Karneyi bir sınav notu ya da mesleki yeterlilik belgesi olarak değil, öğrenmeyi destekleyen bir geri bildirim olarak değerlendirin.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("aktarim")}>
          <ul className="list-disc space-y-1 pl-6">
            <li><strong>Kurumun yetkilendirdiği eğitmenler:</strong> karnenizi inceleme, düzeltme ve onaylama amacıyla. Her erişim kayıt altına alınır ve bu kayıtları karnenizde görebilirsiniz.</li>
            <li><strong>Hizmet sağlayıcılar (veri işleyenler):</strong> yalnızca bölüm 10&apos;daki amaçlarla ve gerektiği kadar.</li>
            <li><strong>Yetkili kamu kurum ve kuruluşları ile yargı mercileri:</strong> yalnızca kanunen zorunlu olduğunda ve talep edildiği ölçüde.</li>
          </ul>
          <p>Verileriniz başka öğrencilerle paylaşılmaz; satılmaz ya da kiralanmaz.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("yurt-disi")}>
          <p>Uygulamanın bu kurulumunda kullanılan hizmet sağlayıcılar aşağıdadır. Liste uygulamanın o anki ayarlarından otomatik üretilir.</p>
          <LegalTable testId="processors-table" head={["Sağlayıcı", "Konum", "Amaç", "Giden veri"]} rows={processors.map((p) => [
            <strong key="n">{p.name}</strong>,
            p.abroad === null ? <Fill key="l" value={`[${p.location}]`} /> : p.location,
            p.purpose,
            p.data,
          ])} />
          {processors.length === 0 && (
            <Note>Bu kurulum deneme (mock) modunda çalışıyor: dışarıdaki hiçbir hizmet sağlayıcıya veri gönderilmiyor. Gerçek sağlayıcılar açıldığında liste burada kendiliğinden görünür.</Note>
          )}
          <p><strong>Aktarımın dayanağı.</strong> 1 Haziran 2024&apos;te yürürlüğe giren değişiklikle KVKK m.9 uyarınca yurt dışına aktarım; öncelikle Kişisel Verileri Koruma Kurulunun yeterlilik kararına, yeterlilik kararı yoksa uygun güvencelerden birine (özellikle Kurulca ilan edilen <strong>standart sözleşme</strong>) dayanır. Standart sözleşme, imzaların tamamlanmasından itibaren beş iş günü içinde Kurula bildirilir. Bu kurulumda: <Fill value={c.sccNotice} />.</p>
          <p>Uygun güvencenin sağlanamadığı ve aktarımın arızi nitelikte olduğu hâllerde aktarım, <strong>olası riskler hakkında bilgilendirilmeniz kaydıyla açık rızanıza</strong> (m.9/6-a) dayanır. Bu riskler şunlardır:</p>
          <ul className="list-disc space-y-1 pl-6">
            <li>Verilerin aktarıldığı ülkede (ör. ABD) kişisel verilerin korunma düzeyi Türkiye&apos;dekiyle aynı olmayabilir; Kurul o ülke için yeterlilik kararı vermemiştir.</li>
            <li>O ülkenin yetkili makamları, kendi mevzuatına göre sağlayıcıdan verilere erişim talep edebilir.</li>
            <li>Haklarınızı o ülkedeki sağlayıcıya karşı doğrudan kullanmanız daha zor olabilir; bu nedenle başvurularınızı veri sorumlusuna yapın.</li>
            <li>Sağlayıcılar, kötüye kullanımı önleme gibi amaçlarla verileri kendi politikalarında belirtilen sınırlı bir süre (ör. 30 güne kadar) tutabilir. Kurum, API üzerinden gönderilen verilerin sağlayıcının modellerini eğitmekte kullanılmamasını sözleşme ve ayarlarla güvence altına almakla yükümlüdür.</li>
          </ul>
          <p>Risk azaltıcı önlemler: konuşma metni gönderilmeden önce kimlik, iletişim ve banka bilgileri maskelenir; antrenöre yalnızca toplu sayılar gider; karakter seslendirmesine yalnızca karakterin cümleleri gider; kamera görüntüsü hiç gönderilmez; ses kaydı sunucuda saklanmaz.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("saklama")}>
          <LegalTable head={["Veri", "Süre", "Süre sonunda"]} rows={[
            ["Karne (konuşma metni, ölçümler, değerlendirme, eğitmen notu) ve erişim kayıtları", `${days} gün`, "Kendiliğinden ve kalıcı olarak silinir (veritabanında güvenli silme açıktır)"],
            ["Ses kaydı", "Yalnızca prova ve karne sekmesi açık kaldığı sürece, tarayıcı belleğinde", "Sekme kapanınca yok olur"],
            ["Kamera görüntüsü", "Saklanmaz", "—"],
            ["Rıza kayıtları", "Rıza süresince ve geri çekildikten sonra, rızanın ispatı amacıyla ilgili zamanaşımı süresince", <span key="r">Silinir ya da anonim hâle getirilir (<Fill value="[Kurumun kişisel veri saklama ve imha politikasındaki süre]" />)</span>],
            ["Tarayıcınızdaki çerez ve depolama kayıtları", "Bkz. Çerez Politikası", "Tarayıcı ayarlarınızdan silebilirsiniz"],
            ["Eğitmen senaryoları", "Eğitmen silene kadar", "Listeden kalkar; eski karnelerin açılabilmesi için arşivde tutulur"],
          ]} />
          <p>Karnelerinizi istediğiniz an tek tek ya da toplu olarak &quot;Karnelerim&quot; sayfasından silebilirsiniz. Saklama süresi, Kişisel Verilerin Silinmesi, Yok Edilmesi veya Anonim Hale Getirilmesi Hakkında Yönetmelik ve kurumun saklama ve imha politikası çerçevesinde belirlenmiştir.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("guvenlik")}>
          <p>KVKK m.12 uyarınca alınan başlıca teknik ve idari tedbirler: karne içeriklerinin AES-256-GCM ile şifrelenmesi; cihaz kimliğinin yalnızca geri döndürülemez özetinin tutulması; erişim kayıtları; sahiplik denetimi (başkasının karnesi &quot;yok&quot; gibi görünür); kişisel verilerin maskelenmesi; ses ve görüntünün sunucuda saklanmaması; saklama süresi dolan kayıtların otomatik silinmesi; ücretli yapay zekâ çağrılarında kötüye kullanım sınırları. Ayrıntılar <Link href="/gizlilik#guvenlik" className="underline">Gizlilik Politikası</Link>&apos;ndadır.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("haklar")}>
          <p>KVKK m.11 uyarınca veri sorumlusuna başvurarak:</p>
          <ol className="list-[lower-alpha] space-y-1 pl-6">
            <li>Kişisel verilerinizin işlenip işlenmediğini öğrenme,</li>
            <li>İşlenmişse buna ilişkin bilgi talep etme,</li>
            <li>İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,</li>
            <li>Yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme,</li>
            <li>Eksik veya yanlış işlenmişse düzeltilmesini isteme,</li>
            <li>KVKK m.7&apos;de öngörülen şartlar çerçevesinde silinmesini veya yok edilmesini isteme,</li>
            <li>(e) ve (f) bentleri uyarınca yapılan işlemlerin, verilerin aktarıldığı üçüncü kişilere bildirilmesini isteme,</li>
            <li>İşlenen verilerin münhasıran otomatik sistemler vasıtasıyla analiz edilmesi suretiyle aleyhinize bir sonucun ortaya çıkmasına itiraz etme,</li>
            <li>Kanuna aykırı işlenmesi sebebiyle zarara uğramanız hâlinde zararın giderilmesini talep etme</li>
          </ol>
          <p>haklarına sahipsiniz. Silme ve rızayı geri alma işlemlerini başvuru yapmadan, doğrudan uygulamadan da yapabilirsiniz.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("basvuru")}>
          <p>Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ uyarınca başvurunuzu Türkçe ve yazılı olarak; adınız, soyadınız, imzanız (yazılı başvuruda), T.C. kimlik numaranız (yabancıysanız uyruğunuz ve pasaport/kimlik numaranız), tebligata esas adresiniz, varsa e-posta, telefon ve faks numaranız ve talep konunuzla birlikte şu yollarla iletebilirsiniz:</p>
          <ul className="list-disc space-y-1 pl-6">
            <li>Islak imzalı dilekçeyle şahsen ya da noter aracılığıyla: <Fill value={c.address} /></li>
            <li>Kayıtlı elektronik posta (KEP) ile: <Fill value={c.kep} /></li>
            <li>Güvenli elektronik imza ya da mobil imza ile ya da daha önce kuruma bildirdiğiniz ve kurumun sisteminde kayıtlı e-posta adresinizden: <Fill value={c.email} /></li>
          </ul>
          <p>Uygulama sizden ad ya da kimlik bilgisi almadığı için, başvurunuzun hangi karnelere ilişkin olduğunu belirlemek amacıyla &quot;Karnelerim&quot; sayfasındaki karne tarihlerini ya da karne bağlantısını belirtmeniz gerekebilir.</p>
          <p>Başvurunuz, talebin niteliğine göre en kısa sürede ve en geç <strong>otuz gün</strong> içinde ücretsiz olarak sonuçlandırılır; işlemin ayrıca bir maliyet gerektirmesi hâlinde Kurulca belirlenen tarife uygulanabilir. Başvurunuzun reddedilmesi, cevabın yetersiz bulunması veya süresinde cevap verilmemesi hâllerinde, cevabı öğrendiğiniz tarihten itibaren otuz ve her hâlde başvuru tarihinden itibaren altmış gün içinde Kişisel Verileri Koruma Kuruluna şikâyette bulunabilirsiniz.</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("riza")}>
          <p>Açık rızanızı dilediğiniz zaman, gerekçe göstermeden <Link href="/karneler" className="underline">Karnelerim</Link> sayfasından geri alabilirsiniz. Geri aldığınızda bu cihazdaki bütün karneleriniz ve erişim kayıtları <strong>hemen ve kalıcı olarak</strong> silinir, cihaz çereziniz kaldırılır. Geri alma, o tarihe kadar rızaya dayanarak yapılmış işlemleri hukuka aykırı hâle getirmez. Daha önce hizmet sağlayıcılara gönderilmiş veriler için sağlayıcıların sınırlı saklama süreleri geçerlidir (bölüm 10).</p>
        </LegalSectionCard>

        <LegalSectionCard {...S("degisiklik")}>
          <p>Bu metin; mevzuat, uygulamanın işleyişi ya da hizmet sağlayıcılar değiştiğinde güncellenir. İşlemeyi etkileyen her değişiklikte metin sürümü artırılır ve açık rızanız yeniden istenir. Önceki sürümlere verdiğiniz rızaların kaydı tutulur.</p>
        </LegalSectionCard>
      </LegalDoc>
    </>
  );
}
