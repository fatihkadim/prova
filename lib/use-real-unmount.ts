"use client";
// Yalnızca bileşen GERÇEKTEN kaldırılınca çalışan temizlik.
// Neden: React, geliştirmede Fast Refresh'te (sunucu yeni bir API ucunu ilk kez derleyince tarayıcıya gelir) ve
// StrictMode'da efektleri durumu koruyarak "temizle + yeniden kur" diye yeniden çalıştırır. Boş bağımlılıklı
// `useEffect(() => () => temizle(), [])` o anda da çalışır: prova ortasında mikrofon izi durur, canlı yazıya
// çevirme kapanır, geri sayım zamanlayıcıları iptal olur; ekran ise hâlâ "dinliyorum" der.
// Burada temizlik bir sonraki görev döngüsüne ertelenir; o arada efekt yeniden kurulduysa (Fast Refresh/StrictMode)
// temizlik yapılmaz, kurulmadıysa (sayfadan çıkıldı) yapılır.
import { useEffect, useRef } from "react";

export function useRealUnmount(cleanup: () => void) {
  const fn = useRef(cleanup);
  const mounted = useRef(false);
  useEffect(() => {
    fn.current = cleanup;
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      window.setTimeout(() => {
        if (!mounted.current) fn.current();
      }, 0);
    };
  }, []);
}
