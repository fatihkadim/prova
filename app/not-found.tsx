import Link from "next/link";
import { TopBar } from "@/components/TopBar";

export default function NotFound() {
  return (
    <>
      <TopBar />
      <main className="mx-auto flex max-w-xl flex-col items-center gap-4 px-6 py-24 text-center">
        <h1 className="text-3xl font-extrabold">Sayfa bulunamadı</h1>
        <p className="text-muted">Aradığınız oturum ya da sayfa yok. Kayıtlı oturumlar yalnızca bu bilgisayarda saklanır.</p>
        <Link href="/" className="btn-primary">Ana sayfaya dön</Link>
      </main>
    </>
  );
}
