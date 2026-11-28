import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // E2E sunucusu (playwright.config.ts) ayrı klasöre derler; aynı anda açık dev sunucusunun .next'ini bozmaz.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Sunucu tarafı paketler (route handler'larda kullanılır)
  serverExternalPackages: ["ws"],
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
