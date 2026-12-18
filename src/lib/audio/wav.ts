export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

export interface ContainerInfo {
  format: string;
  sampleRate: number | null;
  bitDepth: number | null;
}

/** Reads original sample rate / bit depth from WAV and FLAC headers when present. */
export function readContainerInfo(bytes: ArrayBuffer, fileName: string, mime: string): ContainerInfo {
  const v = new DataView(bytes);
  const tag = (o: number, n: number) =>
    o + n <= v.byteLength ? String.fromCharCode(...new Uint8Array(bytes, o, n)) : "";
  const ext = fileName.split(".").pop()?.toUpperCase() ?? "";
  if (tag(0, 4) === "RIFF" && tag(8, 4) === "WAVE" && v.byteLength > 36) {
    return { format: "WAV", sampleRate: v.getUint32(24, true), bitDepth: v.getUint16(34, true) };
  }
  if (tag(0, 4) === "fLaC" && v.byteLength > 26) {
    // STREAMINFO: 20 bits sample rate, 3 bits channels-1, 5 bits bps-1 starting at byte 18
    const b18 = v.getUint8(18);
    const b19 = v.getUint8(19);
    const b20 = v.getUint8(20);
    const b21 = v.getUint8(21);
    const sr = (b18 << 12) | (b19 << 4) | (b20 >> 4);
    const bps = (((b20 & 0x01) << 4) | (b21 >> 4)) + 1;
    return { format: "FLAC", sampleRate: sr, bitDepth: bps };
  }
  if (mime.includes("webm") || mime.includes("ogg")) return { format: "WEBM/OPUS", sampleRate: null, bitDepth: null };
  return { format: ext || mime.split("/").pop()?.toUpperCase() || "AUDIO", sampleRate: null, bitDepth: null };
}
