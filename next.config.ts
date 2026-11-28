import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Sunucu tarafı paketler (route handler'larda kullanılır)
  serverExternalPackages: ["ws"],
  webpack: (config, { dev }) => {
    if (dev) {
      // "Bitir" oturumu data/sessions/ altına yazar. Dev izleyicisi bu dosyayı görüp yeniden derleyince
      // karneye yönlendirme yarıda kalıyordu. Next'in varsayılan yok sayma kuralına bu klasörü ekliyoruz.
      const base = config.watchOptions?.ignored;
      const sessions = /(^|\/)data\/sessions(\/|$)/;
      config.watchOptions = {
        ...config.watchOptions,
        ignored: base instanceof RegExp ? new RegExp(`${base.source}|${sessions.source}`) : sessions,
      };
    }
    return config;
  },
};

export default nextConfig;
