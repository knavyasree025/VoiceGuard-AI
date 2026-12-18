// Procedurally synthesized demo clips. Generated on demand (never at module scope)
// so every preset is reproducible from its seed.
import { ANALYSIS_RATE } from "./dsp";

export type PresetId = "human" | "cloned" | "cafeteria" | "hybrid";

export interface PresetExpectation {
  verdict: "genuine" | "synthetic" | "uncertain";
  confidence: number;
  reliability: "HIGH" | "MODERATE" | "LOW";
}

export interface PresetDef {
  id: PresetId;
  name: string;
  description: string;
  tag: string;
  expected: PresetExpectation;
  /** Synthetic segment ranges in seconds (for spliced clips). */
  splices?: [number, number][];
}

export const PRESETS: PresetDef[] = [
  {
    id: "human",
    name: "Natural Human Speech",
    description: "Clean studio recording with natural pitch micro-variation and breath.",
    tag: "Genuine · High reliability",
    expected: { verdict: "genuine", confidence: 96, reliability: "HIGH" },
  },
  {
    id: "cloned",
    name: "AI Cloned Voice (ElevenLabs-style)",
    description: "Neural TTS clone: over-stable pitch, digital silence, vocoder smoothing.",
    tag: "Synthetic · High reliability",
    expected: { verdict: "synthetic", confidence: 94, reliability: "HIGH" },
  },
  {
    id: "cafeteria",
    name: "Noisy Cafeteria Speech",
    description: "Speech buried under crowd babble and clatter. Heavy SNR degradation.",
    tag: "Low reliability warning",
    expected: { verdict: "uncertain", confidence: 58, reliability: "LOW" },
  },
  {
    id: "hybrid",
    name: "Hybrid / Spliced Deepfake",
    description: "Genuine speech with a cloned phrase spliced into the middle.",
    tag: "Suspicious segment alert",
    expected: { verdict: "synthetic", confidence: 83, reliability: "MODERATE" },
    splices: [[2.2, 4.0]],
  },
];

export function getPreset(id: string | undefined) {
  return PRESETS.find((p) => p.id === id);
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VOWELS: [number, number, number][] = [
  [730, 1090, 2440],
  [270, 2290, 3010],
  [300, 870, 2240],
  [530, 1840, 2480],
  [570, 840, 2410],
  [660, 1720, 2410],
];

interface VoiceOpts {
  natural: boolean; // pitch jitter, breath, smooth transitions
  f0: number;
  gain: number;
}

/** Renders a babbled sentence into `out` between start/end sample indexes. */
function renderVoice(out: Float32Array, start: number, end: number, rand: () => number, o: VoiceOpts) {
  const sr = ANALYSIS_RATE;
  let t = start;
  let phase = 0;
  // 2nd-order resonator state per formant
  const state = [0, 0, 0, 0, 0, 0];
  while (t < end) {
    const sylLen = Math.floor(sr * (o.natural ? 0.14 + rand() * 0.2 : 0.2));
    const gap = Math.floor(sr * (o.natural ? 0.03 + rand() * 0.12 : 0.08));
    const v = VOWELS[Math.floor(rand() * VOWELS.length)]!;
    const baseF0 = o.natural ? o.f0 * (0.9 + rand() * 0.25) : o.f0 * (rand() > 0.5 ? 1 : 1.12);
    for (let i = 0; i < sylLen && t + i < end; i++) {
      const n = t + i;
      const tt = n / sr;
      const env = Math.sin((Math.PI * i) / sylLen) ** (o.natural ? 0.8 : 0.35);
      let f0 = baseF0;
      if (o.natural) f0 *= 1 + 0.035 * Math.sin(2 * Math.PI * 4.2 * tt) + 0.02 * Math.sin(2 * Math.PI * 1.3 * tt) + (rand() - 0.5) * 0.03;
      phase += f0 / sr;
      let src = 0;
      if (phase >= 1) {
        phase -= 1;
        src = 1; // glottal pulse
      }
      src = src * 0.9 + (o.natural ? (rand() - 0.5) * 0.08 : 0);
      let y = 0;
      for (let k = 0; k < 3; k++) {
        const fc = v[k]! * (o.natural ? 1 + (rand() - 0.5) * 0.01 : 1);
        const bw = 80 + k * 40;
        const r = Math.exp((-Math.PI * bw) / sr);
        const a1 = 2 * r * Math.cos((2 * Math.PI * fc) / sr);
        const a2 = -r * r;
        const yk = (1 - r) * src + a1 * state[k * 2]! + a2 * state[k * 2 + 1]!;
        state[k * 2 + 1] = state[k * 2]!;
        state[k * 2] = yk;
        y += yk / (k + 1);
      }
      out[n]! += y * env * o.gain;
    }
    t += sylLen;
    if (o.natural) {
      for (let i = 0; i < gap && t + i < end; i++) out[t + i]! += (rand() - 0.5) * 0.004; // breath
    }
    t += gap;
  }
}

function addNoise(out: Float32Array, rand: () => number, level: number, from = 0, to = out.length) {
  let pink = 0;
  for (let i = from; i < to; i++) {
    pink = 0.97 * pink + 0.03 * (rand() * 2 - 1);
    out[i]! += (pink * 3 + (rand() * 2 - 1) * 0.3) * level;
  }
}

function normalize(out: Float32Array, peak = 0.85) {
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < out.length; i++) out[i] = (out[i]! / max) * peak;
}

