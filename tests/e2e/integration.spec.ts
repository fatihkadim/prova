// E2E entegrasyon akışları (E2E-08 …) — arayüz + API + metrikler + kayıt birlikte, gerçek tarayıcıda.
// Hepsi:   npm run test:e2e
// Tek tek: npx playwright test -g "E2E-08"
// Sahte kamera/mikrofon: playwright.config.ts (--use-fake-device-for-media-stream). Mock STT, mock LLM, mock TTS.
import { expect, test } from "@playwright/test";
import { begin, createSession, speakMockTurns, watchConsole, asInstructor, answerSurvey } from "./helpers";

test("E2E-08 Zor Konuşma sesli prova: ana sayfa → vaka → Başla → 2 tur → Bitir → karne (ölçülmüş metrikler + göz teması)", async ({ page }) => {
  const c = watchConsole(page);
  await page.goto("/");
  await page.getByTestId("scenario-zk-kritik-baba").click();
  await expect(page.getByTestId("start-voice")).toBeEnabled({ timeout: 30_000 }); // izinler config'de önceden verili; geliştirmede ilk derleme
  await page.getByTestId("perm-cam").click(); // kamera isteğe bağlı: kullanıcı açar
  // İzin eşzamansız gelir; "verildi" olmadan Başla'ya basılırsa adrese kamera=1 eklenmez.
  await expect(page.getByTestId("perm-cam")).toHaveAttribute("data-state", "verildi");
  await page.getByTestId("start-voice").click();
  // Dev sunucusu oturum sayfasını ilk açılışta derler; yönlendirme birkaç saniye sürebilir.
  await expect(page).toHaveURL(/\/session\/zk-kritik-baba(~kadin)?\?giris=ses&kamera=1/, { timeout: 30_000 });
  await begin(page);
  await expect(page.getByTestId("camera-preview")).toBeVisible({ timeout: 15_000 });
  await speakMockTurns(page, 2);
  await page.getByTestId("finish").click();
  await expect(page).toHaveURL(/\/report\//, { timeout: 60_000 });
  await answerSurvey(page);
  await expect(page.getByTestId("spikes-list")).toBeVisible();
  await expect(page.getByTestId("tile-wpm")).not.toContainText("ölçülmedi");
  await expect(page.getByTestId("tile-interruptions")).not.toContainText("ölçülmedi");
  await expect(page.getByTestId("tile-gaze")).toBeVisible();
  c.expectNoErrors();
});

test("E2E-09 Sahne sesli prova + kamera: soru sesli sorulur → 1 tur → Bitir → STAR karnesi, ton ve göz teması", async ({ page }) => {
  const c = watchConsole(page);
  await page.goto("/case/sahne-star");
  await page.getByTestId("perm-cam").click(); // kamera isteğe bağlı: kullanıcı açar
  await expect(page.getByTestId("perm-cam")).toHaveAttribute("data-state", "verildi");
  await page.getByTestId("start-voice").click();
  await begin(page);
  // Sahne'de karakter soruyu oturum başında kendisi sorar
  await expect(page.getByTestId("line-character").first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("camera-preview")).toBeVisible({ timeout: 15_000 });
  await speakMockTurns(page, 1);
  await page.getByTestId("finish").click();
  await expect(page).toHaveURL(/\/report\//, { timeout: 60_000 });
  await answerSurvey(page);
  await expect(page.getByTestId("stage-report")).toBeVisible();
  await expect(page.getByTestId("tile-monotony")).toBeVisible();
  await expect(page.getByTestId("tile-gaze")).toBeVisible();
  c.expectNoErrors();
});

test("E2E-10 Sesliden yazılıya geçiş: konuşma ortasında 'Yazılı moda geç' → yazarak devam → karne", async ({ page }) => {
  await page.goto("/session/zk-ofkeli-ogul?giris=ses&kamera=1");
  await begin(page);
  await speakMockTurns(page, 1);
  await page.getByTestId("switch-text").click();
  await expect(page.getByTestId("text-input")).toBeVisible();
  await expect(page.getByTestId("camera-preview")).toHaveCount(0); // yazılı modda kamera kapanır
  const before = await page.getByTestId("line-character").count();
  await page.getByTestId("text-input").fill("Anlıyorum, çok kızgınsınız. Size durumu açıklamak istiyorum.");
  await page.getByTestId("text-send").click();
  await expect(page.getByTestId("line-user").last()).toContainText("Anlıyorum, çok kızgınsınız.");
  await expect.poll(() => page.getByTestId("line-character").count(), { timeout: 20_000 }).toBeGreaterThan(before);
  await page.getByTestId("finish").click();
  await expect(page).toHaveURL(/\/report\//, { timeout: 60_000 });
  await expect(page.getByTestId("report-title")).toContainText("Ertelenen ameliyat");
});

test("E2E-11 Tema seçimi bütün sayfalarda korunur ve ilk boyamada uygulanır (yanıp sönme yok)", async ({ page, request }) => {
  const id = await createSession(request);
  await page.goto("/");
  await page.getByRole("button", { name: "Açık temaya geç" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  for (const url of ["/case/zk-kritik-baba", "/session/zk-kritik-baba?giris=yazi", `/report/${id}`, `/instructor/${id}`]) {
    // Sunucu HTML'i koyu gelir; satır içi betik React'tan önce açığa çevirmeli
    await page.goto(url, { waitUntil: "domcontentloaded" });
    expect(await page.evaluate(() => document.documentElement.dataset.theme), url).toBe("light");
  }
});

test("E2E-12 Karne gezinmesi: kullanıcı 'onay bekliyor' görür; eğitmen 'İncele ve onayla' → Onayla → adıyla rozet; 'Tekrar dene' → vaka sayfası", async ({ page, request }) => {
  const id = await createSession(request);
  await page.goto(`/report/${id}`);
  await expect(page.getByTestId("pending-badge")).toHaveText("Eğitmen onayı bekliyor");
  await expect(page.getByTestId("review-link")).toHaveCount(0);
  await asInstructor(page);
  await page.reload();
  await page.getByTestId("review-link").click();
  await expect(page).toHaveURL(new RegExp(`/instructor/${id}`), { timeout: 30_000 }); // geliştirmede ilk derleme
  await page.getByTestId("approve").click();
  await expect(page).toHaveURL(new RegExp(`/report/${id}`));
  await expect(page.getByTestId("approved-badge")).toHaveText("Test Hoca onayladı");
  // Karnenin başındaki özet: iyi yapılan, en önemli eksik, denenecek cümle ve yeniden prova düğmesi.
  await expect(page.getByTestId("report-highlights")).toBeVisible();
  await expect(page.getByTestId("hl-retry")).toHaveAttribute("href", /\/case\/zk-kritik-baba/);
  // Karnenin altındaki "Sırada ne var?" kartı: Tekrar dene ve Ana sayfaya dön (üst çubukta artık yok).
  await expect(page.getByTestId("report-next")).toBeVisible();
  await page.getByTestId("report-home").click();
  await expect(page).toHaveURL(/\/$/, { timeout: 30_000 });
  await page.goto(`/report/${id}`);
  await page.getByRole("link", { name: "Tekrar dene" }).click();
  await expect(page).toHaveURL(/\/case\/zk-kritik-baba/, { timeout: 30_000 });
});

test.describe("izin reddi (önceden verilmiş izin yok, tarayıcı reddediyor)", () => {
  test.use({ permissions: [] });

  test("E2E-13 Kamera ve mikrofon reddedilir → uyarı, Başla kapalı; yazılı mod yine de çalışır", async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
    });
    await page.goto("/case/zk-kritik-baba");
    // Tarayıcı izni "reddedildi" bildirebilir (o zaman toplu düğme yerine satır satır "tekrar dene" çıkar); ikisini de dene.
    await page.getByTestId("perm-mic").click();
    await page.getByTestId("perm-cam").click();
    await expect(page.getByTestId("perm-mic")).toHaveAttribute("data-state", "reddedildi");
    await expect(page.getByTestId("perm-cam")).toHaveAttribute("data-state", "reddedildi");
    await expect(page.getByTestId("perm-denied")).toContainText("Kamera ve mikrofon");
    await expect(page.getByTestId("start-voice")).toBeDisabled();
    await page.getByTestId("start-text").click();
    await expect(page).toHaveURL(/giris=yazi/);
    await begin(page);
    await expect(page.getByTestId("text-input")).toBeVisible();
  });

  test("E2E-14 Yalnız kamera reddedilir → mikrofonla kamerasız başlanır, uyarı kamerayı söyler", async ({ page }) => {
    await page.addInitScript(() => {
      const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = (c?: MediaStreamConstraints) =>
        c?.video ? Promise.reject(new DOMException("Permission denied", "NotAllowedError")) : real(c);
    });
    await page.goto("/case/sahne-tanit");
    await page.getByTestId("perm-mic").click();
    await page.getByTestId("perm-cam").click();
    await expect(page.getByTestId("perm-mic")).toHaveAttribute("data-state", "verildi");
    await expect(page.getByTestId("perm-cam")).toHaveAttribute("data-state", "reddedildi");
    await expect(page.getByTestId("perm-denied")).toContainText("Kamera izni");
    await expect(page.getByTestId("start-voice")).toBeEnabled();
    await page.getByTestId("start-voice").click();
    await expect(page).toHaveURL(/giris=ses$/);
  });
});

test("E2E-15 Konuşma biter → karnede transkript PDF ve Word olarak indirilir; dosyalarda söylenenler var", async ({ page }) => {
  const c = watchConsole(page);
  await page.goto("/session/zk-kritik-baba?giris=yazi");
  await begin(page);
  const said = "Merhaba, ben Ayşe, babanızın hemşiresiyim. Şöyle oturalım mı?";
  await page.getByTestId("text-input").fill(said);
  await page.getByTestId("text-send").click();
  await expect(page.getByTestId("line-character")).toHaveCount(1, { timeout: 15_000 });
  await page.getByTestId("finish").click();
  await expect(page).toHaveURL(/\/report\//, { timeout: 30_000 });
  const sessionId = page.url().split("/report/")[1]!;
  await expect(page.getByTestId("transcript-download")).toBeVisible();

  for (const [testId, ext, magic] of [["download-pdf", "pdf", "%PDF-"], ["download-docx", "docx", "PK"]] as const) {
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId(testId).click()]);
    // Okunur ad: senaryo + tarih/saat; oturum kimliği ya da rastgele karakter yok
    expect(dl.suggestedFilename()).toMatch(new RegExp(String.raw`^Prova - Yoğun bakımdaki baba - \d{2}\.\d{2}\.\d{4} \d{2}\.\d{2}\.${ext}$`));
    expect(dl.suggestedFilename()).not.toContain(sessionId);
    const { readFile } = await import("node:fs/promises");
    const bytes = await readFile((await dl.path())!);
    expect(bytes.subarray(0, magic.length).toString()).toBe(magic);
    expect(bytes.length).toBeGreaterThan(1000);
  }
  {
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("download-txt").click()]);
    expect(dl.suggestedFilename()).toMatch(/^Prova - Yoğun bakımdaki baba - .*\.txt$/);
    const { readFile } = await import("node:fs/promises");
    const text = (await readFile((await dl.path())!)).toString("utf8");
    expect(text.charCodeAt(0)).toBe(0xfeff); // BOM: Not Defteri Türkçe karakterleri doğru okur
    expect(text).toContain("KONUŞMA TRANSKRİPTİ");
    expect(text).toMatch(/\[\d{2}:\d{2}\] Siz:/);
  }
  c.expectNoErrors();
});

