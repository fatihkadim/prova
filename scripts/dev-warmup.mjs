// Geliştirme sunucusunu başlatır ve hazır olunca bütün sayfa ve API'leri bir kez açıp derletir ("ısınma").
// Neden: `next dev` her rotayı ilk istek geldiğinde derler; ilk "Başla" 8+ sn bekletiyordu.
// Güvenli: API'lere yanlış yöntem/geçersiz istek gider (405/400). Rota derlenir ama OpenAI/ElevenLabs/Freya ÇAĞRILMAZ.
// Kapatmak için: PROVA_WARMUP=0
import { spawn } from "node:child_process";

/** Isıtılacak adresler. Yeni sayfa/API eklenirse buraya da eklenmeli. */
/** Sıra önemli: kullanıcının ilk gideceği yerler önce (ısınma sürerken site açılırsa da en çok bunlar beklenir). */
export const WARMUP_TARGETS = [
  // Sayfalar (sunucu + tarayıcı paketi birlikte derlenir)
  // İlk ziyaretçi (rol çerezi yok) "/"den girişe yönlenir: ilk derlenen sayfa giriş olmalı.
  // Bu ilk derleme ortak React/Next çalışma zamanını da (~660 modül) derler; sonraki sayfalar çok daha hızlı.
  { method: "GET", path: "/giris" },
  { method: "GET", path: "/icon.svg" }, // sekme simgesi: her sayfada istenir, derlenmemişse ilk sayfayı ~4 sn bekletiyordu
  // Rol çerezi olmadan "/" girişe yönlendirir (middleware) ve ana sayfa derlenmez; çerezle gerçek sayfa açılır.
  { method: "GET", path: "/", cookie: "prova-rol=ogrenci" },
  { method: "GET", path: "/egitmen", cookie: "prova-rol=egitmen" }, // yalnız oturum listesini okur, yazmaz
  { method: "GET", path: "/egitmen/senaryo", cookie: "prova-rol=egitmen" }, // senaryo stüdyosu: yalnız listeyi okur
  { method: "GET", path: "/karneler" }, // yalnız oturum listesini okur, yazmaz
  { method: "GET", path: "/antrenor" }, // kişisel antrenör: yalnız okur, dil modeli çağırmaz (plan istemcide POST ile)
  { method: "GET", path: "/onay" }, // aydınlatma metni + rıza formu (yalnız okur)
  { method: "GET", path: "/kvkk" }, // hukuki metinler: yalnız okur
  { method: "GET", path: "/gizlilik" },
  { method: "GET", path: "/cerezler" },
  { method: "GET", path: "/sss" }, // sıkça sorulan sorular
  { method: "GET", path: "/telefon-botu" }, // eğitmen değilse yalnız uyarı gösterir; santrale bağlanmaz
  { method: "GET", path: "/senaryo-olustur" }, // kullanıcının kendi senaryosu (yalnız okur)
  { method: "GET", path: "/case/zk-kritik-baba" },
  { method: "GET", path: "/session/zk-kritik-baba?giris=ses" },
  { method: "GET", path: "/report/isinma" }, // olmayan oturum → 404: karne sayfası + 404 sayfası derlenir
  { method: "GET", path: "/instructor/isinma" },
  { method: "GET", path: "/clips/isinma.mp3" }, // eksik duygu klibi 404'ü (oturumda ilk turda geliyordu)
  // API'ler: hepsi işleyiciye girmeden ya da doğrulamada döner
  { method: "GET", path: "/api/character" }, // yalnız POST → 405
  { method: "GET", path: "/api/director" }, // yönetmen ajanı: yalnız POST → 405
  { method: "GET", path: "/api/coach" }, // canlı koç: yalnız POST → 405
  { method: "GET", path: "/api/instructor-assist" }, // eğitmen asistanı: yalnız POST → 405
  { method: "GET", path: "/api/tts" },
  { method: "GET", path: "/api/evaluate" },
  { method: "GET", path: "/api/transcribe" },
  { method: "GET", path: "/api/cv" },
  { method: "GET", path: "/api/my-scenarios" }, // çerezsiz → 403, diske yazmaz // CV okuyucu: yalnız POST → 405 (ücretli ajan çağrılmaz)
  { method: "GET", path: "/api/realtime-token" },
  { method: "GET", path: "/api/antrenor" }, // GET: kurala dayalı plan, dil modeli çağrılmaz
  { method: "GET", path: "/api/scenarios" }, // rol çerezi yok → 403, diske yazmaz
  { method: "GET", path: "/api/scenarios/generate" }, // yalnız POST → 405 (ücretli ajan çağrılmaz)
  { method: "GET", path: "/api/scenarios/dry-run" }, // yalnız POST → 405
  { method: "GET", path: "/api/consent" }, // yalnız rıza durumunu okur
  { method: "GET", path: "/api/phone/config" }, // eğitmen çerezi yok → 403; şifre dönmez
  { method: "GET", path: "/api/role" }, // yalnız giriş durumunu okur, çerez yazmaz
  { method: "GET", path: "/api/sessions?id=isinma" }, // geçersiz/olmayan kimlik → 4xx, diske yazmaz
  { method: "GET", path: "/api/sessions/isinma/transcript?format=yok" }, // geçersiz format → 400
  { method: "GET", path: "/api/sessions/isinma/report" }, // olmayan oturum → 404
];

