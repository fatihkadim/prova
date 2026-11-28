"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { saveRole } from "@/lib/role";
import { startNavProgress } from "@/lib/nav-progress";
import { Opening } from "@/components/Opening";

export default function GirisPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  // Hangi düğmeye basıldı: yeni sayfa açılana kadar o düğme "Açılıyor…" der
  const [going, setGoing] = useState<"ogrenci" | "egitmen" | null>(null);
  const [pending, startTransition] = useTransition();
  const busy = pending && going !== null;

  const go = (who: "ogrenci" | "egitmen", url: string) => {
    setGoing(who);
    startNavProgress();
    startTransition(() => {
      router.push(url);
      router.refresh();
    });
  };

  const asStudent = () => {
    saveRole("ogrenci");
    go("ogrenci", "/");
  };

  const asInstructor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Karnede görünecek adınızı yazın.");
      return;
    }
    saveRole("egitmen", name);
    go("egitmen", "/egitmen");
  };

  return (
    <>
      <TopBar />
      <main className="mx-auto box-content max-w-page px-6 pb-24 pt-12">
        <h1 className="text-shine text-4xl font-semibold tracking-tight">Nasıl gireceksiniz?</h1>
        <p className="mt-3 text-muted">Deneme sürümü: şifre yok, rolü istediğiniz zaman değiştirebilirsiniz.</p>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <section className="card flex flex-col p-8" data-testid="role-student">
            <h2 className="text-2xl font-semibold">Kullanıcıyım</h2>
            <p className="mt-2 flex-1 text-muted">Senaryo seç, sesli ya da yazılı prova yap, karneni gör.</p>
            <button type="button" className="btn-primary mt-6 self-start" onClick={asStudent} disabled={busy} aria-busy={busy && going === "ogrenci"} data-testid="enter-student">
              {busy && going === "ogrenci" ? <Opening /> : "Kullanıcı olarak gir"}
            </button>
          </section>

          <form className="card flex flex-col p-8" onSubmit={asInstructor} data-testid="role-instructor">
            <h2 className="text-2xl font-semibold">Eğitmenim</h2>
            <p className="mt-2 text-muted">Kullanıcıların karnelerini incele, düzelt ve onayla.</p>
            <label className="mt-6 text-sm font-semibold" htmlFor="egitmen-adi">Adınız</label>
            <input
              id="egitmen-adi"
              className="glass mt-2 rounded-xl px-4 py-3"
              placeholder="Ayşe Yılmaz"
              value={name}
              maxLength={60}
              onChange={(e) => { setName(e.target.value); setError(""); }}
              data-testid="instructor-name"
            />
            {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
            <button type="submit" className="btn-outline mt-6 self-start" disabled={busy} aria-busy={busy && going === "egitmen"} data-testid="enter-instructor">
              {busy && going === "egitmen" ? <Opening /> : "Eğitmen olarak gir"}
            </button>
          </form>
        </div>
      </main>
    </>
  );
}