test("E2E-16 Bitir: süre hemen durur, karakter susar, tam ekran adım adım 'Karnen hazırlanıyor' görünür → karne", async ({ page }) => {
  const c = watchConsole(page);
  // Değerlendirmeyi 2 sn tut: bekleme ekranını ve donmuş süreyi gözlemleyebilmek için (deterministik)
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/evaluate", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/session/zk-kritik-baba?giris=ses&kamera=1");
  await begin(page);
  await speakMockTurns(page, 1);
  await expect(page.getByTestId("timer")).not.toHaveText("⏱ 00:00");

  await page.getByTestId("finish").click();
  const overlay = page.getByTestId("finish-overlay");
  await expect(overlay).toBeVisible();
  await expect(overlay).toHaveAttribute("data-step", "degerlendirme", { timeout: 15_000 });
  await expect(page.getByTestId("finish-step-durdu")).toHaveAttribute("data-state", "bitti");
  await expect(page.getByTestId("finish-step-yazi")).toHaveAttribute("data-state", "bitti");
  await expect(page.getByTestId("finish-step-kayit")).toHaveAttribute("data-state", "bekliyor");

  // Süre donmuş: değerlendirme beklerken 1.5 sn sonra da aynı
  const frozen = await page.getByTestId("timer").innerText();
  await page.waitForTimeout(1500);
  await expect(page.getByTestId("timer")).toHaveText(frozen);
  // Sayaç "⏱ 00:05 / 05:00" biçiminde; bekleme ekranı geçen süreyi (ilk mm:ss) gösterir
  await expect(overlay).toContainText(`Konuşma süresi ${frozen.match(/\d{2}:\d{2}/)![0]}`);

  release();
  await expect(page).toHaveURL(/\/report\//, { timeout: 30_000 });
  c.expectNoErrors();
});

