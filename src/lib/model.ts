// Human-vs-AI voice detector: a small logistic-regression model over clip-level
// spectral statistics. The built-in model (src/data/dataset-model.json) is trained
// offline by tools/build-dataset.ts on the Kaggle voice dataset with this same code,
// so the browser computes exactly the features the model was trained on.
import { ANALYSIS_RATE, analyzeFrames, resample, type FrameAnalysis } from "./audio/dsp";

export interface Model {
  w: number[];
  b: number;
  mean: number[];
  std: number[];
  /** Share of held-out test clips classified correctly (0–1). */
  accuracy: number;
  humanAcc: number;
  aiAcc: number;
  tested: number;
  trained: number;
}

// v2: feature layout changed, so models trained with the old layout are ignored.
const KEY = "voiceguard.model.v2";

function meanStd(n: number, get: (i: number) => number): [number, number] {
  let s = 0;
  for (let i = 0; i < n; i++) s += get(i);
  const m = s / n;
  let v = 0;
  for (let i = 0; i < n; i++) v += (get(i) - m) ** 2;
  return [m, Math.sqrt(v / n)];
}

/** Clip-level features over frames [from, to): timbre, timbre movement, band energy shape, noisiness. */
export function frameFeatures(fr: FrameAnalysis, from = 0, to = fr.mfcc.length): number[] {
  const n = Math.max(1, to - from);
  const at = <T>(rows: T[], i: number) => rows[Math.min(rows.length - 1, from + i)]!;
  const out: number[] = [];
  const nMfcc = fr.mfcc[0]?.length ?? 0;
  for (let k = 0; k < nMfcc; k++) {
    const [m, s] = meanStd(n, (i) => at(fr.mfcc, i)[k]!);
    if (k > 0) out.push(m); // c0 is loudness: its level is not a voice property
    out.push(s);
    // How fast the timbre moves from frame to frame.
    out.push(n > 1 ? meanStd(n - 1, (i) => Math.abs(at(fr.mfcc, i + 1)[k]! - at(fr.mfcc, i)[k]!))[0] : 0);
  }
  const nMel = fr.logMel[0]?.length ?? 0;
  const bands: [number, number][] = [];
  for (let b = 0; b < nMel; b++) bands.push(meanStd(n, (i) => at(fr.logMel, i)[b]!));
  const level = bands.reduce((a, [m]) => a + m, 0) / Math.max(1, nMel);
  for (const [m, s] of bands) out.push(m - level, s); // band shape relative to overall loudness
  out.push(...meanStd(n, (i) => Math.log(at(fr.flatness, i) + 1e-6)));
  out.push(...meanStd(n, (i) => at(fr.centroid, i) / 1000));
  return out;
}

export function clipFeatures(samples: Float32Array, rate: number) {
  return frameFeatures(analyzeFrames(resample(samples, rate, ANALYSIS_RATE)));
}

/** Probability (0–1) that the clip is AI-generated. */
export function predict(m: Model, x: number[]) {
  let z = m.b;
  for (let i = 0; i < m.w.length; i++) z += m.w[i]! * (((x[i] ?? 0) - m.mean[i]!) / m.std[i]!);
  return 1 / (1 + Math.exp(-z));
}

export type Labelled = [features: number[], label: 0 | 1];

/** Fits on `train` only; accuracy is measured on `test`, which is never trained on. */
export function fitModel(train: Labelled[], test: Labelled[], epochs = 1500): Model {
  const dims = train[0]![0].length;
  const mean = Array.from({ length: dims }, (_, d) => train.reduce((a, [x]) => a + x[d]!, 0) / train.length);
  const std = mean.map((mu, d) => Math.sqrt(train.reduce((a, [x]) => a + (x[d]! - mu) ** 2, 0) / train.length) || 1);
  const m: Model = { w: new Array<number>(dims).fill(0), b: 0, mean, std, accuracy: 0, humanAcc: 0, aiAcc: 0, tested: test.length, trained: train.length };
  const nAi = train.filter(([, y]) => y === 1).length;
  const weight = [train.length / (2 * (train.length - nAi)), train.length / (2 * nAi)];
  const Z = train.map(([x]) => x.map((v, i) => (v - mean[i]!) / std[i]!));
  for (let epoch = 0; epoch < epochs; epoch++) {
    const g = new Array<number>(dims).fill(0);
    let gb = 0;
    for (let n = 0; n < Z.length; n++) {
      const z = Z[n]!;
      const y = train[n]![1];
      let a = m.b;
      for (let i = 0; i < dims; i++) a += z[i]! * m.w[i]!;
      const err = (1 / (1 + Math.exp(-a)) - y) * weight[y]!;
      for (let i = 0; i < dims; i++) g[i]! += err * z[i]!;
      gb += err;
    }
    for (let i = 0; i < dims; i++) m.w[i] = m.w[i]! - 0.3 * (g[i]! / train.length + 0.01 * m.w[i]!);
    m.b -= (0.3 * gb) / train.length;
  }
  const acc = (set: Labelled[]) => (set.length ? set.filter(([x, y]) => (predict(m, x) >= 0.5 ? 1 : 0) === y).length / set.length : 0);
  m.humanAcc = acc(test.filter(([, y]) => y === 0));
  m.aiAcc = acc(test.filter(([, y]) => y === 1));
  m.accuracy = acc(test);
  return m;
}

/** Trains on the user's own clips. Every 5th clip of each class is held out and never trained on. */
export function trainModel(human: number[][], ai: number[][]): Model {
  const train: Labelled[] = [];
  const test: Labelled[] = [];
  [human, ai].forEach((set, y) => set.forEach((x, i) => (i % 5 === 4 ? test : train).push([x, y as 0 | 1])));
  return fitModel(train, test);
}

export const saveModel = (m: Model) => localStorage.setItem(KEY, JSON.stringify(m));
export const clearModel = () => localStorage.removeItem(KEY);
export function loadModel(): Model | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") as Model | null;
  } catch {
    return null;
  }
}
