"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { startNavProgress } from "@/lib/nav-progress";
import { Opening } from "@/components/Opening";

type InstructorMode = "sifreli" | "sifresiz" | "kapali";

export default function GirisPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [studentError, setStudentError] = useState("");
  // Eğitmen girişinin sunucudaki durumu: şifreli, şifresiz (yalnız geliştirme) ya da kapalı
  const [mode, setMode] = useState<InstructorMode | null>(null);
  // Hangi düğmeye basıldı: yeni sayfa açılana kadar o düğme "Açılıyor…" der
  const [going, setGoing] = useState<"ogrenci" | "egitmen" | null>(null);
  const [sending, setSending] = useState(false);
  const [pending, startTransition] = useTransition();
  const busy = sending || (pending && going !== null);

  useEffect(() => {
    let live = true;
    fetch("/api/role", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { instructor?: InstructorMode } | null) => {
        if (live && d?.instructor) setMode(d.instructor);
      })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  const go = (who: "ogrenci" | "egitmen", url: string) => {
    setGoing(who);
    startNavProgress();
    startTransition(() => {
      router.push(url);
      router.refresh();
    });
  };

  /** Rolü sunucuya bildirir; çerezleri sunucu yazar (eğitmen yetkisi imzalı, httpOnly çerezdedir). */
  const login = async (body: Record<string, string>): Promise<string | null> => {
    setSending(true);
    try {
      const r = await fetch("/api/role", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (r.ok) return null;
      const d = (await r.json().catch(() => null)) as { error?: string } | null;
      return d?.error ?? "Giriş yapılamadı. Lütfen tekrar deneyin.";
    } catch {
      return "Sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin.";
    } finally {
      setSending(false);
    }
  };

  const asStudent = async () => {
    setStudentError("");
    const err = await login({ role: "ogrenci" });
    if (err) return setStudentError(err);
    go("ogrenci", "/");
  };

  const asInstructor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Karnede görünecek adınızı yazın.");
      return;
    }
    if (mode === "sifreli" && !password) {
      setError("Eğitmen şifresini yazın.");
      return;
    }
    const err = await login({ role: "egitmen", name: name.trim(), password });
    if (err) {
      setPassword("");
      return setError(err);
    }
    go("egitmen", "/egitmen");
  };

  return (
    <>
      <TopBar />
      <main className="mx-auto box-content max-w-page px-6 pb-24 pt-12">
        <h1 className="text-shine text-4xl font-semibold tracking-tight">Nasıl gireceksiniz?</h1>
        <p className="mt-3 text-muted">Kullanıcı girişi serbesttir. Eğitmen girişi, karnelere erişim verdiği için sunucuda doğrulanır.</p>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <section className="card flex flex-col p-8" data-testid="role-student">
            <h2 className="text-2xl font-semibold">Kullanıcıyım</h2>
            <p className="mt-2 flex-1 text-muted">Senaryo seç, sesli ya da yazılı prova yap, karneni gör.</p>
            {studentError && <p className="mt-2 text-sm text-red-500" role="alert">{studentError}</p>}
            <button type="button" className="btn-primary mt-6 self-start" onClick={asStudent} disabled={busy} aria-busy={busy && going === "ogrenci"} data-testid="enter-student">
              {busy && going === "ogrenci" ? <Opening /> : "Kullanıcı olarak gir"}
            </button>
          </section>

          <form className="card flex flex-col p-8" onSubmit={asInstructor} data-testid="role-instructor">
            <h2 className="text-2xl font-semibold">Eğitmenim</h2>
            <p className="mt-2 text-muted">Kullanıcıların karnelerini incele, düzelt ve onayla.</p>
            {mode === "kapali" ? (
              <p className="mt-6 text-sm text-muted" data-testid="instructor-closed">
                Eğitmen girişi bu sunucuda kapalı. Yönetici eğitmen şifresini tanımladığında açılır.
              </p>
            ) : (
              <>
                <label className="mt-6 text-sm font-semibold" htmlFor="egitmen-adi">Adınız</label>
                <input
                  id="egitmen-adi"
                  className="glass mt-2 rounded-xl px-4 py-3"
                  placeholder="Ayşe Yılmaz"
                  value={name}
                  maxLength={60}
                  autoComplete="name"
                  onChange={(e) => { setName(e.target.value); setError(""); }}
                  data-testid="instructor-name"
                />
                {mode === "sifreli" && (
                  <>
                    <label className="mt-4 text-sm font-semibold" htmlFor="egitmen-sifre">Eğitmen şifresi</label>
                    <input
                      id="egitmen-sifre"
                      type="password"
                      className="glass mt-2 rounded-xl px-4 py-3"
                      value={password}
                      maxLength={200}
                      autoComplete="current-password"
                      onChange={(e) => { setPassword(e.target.value); setError(""); }}
                      data-testid="instructor-password"
                    />
                  </>
                )}
                {mode === "sifresiz" && (
                  <p className="mt-3 text-xs text-muted">Geliştirme ortamı: eğitmen şifresi tanımlı değil, şifresiz girilir. Yayında şifre zorunludur.</p>
                )}
                {error && <p className="mt-2 text-sm text-red-500" role="alert">{error}</p>}
                <button type="submit" className="btn-outline mt-6 self-start" disabled={busy || mode === null} aria-busy={busy && going === "egitmen"} data-testid="enter-instructor">
                  {busy && going === "egitmen" ? <Opening /> : "Eğitmen olarak gir"}
                </button>
              </>
            )}
          </form>
        </div>
      </main>
    </>
  );
}
