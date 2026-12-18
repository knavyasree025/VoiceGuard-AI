// Speaker voiceprints for the voice library: a compact statistical profile of a
// voice (MFCC timbre + pitch), and the similarity rule used to match a scan to it.
// Pure and React-free so it stays unit-testable.
import { ANALYSIS_RATE, analyzeFrames, median, percentile, resample } from "./audio/dsp";

export interface Voiceprint {
  /** Mean of MFCC c1–c12 over speech frames (c0 = loudness is excluded). */
  mfccMean: number[];
  /** Standard deviation of MFCC c1–c12 over speech frames. */
  mfccStd: number[];
  /** Median voiced pitch in Hz, or null when no pitch was found. */
  pitchHz: number | null;
  /** Median spectral centroid of speech frames, in Hz. */
  centroidHz: number;
  /** Seconds of speech the profile was built from. */
  speechSeconds: number;
}

/** At or above this similarity (0–100) a scan counts as the same voice. */
export const MATCH_THRESHOLD = 75;
/** Between this and MATCH_THRESHOLD the scan is a possible match only. */
export const POSSIBLE_THRESHOLD = 60;

export type MatchStatus = "match" | "possible" | "no-match";

export function extractVoiceprint(samples: Float32Array, sampleRate: number): Voiceprint {
  const signal = resample(samples, sampleRate, ANALYSIS_RATE);
  const fr = analyzeFrames(signal);
  const loud = percentile(fr.frameDb, 95);
  // Keep frames within 30 dB of the speech level: drops silence and breaths.
  const idx = fr.frameDb.map((d, i) => (d > loud - 30 ? i : -1)).filter((i) => i >= 0);
  const frames = idx.length ? idx : fr.frameDb.map((_, i) => i);
  const mfccMean: number[] = [];
  const mfccStd: number[] = [];
  for (let k = 1; k <= 12; k++) {
    const vals = frames.map((i) => fr.mfcc[i]![k]!);
    const m = vals.reduce((a, b) => a + b, 0) / vals.length;
    const v = vals.reduce((a, b) => a + (b - m) ** 2, 0) / vals.length;
    mfccMean.push(+m.toFixed(3));
    mfccStd.push(+Math.sqrt(v).toFixed(3));
  }
  const voiced = fr.f0.filter((f): f is number => f !== null);
  return {
    mfccMean,
    mfccStd,
    pitchHz: voiced.length >= 4 ? Math.round(median(voiced)) : null,
    centroidHz: Math.round(median(frames.map((i) => fr.centroid[i]!))),
    speechSeconds: +((frames.length * 256) / ANALYSIS_RATE).toFixed(2),
  };
}

/** Similarity 0–100 between two voiceprints (100 = identical profile). */
export function compareVoiceprints(a: Voiceprint, b: Voiceprint): number {
  // Timbre: per-coefficient distance in units of the pooled spread.
  let z = 0;
  for (let k = 0; k < 12; k++) {
    const pooled = Math.sqrt(((a.mfccStd[k] ?? 1) ** 2 + (b.mfccStd[k] ?? 1) ** 2) / 2) || 1;
    z += Math.abs((a.mfccMean[k] ?? 0) - (b.mfccMean[k] ?? 0)) / pooled;
  }
  z /= 12;
  const timbre = Math.exp(-((z / 0.45) ** 2));
  // Pitch: a quarter-octave gap already halves the score.
  let pitch = 0.5;
  if (a.pitchHz && b.pitchHz) pitch = Math.exp(-((Math.log2(a.pitchHz / b.pitchHz) / 0.25) ** 2) * Math.LN2);
  const brightness = Math.exp(-((Math.log2(Math.max(1, a.centroidHz) / Math.max(1, b.centroidHz)) / 0.5) ** 2));
  return Math.round(100 * (0.6 * timbre + 0.3 * pitch + 0.1 * brightness));
}

export function matchStatus(similarity: number): MatchStatus {
  if (similarity >= MATCH_THRESHOLD) return "match";
  if (similarity >= POSSIBLE_THRESHOLD) return "possible";
  return "no-match";
}

export interface LibraryVoice {
  id: string;
  name: string;
  createdAt: number;
  duration: number;
  source: "upload" | "mic";
  print: Voiceprint;
  /** Set on built-in dataset samples, whose origin (human or AI) is known. */
  label?: "human" | "ai";
}

export interface VoiceMatchResult {
  status: MatchStatus;
  /** Best-matching library voice (set for every status when the library has voices). */
  voiceId: string | null;
  voiceName: string | null;
  similarity: number;
  /** Known origin of the best match when it is a dataset sample. */
  voiceLabel?: "human" | "ai";
  /** Every library voice, best first. */
  ranking: { voiceId: string; name: string; similarity: number }[];
}

export function matchAgainstLibrary(print: Voiceprint, library: LibraryVoice[]): VoiceMatchResult | null {
  if (!library.length) return null;
  const ranking = library
    .map((v) => ({ voiceId: v.id, name: v.name, similarity: compareVoiceprints(print, v.print) }))
    .sort((x, y) => y.similarity - x.similarity);
  const best = ranking[0]!;
  const label = library.find((v) => v.id === best.voiceId)?.label;
  return { status: matchStatus(best.similarity), voiceId: best.voiceId, voiceName: best.name, similarity: best.similarity, ...(label ? { voiceLabel: label } : {}), ranking: ranking.slice(0, 10) };
}
