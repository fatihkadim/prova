"use client";
// Kullanıcının kendi senaryosu: ne prova etmek istediğini anlatır → yapay zekâ karakteri ve durumu yazar →
// kullanıcı önizlemeye bakıp hemen sesli ya da yazılı prova eder. Senaryo yalnızca bu cihaza görünür.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Mode, Scenario } from "@/lib/types";
import { contextOf, USER_TYPES, userType, type ScenarioContext } from "@/lib/scenarios/contexts";
import { CharacterAvatar } from "./CharacterAvatar";

const GROUPS: { mode: Mode; label: string }[] = [
  { mode: "zor-konusma", label: "Zor konuşma" },
  { mode: "satis", label: "İkna ve satış" },
  { mode: "sahne", label: "Mülakat" },
];

const DIFF: { id: "sakin" | "endiseli" | "ofkeli"; label: string }[] = [
  { id: "sakin", label: "Sakin" },
  { id: "endiseli", label: "Endişeli" },
  { id: "ofkeli", label: "Öfkeli" },
];

const seg = (active: boolean) => `rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${active ? "bg-fg text-bg" : "text-muted hover:text-fg"}`;

export function MyScenarioCreator({ initial, hasConsent, initialType }: { initial: Scenario[]; hasConsent: boolean; initialType?: string }) {
  const router = useRouter();
  const [kind, setKind] = useState<ScenarioContext>(userType(initialType)?.id ?? "satis");
  const [description, setDescription] = useState("");
  const [gender, setGender] = useState<"kadin" | "erkek">("kadin");
  const [difficulty, setDifficulty] = useState<"sakin" | "endiseli" | "ofkeli">("endiseli");
  const [duration, setDuration] = useState(8);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Scenario | null>(null);
  const [mine, setMine] = useState<Scenario[]>(initial);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!busy) return;
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [busy]);

  const k = userType(kind)!;
  const interview = k.mode === "sahne";
  const tooShort = description.trim().length < 20;

  async function create() {
    setBusy(true);
    setElapsed(0);
    setError(null);
    setCreated(null);
    try {
      const res = await fetch("/api/my-scenarios", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: kind, description: description.trim(), gender, ...(interview ? {} : { difficulty }), durationMin: duration }),
      });
      const body = (await res.json().catch(() => null)) as { scenario?: Scenario; error?: string } | null;
      if (!res.ok || !body?.scenario) {
        setError(body?.error ?? "Senaryo oluşturulamadı. Tekrar deneyin.");
        return;
      }
      setCreated(body.scenario);
      setMine((m) => [body.scenario!, ...m.filter((x) => x.id !== body.scenario!.id)]);
      window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch {
      setError("Bağlantı sorunu: senaryo oluşturulamadı.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (confirmDelete !== id) return setConfirmDelete(id);
    setConfirmDelete(null);
    const res = await fetch(`/api/my-scenarios?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) return setError("Senaryo silinemedi.");
    setMine((m) => m.filter((x) => x.id !== id));
    if (created?.id === id) setCreated(null);
    router.refresh();
  }

  if (!hasConsent) {
    return (
      <div className="card p-6 text-center" data-testid="my-scenario-consent">
        <p className="font-semibold">Önce aydınlatma metnini onaylayın</p>
        <p className="mt-1 text-sm text-muted">Senaryonuz yapay zekâyla yazılır; bunun için açık rızanız gerekiyor.</p>
        <Link href={`/onay?next=${encodeURIComponent("/senaryo-olustur")}`} className="btn-primary mt-4 inline-flex px-5 py-2">Onay ekranına git</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="card p-6 md:p-8" data-testid="my-scenario-form">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">1 · Ne tür bir konuşma?</p>
        <div className="mt-3 flex flex-col gap-4" role="radiogroup" aria-label="Konuşma türü">
          {GROUPS.map((g) => (
            <div key={g.mode}>
              <p className="mb-2 text-xs font-semibold text-muted">{g.label}</p>
              <div className="grid gap-3 md:grid-cols-3">
                {USER_TYPES.filter((t) => t.mode === g.mode).map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    role="radio"
                    aria-checked={kind === x.id}
                    onClick={() => setKind(x.id)}
                    data-testid={`my-kind-${x.id}`}
                    data-no-progress
                    className={`rounded-2xl border p-4 text-left transition-colors ${kind === x.id ? "border-fg bg-glass-strong" : "border-glass-border opacity-75 hover:opacity-100"}`}
                  >
                    <span className="block font-semibold">{kind === x.id ? "✓ " : ""}{x.title}</span>
                    <span className="mt-1 block text-sm text-muted">{x.detail}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <label className="mt-6 block">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">2 · Durumu kendi cümlelerinizle anlatın</span>
          <textarea
            className="glass mt-2 block min-h-32 w-full resize-y rounded-2xl px-4 py-3 text-sm leading-relaxed"
            value={description}
            maxLength={2000}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={interview ? "Hangi şirket ya da sektör, hangi pozisyon, sizin geçmişiniz ne, en çok neyden çekiniyorsunuz?" : "Kiminle konuşacaksınız, konu ne, karşınızdaki nasıl biri, sizi en çok ne zorluyor?"}
            data-testid="my-description"
          />
        </label>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">Örnekler:</span>
          {k.examples.map((ex, i) => (
            <button key={i} type="button" className="chip cursor-pointer text-left text-xs hover:text-fg" onClick={() => setDescription(ex)} data-no-progress data-testid={`my-example-${i}`}>
              {ex.split(/[.;]/)[0]!.slice(0, 60)}…
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">3 · {interview ? "Mülakatçı" : "Karşınızdaki kişi"}</p>
            <div className="glass mt-2 inline-flex rounded-full p-1" role="radiogroup" aria-label="Karşınızdaki kişi">
              {(["kadin", "erkek"] as const).map((g) => (
                <button key={g} type="button" role="radio" aria-checked={gender === g} className={seg(gender === g)} onClick={() => setGender(g)} data-no-progress>{g === "kadin" ? "Kadın" : "Erkek"}</button>
              ))}
            </div>
          </div>
          {!interview && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Başlangıçta</p>
            <div className="glass mt-2 inline-flex rounded-full p-1" role="radiogroup" aria-label="Başlangıç hâli">
              {DIFF.map((d) => (
                <button key={d.id} type="button" role="radio" aria-checked={difficulty === d.id} className={seg(difficulty === d.id)} onClick={() => setDifficulty(d.id)} data-no-progress>{d.label}</button>
              ))}
            </div>
          </div>
          )}
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Süre</p>
            <div className="glass mt-2 inline-flex rounded-full p-1" role="radiogroup" aria-label="Süre">
              {[5, 8, 10].map((d) => (
                <button key={d} type="button" role="radio" aria-checked={duration === d} className={seg(duration === d)} onClick={() => setDuration(d)} data-no-progress>{d} dk</button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button type="button" className="btn-coral px-6 py-3" onClick={create} disabled={busy || tooShort} data-testid="my-create">
            {busy ? `Senaryonuz yazılıyor… ${elapsed} sn` : "Senaryomu oluştur"}
          </button>
          {tooShort && !busy && <span className="text-sm text-muted">Durumu en az bir iki cümleyle anlatın.</span>}
          {busy && <span className="text-sm text-muted">{interview ? "Şirket, pozisyon, mülakatçı ve size özel sorular hazırlanıyor (genelde 20–40 sn)." : "Karakter, geçmişi, gizli bilgileri ve soruları yazılıyor (genelde 20–40 sn)."}</span>}
        </div>
        {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-900" role="alert" data-testid="my-error">{error}</p>}
      </section>

      {created && (
        <section ref={resultRef} className="card p-6 md:p-8" data-testid="my-result">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Senaryonuz hazır</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight" data-testid="my-result-title">{created.title}</h2>
          <p className="mt-2 leading-relaxed">{created.brief}</p>
          <p className="mt-2 text-sm text-muted">Rolünüz: {created.learnerRole}</p>
          {created.character && (
            <div className="mt-5 flex items-start gap-4 rounded-2xl border border-glass-border p-4">
              <CharacterAvatar name={created.character.name} avatar={created.character.avatar} emotion={created.character.startEmotion} alt={created.character.name} className="h-16 w-16 shrink-0 ring-1 ring-glass-border" />
              <div className="min-w-0">
                <p className="font-semibold">{created.character.name}, {created.character.age} · <span className="font-normal text-muted">{created.character.relation}</span></p>
                {created.character.quote && <p className="mt-1 italic">“{created.character.quote}”</p>}
                {created.character.backstory && <p className="mt-1 text-sm text-muted">{created.character.backstory}</p>}
              </div>
            </div>
          )}
          {created.counterparts?.[0] && !created.character && (
            <div className="mt-5 flex items-start gap-4 rounded-2xl border border-glass-border p-4">
              <CharacterAvatar name={created.counterparts[0].name} avatar={created.counterparts[0].avatar} emotion="sakin" alt={created.counterparts[0].name} className="h-16 w-16 shrink-0 ring-1 ring-glass-border" />
              <div className="min-w-0">
                <p className="font-semibold">{created.counterparts[0].name} · <span className="font-normal text-muted">{created.counterparts[0].relation}</span></p>
                {created.question && <p className="mt-1 italic">İlk soru: “{created.question}”</p>}
                <p className="mt-1 text-sm text-muted">Ardından size özel {created.followUps?.length ?? 0} soru daha soracak.</p>
              </div>
            </div>
          )}
          {created.character && <p className="mt-3 text-xs text-muted">Karakterin gizli bilgileri burada gösterilmez; konuşmada doğru soruları sorarsanız açılır.</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href={`/case/${created.id}`} className="btn-primary px-5 py-2.5" data-testid="my-practice">Bu senaryoyla prova et</Link>
            <button type="button" className="btn-outline px-5 py-2.5" onClick={create} disabled={busy} data-testid="my-regenerate">Yeniden oluştur</button>
          </div>
        </section>
      )}

      {mine.length > 0 && (
        <section id="senaryolarim" className="scroll-mt-28" data-testid="my-list">
          <h2 className="text-lg font-semibold">Senaryolarım</h2>
          <p className="text-sm text-muted">Yalnızca bu cihazda siz görürsünüz.</p>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {mine.map((s) => (
              <li key={s.id} className="card flex items-start justify-between gap-3 p-4" data-testid={`my-item-${s.id}`}>
                <div className="min-w-0">
                  <p className="font-semibold">{s.title}</p>
                  <p className="text-xs text-muted">{userType(contextOf(s))?.title} · {s.durationMin} dk{s.character ? ` · ${s.character.name}` : s.counterparts?.[0] ? ` · ${s.counterparts[0].name}` : ""}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Link href={`/case/${s.id}`} className="btn-outline px-3 py-1 text-sm">Prova et</Link>
                  <button type="button" className="px-2 text-sm text-muted hover:text-red-700" onClick={() => remove(s.id)} data-testid={`my-delete-${s.id}`}>
                    {confirmDelete === s.id ? "Emin misiniz?" : "Sil"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
