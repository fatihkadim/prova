// SMOKE — "ayakta mı?" kontrolleri. Her test tek bir sayfa ya da özelliği hızlıca dener.
// Hepsi:          npm run test:smoke
// Tek tek:        npx playwright test -g "SMOKE-05"
// Liste ve açıklamalar: docs/test-plani.md
import { expect, test } from "@playwright/test";
import { begin, createSession, SCENARIOS, watchConsole, asInstructor, answerSurvey } from "./helpers";

// ───────────── Sayfalar ─────────────

test("SMOKE-01 Ana sayfa açılır: başlık, üç mod kartı, senaryo kartları, konsol hatası yok", async ({ page }) => {
  const c = watchConsole(page);
  await page.goto("/");
  await expect(page).toHaveTitle(/Prova/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ne prova etmek istiyorsunuz?");
  await expect(page.getByTestId("mode-zor-konusma")).toBeVisible();
  await expect(page.getByTestId("mode-sahne")).toBeVisible();
  await expect(page.getByTestId("mode-satis")).toBeVisible();
  await expect(page.getByTestId("scenario-zk-kritik-baba")).toBeVisible();
  await expect(page.getByTestId("scenario-zk-ofkeli-ogul")).toBeVisible();
  c.expectNoErrors();
});

test("SMOKE-02 Mod geçişi: Sahne kartı Sahne senaryolarını, Zor Konuşma kartı kendi senaryolarını gösterir", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("mode-zor-konusma")).toHaveAttribute("aria-current", "page");
  await page.getByTestId("mode-sahne").click();
  await expect(page).toHaveURL(/\?mod=sahne/);
  await expect(page.getByTestId("mode-sahne")).toHaveAttribute("aria-current", "page");
  await expect(page.getByTestId("scenario-sahne-tanit")).toBeVisible();
  await expect(page.getByTestId("scenario-sahne-star")).toBeVisible();
  await expect(page.getByTestId("scenario-zk-kritik-baba")).toHaveCount(0);
  await page.getByTestId("mode-satis").click();
  await expect(page).toHaveURL(/\?mod=satis/);
  await expect(page.getByTestId("scenario-satis-b2b-yazilim")).toBeVisible();
  await expect(page.getByTestId("scenario-sahne-tanit")).toHaveCount(0);
  await page.getByTestId("mode-zor-konusma").click();
  await expect(page.getByTestId("scenario-zk-kritik-baba")).toBeVisible();
});

