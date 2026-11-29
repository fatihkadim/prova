"use client";
import { useEffect, useRef, useState } from "react";
import type { DialogueLine } from "@/lib/types";
import type { UserSegment } from "@/lib/audio/segments";
import { getSessionAudio } from "@/lib/audio/session-audio";

/** Karnedeki tam transkript. Oturumun ses kaydı bu sekmede duruyorsa kullanıcı cümlelerinde "▶ dinle" çıkar. */
export function ReportTranscript({ sessionId, dialogue, segments, characterName }: {
  sessionId: string;
  dialogue: DialogueLine[];
  segments: (UserSegment | null)[];
  characterName: string;
}) {
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);

  useEffect(() => {
    const blob = getSessionAudio(sessionId);
    if (!blob) return;
    const ctx = new AudioContext();
    ctxRef.current = ctx;
    let alive = true;
    blob.arrayBuffer()
      .then((ab) => ctx.decodeAudioData(ab))
      .then((buf) => { if (alive) setBuffer(buf); })
      .catch(() => undefined);
    return () => {
      alive = false;
      srcRef.current?.stop();
      void ctx.close();
    };
  }, [sessionId]);

  const stop = () => {
    if (srcRef.current) {
      srcRef.current.onended = null;
      srcRef.current.stop();
    }
    srcRef.current = null;
    setPlaying(null);
  };

  const play = async (i: number) => {
    const ctx = ctxRef.current;
    const seg = segments[i];
    if (!ctx || !buffer || !seg) return;
    const wasPlaying = playing === i;
    stop();
    if (wasPlaying) return;
    if (ctx.state === "suspended") await ctx.resume();
    const start = Math.min(seg.start, buffer.duration);
    const duration = Math.max(0, Math.min(seg.end, buffer.duration) - start);
    if (duration === 0) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.onended = () => { if (srcRef.current === src) { srcRef.current = null; setPlaying(null); } };
    srcRef.current = src;
    setPlaying(i);
    src.start(0, start, duration);
  };

  const canListen = buffer !== null && segments.some(Boolean);

  const list = (
    <ol className="mt-3 flex flex-col gap-1.5 text-sm">
      {dialogue.map((l, i) => (
        <li key={i} className="flex items-start gap-2">
          {canListen && segments[i] && (
            <button
              type="button"
              onClick={() => void play(i)}
              className="chip shrink-0 px-2.5 py-0.5 text-xs"
              aria-label={playing === i ? "Durdur" : "Bu cümleyi dinle"}
              data-testid="listen-line"
            >
              {playing === i ? "■ durdur" : "▶ dinle"}
            </button>
          )}
          <span>
            <b>{l.speaker === "user" ? "Siz" : characterName}:</b> {l.text}
            {l.original !== undefined && (
              <span className="ml-1.5 text-xs text-muted" title={`Ses tanımanın yazdığı: “${l.original}”`} data-testid="report-line-edited">
                (elle düzeltildi · ilk hâli: “{l.original}”)
              </span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );

  if (canListen) {
    return (
      <section className="card mt-6 p-5" data-testid="report-transcript">
        <h2 className="font-bold">Tam transkript · kendini dinle</h2>
        <p className="mt-1 text-xs text-muted">Kayıt yalnızca bu sekmede tutulur, sunucuya kaydedilmez; sayfayı yenileyince silinir.</p>
        {list}
      </section>
    );
  }
  return (
    <details className="card mt-6 p-5" data-testid="report-transcript">
      <summary className="cursor-pointer font-bold">Tam transkript</summary>
      {list}
    </details>
  );
}
