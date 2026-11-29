// Göz teması örnekleyici (proje.md 10, "Göz teması").
// Kural: baş yaw ve pitch ±15° içinde ve iris göz merkezine yakınsa atCamera = true. ~10 Hz.
// Görüntü tarayıcıdan çıkmaz; MediaPipe FaceLandmarker cihazda (WASM) çalışır, kare saklanmaz.

export interface HeadPose { yawDeg: number; pitchDeg: number; irisOffset: number }
export interface Point { x: number; y: number }

export function isLookingAtCamera(p: HeadPose, maxAngle = 15, maxIrisOffset = 0.25): boolean {
  return Math.abs(p.yawDeg) <= maxAngle && Math.abs(p.pitchDeg) <= maxAngle && p.irisOffset <= maxIrisOffset;
}

const DEG = 180 / Math.PI;

/**
 * MediaPipe yüz dönüşüm matrisinden (4×4, sütun öncelikli düz dizi) yaw/pitch açıları.
 * R = Rz·Ry·Rx ayrıştırması: pitch = atan2(R21, R22), yaw = atan2(−R20, √(R21²+R22²)).
 */
export function anglesFromMatrix(data: ArrayLike<number>): { yawDeg: number; pitchDeg: number } {
  if (data.length < 16) throw new Error("4×4 matris bekleniyordu");
  const r = (row: number, col: number) => data[col * 4 + row]!;
  const r20 = r(2, 0), r21 = r(2, 1), r22 = r(2, 2);
  return {
    pitchDeg: Math.atan2(r21, r22) * DEG,
    yawDeg: Math.atan2(-r20, Math.hypot(r21, r22)) * DEG,
  };
}

// MediaPipe Face Mesh (refineLandmarks) indeksleri
export const EYE_LANDMARKS = {
  right: { outer: 33, inner: 133, iris: 468 },
  left: { outer: 263, inner: 362, iris: 473 },
} as const;

/** İki gözün iris merkezinin göz köşeleri ortasına uzaklığı, göz genişliğine oranla (0 = tam ortada). */
export function irisOffsetFromLandmarks(lm: ReadonlyArray<Point | undefined>): number | null {
  const offsets: number[] = [];
  for (const eye of [EYE_LANDMARKS.right, EYE_LANDMARKS.left]) {
    const a = lm[eye.outer], b = lm[eye.inner], iris = lm[eye.iris];
    if (!a || !b || !iris) return null;
    const width = Math.hypot(a.x - b.x, a.y - b.y);
    if (width === 0) return null;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    offsets.push(Math.hypot(iris.x - mid.x, iris.y - mid.y) / width);
  }
  return (offsets[0]! + offsets[1]!) / 2;
}

/** Tek bir FaceLandmarker sonucundan karar. Yüz yoksa false (kameraya bakmıyor sayılır). */
export function judgeFrame(matrix: ArrayLike<number> | undefined, landmarks: ReadonlyArray<Point | undefined> | undefined): boolean {
  if (!matrix || !landmarks) return false;
  const irisOffset = irisOffsetFromLandmarks(landmarks);
  if (irisOffset === null) return false;
  return isLookingAtCamera({ ...anglesFromMatrix(matrix), irisOffset });
}

/** Canlı gösterge için son N örneğin çoğunluğu. */
export class GazeWindow {
  private samples: boolean[] = [];
  constructor(private readonly size = 10) {}
  push(atCamera: boolean): void {
    this.samples.push(atCamera);
    if (this.samples.length > this.size) this.samples.shift();
  }
  get ratio(): number | null {
    if (this.samples.length === 0) return null;
    return this.samples.filter(Boolean).length / this.samples.length;
  }
}

// Sürüm package.json'daki @mediapipe/tasks-vision ile aynı olmalı. İnternetsiz demo için
// node_modules/@mediapipe/tasks-vision/wasm ve model dosyası public/ altına kopyalanıp bu adresler değiştirilebilir.
const WASM_URL = process.env.NEXT_PUBLIC_MEDIAPIPE_WASM_URL || "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm";
const MODEL_URL = process.env.NEXT_PUBLIC_FACE_MODEL_URL
  || "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

/**
 * Konuşma sırasında hatırlatma: kullanıcı konuşurken son `size` örneğin (~3 sn) çoğunda kameraya bakmıyorsa
 * true döner. Art arda uyarı yağmasın diye iki uyarı arasında en az `cooldownMs` geçer. Susarken alınan örnekler sayılmaz.
 */
