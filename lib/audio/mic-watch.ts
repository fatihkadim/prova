// Mikrofon gerçekten ses veriyor mu? Yanlış cihaz seçiliyse, cihaz başka uygulamada kilitliyse ya da işletim
// sistemi mikrofonu kapattıysa tarayıcı hata vermez; sessiz bir ses izi verir. O zaman ne canlı yazıya çevirme
// ne de konuşma sonrası kayıt bir şey duyar ve prova sessizce boş akar. Bu izleyici o durumu kullanıcıya söyler.

/** Bu tepe değerin altı "dijital sessizlik": çalışan bir mikrofon sessiz odada bile bunun üstünde gürültü verir. */
export const DIGITAL_SILENCE_PEAK = 0.0005;
/** Sessizlik kararı için bekleme (ms): kısa bir başlangıç sessizliği yanlış alarm vermesin. */
export const SILENCE_WINDOW_MS = 8000;

export type MicProblem = "sessiz" | "kapandi";

/** Bir ses karesinin mutlak tepe değeri. */
export function peakOf(samples: Float32Array): number {
  let max = 0;
  for (const v of samples) {
    const a = Math.abs(v);
    if (a > max) max = a;
  }
  return max;
}

/** Pencere boyunca görülen en yüksek tepe dijital sessizlik eşiğinin altındaysa mikrofon ses vermiyordur. */
export function isDigitalSilence(maxPeak: number): boolean {
  return maxPeak < DIGITAL_SILENCE_PEAK;
}

export interface MicWatch { stop(): void }

/**
 * Mikrofon izini izler: ilk SILENCE_WINDOW_MS boyunca dijital sessizlik ya da iz kapanır/uzun süre susturulursa
 * onProblem'i (bir kez) çağırır. Analiz için ayrı bir AudioContext açar ve başlatır (geri sayımdan sonra
 * kullanıcı hareketi dışında oluşturulan bağlam "askıda" kalabilir; askıdaki bağlam yalnızca sıfır okur).
 */
export function watchMic(stream: MediaStream, onProblem: (p: MicProblem) => void): MicWatch {
  let reported = false;
  const report = (p: MicProblem) => {
    if (reported) return;
    reported = true;
    onProblem(p);
  };
  const track = stream.getAudioTracks()[0];
  if (!track || track.readyState === "ended") {
    report("kapandi");
    return { stop() {} };
  }

  let muteTimer: number | null = null;
  const onEnded = () => report("kapandi");
  const onMute = () => {
    muteTimer = window.setTimeout(() => report("kapandi"), 3000);
  };
  const onUnmute = () => {
    if (muteTimer !== null) window.clearTimeout(muteTimer);
    muteTimer = null;
  };
  track.addEventListener("ended", onEnded);
  track.addEventListener("mute", onMute);
  track.addEventListener("unmute", onUnmute);

  let ctx: AudioContext | null = null;
  let interval: number | null = null;
  try {
    ctx = new AudioContext();
    void ctx.resume().catch(() => undefined);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    let maxPeak = 0;
    const t0 = performance.now();
    interval = window.setInterval(() => {
      if (ctx?.state !== "running") return; // bağlam çalışmıyorsa ölçüm yapılmaz (yanlış alarm olmasın)
      analyser.getFloatTimeDomainData(buf);
      maxPeak = Math.max(maxPeak, peakOf(buf));
      if (performance.now() - t0 >= SILENCE_WINDOW_MS) {
        if (interval !== null) window.clearInterval(interval);
        interval = null;
        if (isDigitalSilence(maxPeak)) report("sessiz");
      }
    }, 250);
  } catch {
    // Ölçüm başlatılamazsa yalnızca iz olaylarıyla izlenir.
  }

  return {
    stop() {
      if (interval !== null) window.clearInterval(interval);
      if (muteTimer !== null) window.clearTimeout(muteTimer);
      track.removeEventListener("ended", onEnded);
      track.removeEventListener("mute", onMute);
      track.removeEventListener("unmute", onUnmute);
      void ctx?.close().catch(() => undefined);
    },
  };
}

/** Kullanıcıya gösterilecek açıklama. */
export function micProblemMessage(p: MicProblem): string {
  return p === "kapandi"
    ? "Mikrofon bağlantısı kesildi. Mikrofonun takılı olduğunu kontrol edip sayfayı yenileyin ya da yazılı modla devam edin."
    : "Mikrofonunuzdan hiç ses gelmiyor. Adres çubuğundaki mikrofon simgesinden doğru mikrofonun seçili olduğunu, " +
      "mikrofonun sessize alınmadığını ve başka bir uygulamanın (Zoom, Teams vb.) kullanmadığını kontrol edin; sonra sayfayı yenileyin. " +
      "İsterseniz yazılı modla devam edebilirsiniz.";
}
