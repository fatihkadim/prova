import type { Metadata } from "next";
import { Ambient } from "@/components/Ambient";
import { Spotlight } from "@/components/Spotlight";
import { MotionGuard } from "@/components/MotionGuard";
import { NavProgress } from "@/components/NavProgress";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieNotice } from "@/components/CookieNotice";
import { Suspense } from "react";
import "./globals.css";
import { Newsreader } from "next/font/google";

// Açık temanın (kâğıt) serif başlık yazısı; Türkçe harfler için latin-ext.
const serif = Newsreader({ subsets: ["latin", "latin-ext"], weight: ["400"], style: ["normal", "italic"], variable: "--font-serif", display: "swap" });

export const metadata: Metadata = {
  title: "Prova — Türkçe İletişim Becerisi Koçu",
  description: "Zor konuşmaları ve sunumları sesli olarak prova edin.",
};

// İlk boyamadan önce kayıtlı temayı uygula (yanıp sönmeyi önler). Varsayılan: koyu.
const themeScript = `(function(){try{var t=localStorage.getItem("prova-theme");document.documentElement.dataset.theme=t==="light"?"light":"dark"}catch(e){document.documentElement.dataset.theme="dark"}})()`;

// Açılış animasyonu sekme başına bir kez: daha önce gösterildiyse ilk boyamadan önce kapatılır (yanıp sönmez).
const splashScript = `(function(){var d=document.documentElement;try{if(sessionStorage.getItem("prova-acilis")){d.dataset.splash="off";return}sessionStorage.setItem("prova-acilis","1")}catch(e){}d.style.setProperty("--splash-k",String(28/(3*Math.max(innerWidth,innerHeight,1))))})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" data-theme="dark" className={serif.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: splashScript }} />
      </head>
      {/* suppressHydrationWarning: tarayıcı eklentileri (ör. ColorZilla'nın cz-shortcut-listen) body'ye öznitelik ekliyor */}
      <body className="min-h-screen font-sans antialiased" suppressHydrationWarning>
        {/* Açılış: faviconun noktası ortada belirir, rengi büyüyüp ekranı kaplar, saydamlaşırken site görünür (globals.css .splash). */}
        <div className="splash" aria-hidden data-testid="splash">
          <div className="splash-dot" />
          <div className="splash-fill" />
        </div>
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
