// Turns files, recordings and presets into decoded audio ready for analysis.
import { ANALYSIS_RATE, mixToMono, peaks } from "./dsp";
import { generatePresetAudio, getPreset, type PresetId } from "./presets";
import { encodeWav, readContainerInfo, type ContainerInfo } from "./wav";
import type { ScanSource } from "../analysis";

export interface PreparedAudio {
  name: string;
  source: ScanSource;
  url: string;
  samples: Float32Array;
  sampleRate: number;
  channels: number;
  container: ContainerInfo;
  duration: number;
  peaks: number[];
  sizeBytes?: number | undefined;
  presetId?: PresetId | undefined;
}

export const ACCEPTED_EXT = ["wav", "mp3", "m4a", "flac"];
export const MAX_BYTES = 50 * 1024 * 1024;

export function isAcceptedFile(file: File) {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ACCEPTED_EXT.includes(ext) || /audio\/(wav|x-wav|wave|mpeg|mp3|mp4|x-m4a|aac|flac|x-flac)/.test(file.type);
}

export async function prepareBlob(blob: Blob, name: string, source: ScanSource): Promise<PreparedAudio> {
  const bytes = await blob.arrayBuffer();
  const container = readContainerInfo(bytes, name, blob.type);
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  // Decode straight to the analysis rate so the detector sees audio prepared the same
  // way as its training clips; browsers that refuse that rate decode at their own.
  let ctx: AudioContext;
  try {
    ctx = new Ctx({ sampleRate: ANALYSIS_RATE });
  } catch {
    ctx = new Ctx();
  }
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(bytes.slice(0));
  } finally {
    void ctx.close();
  }
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i));
  const samples = mixToMono(channels);
  return {
    name,
    source,
    url: URL.createObjectURL(blob),
    samples,
    sampleRate: decoded.sampleRate,
    channels: decoded.numberOfChannels,
    container,
    duration: decoded.duration,
    peaks: peaks(samples, 240),
    sizeBytes: blob.size,
  };
}

export function preparePreset(id: PresetId): PreparedAudio {
  const def = getPreset(id)!;
  const samples = generatePresetAudio(id);
  const blob = encodeWav(samples, ANALYSIS_RATE);
  return {
    name: def.name,
    source: "preset",
    url: URL.createObjectURL(blob),
    samples,
    sampleRate: ANALYSIS_RATE,
    channels: 1,
    container: { format: "WAV", sampleRate: ANALYSIS_RATE, bitDepth: 16 },
    duration: samples.length / ANALYSIS_RATE,
    peaks: peaks(samples, 240),
    sizeBytes: blob.size,
    presetId: id,
  };
}
