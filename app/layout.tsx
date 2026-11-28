import type { Metadata } from "next";
import { Ambient } from "@/components/Ambient";
import { Spotlight } from "@/components/Spotlight";
import { MotionGuard } from "@/components/MotionGuard";
import { NavProgress } from "@/components/NavProgress";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieNotice } from "@/components/CookieNotice";
import { Suspense } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Prova — Türkçe İletişim Becerisi Koçu",
  description: "Zor konuşmaları ve sunumları sesli olarak prova edin.",
};

// İlk boyamadan önce kayıtlı temayı uygula (yanıp sönmeyi önler). Varsayılan: koyu.
const themeScript = `(function(){try{var t=localStorage.getItem("prova-theme");document.documentElement.dataset.theme=t==="light"?"light":"dark"}catch(e){document.documentElement.dataset.theme="dark"}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      {/* suppressHydrationWarning: tarayıcı eklentileri (ör. ColorZilla'nın cz-shortcut-listen) body'ye öznitelik ekliyor */}
      <body className="min-h-screen font-sans antialiased" suppressHydrationWarning>
        <Ambient />
        <Spotlight />
        <MotionGuard />
        {/* useSearchParams Suspense ister; gösterge sayfa içeriğini hiç bekletmez */}
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        {children}
        <SiteFooter />
        <CookieNotice />
      </body>
    </html>
  );
}
