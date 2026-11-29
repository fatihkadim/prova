// SMOKE-28 Telefon görünümü (390×844): yatay kaydırma yok, ana eylemler kaydırmadan görünür, prova ekranında kartlar üst üste binmez.
import { expect, test, type Page } from "@playwright/test";
import { begin, answerSurvey } from "./helpers";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
async function inViewport(page: Page, testId: string) {
  const box = await page.getByTestId(testId).boundingBox();
  return !!box && box.y >= 0 && box.y + box.height <= 844;
}

test("SMOKE-28 Telefon: ana sayfalar yana taşmaz; Başla ve Bitir kaydırmadan görünür; karakter ve transkript üst üste binmez", async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => sessionStorage.setItem("prova-acilis", "1"));
  for (const url of ["/", "/senaryo-olustur", "/karneler", "/antrenor"]) {
    await page.goto(url);
    await expect(page.locator("h1").first()).toBeVisible({ timeout: 30_000 });
    expect(await noSideScroll(page), url).toBe(true);
  }

  await page.goto("/case/zk-kritik-baba");
  await expect(page.getByTestId("start-text")).toBeVisible({ timeout: 30_000 });
  expect(await noSideScroll(page)).toBe(true);
  // Giriş animasyonu bitince (dönüşüm sabit öğeyi geçici olarak karta bağlar) ekranın altına sabit.
  await expect.poll(() => inViewport(page, "start-voice"), { timeout: 10_000 }).toBe(true);

  await page.goto("/session/zk-kritik-baba?giris=yazi");
  await begin(page);
  await page.getByTestId("text-input").fill("Merhaba, ben Ayşe, babanızın hemşiresiyim.");
  await page.getByTestId("text-send").click();
  await expect(page.getByTestId("line-character")).toHaveCount(1, { timeout: 20_000 });
  expect(await noSideScroll(page)).toBe(true);
  await expect.poll(() => inViewport(page, "finish"), { timeout: 10_000 }).toBe(true);
  const char = (await page.getByTestId("character-panel").boundingBox())!;
  const transcript = (await page.getByTestId("transcript").boundingBox())!;
  expect(char.y + char.height).toBeLessThanOrEqual(transcript.y); // karakter kartı transkriptin üstünde, binmeden

  // Prova ekranından doğrudan geçiş, geliştirmede karne sayfası derlenirken yarıda kalabiliyor (ERR_ABORTED): önce boş sayfa.
  await page.goto("about:blank");
  await page.goto("/report/demo");
  await answerSurvey(page);
  expect(await noSideScroll(page)).toBe(true);
});