export class GazeNudger {
  private samples: boolean[] = [];
  private last = -Infinity;
  constructor(private readonly size = 30, private readonly below = 0.3, private readonly cooldownMs = 20_000) {}
  push(atCamera: boolean, speaking: boolean, now: number): boolean {
    if (!speaking) return false;
    this.samples.push(atCamera);
    if (this.samples.length > this.size) this.samples.shift();
    if (this.samples.length < this.size || now - this.last < this.cooldownMs) return false;
    if (this.samples.filter(Boolean).length / this.size >= this.below) return false;
    this.last = now;
    this.samples = [];
    return true;
  }
}

export interface GazeSampler { stop(): void }

type Landmarker = import("@mediapipe/tasks-vision").FaceLandmarker;

/** Modeli indirip hazırlar (~7 MB, ~2 sn). GPU olmazsa CPU'ya düşer. */
async function createLandmarker(): Promise<Landmarker> {
  const restoreConsole = routeMediapipeInfoLogs();
  try {
    const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
    const create = (delegate: "GPU" | "CPU") => FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: "VIDEO",
      numFaces: 1,
      outputFacialTransformationMatrixes: true,
    });
    return await create("GPU").catch(() => create("CPU"));
  } finally {
    restoreConsole();
  }
}

// Önceden yüklenmiş tek model. Örnekleyici onu devralır (bir kez kullanılır; stop() kapatır).
let preloaded: Promise<Landmarker> | null = null;

/**
 * Göz takibi modelini önceden yüklemeye başlar (ör. oturum ekranı açılınca / geri sayım sırasında),
 * böylece konuşma başladığında kamera kartı "yükleniyor"da beklemez. Birden çok çağrı tek yükleme yapar.
 */
export function preloadFaceLandmarker(): Promise<unknown> {
  if (!preloaded) {
    preloaded = createLandmarker();
    // Başarısız olursa unut: startGazeSampler baştan dener ve hatayı oradan bildirir.
    preloaded.catch(() => (preloaded = null));
  }
  return preloaded.catch(() => undefined);
}

/** Kullanılmadan kalan önceden yüklenmiş modeli bırakır (oturum ekranından çıkarken). */
export function disposePreloadedFaceLandmarker(): void {
  const p = preloaded;
  preloaded = null;
  void p?.then((l) => l.close()).catch(() => undefined);
}

async function takeLandmarker(): Promise<Landmarker> {
  const p = preloaded;
  preloaded = null;
  if (p) {
    try {
      return await p;
    } catch {
      /* önceden yükleme başarısızdı: yeniden dene */
    }
  }
  return createLandmarker();
}

/** Video akışından ~10 Hz göz teması örnekleri üretir. Model yüklenemezse hata fırlatır (çağıran yakalar). */
export async function startGazeSampler(video: HTMLVideoElement, onSample: (atCamera: boolean) => void, intervalMs = 100): Promise<GazeSampler> {
  const landmarker = await takeLandmarker();
  // MediaPipe'ın WASM'ı bilgi satırlarını ("INFO: Created TensorFlow Lite XNNPACK delegate…", "I0000 …")
  // console.error'a yazıyor; Next dev arayüzü bunları "Console Error" sanıyor. Örnekleyici açıkken
  // bu satırları console.debug'a yönlendir, gerçek hatalara dokunma.
  const restoreConsole = routeMediapipeInfoLogs();

  let lastTs = -1;
  let stopped = false;
  const id = setInterval(() => {
    if (stopped || video.readyState < 2 || video.videoWidth === 0) return;
    const ts = performance.now();
    if (ts <= lastTs) return;
    lastTs = ts;
    try {
      const r = landmarker.detectForVideo(video, ts);
      onSample(judgeFrame(r.facialTransformationMatrixes[0]?.data, r.faceLandmarks[0]));
    } catch {
      /* tek karelik hata: örnek atlanır */
    }
  }, intervalMs);

  return {
    stop() {
      stopped = true;
      clearInterval(id);
      landmarker.close();
      restoreConsole();
    },
  };
}

/** MediaPipe/TFLite bilgi satırı mı? (glog "I0000 …"/"W0000 …" ya da TFLite "INFO: …") */
export function isMediapipeInfoLog(first: unknown): boolean {
  return typeof first === "string" && /^(INFO: |[IW]\d{4} )/.test(first);
}

function routeMediapipeInfoLogs(): () => void {
  const original = console.error;
  const patched = (...args: unknown[]) => (isMediapipeInfoLog(args[0]) ? console.debug(...args) : original(...args));
  console.error = patched;
  return () => {
    if (console.error === patched) console.error = original;
  };
}
