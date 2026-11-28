// TTS yanıtını inerken çalmak için MediaSource URL'i. Freya ilk baytı ~950 ms'de, tam dosyayı ~1450 ms'de
// veriyor (28 Kasım ölçümü); dosyanın tamamını beklemeden çalmaya başlarız.
// Desteklenmiyorsa (ör. eski Safari) null döner; çağıran tam dosyayı (blob) bekler.

export function canStreamMp3(): boolean {
  return typeof window !== "undefined" && typeof MediaSource !== "undefined" && MediaSource.isTypeSupported("audio/mpeg");
}

/** Yanıt gövdesini SourceBuffer'a parça parça ekleyen bir object URL. Audio öğesine src olarak verilir. */
export function streamingAudioUrl(res: Response): string | null {
  if (!res.body || !canStreamMp3()) return null;
  const body = res.body;
  const ms = new MediaSource();
  const url = URL.createObjectURL(ms);
  ms.addEventListener(
    "sourceopen",
    () => {
      void (async () => {
        const reader = body.getReader();
        try {
          const sb = ms.addSourceBuffer("audio/mpeg");
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (ms.readyState !== "open") return; // oynatma kesildi (barge-in)
            await new Promise<void>((ok, fail) => {
              sb.addEventListener("updateend", () => ok(), { once: true });
              sb.addEventListener("error", () => fail(new Error("SourceBuffer hatası")), { once: true });
              sb.appendBuffer(value);
            });
          }
          if (ms.readyState === "open") ms.endOfStream();
        } catch {
          void reader.cancel().catch(() => undefined);
          try {
            if (ms.readyState === "open") ms.endOfStream("network");
          } catch { /* zaten kapandı */ }
        }
      })();
    },
    { once: true },
  );
  return url;
}