for (const s of SCENARIOS) {
  test(`SMOKE-03 Vaka sayfası açılır (${s.id}): başlık, izin kartı, başlama düğmeleri`, async ({ page }) => {
    const c = watchConsole(page);
    await page.goto(`/case/${s.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(s.title);
    await expect(page.getByTestId("permission-gate")).toBeVisible();
    await expect(page.getByTestId("perm-mic")).toBeVisible();
    await expect(page.getByTestId("perm-cam")).toBeVisible();
    await expect(page.getByTestId("start-voice")).toBeVisible();
    await expect(page.getByTestId("start-text")).toBeEnabled();
    await expect(page.getByTestId("first-speaker")).toHaveAttribute("data-who", s.mode === "sahne" ? "character" : "user");
    if (s.character) await expect(page.getByText(s.character, { exact: false }).first()).toBeVisible();
    c.expectNoErrors();
  });
}

test("SMOKE-04 Bilinmeyen senaryo → 404 sayfası", async ({ page }) => {
  const res = await page.goto("/case/boyle-bir-senaryo-yok");
  expect(res?.status()).toBe(404);
});

test("SMOKE-05 Yazılı oturum açılır: başlat → yazı kutusu, karakter paneli, süre", async ({ page }) => {
  const c = watchConsole(page);
  await page.goto("/session/zk-kritik-baba?giris=yazi");
  await expect(page.getByTestId("character-panel")).toBeVisible();
  await begin(page);
  await expect(page.getByTestId("text-input")).toBeVisible();
  await expect(page.getByTestId("timer")).toBeVisible();
  c.expectNoErrors();
});

test("SMOKE-06 Sesli oturum açılır: başlat → dinliyor durumu ve kamera önizlemesi", async ({ page }) => {
  const c = watchConsole(page);
  await page.goto("/session/zk-kritik-baba?giris=ses&kamera=1");
  await begin(page);
  await expect(page.getByTestId("loop-status")).toHaveAttribute("data-status", "dinliyor", { timeout: 15_000 });
  await expect(page.getByTestId("camera-preview")).toBeVisible({ timeout: 15_000 });
  c.expectNoErrors();
});

test("SMOKE-07 Demo karnesi açılır (/report/demo)", async ({ page }) => {
  const c = watchConsole(page);
  await page.goto("/report/demo");
  await expect(page.getByTestId("report-title")).toContainText("Karne");
  c.expectNoErrors();
});

test("SMOKE-08 Kayıtlı oturumun karnesi açılır", async ({ page, request }) => {
  const id = await createSession(request);
  const c = watchConsole(page);
  await page.goto(`/report/${id}`);
  await expect(page.getByTestId("report-title")).toContainText("Yoğun bakımdaki baba");
  await answerSurvey(page);
  await expect(page.getByTestId("spikes-list")).toBeVisible();
  c.expectNoErrors();
});

test("SMOKE-09 Bilinmeyen karne → 404 sayfası", async ({ page }) => {
  const res = await page.goto("/report/20990101-000000-yokyok");
  expect(res?.status()).toBe(404);
});

test("SMOKE-10 Eğitmen sayfası açılır: adım listesi ve Onayla düğmesi", async ({ page, request }) => {
  const id = await createSession(request);
  const c = watchConsole(page);
  await asInstructor(page);
  await page.goto(`/instructor/${id}`);
  await expect(page.getByTestId("edit-P")).toBeVisible();
  await expect(page.getByTestId("approve")).toBeEnabled();
  c.expectNoErrors();
});

// ───────────── Tasarım ─────────────

test("SMOKE-11 Tema: varsayılan koyu; düğme açığa çevirir; yenileyince kalır; tekrar koyuya döner", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe("rgb(0, 0, 0)");
  await page.getByRole("button", { name: "Açık temaya geç" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe("rgb(251, 247, 236)"); // açık tema: krem kâğıt (#fbf7ec)
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Koyu temaya geç" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
});

test("SMOKE-12 Fontlar: metin SF Pro Text yığını, başlıklar Newsreader (serif)", async ({ page }) => {
  await page.goto("/");
  const body = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  const h1 = await page.evaluate(() => getComputedStyle(document.querySelector("h1")!).fontFamily);
  expect(body).toContain('"SF Pro Text"');
  expect(body).toContain("-apple-system");
  expect(h1).toContain("Newsreader");
  expect(h1).toContain("serif");
});

test("SMOKE-13 Cam yüzeyler: kartlarda backdrop blur, arka plan katmanı görünür", async ({ page }) => {
  await page.goto("/");
  const card = page.getByTestId("scenario-zk-kritik-baba");
  await expect(card).toBeVisible();
  // Giriş animasyonu bitince (filter kalmamalı, yoksa cam arkasını bulanıklaştıramaz)
  await expect.poll(() => card.evaluate((el) => getComputedStyle(el).backdropFilter)).toContain("blur");
  await expect.poll(() => card.evaluate((el) => getComputedStyle(el.parentElement!).filter)).toBe("none");
  await expect(page.locator(".ambient")).toBeAttached();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
});

test("SMOKE-14 Sayfa geçişi: yeni sayfaya geçince giriş animasyonu oynar", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("scenario-zk-kritik-baba").click();
  await expect(page).toHaveURL(/\/case\/zk-kritik-baba/);
  const names = await page.locator(".page-transition").evaluate((el) =>
    el.getAnimations().map((a) => (a as CSSAnimation).animationName),
  );
  expect(names).toContain("page-enter");
});

test("SMOKE-15 1920×1080: içerik iki yanda 300px boşluk bırakır", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await expect(page.getByTestId("mode-sahne")).toBeVisible();
  const vw = await page.evaluate(() => document.documentElement.clientWidth);
  const header = await page.locator("header").boundingBox();
  expect(Math.round(header!.x)).toBe(Math.round((vw - 1320) / 2));
  expect(header!.width).toBeCloseTo(1320, 0);
});

test("SMOKE-16 Mobil (375px): yatay taşma yok", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const url of ["/", "/case/zk-kritik-baba", "/report/demo"]) {
    await page.goto(url);
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${url} yatay taşıyor`).toBeLessThanOrEqual(0);
  }
});

// ───────────── API ─────────────

