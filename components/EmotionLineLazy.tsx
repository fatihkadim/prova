"use client";
// Duygu çizgisi grafiği (recharts, ~420 KB ham) ilk yüklemeye girmesin: sayfa açılınca ayrı parça olarak gelir.
// Yüklenene kadar aynı yükseklikte boş bir kart durur, sayfa zıplamaz.
import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { EmotionLine as EmotionLineType } from "./EmotionLine";

type Props = ComponentProps<typeof EmotionLineType>;

const Chart = dynamic(() => import("./EmotionLine").then((m) => m.EmotionLine), {
  ssr: false,
  loading: () => null,
});

export function EmotionLine(props: Props) {
  // Başlık + grafik + alt bilgi için yaklaşık yer (karnede ölçülen: grafik + ~118 px)
  const reserve = (props.height ?? 160) + 118;
  return (
    <div style={{ minHeight: reserve }}>
      <Chart {...props} />
    </div>
  );
}
