import { expect, type APIRequestContext, type Page } from "@playwright/test";

/** Bilerek yok sayılan konsol hataları. Her biri gerekçeli olmalı; liste büyümesin. */
const ALLOWED: { why: string; test: (text: string, url: string) => boolean }[] = [
  {
    // public/clips/LICENSES.md: klip dosyaları depoda yok; oynatıcı yoksa sessizce atlar.
    why: "duygu klibi (public/clips) depoda yok",
    test: (text, url) => /status of 404/.test(text) && /\/clips\/[a-z_]+\.mp3/.test(url),
  },
];

/**
 * Sayfadaki konsol hatalarını ve yakalanmamış istisnaları toplar.
 * Testin sonunda `expectNoErrors()` çağrılır.
 */
export function watchConsole(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const url = msg.location().url ?? "";
    if (ALLOWED.some((a) => a.test(msg.text(), url))) return;
    errors.push(`${msg.text()}${url ? `  (${url})` : ""}`);
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  return {
    errors,
    expectNoErrors: () => expect(errors, "konsol hatası olmamalı").toEqual([]),
  };
}

/** Oturum API'si üzerinden hazır bir karne oluşturur; id döner. Kayıt için önce açık rıza verilir (çerez bağlamda kalır). */
export async function createSession(request: APIRequestContext, scenarioId = "zk-kritik-baba") {
  expect((await request.post("/api/consent", { data: { processing: true, transfer: true } })).status()).toBe(201);
  const dialogue = [{ speaker: "user", text: "Merhaba, ben Ayşe.", t: 1000 }];
  const metrics = { measured: false, speakingTimeSec: 0, wpm: 0, longPauses: { count: 0, items: [] }, fillers: { total: 0, perMin: 0, byWord: {}, at: [] }, moodCurve: [] };
  // Gerçek akıştaki gibi: karne /api/evaluate'ten (mock değerlendirici) gelir; kayıt sunucunun mührünü ister.
  const ev = await request.post("/api/evaluate", { data: { scenarioId, dialogue, metrics } });
  expect(ev.status()).toBe(200);
  const res = await request.post("/api/sessions", {
    data: { scenarioId, inputMode: "text", dialogue, metrics, evaluation: await ev.json(), seal: ev.headers()["x-prova-karne-muhru"] },
  });
  expect(res.status()).toBe(201);
  return ((await res.json()) as { id: string }).id;
}

/**
 * Mock STT'de "sıradaki cümleyi söylemiş gibi yap" düğmesi ile n tur konuşur.
 * Chrome'un sahte mikrofonu periyodik bip çalar; mock STT'nin VAD'ı bunu da konuşma sayıp ek tur üretebilir.
 * Bu yüzden "tam n" değil "en az n" yeni satır beklenir.
 */
export async function speakMockTurns(page: Page, n: number) {
  const users = page.getByTestId("line-user");
  const chars = page.getByTestId("line-character");
  const u0 = await users.count();
  const c0 = await chars.count();
  for (let i = 1; i <= n; i++) {
    await page.getByTestId("mock-say").click();
    await expect.poll(() => users.count(), { timeout: 15_000 }).toBeGreaterThanOrEqual(u0 + i);
    await expect.poll(() => chars.count(), { timeout: 20_000 }).toBeGreaterThanOrEqual(c0 + i);
  }
}

export const SCENARIOS = [
  { id: "zk-kritik-baba", mode: "zor-konusma", title: "Yoğun bakımdaki baba", character: "Elif" },
  { id: "zk-ofkeli-ogul", mode: "zor-konusma", title: "Ertelenen ameliyat", character: "Derya" },
  { id: "sahne-tanit", mode: "sahne", title: "Kendinizi tanıtın", character: null },
  { id: "sahne-star", mode: "sahne", title: "Zorlandığınız bir proje", character: null },
  { id: "satis-b2b-yazilim", mode: "satis", title: "Filo yönetim yazılımı", character: "Selin" },
] as const;

/** "Konuşmayı başlat"a basar ve 3-2-1 geri sayımının bitmesini bekler (konuşma gerçekten başlamış olur). */
export async function begin(page: Page) {
  await page.getByTestId("begin").click();
  await expect(page.getByTestId("countdown")).toBeVisible();
  await expect(page.getByTestId("countdown")).toBeHidden({ timeout: 15_000 }); // 3 sn sayım; yük altında ilk derleme gecikebiliyor
}

/** Bu sayfanın tarayıcı bağlamını eğitmen rolüne geçirir (şifresiz rol girişi). */
export async function asInstructor(page: Page, name = "Test Hoca") {
  // Eğitmen yetkisi sunucunun imzaladığı çerezle gelir (lib/role-auth.ts); elle yazılan rol çerezi yetmez.
  // Geliştirmede eğitmen girişi şifresizdir. page.request tarayıcı bağlamıyla aynı çerez deposunu kullanır.
  const res = await page.request.post("/api/role", { data: { role: "egitmen", name } });
  expect(res.status()).toBe(200);
}

/** Karnedeki "Kendini ne kadar hazır hissettin?" sorusunu cevaplar; ayrıntılar ancak bundan sonra görünür. */
export async function answerSurvey(page: Page, value = 3) {
  await page.getByTestId(`self-rating-${value}`).click();
}
