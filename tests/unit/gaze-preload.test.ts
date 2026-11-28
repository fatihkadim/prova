import { beforeEach, describe, expect, it, vi } from "vitest";

// MediaPipe'ı taklit et: kaç model oluşturulduğunu say, oluşturmayı istenirse başarısız yap.
const created: { close: ReturnType<typeof vi.fn> }[] = [];
let failNext = 0;
vi.mock("@mediapipe/tasks-vision", () => ({
  FilesetResolver: { forVisionTasks: vi.fn(async () => ({})) },
  FaceLandmarker: {
    createFromOptions: vi.fn(async () => {
      if (failNext > 0) {
        failNext--;
        throw new Error("model indirilemedi");
      }
      const l = { close: vi.fn(), detectForVideo: vi.fn() };
      created.push(l);
      return l;
    }),
  },
}));

const video = { readyState: 0, videoWidth: 0 } as unknown as HTMLVideoElement;

beforeEach(async () => {
  created.length = 0;
  failNext = 0;
  vi.resetModules();
});

describe("göz takibi modelini önceden yükleme", () => {
  it("birden çok önceden yükleme tek model oluşturur; örnekleyici o modeli devralır", async () => {
    const g = await import("@/lib/vision/gaze");
    await Promise.all([g.preloadFaceLandmarker(), g.preloadFaceLandmarker()]);
    expect(created).toHaveLength(1);
    const s = await g.startGazeSampler(video, () => {});
    expect(created).toHaveLength(1); // yeniden indirme yok
    s.stop();
    expect(created[0]!.close).toHaveBeenCalledOnce();
  });

  it("önceden yükleme yoksa örnekleyici kendisi yükler; ikinci oturum yeni model alır", async () => {
    const g = await import("@/lib/vision/gaze");
    (await g.startGazeSampler(video, () => {})).stop();
    (await g.startGazeSampler(video, () => {})).stop();
    expect(created).toHaveLength(2);
  });

  it("önceden yükleme başarısızsa örnekleyici yeniden dener (GPU ve CPU denemesi düşer, sonra başarılı)", async () => {
    const g = await import("@/lib/vision/gaze");
    failNext = 2; // GPU ve CPU denemesi
    await g.preloadFaceLandmarker(); // hata fırlatmaz
    const s = await g.startGazeSampler(video, () => {});
    expect(created).toHaveLength(1);
    s.stop();
  });

  it("kullanılmayan önceden yüklenmiş model ekrandan çıkınca kapatılır", async () => {
    const g = await import("@/lib/vision/gaze");
    await g.preloadFaceLandmarker();
    g.disposePreloadedFaceLandmarker();
    await new Promise((r) => setTimeout(r, 0));
    expect(created[0]!.close).toHaveBeenCalledOnce();
  });
});
