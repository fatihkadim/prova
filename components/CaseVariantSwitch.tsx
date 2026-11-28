"use client";
// Vaka sayfasında kadın/erkek seçimi: iki kişinin sayfası da sunucuda bir kez çizilir, seçim burada anında değişir.
// Önceden her tıklama sunucuda sayfayı yeniden çizdiriyordu (geliştirmede derleme + animasyonlar baştan) → yavaş geçiş.
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Ctx = { selected: string; select: (id: string, href: string) => void };
const VariantCtx = createContext<Ctx | null>(null);

export function useCaseVariant() {
  return useContext(VariantCtx);
}

export function CaseVariantSwitch({ initial, variants }: { initial: string; variants: Record<string, ReactNode> }) {
  const [selected, setSelected] = useState(initial);
  const select = useCallback((id: string, href: string) => {
    setSelected(id);
    // Adres çubuğu da güncellenir: yenileyince / paylaşınca aynı kişi açılır.
    window.history.replaceState(window.history.state, "", href);
  }, []);
  return (
    <VariantCtx.Provider value={{ selected, select }}>
      {variants[selected] ?? variants[initial]}
    </VariantCtx.Provider>
  );
}
