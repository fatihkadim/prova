"use client";
import { Line, LineChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { mmssFromSec } from "@/lib/labels";

export interface EmotionMarker { t: number; label: string }

/** Duygu çizgisi: mood 0 (kriz) – 100 (sakin). Turuncu noktalar: araya girme / kritik anlar. */
export function EmotionLine({ points, markers = [], height = 160, title = "Duygu çizgisi" }: {
  points: { t: number; mood: number }[];
  markers?: EmotionMarker[];
  height?: number;
  title?: string;
}) {
  const data = points.length ? points : [{ t: 0, mood: 50 }];
  const moodAt = (t: number) => {
    let best = data[0]!;
    for (const p of data) if (p.t <= t) best = p;
    return best.mood;
  };
  return (
    <div className="card p-5" data-testid="emotion-line">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-bold">{title}</h2>
        <span className="text-xs text-muted">sakin ↑ · kriz ↓</span>
      </div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -28 }}>
            <XAxis dataKey="t" type="number" domain={[0, "dataMax"]} tickFormatter={mmssFromSec} fontSize={11} stroke="#9aa5ae" />
            <YAxis domain={[0, 100]} hide />
            <ReferenceLine y={50} stroke="#d8d2c8" strokeDasharray="4 4" />
            <Tooltip formatter={(v) => [`${v}`, "mood"]} labelFormatter={(l) => mmssFromSec(Number(l))} />
            <Line type="linear" dataKey="mood" stroke="#0f4c5c" strokeWidth={3} dot={false} isAnimationActive={false} />
            {markers.map((m, i) => (
              <ReferenceDot key={i} x={m.t} y={moodAt(m.t)} r={6} fill="#e36414" stroke="white" />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {markers.length > 0 && (
        <p className="mt-2 text-xs font-semibold text-coral">
          {markers.slice(0, 3).map((m) => `● ${m.label} (${mmssFromSec(m.t)})`).join("  ")}
        </p>
      )}
    </div>
  );
}
