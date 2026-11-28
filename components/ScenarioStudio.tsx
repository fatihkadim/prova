"use client";
// Senaryo stüdyosu: eğitmen durumu anlatır → ajan yazar → şema denetlenir → simüle öğrenciyle deneme konuşması →
// eğitmen inceler, gerekirse JSON'u düzenler ve kaydeder. Kaydedilmeyen taslak hiçbir öğrenciye görünmez.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Scenario } from "@/lib/types";
import type { DryRunResult } from "@/lib/agents/scenario";
import { DIFFICULTY_LABEL, EMOTION_LABEL, MODE_LABEL } from "@/lib/labels";
import { CharacterAvatar } from "./CharacterAvatar";

type StepState = "bekliyor" | "calisiyor" | "tamam" | "hata";
type Mode = "zor-konusma" | "satis";

const EXAMPLES: Record<Mode, string[]> = {
  "zor-konusma": [
    "Kemoterapiye iyi yanıt vermeyen 58 yaşındaki bir hastanın eşi, tedavinin değiştirileceğini öğrenecek. Eşi çok umutlu ve sürekli internetten okuduklarını soruyor.",
    "Düşüp kalçasını kıran 81 yaşındaki bir hastanın oğlu, annesinin ameliyattan sonra bakımevine gitmesi gerekebileceğini duyunca suçluluk ve öfke hissediyor.",
  ],
  satis: [
    "Bir otel zincirinin satın alma müdürüne enerji tasarrufu sağlayan akıllı termostat satıyorsunuz. Müdür maliyet konusunda çok temkinli ve mevcut tedarikçisinden memnun.",
    "Orta ölçekli bir muhasebe bürosuna bulut tabanlı belge arşivi satıyorsunuz. Büro sahibi veri güvenliğinden endişeli ve teknolojiye mesafeli.",
  ],
};

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; issues?: string[] };
  if (!res.ok) throw new Error([data.error ?? `Hata ${res.status}`, ...(data.issues ?? [])].join(" · "));
  return data;
}

