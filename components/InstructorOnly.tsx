import Link from "next/link";
import { TopBar } from "./TopBar";

/** Eğitmen sayfası eğitmen olarak girilmeden açılırsa gösterilir. */
export function InstructorOnly() {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-xl px-6 py-16 text-center" data-testid="instructor-only">
        <h1 className="text-2xl font-semibold">Bu sayfa eğitmenler için</h1>
        <p className="mt-3 text-muted">Karneleri onaylamak için eğitmen olarak giriş yapın.</p>
        <Link href="/giris" className="btn-primary mt-6 inline-block">Giriş ekranına git</Link>
      </main>
    </>
  );
}