test("SMOKE-17 API /api/character: karakter cevabı döner", async ({ request }) => {
  const res = await request.post("/api/character", { data: { scenarioId: "zk-kritik-baba", history: [], userText: "Merhaba, ben hemşire Ayşe.", prevMood: 45 } });
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.text.length).toBeGreaterThan(0);
});

test("SMOKE-18 API /api/tts: ses (audio) döner", async ({ request }) => {
  const res = await request.post("/api/tts", { data: { scenarioId: "zk-kritik-baba", text: "Babam nasıl?", emotion: "endiseli" } });
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toMatch(/^audio\//);
  expect((await res.body()).length).toBeGreaterThan(44);
});

test("SMOKE-19 API /api/transcribe: dosya yoksa 400, dosyayla kelimeler döner", async ({ request }) => {
  expect((await request.post("/api/transcribe", { multipart: {} })).status()).toBe(400);
  const res = await request.post("/api/transcribe", {
    multipart: { file: { name: "kayit.webm", mimeType: "audio/webm", buffer: Buffer.from([1, 2, 3]) } },
  });
  expect(res.status()).toBe(200);
  expect((await res.json()).words.length).toBeGreaterThan(0);
});

test("SMOKE-20 API /api/evaluate: SPIKES karnesi döner", async ({ request }) => {
  const res = await request.post("/api/evaluate", {
    data: {
      scenarioId: "zk-kritik-baba",
      dialogue: [{ speaker: "user", text: "Merhaba, ben Ayşe, babanızın hemşiresiyim.", t: 1000 }],
      metrics: { measured: false, speakingTimeSec: 0, wpm: 0, longPauses: { count: 0, items: [] }, fillers: { total: 0, perMin: 0, byWord: {}, at: [] }, moodCurve: [] },
    },
  });
  expect(res.status()).toBe(200);
  expect((await res.json()).spikes).toHaveLength(6);
});

test("SMOKE-21 API /api/sessions: kaydet, oku, listele, eğitmen onayı", async ({ request, playwright }) => {
  const id = await createSession(request);
  expect((await request.get(`/api/sessions?id=${id}`)).status()).toBe(200);
  const list = (await (await request.get("/api/sessions")).json()) as { id: string }[];
  expect(list.some((s) => s.id === id)).toBe(true);
  // Onay yalnızca eğitmen rolüyle; kullanıcı onaylayamaz.
  expect((await request.patch("/api/sessions", { data: { id, instructor: { approved: true } } })).status()).toBe(403);
  const hoca = await playwright.request.newContext({
    baseURL: "http://localhost:3100",
  });
  // Eğitmen yetkisi sunucunun imzaladığı çerezle gelir; elle yazılan rol çerezi yetmez (geliştirmede giriş şifresiz).
  expect((await hoca.post("/api/role", { data: { role: "egitmen", name: "Test Hoca" } })).status()).toBe(200);
  const patch = await hoca.patch("/api/sessions", { data: { id, instructor: { approved: true } } });
  expect(patch.status()).toBe(200);
  expect((await patch.json()).instructor.approved).toBe(true);
});

test("SMOKE-22 API /api/realtime-token: mock modda kısa ömürlü anahtar döner", async ({ request }) => {
  const res = await request.post("/api/realtime-token");
  expect(res.status()).toBe(200);
  expect((await res.json()).clientSecret).toBeTruthy();
});

test("SMOKE-23 Statik dosyalar: her karakterin her duygu görseli yüklenir", async ({ request }) => {
  const emotions = ["sakin", "endiseli", "uzgun", "agliyor", "ofkeli", "sokta", "rahatlamis"];
  for (const name of ["elif", "derya"]) {
    for (const e of emotions) {
      const res = await request.get(`/characters/${name}-${e}.svg`);
      expect(res.status(), `${name}-${e}.svg`).toBe(200);
    }
  }
});

test("SMOKE-24 Konuşma öncesi 3-2-1 geri sayım: sırayla 3, 2, 1 → sonra konuşma başlar", async ({ page }) => {
  const c = watchConsole(page);
  await page.goto("/session/zk-kritik-baba?giris=ses&kamera=1");
  await page.getByTestId("begin").click();
  const value = page.getByTestId("countdown-value");
  await expect(value).toHaveText("3");
  await expect(page.getByTestId("begin")).toBeDisabled();
  await expect(page.getByTestId("loop-status")).toHaveCount(0); // sayım bitmeden konuşma başlamaz
  await expect(value).toHaveText("2");
  await expect(value).toHaveText("1");
  await expect(page.getByTestId("countdown")).toBeHidden({ timeout: 3_000 });
  await expect(page.getByTestId("loop-status")).toHaveAttribute("data-status", "dinliyor", { timeout: 15_000 });
  c.expectNoErrors();
});

test("SMOKE-25 API transkript indirme: PDF ve Word dosyası döner, hatalı istekler reddedilir", async ({ request }) => {
  const pdf = await request.get("/api/sessions/demo/transcript?format=pdf");
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  const docx = await request.get("/api/sessions/demo/transcript?format=docx");
  expect(docx.status()).toBe(200);
  expect((await docx.body()).subarray(0, 2).toString()).toBe("PK");
  expect((await request.get("/api/sessions/demo/transcript?format=rtf")).status()).toBe(400);
  expect((await request.get("/api/sessions/20990101-000000-yokyok/transcript?format=pdf")).status()).toBe(404);
});

test("SMOKE-26 İzin kartı: kamera daha önce izinli olsa da kendiliğinden işaretlenmez; tıklayınca açılır, tekrar tıklayınca kapanır", async ({ page }) => {
  const c = watchConsole(page);
  await page.goto("/case/zk-kritik-baba"); // playwright.config.ts mikrofon + kamera iznini önceden veriyor
  const mic = page.getByTestId("perm-mic");
  const cam = page.getByTestId("perm-cam");
  await expect(mic).toHaveAttribute("data-state", "verildi"); // mikrofon zorunlu: izinliyse işaretli gelir
  await expect(cam).toHaveAttribute("data-state", "bekliyor");
  await expect(cam).toContainText("Kapalı");
  await expect(page.getByTestId("start-voice")).toBeEnabled();

  await cam.click();
  await expect(cam).toHaveAttribute("data-state", "verildi");
  await expect(cam).toHaveAttribute("aria-pressed", "true");
  await cam.click();
  await expect(cam).toHaveAttribute("data-state", "bekliyor");

  // Kamera kapalıyken Başla → kamerasız oturum
  await page.getByTestId("start-voice").click();
  await expect(page).toHaveURL(/\/session\/zk-kritik-baba(~kadin)?\?giris=ses$/, { timeout: 30_000 });

  // Açılırsa → kameralı oturum; sayfaya dönünce yine kapalı gelir
  await page.goto("/case/zk-kritik-baba");
  await expect(cam).toHaveAttribute("data-state", "bekliyor");
  await cam.click();
  await expect(cam).toHaveAttribute("data-state", "verildi");
  await page.getByTestId("start-voice").click();
  await expect(page).toHaveURL(/\/session\/zk-kritik-baba(~kadin)?\?giris=ses&kamera=1$/, { timeout: 30_000 });
  c.expectNoErrors();
});

test("SMOKE-27 Dinleme dairesi: otomatik dinleme (vaka sayfasında) kapalıyken mikrofon kapalı başlar; daireye basınca dinler, yine basınca kapanır; kadın/erkek seçimi sayfayı yeniden yüklemeden değişir", async ({ page }) => {
  const c = watchConsole(page);
  await page.goto("/case/zk-kritik-baba");
  await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
  await page.getByTestId("counterpart-erkek").click();
  await expect(page).toHaveURL(/~erkek$/);
  await expect(page.getByTestId("counterpart-erkek")).toHaveAttribute("aria-checked", "true");
  expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true); // tam sayfa yüklenmedi

  // Otomatik dinleme vaka sayfasındaki "Prova ayarları"ndan kapatılır; prova ekranı tercihi okur.
  await page.goto("/case/zk-kritik-baba");
  await page.getByTestId("auto-listen-toggle").click();
  await expect(page.getByTestId("auto-listen-toggle")).toHaveAttribute("aria-checked", "false");
  await page.goto("/session/zk-kritik-baba?giris=ses");
  await expect(page.getByTestId("auto-listen-toggle")).toHaveCount(0); // prova ekranında ayar çipi yok
  await begin(page);
  const status = page.getByTestId("loop-status");
  await expect(status).toHaveAttribute("data-status", "dinliyor", { timeout: 15_000 });
  await expect(status).toHaveAttribute("data-mic", "kapali");
  await page.getByTestId("listen-button").click();
  await expect(status).toHaveAttribute("data-mic", "acik");
  await page.getByTestId("listen-button").click();
  await expect(status).toHaveAttribute("data-mic", "kapali");
  c.expectNoErrors();
});
