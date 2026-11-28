"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { saveRole } from "@/lib/role";

export default function GirisPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const asStudent = () => {
    saveRole("ogrenci");
    router.push("/");
    router.refresh();
  };

  const asInstructor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Karnede görünecek adınızı yazın.");
      return;
    }
    saveRole("egitmen", name);
    router.push("/egitmen");
    router.refresh();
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
            <button type="button" className="btn-primary mt-6 self-start" onClick={asStudent} data-testid="enter-student">
              Kullanıcı olarak gir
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
            <button type="submit" className="btn-outline mt-6 self-start" data-testid="enter-instructor">
              Eğitmen olarak gir
            </button>
          </form>
        </div>
      </main>
    </>
  );
}
