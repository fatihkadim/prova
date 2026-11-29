import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // E2E sunucusu (playwright.config.ts) ayrı klasöre derler; aynı anda açık dev sunucusunun .next'ini bozmaz.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Sunucu tarafı paketler (route handler'larda kullanılır)
  serverExternalPackages: ["ws"],
  // "X-Powered-By: Next.js" başlığı gönderilmesin (sürüm/altyapı bilgisi sızdırmaz).
  poweredByHeader: false,
  // public/ altındaki karakter görselleri ve ses klipleri varsayılanda her açılışta yeniden doğrulanıyordu.
  // Bir gün önbellekte kalsın; sonra arka planda tazelensin (dosya adı değişmeden güncellenirse en geç ertesi gün görünür).
  async headers() {
    const cache = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
    // Güvenlik ve gizlilik başlıkları (her sayfa ve uç):
    // - Başka bir site Prova'yı çerçeve içinde açıp rıza/karne ekranında tıklatamasın (clickjacking).
    // - Karne adresi (/report/<id>) dış sitelere Referer ile gitmesin.
    // - Kamera ve mikrofonu yalnızca Prova'nın kendisi isteyebilsin; konum, ödeme vb. hiç istenemesin.
    // Not: script/bağlantı kaynaklarını kısıtlayan tam CSP yok; canlı ses (OpenAI/Freya), santral ve MediaPipe CDN'leri ayrıca listelenmeli.
    const security = [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "same-origin" },
      { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), display-capture=(), browsing-topics=()" },
      ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
    ];
    return [
      { source: "/:path*", headers: security },
      { source: "/characters/:path*", headers: cache },
      { source: "/clips/:path*", headers: cache },
      { source: "/worklets/:path*", headers: cache },
    ];
  },
  webpack: (config, { dev }) => {
    if (dev) {
      // Next'in varsayılan yok sayma kuralına (node_modules, .git, .next) eklenenler:
      // - data/sessions: "Bitir" oturumu buraya yazar; izleyici yeniden derleyince karneye yönlendirme yarıda kalıyordu.
      // - .next-*: E2E sunucusunun ayrı derleme klasörü; açık dev sunucusunu tetiklememeli.
      // - data/scenarios-custom: eğitmen senaryosu kaydedilince sayfa yeniden derlenmesin (çalışma anında okunur).
      const base = config.watchOptions?.ignored;
      const extra = /(^|\/)(data\/sessions|data\/scenarios-custom|\.next-[^/]+)(\/|$)/;
      config.watchOptions = {
        ...config.watchOptions,
        ignored: base instanceof RegExp ? new RegExp(`${base.source}|${extra.source}`) : extra,
      };
    }
    return config;
  },
};

export default nextConfig;