function Step({ state, label, detail }: { state: StepState; label: string; detail?: string }) {
  return (
    <li className="flex items-start gap-3" data-testid="studio-step" data-state={state}>
      <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors duration-500 ${state === "tamam" ? "bg-fg text-bg" : state === "hata" ? "bg-red-500 text-white" : "glass text-muted"}`} aria-hidden>
        {state === "tamam" ? "✓" : state === "hata" ? "!" : state === "calisiyor" ? (
          <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-fg opacity-50" /><span className="relative inline-flex h-2 w-2 rounded-full bg-fg" /></span>
        ) : "·"}
      </span>
      <span className="min-w-0">
        <span className={`block text-sm font-semibold ${state === "bekliyor" ? "text-muted" : ""}`}>{label}</span>
        {detail && <span className="block text-xs text-muted">{detail}</span>}
      </span>
    </li>
  );
}

export function ScenarioStudio({ published }: { published: Scenario[] }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("zor-konusma");
  const [gender, setGender] = useState<"kadin" | "erkek">("kadin");
  const [difficulty, setDifficulty] = useState<"" | Scenario["difficulty"]>("");
  const [duration, setDuration] = useState<number | "">("");
  const [description, setDescription] = useState("");
  const [steps, setSteps] = useState<StepState[]>(["bekliyor", "bekliyor", "bekliyor"]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Scenario | null>(null);
  const [dry, setDry] = useState<DryRunResult | null>(null);
  const [json, setJson] = useState("");
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState<Scenario | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!busy) return;
    const t0 = Date.now();
    const id = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(id);
  }, [busy]);

  const setStep = (i: number, s: StepState) => setSteps((prev) => prev.map((x, j) => (j === i ? s : x)));

  async function runDry(s: Scenario) {
    setStep(2, "calisiyor");
    const r = await postJson<DryRunResult>("/api/scenarios/dry-run", { scenario: s });
    setDry(r);
    setStep(2, r.ok ? "tamam" : "hata");
  }

  async function generate() {
    setBusy(true); setError(null); setDraft(null); setDry(null); setSaved(null); setEditing(false); setElapsed(0);
    setSteps(["calisiyor", "bekliyor", "bekliyor"]);
    try {
      const { scenario } = await postJson<{ scenario: Scenario }>("/api/scenarios/generate", {
        mode, gender, description, ...(difficulty ? { difficulty } : {}), ...(duration ? { durationMin: duration } : {}),
      });
      setStep(0, "tamam");
      setStep(1, "tamam"); // sunucu şemayla doğruladı
      setDraft(scenario);
      setJson(JSON.stringify(scenario, null, 2));
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      await runDry(scenario);
    } catch (e) {
      setSteps((prev) => prev.map((x) => (x === "calisiyor" ? "hata" : x)));
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  /** Düzenlenen JSON'u ayrıştırır; geçersizse hata gösterir. */
  function currentScenario(): Scenario | null {
    if (!editing) return draft;
    try {
      return JSON.parse(json) as Scenario;
    } catch {
      setError("JSON geçersiz: virgül ve tırnakları kontrol edin.");
      return null;
    }
  }

  async function retryDry() {
    const s = currentScenario();
    if (!s) return;
    setBusy(true); setError(null); setElapsed(0);
    try {
      setDraft(s);
      await runDry(s);
    } catch (e) {
      setStep(2, "hata");
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const s = currentScenario();
    if (!s) return;
    setBusy(true); setError(null);
    try {
      const { scenario } = await postJson<{ scenario: Scenario }>("/api/scenarios", { scenario: s });
      setSaved(scenario);
      setDraft(scenario);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (confirmDelete !== id) return setConfirmDelete(id);
    setConfirmDelete(null);
    const res = await fetch(`/api/scenarios?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) setError("Senaryo silinemedi.");
    router.refresh();
  }

  const c = draft?.character;
  const seg = (active: boolean) => `rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${active ? "bg-fg text-bg" : "text-muted hover:text-fg"}`;

  return (
    <div className="flex flex-col gap-6">
      <section className="card p-6 md:p-8" data-testid="studio-form">
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Mod</p>
            <div className="glass mt-2 inline-flex rounded-full p-1" role="radiogroup" aria-label="Mod">
              {(["zor-konusma", "satis"] as const).map((m) => (
                <button key={m} type="button" role="radio" aria-checked={mode === m} className={seg(mode === m)} onClick={() => setMode(m)} data-no-progress>{MODE_LABEL[m]}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Karşıdaki kişi</p>
            <div className="glass mt-2 inline-flex rounded-full p-1" role="radiogroup" aria-label="Karşıdaki kişi">
              {(["kadin", "erkek"] as const).map((g) => (
                <button key={g} type="button" role="radio" aria-checked={gender === g} className={seg(gender === g)} onClick={() => setGender(g)} data-no-progress>{g === "kadin" ? "Kadın" : "Erkek"}</button>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Başlangıç zorluğu</span>
            <select className="glass mt-2 block w-full rounded-2xl px-4 py-2.5 text-sm" value={difficulty} onChange={(e) => setDifficulty(e.target.value as typeof difficulty)} data-testid="studio-difficulty">
              <option value="">Ajan seçsin</option>
              {(["sakin", "endiseli", "ofkeli"] as const).map((d) => <option key={d} value={d}>{DIFFICULTY_LABEL[d]}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Süre</span>
            <select className="glass mt-2 block w-full rounded-2xl px-4 py-2.5 text-sm" value={duration} onChange={(e) => setDuration(e.target.value ? Number(e.target.value) : "")}>
              <option value="">Ajan seçsin</option>
              {[5, 6, 7, 8, 9, 10, 11, 12].map((d) => <option key={d} value={d}>{d} dakika</option>)}
            </select>
          </label>
        </div>

        <label className="mt-6 block">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Durumu kendi cümlelerinizle anlatın</span>
          <textarea
            className="glass mt-2 block min-h-36 w-full resize-y rounded-2xl px-4 py-3 text-sm leading-relaxed"
            value={description}
            maxLength={2000}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Kim, nerede, ne oldu? Karşıdaki kişi neden zorlanıyor? Öğrenci ne başarmalı?"
            data-testid="studio-description"
          />
        </label>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>Gerçek hasta ya da müşteri bilgisi yazmayın; kişisel veriler otomatik maskelenir.</span>
          <span className="tabular-nums">{description.length}/2000</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLES[mode].map((ex, i) => (
            <button key={i} type="button" className="chip text-left text-muted hover:text-fg" onClick={() => setDescription(ex)} data-no-progress>Örnek {i + 1}: {ex.slice(0, 48)}…</button>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="button" className="btn-primary" disabled={busy || description.trim().length < 20} onClick={generate} data-testid="studio-generate" data-no-progress>
            {busy && !draft ? "Üretiliyor…" : draft ? "Yeniden üret" : "Senaryoyu üret"}
          </button>
          {busy && <span className="text-sm text-muted tabular-nums" aria-live="polite">{elapsed} sn</span>}
        </div>
      </section>

      {(busy || draft || error) && (
        <section className="card p-6" data-testid="studio-pipeline">
          <ol className="grid gap-4 md:grid-cols-3">
            <Step state={steps[0]!} label="Ajan senaryoyu yazıyor" detail="Karakter, gizli bilgiler, sorular ve tetikleyiciler" />
            <Step state={steps[1]!} label="Şema denetimi" detail="Alanlar, uzunluklar ve tutarlılık kodla doğrulanır" />
            <Step state={steps[2]!} label="Deneme konuşması" detail="Simüle bir öğrenci karakterle 3 tur konuşur" />
          </ol>
          {error && <p className="mt-4 rounded-2xl border border-red-500/40 px-4 py-3 text-sm" role="alert" data-testid="studio-error">{error}</p>}
        </section>
      )}

      <div ref={resultRef} className="scroll-mt-24">
        {draft && c && (
          <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
            <section className="reveal card p-6" style={{ "--i": 0 } as React.CSSProperties} data-testid="studio-preview">
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip">{MODE_LABEL[draft.mode]}</span>
                <span className="chip text-muted">{DIFFICULTY_LABEL[draft.difficulty]}</span>
                <span className="chip text-muted">{draft.durationMin} dk</span>
                <span className="chip text-muted">{draft.framework}</span>
              </div>
              <h2 className="mt-4 text-2xl font-semibold" data-testid="studio-title">{draft.title}</h2>
              <p className="mt-2 leading-relaxed text-fg/85">{draft.brief}</p>
              <p className="mt-2 text-sm text-muted">Öğrencinin rolü: {draft.learnerRole}</p>
              <div className="mt-5 flex items-center gap-4">
                <CharacterAvatar name={c.name} avatar={c.avatar} emotion={c.startEmotion} alt={c.name} className="h-16 w-16" />
                <div>
                  <p className="font-semibold">{c.name}, {c.age}</p>
                  <p className="text-sm text-muted">{draft.mode === "zor-konusma" ? `hastanın ${c.relation}` : c.relation} · başlangıç: {EMOTION_LABEL[c.startEmotion]}</p>
                </div>
              </div>
              {c.quote && <p className="mt-4 border-l-2 border-fg/30 pl-3 text-sm italic">“{c.quote}”</p>}
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer font-semibold">Gizli bilgiler ({c.hiddenInfo.length}) ve sorular ({c.questions?.length ?? 0})</summary>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">{c.hiddenInfo.map((h, i) => <li key={i}>{h}</li>)}</ol>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-muted">{c.questions?.map((q, i) => <li key={i}>{q}</li>)}</ul>
              </details>
              {draft.medicalFacts && (
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer font-semibold">{draft.mode === "satis" ? "Ürün ve şirket bilgileri" : "Vakanın tıbbi gerçekleri"}</summary>
                  <p className="mt-2 text-muted">{draft.medicalFacts}</p>
                </details>
              )}
            </section>

            <section className="reveal card flex flex-col p-6" style={{ "--i": 1 } as React.CSSProperties} data-testid="studio-dryrun">
              <h2 className="font-semibold">Deneme konuşması</h2>
              {!dry ? (
                <div className="mt-4 flex flex-col gap-3" aria-hidden>
                  {[0, 1, 2, 3].map((i) => <div key={i} className={`shimmer h-10 ${i % 2 ? "ml-10" : "mr-10"}`} />)}
                </div>
              ) : (
                <>
                  <ul className="mt-4 flex flex-col gap-2">
                    {dry.lines.map((l, i) => (
                      <li key={i} className={`swap-in max-w-[85%] rounded-2xl px-4 py-2 text-sm ${l.speaker === "user" ? "self-end bg-fg text-bg" : "glass self-start"}`} style={{ "--i": i * 3 } as React.CSSProperties} data-testid="studio-line">
                        <span className="block text-[11px] font-semibold opacity-70">{l.speaker === "user" ? "Simüle öğrenci" : `${c.name}${l.emotion ? ` · ${EMOTION_LABEL[l.emotion]}` : ""}`}</span>
                        {l.text}
                      </li>
                    ))}
                  </ul>
                  <ul className="mt-5 flex flex-col gap-2 text-sm" data-testid="studio-checks">
                    {dry.checks.map((ch) => (
                      <li key={ch.id} className="flex items-start gap-2" data-ok={ch.ok ? "1" : "0"}>
                        <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${ch.ok ? "bg-fg text-bg" : "bg-amber-400 text-black"}`} aria-hidden>{ch.ok ? "✓" : "!"}</span>
                        <span>{ch.label}{ch.detail && <span className="block text-xs text-muted">{ch.detail}</span>}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </div>
        )}

        {draft && (
          <section className="card mt-6 p-6" data-testid="studio-actions">
            {saved ? (
              <div className="flex flex-wrap items-center justify-between gap-3" data-testid="studio-saved">
                <p><span className="font-semibold">Kaydedildi.</span> <span className="text-muted">Senaryo artık öğrencilerin listesinde görünüyor.</span></p>
                <Link href={`/case/${saved.id}`} className="btn-outline">Senaryoyu aç</Link>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" className="btn-primary" disabled={busy} onClick={save} data-testid="studio-save" data-no-progress>Kaydet ve yayınla</button>
                <button type="button" className="btn-outline" disabled={busy} onClick={() => setEditing((e) => !e)} data-no-progress>{editing ? "Düzenlemeyi kapat" : "JSON'u düzenle"}</button>
                {editing && <button type="button" className="btn-outline" disabled={busy} onClick={retryDry} data-no-progress>Denemeyi tekrarla</button>}
                {dry && !dry.ok && <span className="text-sm text-muted">Denemede uyarı var; yine de kaydedebilir ya da düzenleyebilirsiniz.</span>}
              </div>
            )}
            {editing && !saved && (
              <textarea
                className="glass mt-4 block min-h-96 w-full rounded-2xl px-4 py-3 font-mono text-xs leading-relaxed"
                value={json}
                onChange={(e) => setJson(e.target.value)}
                spellCheck={false}
                aria-label="Senaryo JSON"
                data-testid="studio-json"
              />
            )}
          </section>
        )}
      </div>

      <section className="card p-6" data-testid="studio-published">
        <h2 className="font-semibold">Yayındaki eğitmen senaryoları ({published.length})</h2>
        {published.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Henüz yok. Ürettiğiniz ve kaydettiğiniz senaryolar burada ve öğrencilerin ana sayfasında görünür.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-2">
            {published.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3" data-testid="studio-published-row">
                <span className="min-w-0">
                  <span className="block font-semibold">{s.title}</span>
                  <span className="block text-xs text-muted">{MODE_LABEL[s.mode]} · {s.custom?.createdBy} · {s.custom ? new Date(s.custom.createdAt).toLocaleDateString("tr-TR") : ""}</span>
                </span>
                <span className="flex gap-2">
                  <Link href={`/case/${s.id}`} className="btn-outline">Aç</Link>
                  <button type="button" className="btn-outline" onClick={() => remove(s.id)} data-no-progress data-testid="studio-delete">
                    {confirmDelete === s.id ? "Emin misiniz? Sil" : "Sil"}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-muted">Silinen senaryo listeden kalkar; o senaryoyla yapılmış eski karneler açılmaya devam eder.</p>
      </section>
    </div>
  );
}