export function generatePresetAudio(id: PresetId, seed = 7, seconds = 6): Float32Array {
  const sr = ANALYSIS_RATE;
  const len = Math.floor(seconds * sr);
  const out = new Float32Array(len);
  const rand = mulberry32(seed * 7919 + id.length * 31);
  switch (id) {
    case "human":
      renderVoice(out, Math.floor(0.25 * sr), len - Math.floor(0.25 * sr), rand, { natural: true, f0: 125, gain: 1 });
      normalize(out);
      addNoise(out, rand, 0.0012);
      break;
    case "cloned":
      renderVoice(out, Math.floor(0.2 * sr), len - Math.floor(0.2 * sr), rand, { natural: false, f0: 140, gain: 1 });
      normalize(out);
      break;
    case "cafeteria": {
      renderVoice(out, Math.floor(0.3 * sr), len - Math.floor(0.2 * sr), rand, { natural: true, f0: 118, gain: 1 });
      normalize(out, 0.45);
      const crowd = new Float32Array(len);
      for (let v = 0; v < 5; v++) renderVoice(crowd, 0, len, rand, { natural: true, f0: 100 + v * 30, gain: 0.5 });
      normalize(crowd, 0.35);
      for (let i = 0; i < len; i++) out[i]! += crowd[i]!;
      addNoise(out, rand, 0.05);
      for (let c = 0; c < 6; c++) {
        // dish clatter transients
        const at = Math.floor(rand() * (len - sr * 0.05));
        for (let i = 0; i < sr * 0.04; i++) out[at + i]! += (rand() - 0.5) * 0.5 * Math.exp(-i / 120);
      }
      normalize(out, 0.9);
      break;
    }
    case "hybrid": {
      const a = Math.floor(2.2 * sr);
      const b = Math.floor(4.0 * sr);
      renderVoice(out, Math.floor(0.25 * sr), a, rand, { natural: true, f0: 125, gain: 1 });
      renderVoice(out, a, b, rand, { natural: false, f0: 128, gain: 1 });
      renderVoice(out, b, len - Math.floor(0.25 * sr), rand, { natural: true, f0: 125, gain: 1 });
      normalize(out);
      addNoise(out, rand, 0.0012, 0, a);
      addNoise(out, rand, 0.0012, b, len);
      break;
    }
  }
  return out;
}
