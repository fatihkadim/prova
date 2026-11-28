"use client";
import { Line, LineChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { mmssFromSec, moodAtTime, moodBand } from "@/lib/labels";

export interface EmotionMarker { t: number; label: string }

const Y_LABEL: Record<number, string> = { 100: "sakin", 50: "orta", 0: "kriz" };

/**
 * Duygu çizgisi: karakterin duygu durumu, 0 (kriz) – 100 (sakin).
 * Her nokta karakterin bir cevabı; sağ üstte son değer ve son cevaptaki değişim. Noktalar: araya girme / kritik anlar.
 */
export function EmotionLine({ points, markers = [], height = 160, title = "Duygu çizgisi", characterName }: {
  points: { t: number; mood: number }[];
  markers?: EmotionMarker[];
  height?: number;
  title?: string;
  characterName?: string;
}) {
  const data = points.length ? points : [{ t: 0, mood: 50 }];
  // İşaretler çizginin üstüne otursun: çizgi noktalar arasında düz, o yüzden doğrusal ara değer
  const moodAt = (t: number) => moodAtTime(data, t);
  const last = data.at(-1)!;
  const prev = data.at(-2);
  const delta = prev ? last.mood - prev.mood : 0;
  const onlyStart = data.length <= 1;
  const who = characterName ?? "Karakter";

  return (
    <div className="card p-5" data-testid="emotion-line">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-bold">{title}</h2>
          <p className="mt-0.5 text-xs text-muted">
            {who} ne kadar sakin? 0 kriz · 100 sakin
          </p>
        </div>
        <div className="text-right" data-testid="mood-now">
          <p className="text-2xl font-semibold leading-none tabular-nums">{last.mood}</p>
          <p className="mt-1 text-xs text-muted">
            {moodBand(last.mood)}
            {delta !== 0 && (
              <span className="ml-1 font-semibold text-fg" data-testid="mood-delta">
                {delta > 0 ? `↑ ${delta}` : `↓ ${-delta}`}
              </span>
            )}
          </p>
        </div>
      </div>
      <div className="mt-2" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <XAxis dataKey="t" type="number" domain={[0, "dataMax"]} tickFormatter={mmssFromSec} fontSize={11} stroke="var(--soft)" />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 50, 100]}
              tickFormatter={(v: number) => Y_LABEL[v] ?? ""}
              width={40}
              fontSize={11}
              stroke="var(--soft)"
              axisLine={false}
              tickLine={false}
            />
            <ReferenceLine y={50} stroke="var(--line)" strokeDasharray="4 4" />
            <Tooltip
              formatter={(v) => [`${v} · ${moodBand(Number(v))}`, "duygu"]}
              labelFormatter={(l) => mmssFromSec(Number(l))}
              contentStyle={{ background: "var(--surface-2)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--fg)" }}
              itemStyle={{ color: "var(--fg)" }}
              cursor={{ stroke: "var(--soft)" }}
            />
            <Line
              type="linear"
              dataKey="mood"
              stroke="currentColor"
              strokeWidth={3}
              dot={{ r: 3, fill: "currentColor", strokeWidth: 0 }}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
            {markers.map((m, i) => (
              <ReferenceDot key={i} x={m.t} y={moodAt(m.t)} r={6} fill="var(--bg)" stroke="currentColor" strokeWidth={2} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {onlyStart && (
        <p className="mt-2 text-xs text-muted" data-testid="mood-empty">
          Başlangıç değeri {last.mood}. {who} her cevap verdiğinde yeni bir nokta eklenir, çizgi sağa uzar.
        </p>
      )}
      {markers.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          <span className="mr-1 inline-block h-2 w-2 rounded-full border-2 border-fg align-middle" aria-hidden />
          {markers.slice(0, 3).map((m) => `${m.label} (${mmssFromSec(m.t)})`).join(" · ")}
        </p>
      )}
    </div>
  );
}
