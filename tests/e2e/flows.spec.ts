// E2E — mock sağlayıcılarla (playwright.config.ts webServer env). proje.md 18.2.
import { expect, test } from "@playwright/test";
import { begin, asInstructor, createSession, answerSurvey } from "./helpers";
import { e2eSeenOrigins } from "./env";

test("E2E-1 Yazılı mod: senaryo → vaka → yazılı mod → 4 mesaj → Bitir → karne", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("scenario-zk-kritik-baba").click();
  await page.getByTestId("start-text").click();
  await begin(page);
  const msgs = [
    "Merhaba, ben Ayşe, babanızın hemşiresiyim. Şöyle oturalım mı?",
    "Babanızın durumu hakkında size ne anlatıldı?",
    "Size üzücü bir haber vermem gerekiyor, babanızın durumu kötüleşti.",
    "Bunu duymak çok zor, biliyorum. Doktorumuz sizinle görüşecek.",
  ];
  for (const [i, m] of msgs.entries()) {
    await page.getByTestId("text-input").fill(m);
    await page.getByTestId("text-send").click();
    await expect(page.getByTestId("line-character")).toHaveCount(i + 1, { timeout: 15_000 });
  }
  await page.getByTestId("finish").click();
  await expect(page).toHaveURL(/\/report\//, { timeout: 30_000 });
  await answerSurvey(page);
  await expect(page.getByTestId("spikes-list")).toBeVisible();
  await expect(page.getByTestId("tile-wpm")).toContainText("ölçülmedi");
  await expect(page.getByTestId("tile-interruptions")).toContainText("ölçülmedi");
});

