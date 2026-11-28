import Link from "next/link";
import type { Metadata } from "next";
import { TopBar } from "@/components/TopBar";
import { FaqBrowser } from "@/components/FaqBrowser";
import { FAQ } from "@/lib/faq";

export const metadata: Metadata = {
  title: "Sıkça Sorulan Sorular — Prova",
  description: "Prova nasıl çalışır, karne nasıl hazırlanır, verilerim nasıl korunur? En çok sorulan 15 soru ve cevabı.",
};

// Arama motorları için yapılandırılmış veri (schema.org FAQPage). İçerik sabittir; kullanıcı girdisi yoktur.
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

export default function SssPage() {
  return (
    <>
      <TopBar />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <main className="mx-auto box-content max-w-3xl px-6 pb-24 pt-12 md:pt-16">
        <span className="reveal chip text-muted" style={{ "--i": 0 } as React.CSSProperties}>
          <span className="h-1.5 w-1.5 rounded-full bg-fg" />
          Yardım
        </span>
        <h1 className="reveal text-shine mt-5 text-4xl font-semibold tracking-tight md:text-6xl" style={{ "--i": 1 } as React.CSSProperties}>
          Sıkça sorulan sorular
        </h1>
        <p className="reveal mt-4 max-w-xl text-lg text-muted" style={{ "--i": 2 } as React.CSSProperties}>
          Prova&apos;yı ilk kez kullananların en çok merak ettikleri. Aradığınızı bulamazsanız sayfanın sonundaki bağlantılara bakın.
        </p>

        <FaqBrowser />

        <section className="reveal card mt-12 grid gap-4 p-6 md:grid-cols-[1fr_auto] md:items-center md:p-8" style={{ "--i": 6 } as React.CSSProperties}>
          <div>
            <h2 className="text-xl font-semibold">Sorunuz burada yok mu?</h2>
            <p className="mt-1.5 text-sm text-muted">Verilerinizle ilgili her şey ayrıntılı metinlerde. Ekranları tanımak için sağ üstteki “?” düğmesiyle sayfa turunu açabilirsiniz.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/kvkk" className="btn-outline">KVKK</Link>
            <Link href="/gizlilik" className="btn-outline">Gizlilik</Link>
            <Link href="/cerezler" className="btn-outline">Çerezler</Link>
          </div>
        </section>
      </main>
    </>
  );
}
