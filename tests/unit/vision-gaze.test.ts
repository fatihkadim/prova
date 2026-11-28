import { describe, expect, it } from "vitest";
import { anglesFromMatrix, EYE_LANDMARKS, GazeWindow, irisOffsetFromLandmarks, isLookingAtCamera, isMediapipeInfoLog, judgeFrame, type Point } from "@/lib/vision/gaze";

const rad = (d: number) => (d * Math.PI) / 180;

/** R = Ry(yaw)·Rx(pitch), 4×4 sütun öncelikli düz dizi (MediaPipe biçimi). */
function poseMatrix(yawDeg: number, pitchDeg: number): number[] {
  const cy = Math.cos(rad(yawDeg)), sy = Math.sin(rad(yawDeg));
  const cp = Math.cos(rad(pitchDeg)), sp = Math.sin(rad(pitchDeg));
  const R = [
    [cy, sy * sp, sy * cp],
    [0, cp, -sp],
    [-sy, cy * sp, cy * cp],
  ];
  const out = new Array<number>(16).fill(0);
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) out[col * 4 + row] = R[row]![col]!;
  out[15] = 1;
  return out;
}

/** Göz köşeleri sabit, iris gözün ortasından `shift` göz genişliği kadar kaymış yüz noktaları. */
function landmarks(shift = 0): Point[] {
  const lm: Point[] = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }));
  const eye = (outer: number, inner: number, iris: number, x0: number) => {
    lm[outer] = { x: x0, y: 0.4 };
    lm[inner] = { x: x0 + 0.1, y: 0.4 };
    lm[iris] = { x: x0 + 0.05 + shift * 0.1, y: 0.4 };
  };
  eye(EYE_LANDMARKS.right.outer, EYE_LANDMARKS.right.inner, EYE_LANDMARKS.right.iris, 0.3);
  eye(EYE_LANDMARKS.left.outer, EYE_LANDMARKS.left.inner, EYE_LANDMARKS.left.iris, 0.6);
  return lm;
}

describe("anglesFromMatrix", () => {
  it("birim matris → 0°, 0°", () => {
    const a = anglesFromMatrix(poseMatrix(0, 0));
    expect(a.yawDeg).toBeCloseTo(0);
    expect(a.pitchDeg).toBeCloseTo(0);
  });
  it.each([[20, 0], [-30, 0], [0, 12], [0, -25], [10, 8]])("yaw %i°, pitch %i° geri elde edilir", (yaw, pitch) => {
    const a = anglesFromMatrix(poseMatrix(yaw, pitch));
    expect(a.yawDeg).toBeCloseTo(yaw, 5);
    expect(a.pitchDeg).toBeCloseTo(pitch, 5);
  });
  it("kısa dizi reddedilir", () => {
    expect(() => anglesFromMatrix([1, 0, 0])).toThrow();
  });
});

describe("irisOffsetFromLandmarks", () => {
  it("iris tam ortada → 0, kaymış → kayma oranı", () => {
    expect(irisOffsetFromLandmarks(landmarks(0))).toBeCloseTo(0);
    expect(irisOffsetFromLandmarks(landmarks(0.3))).toBeCloseTo(0.3);
  });
  it("iris noktaları yoksa (refine kapalı) null", () => {
    expect(irisOffsetFromLandmarks(landmarks().slice(0, 468))).toBeNull();
  });
  it("sıfır genişlikli göz → null", () => {
    const lm = landmarks();
    lm[EYE_LANDMARKS.right.inner] = lm[EYE_LANDMARKS.right.outer]!;
    expect(irisOffsetFromLandmarks(lm)).toBeNull();
  });
});

describe("judgeFrame / isLookingAtCamera", () => {
  it("düz bakış → true", () => {
    expect(judgeFrame(poseMatrix(5, -5), landmarks(0.05))).toBe(true);
  });
  it("baş 15°'den fazla dönük → false", () => {
    expect(judgeFrame(poseMatrix(25, 0), landmarks(0))).toBe(false);
    expect(judgeFrame(poseMatrix(0, -20), landmarks(0))).toBe(false);
  });
  it("baş düz ama gözler yana kaymış → false", () => {
    expect(judgeFrame(poseMatrix(0, 0), landmarks(0.35))).toBe(false);
  });
  it("yüz yok → false", () => {
    expect(judgeFrame(undefined, undefined)).toBe(false);
  });
  it("sınır değerler dahil", () => {
    expect(isLookingAtCamera({ yawDeg: 15, pitchDeg: -15, irisOffset: 0.25 })).toBe(true);
  });
});

describe("GazeWindow", () => {
  it("son N örneğin oranı; boşken null", () => {
    const w = new GazeWindow(4);
    expect(w.ratio).toBeNull();
    [true, true, false, false, false, false].forEach((s) => w.push(s));
    expect(w.ratio).toBe(0);
    w.push(true);
    expect(w.ratio).toBe(0.25);
  });
});

describe("isMediapipeInfoLog — Next dev arayüzüne hata gibi düşen MediaPipe bilgi satırları", () => {
  it("TFLite ve glog bilgi satırlarını tanır", () => {
    expect(isMediapipeInfoLog("INFO: Created TensorFlow Lite XNNPACK delegate for CPU.")).toBe(true);
    expect(isMediapipeInfoLog("I0000 00:00:1732780000.123456 1 gl_context.cc:369] GL version: 3.0")).toBe(true);
    expect(isMediapipeInfoLog("W0000 00:00:1732780000.123456 1 landmark_projection_calculator.cc:186] Using NORM_RECT")).toBe(true);
  });
  it("gerçek hatalara dokunmaz", () => {
    expect(isMediapipeInfoLog("Error: Failed to load model")).toBe(false);
    expect(isMediapipeInfoLog("E0000 00:00:1 something failed")).toBe(false);
    expect(isMediapipeInfoLog(new Error("INFO: kılık değiştirmiş hata"))).toBe(false);
    expect(isMediapipeInfoLog("Warning: INFO: in the middle")).toBe(false);
  });
});