export async function warmup(baseUrl, log = console.log) {
  const t0 = Date.now();
  const results = [];
  for (const t of WARMUP_TARGETS) {
    const s = Date.now();
    try {
      const res = await fetch(baseUrl + t.path, { method: t.method, redirect: "manual", headers: t.cookie ? { cookie: t.cookie } : {} });
      await res.arrayBuffer();
      results.push({ ...t, status: res.status, ms: Date.now() - s });
    } catch (err) {
      results.push({ ...t, status: 0, ms: Date.now() - s, error: String(err) });
    }
  }
  const failed = results.filter((r) => r.status === 0 || r.status >= 500);
  log(`[ısınma] ${results.length} rota ${((Date.now() - t0) / 1000).toFixed(1)} sn'de derlendi${failed.length ? ` · ${failed.length} hata: ${failed.map((f) => f.path).join(", ")}` : ""}`);
  return results;
}

/**
 * Geliştirme sunucusu varsayılan olarak yalnızca bu bilgisayardan erişilebilir (127.0.0.1).
 * Geliştirme modunda eğitmen girişi şifresizdir ve dev:mock herkesin bildiği sabit bir şifreleme anahtarı kullanır;
 * ağdaki başka cihazlar bu sunucuya ulaşamasın. Telefondan denemek için bilerek: npm run dev -- -H 0.0.0.0
 */
export function withLocalHost(args) {
  return args.some((a) => a === "-H" || a === "--hostname" || a.startsWith("--hostname=")) ? args : [...args, "-H", "127.0.0.1"];
}

/** `next dev`i başlatır; "Local: http://..." satırı görülünce ısınmayı arka planda çalıştırır. */
export function runNextDev(env = process.env, args = process.argv.slice(2)) {
  // Windows'ta npx için kabuk gerekir; argümanları tek komut satırı olarak ver (Node DEP0190 uyarısı çıkmasın)
  const cmd = ["npx", "next", "dev", ...withLocalHost(args)].map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(" ");
  const child = spawn(cmd, { env, stdio: ["inherit", "pipe", "inherit"], shell: true });
  let started = false;
  child.stdout.on("data", (buf) => {
    process.stdout.write(buf);
    if (started || env.PROVA_WARMUP === "0") return;
    const m = /Local:\s+(https?:\/\/[^\s]+)/.exec(buf.toString());
    if (m) {
      started = true;
      // "Ready" çıktısından hemen sonra başla; kullanıcı bu sırada siteyi açarsa da sorun olmaz
      setTimeout(() => void warmup(m[1].replace(/\/$/, "")), 300);
    }
  });
  child.on("exit", (code) => process.exit(code ?? 0));
  for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
  return child;
}