test("E2E-24 Göndermeden önce onayla: sesli cümle karaktere gitmez, kutuda bekler; düzeltilip Gönder'le gider; Sil atar; bitirince bekleyen metin kayda girer", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("prova-onayla-gonder", "1"));
  await page.goto("/case/zk-kritik-baba");
  await expect(page.getByTestId("confirm-send-toggle")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("start-voice")).toBeEnabled({ timeout: 30_000 });
  await page.getByTestId("start-voice").click();
  await expect(page).toHaveURL(/\/session\//, { timeout: 30_000 });
  await begin(page);

  // Söylenen cümle karaktere gitmez: kutuda bekler, karakter cevap vermez.
  await page.getByTestId("mock-say").click();
  await expect(page.getByTestId("voice-draft")).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(1500);
  await expect(page.getByTestId("line-user")).toHaveCount(0);
  await expect(page.getByTestId("line-character")).toHaveCount(0);

  // Sil: atılır.
  await page.getByTestId("voice-draft-discard").click();
  await expect(page.getByTestId("voice-draft")).toBeHidden();

  // Düzeltip gönder: düzeltilmiş metin gider, karakter cevap verir.
  await page.getByTestId("mock-say").click();
  await expect(page.getByTestId("voice-draft")).toBeVisible({ timeout: 15_000 });
  await page.getByTestId("voice-draft-input").fill("Merhaba, ben Ayşe; babanızın hemşiresiyim.");
  await page.getByTestId("voice-draft-send").click();
  await expect(page.getByTestId("voice-draft")).toBeHidden();
  await expect(page.getByTestId("line-user").first()).toContainText("Merhaba, ben Ayşe; babanızın hemşiresiyim.");
  await expect(page.getByTestId("line-character")).toHaveCount(1, { timeout: 20_000 });

  // Gönderilmeden bırakılan metin bitirince kayda girer.
  await page.getByTestId("mock-say").click();
  await expect(page.getByTestId("voice-draft")).toBeVisible({ timeout: 15_000 });
  await page.getByTestId("voice-draft-input").fill("Son söylediğim cümle.");
  await page.getByTestId("finish").click();
  await expect(page).toHaveURL(/\/report\//, { timeout: 60_000 });
  await answerSurvey(page);
  await expect(page.getByTestId("report-transcript")).toContainText("Son söylediğim cümle.");
});