test("E2E-2 Sesli mod (sahte mikrofon): transkript → karakter cevabı → karne", async ({ page }) => {
  test.skip(!process.env.E2E_AUDIO, "tests/fixtures/audio/zk-demo.wav kaydedilince E2E_AUDIO=1 ile çalıştırın");
  await page.goto("/case/zk-kritik-baba");
  // playwright.config.ts izinleri önceden veriyor → kart "İzin verildi" gösterir, Başla açıktır.
  await expect(page.getByTestId("start-voice")).toBeEnabled();
  await page.getByTestId("start-voice").click();
  await begin(page);
  await expect(page.getByTestId("line-user").first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("line-character").first()).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("finish").click();
  await expect(page).toHaveURL(/\/report\//, { timeout: 30_000 });
});

test("E2E-3 Sahne modu: sahne-tanit → karnede dolgu sayısı", async ({ page }) => {
  await page.goto("/session/sahne-tanit?giris=yazi");
  await begin(page);
  await expect(page.getByTestId("line-character")).toHaveCount(1);
  await page.getByTestId("text-input").fill("Iıı, şey, ben yani bilgisayar mühendisliği öğrencisiyim.");
  await page.getByTestId("text-send").click();
  await expect(page.getByTestId("line-character")).toHaveCount(2, { timeout: 15_000 });
  await page.getByTestId("finish").click();
  await expect(page).toHaveURL(/\/report\//, { timeout: 30_000 });
  await answerSurvey(page);
  await expect(page.getByTestId("tile-fillers")).toContainText("3");
});

test("E2E-4 Yedek: canlı STT kopar → yazılı moda otomatik geçiş bildirimi", async ({ page }) => {
  await page.goto("/session/zk-kritik-baba?giris=ses&kamera=1&mockFail=500");
  await begin(page);
  await expect(page.getByTestId("notice")).toContainText("yazılı moda", { timeout: 10_000 });
  await expect(page.getByTestId("text-input")).toBeVisible();
});

test("E2E-5 Eğitmen: adım değiştir → Onayla → rozet", async ({ page, request }) => {
  const id = await createSession(request); // mühürlü karne (mock değerlendirici)
  await asInstructor(page);
  await page.goto(`/instructor/${id}`);
  await page.getByTestId("edit-P").selectOption("kismen");
  await page.getByTestId("approve").click();
  await expect(page).toHaveURL(new RegExp(`/report/${id}`), { timeout: 30_000 }); // geliştirmede karne sayfası ilk kez derlenir
  await expect(page.getByTestId("approved-badge")).toHaveText("Test Hoca onayladı");
});

// İzin kartını sınamak için izinler önceden verilmez. --use-fake-ui-for-media-stream tarayıcı sorusunu otomatik onaylar.
test.describe("izin kartı (önceden verilmiş izin yok)", () => {
  test.use({ permissions: [] });

  test("E2E-6 Sahne + kamera: izinler → önizleme ve göz teması göstergesi", async ({ page }) => {
    await page.goto("/case/sahne-tanit");
    await page.getByTestId("perm-mic").click();
    await expect(page.getByTestId("start-voice")).toBeEnabled(); // kamera isteğe bağlı
    await page.getByTestId("perm-cam").click();
    await expect(page.getByTestId("perm-cam")).toHaveAttribute("data-state", "verildi");
    await page.getByTestId("start-voice").click();
    // Dev sunucusu oturum sayfasını ilk açılışta derler (SessionRunner değiştiyse 5 sn'yi aşabiliyor); E2E-08 ile aynı pay.
    await expect(page).toHaveURL(/giris=ses&kamera=1/, { timeout: 30_000 });
    await begin(page);
    await expect(page.getByTestId("camera-preview")).toBeVisible({ timeout: 15_000 });
    // Model internetten yüklenir: aktif olur ya da "ölçülemiyor" der; her iki durumda da oturum sürer.
    await expect(page.getByTestId("gaze-indicator")).not.toHaveText("Yüz takibi yükleniyor…", { timeout: 30_000 });
  });

  // Her senaryo ayrı test = ayrı tarayıcı bağlamı (bir bağlamda verilen izin o bağlamda kalır).
  for (const id of ["zk-kritik-baba", "sahne-tanit"]) {
    test(`E2E-7 Mikrofon zorunlu, kamera isteğe bağlı (${id}): yalnız kamera yetmez, yalnız mikrofonla kamerasız başlar`, async ({ page }) => {
      await page.goto(`/case/${id}`);
      await expect(page.getByTestId("start-voice")).toBeDisabled();
      await page.getByTestId("perm-mic").click();
      await expect(page.getByTestId("perm-mic")).toHaveAttribute("data-state", "verildi");
      await expect(page.getByTestId("start-voice")).toBeEnabled();
      await page.getByTestId("start-voice").click();
      await expect(page).toHaveURL(/giris=ses$/);
    });

    test(`E2E-7b Yalnız kamera izni sesli provayı açmaz (${id})`, async ({ page }) => {
      await page.goto(`/case/${id}`);
      await page.getByTestId("perm-cam").click();
      await expect(page.getByTestId("perm-cam")).toHaveAttribute("data-state", "verildi");
      await expect(page.getByTestId("start-voice")).toBeDisabled();
      await page.getByTestId("perm-mic").click();
      await page.getByTestId("start-voice").click();
      await expect(page).toHaveURL(/giris=ses&kamera=1$/);
    });
  }
});

test.describe("rol girişi (rol seçilmemiş)", () => {
  test.use({ storageState: { cookies: [], origins: e2eSeenOrigins() } });

  test("E2E-15 Rol yokken ana sayfa giriş ekranına gider; kullanıcı ve eğitmen girişi", async ({ page, request }) => {
    await createSession(request);
    await page.goto("/");
    await expect(page).toHaveURL(/\/giris$/);
    await page.getByTestId("enter-student").click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId("role-chip")).toHaveText("Kullanıcı");

    await page.goto("/giris");
    await page.getByTestId("enter-instructor").click();
    await expect(page.getByText("Karnede görünecek adınızı yazın.")).toBeVisible();
    await page.getByTestId("instructor-name").fill("Ayşe Yılmaz");
    await page.getByTestId("enter-instructor").click();
    await expect(page).toHaveURL(/\/egitmen$/, { timeout: 30_000 }); // geliştirmede eğitmen sayfası ilk kez derlenir
    await expect(page.getByTestId("role-chip")).toHaveText("Ayşe Yılmaz · Eğitmen");
    await expect(page.getByTestId("instructor-session").first()).toBeVisible();
  });

  test("E2E-18 Açık rıza: rızasız prova sayfası onay ekranına gider; iki onayla prova açılır; başkasının karnesi görünmez", async ({ page, request }) => {
    const someoneElse = await createSession(request); // başka bir cihazın (request bağlamının) karnesi
    await page.goto("/session/zk-kritik-baba?giris=yazi");
    await expect(page).toHaveURL(/\/onay\?next=/);
    await expect(page.getByTestId("privacy-notice")).toContainText("Yurt dışına aktarım");
    await page.getByTestId("consent-processing").check();
    await page.getByTestId("consent-submit").click();
    await expect(page.getByText("iki onayın da verilmesi gerekiyor")).toBeVisible();
    await page.getByTestId("consent-transfer").check();
    await page.getByTestId("consent-submit").click();
    await expect(page).toHaveURL(/\/session\/zk-kritik-baba\?giris=yazi$/);
    const res = await page.goto(`/report/${someoneElse}`);
    expect(res?.status()).toBe(404);
    await page.goto("/karneler");
    await expect(page.getByTestId("report-row")).toHaveCount(0);
    await expect(page.getByTestId("my-data")).toBeVisible();
  });

  test("E2E-16 Kullanıcı eğitmen sayfalarını açamaz", async ({ page, request }) => {
    const id = await createSession(request);
    await page.goto(`/instructor/${id}`);
    await expect(page.getByTestId("instructor-only")).toBeVisible();
    await expect(page.getByTestId("approve")).toHaveCount(0);
    await page.goto("/egitmen");
    await expect(page.getByTestId("instructor-only")).toBeVisible();
  });
});

test("E2E-17 Karne ayrıntıları anket cevaplanınca açılır; eğitmen anketsiz görür", async ({ page, request }) => {
  const id = await createSession(request);
  await page.goto(`/report/${id}`);
  await expect(page.getByTestId("survey-gate")).toBeVisible();
  await expect(page.getByTestId("spikes-list")).toHaveCount(0);
  await expect(page.getByTestId("report-transcript")).toHaveCount(0);
  await answerSurvey(page, 4);
  await expect(page.getByTestId("self-rating-result")).toBeVisible();
  await expect(page.getByTestId("spikes-list")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("spikes-list")).toBeVisible(); // seçim hatırlanır

  const other = await createSession(request);
  await asInstructor(page);
  await page.goto(`/report/${other}`);
  await expect(page.getByTestId("self-rating")).toHaveCount(0);
  await expect(page.getByTestId("spikes-list")).toBeVisible();
});

test("E2E-18 Satış (yazılı): mod kartı → B2B senaryo → 4 mesaj → müşteri pilotu kabul eder → Bitir → satış karnesi", async ({ page }) => {
  await page.goto("/?mod=satis");
  await expect(page.getByTestId("scenario-satis-b2b-yazilim")).toContainText("Operasyon Direktörü, Kuzey Lojistik");
  await page.getByTestId("scenario-satis-b2b-yazilim").click();
  await expect(page.getByText("Satış · 10 dk")).toBeVisible({ timeout: 30_000 }); // geliştirmede vaka sayfası ilk kez derlenir
  await page.getByTestId("start-text").click();
  await begin(page);
  const msgs = [
    "Merhaba Selin Hanım, zaman ayırdığınız için teşekkürler. Bugün sizi dinlemek istiyorum.",
    "Filonuzu şu an nasıl yönetiyorsunuz, en çok nerede zorlanıyorsunuz?",
    "Rotamatik yakıt tüketimini raporlayıp maliyeti düşürmenize yardım ediyor.",
    "Önerim 20 araçla 30 günlük ücretsiz bir pilot; haftaya bir demo ayarlayalım mı?",
  ];
  for (const [i, m] of msgs.entries()) {
    await page.getByTestId("text-input").fill(m);
    await page.getByTestId("text-send").click();
    await expect(page.getByTestId("line-character")).toHaveCount(i + 1, { timeout: 15_000 });
  }
  // Somut sonraki adım (pilot + demo) önerilince müşteri kabul eder. Süre dolmadan karakter konuşmayı kapatmaz
  // (yönetmen ajanı erken bitişi engeller), bu yüzden kullanıcı "Bitir"e basar.
  await expect(page.getByTestId("line-character").last()).toContainText("pilot");
  await page.getByTestId("finish").click();
  await expect(page).toHaveURL(/\/report\//, { timeout: 30_000 });
  await answerSurvey(page);
  await expect(page.getByTestId("sales-list")).toBeVisible();
  await expect(page.getByTestId("spikes-list")).toHaveCount(0);
  await expect(page.getByTestId("sales-KAPANIS")).toHaveAttribute("data-status", "yapildi");
  await expect(page.getByTestId("tile-sales")).toContainText("/5");
});

test("E2E-19 Hiç konuşmadan Bitir: değerlendirme beklenmez, 'konuşma algılanmadı' ekranı çıkar", async ({ page }) => {
  let evaluateCalls = 0;
  page.on("request", (r) => { if (r.url().includes("/api/evaluate")) evaluateCalls++; });
  await page.goto("/session/zk-kritik-baba~kadin?giris=yazi");
  await begin(page);
  await expect(page.getByTestId("text-input")).toBeVisible();
  await page.getByTestId("finish").click();
  await expect(page.getByTestId("ended-empty")).toBeVisible({ timeout: 5_000 });
  await expect(page).toHaveURL(/\/session\//);
  expect(evaluateCalls).toBe(0);
  await page.getByTestId("ended-empty-text").click();
  await expect(page).toHaveURL(/giris=yazi/);
});

test("E2E-20 Canlı koç: açılınca adım çubuğu görünür; ikinci cevaptan sonra sıradaki hamle ve örnek cümle gelir, cevap verince kaybolur", async ({ page }) => {
  // Canlı koç vaka sayfasındaki "Prova ayarları"ndan açılır; tercih hatırlanır.
  await page.goto("/case/satis-b2b-yazilim~kadin");
  await expect(page.getByTestId("coach-toggle")).toHaveAttribute("aria-checked", "false");
  await page.getByTestId("coach-toggle").click();
  await expect(page.getByTestId("coach-toggle")).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("start-text").click();
  await expect(page).toHaveURL(/\/session\//, { timeout: 30_000 });
  await begin(page);
  await expect(page.getByTestId("coach-steps")).toBeVisible();
  for (const [i, m] of ["Merhaba, ben Göktuğ, Prova yazılımdan arıyorum.", "Size kısaca ürünümüzden bahsedeyim."].entries()) {
    await page.getByTestId("text-input").fill(m);
    await page.getByTestId("text-send").click();
    await expect(page.getByTestId("line-character")).toHaveCount(i + 1, { timeout: 15_000 });
  }
  await expect(page.getByTestId("coach-hint")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("coach-example")).toContainText("nasıl yürütüyorsunuz");
  await expect(page.locator('[data-testid="coach-steps"] [data-state="done"]')).toHaveCount(2);
  await expect(page.locator('[data-testid="coach-steps"] [data-state="next"]')).toHaveCount(1);
  await page.getByTestId("text-input").fill("Şu an bu işi nasıl yürütüyorsunuz?");
  await page.getByTestId("text-send").click();
  await expect(page.getByTestId("coach-hint")).toHaveCount(0);
});

test("E2E-21 Kendi senaryom: ana sayfa → tarif → oluştur → önizleme → prova et (yazılı) → karakter cevap verir; listede görünür, silinir", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("home-create").click();
  await expect(page).toHaveURL(/\/senaryo-olustur/, { timeout: 30_000 });
  await page.getByTestId("my-kind-satis").click();
  await page.getByTestId("my-example-0").click();
  await page.getByTestId("my-create").click();
  await expect(page.getByTestId("my-result")).toBeVisible({ timeout: 30_000 });
  const title = (await page.getByTestId("my-result-title").textContent())!.trim();
  await page.getByTestId("my-practice").click();
  await expect(page).toHaveURL(/\/case\/kul-/, { timeout: 30_000 });
  await expect(page.locator("h1")).toContainText(title);
  const id = page.url().split("/case/")[1]!;

  await page.goto(`/session/${id}?giris=yazi`);
  await begin(page);
  await page.getByTestId("text-input").fill("Merhaba, ben Göktuğ. Size kısaca nasıl yardımcı olabileceğimizi anlatmak istiyorum.");
  await page.getByTestId("text-send").click();
  await expect(page.getByTestId("line-character")).toHaveCount(1, { timeout: 15_000 });

  await page.goto("/senaryo-olustur");
  await expect(page.getByTestId(`my-item-${id}`)).toBeVisible();
  await page.getByTestId(`my-delete-${id}`).click();
  await page.getByTestId(`my-delete-${id}`).click();
  await expect(page.getByTestId(`my-item-${id}`)).toHaveCount(0);
});

test("E2E-22 Ana sayfa Sahne modundan kendi mülakatım: tür seçili gelir → oluştur → prova → mülakatçı kendini tanıtıp ilk soruyu sorar; senaryo ana sayfada 'Senin senaryon' olarak görünür", async ({ page }) => {
  await page.goto("/?mod=sahne");
  await page.getByTestId("create-in-sahne").click();
  await expect(page).toHaveURL(/\/senaryo-olustur\?tur=mulakat/, { timeout: 30_000 });
  await expect(page.getByTestId("my-kind-mulakat")).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("my-example-0").click();
  await page.getByTestId("my-create").click();
  await expect(page.getByTestId("my-result")).toContainText("İlk soru", { timeout: 30_000 });
  await page.getByTestId("my-practice").click();
  await expect(page).toHaveURL(/\/case\/kul-/, { timeout: 30_000 });
  const id = page.url().split("/case/")[1]!.split("~")[0]!;

  await page.goto(`/session/${id}~kadin?giris=yazi`);
  await begin(page);
  await expect(page.getByTestId("line-character").first()).toContainText("Ben Deniz Aydın", { timeout: 15_000 });

  await page.goto("/?mod=sahne");
  await expect(page.getByTestId(`scenario-${id}`).getByTestId("mine-chip")).toBeVisible();
});

test("E2E-23 Cümleyi elle düzeltme: kullanıcı satırına basınca düzenlenir; Esc vazgeçer, Enter kaydeder; karnede ilk hâliyle görünür", async ({ page }) => {
  await page.goto("/session/zk-kritik-baba?giris=yazi");
  await begin(page);
  await page.getByTestId("text-input").fill("Merhaba ben Ayşe babanızın hemşiresiyim");
  await page.getByTestId("text-send").click();
  await expect(page.getByTestId("line-character")).toHaveCount(1, { timeout: 20_000 });
  await expect(page.getByTestId("edit-hint")).toBeVisible();

  // Esc: değişiklik kaydedilmez.
  await page.getByTestId("line-user").first().click();
  await page.getByTestId("line-user-input").fill("bambaşka bir şey");
  await page.getByTestId("line-user-input").press("Escape");
  await expect(page.getByTestId("line-user").first()).toHaveText("Merhaba ben Ayşe babanızın hemşiresiyim");

  // Enter: kaydedilir, "düzeltildi" işareti çıkar.
  await page.getByTestId("line-user").first().click();
  await page.getByTestId("line-user-input").fill("Merhaba, ben Ayşe; babanızın hemşiresiyim.");
  await page.getByTestId("line-user-input").press("Enter");
  await expect(page.getByTestId("line-user").first()).toContainText("Merhaba, ben Ayşe; babanızın hemşiresiyim.");
  await expect(page.getByTestId("line-user-edited")).toBeVisible();

  // Düzeltilmiş geçmişle konuşma sürer.
  await page.getByTestId("text-input").fill("Babanızın durumu hakkında size ne anlatıldı?");
  await page.getByTestId("text-send").click();
  await expect(page.getByTestId("line-character")).toHaveCount(2, { timeout: 20_000 });

  await page.getByTestId("finish").click();
  await expect(page).toHaveURL(/\/report\//, { timeout: 30_000 });
  await answerSurvey(page);
  await expect(page.getByTestId("report-line-edited")).toContainText("Merhaba ben Ayşe babanızın hemşiresiyim");
});
