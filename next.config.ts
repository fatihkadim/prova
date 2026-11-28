import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Sunucu tarafı paketler (route handler'larda kullanılır)
  serverExternalPackages: ["ws"],
};

export default nextConfig;
