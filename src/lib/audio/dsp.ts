// Browser-safe digital signal processing used by the analysis pipeline.
// Everything here is pure: arrays in, numbers out.

export const ANALYSIS_RATE = 16000;
export const N_FFT = 512;
export const HOP = 256;
export const N_MELS = 40;
export const N_MFCC = 13;

export function mixToMono(channels: Float32Array[]): Float32Array {
  const first = channels[0];
  if (!first) return new Float32Array(0);
  if (channels.length === 1) return first;
  const len = first.length;
  const out = new Float32Array(len);
  for (const ch of channels) for (let i = 0; i < len; i++) out[i]! += ch[i]! / channels.length;
  return out;
}

export function resample(data: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return data;
  const ratio = fromRate / toRate;
  const outLen = Math.floor(data.length / ratio);
  const out = new Float32Array(outLen);
  // Simple box-averaged decimation (anti-aliasing) + linear interpolation.
  const span = Math.max(1, Math.floor(ratio));
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    let acc = 0;
    let n = 0;
    for (let k = 0; k < span && idx + k < data.length; k++) {
      acc += data[idx + k]!;
      n++;
    }
    out[i] = n ? acc / n : 0;
  }
  return out;
}

export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]!;
      re[i] = re[j]!;
      re[j] = tr;
      const ti = im[i]!;
      im[i] = im[j]!;
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b]! * cr - im[b]! * ci;
        const ti = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - tr;
        im[b] = im[a]! - ti;
        re[a]! += tr;
        im[a]! += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

const hz2mel = (f: number) => 2595 * Math.log10(1 + f / 700);
const mel2hz = (m: number) => 700 * (10 ** (m / 2595) - 1);

export function melFilterbank(nFft: number, sr: number, nMels: number, fmin = 20, fmax = sr / 2) {
  const bins = nFft / 2 + 1;
  const mMin = hz2mel(fmin);
  const mMax = hz2mel(fmax);
  const pts = Array.from({ length: nMels + 2 }, (_, i) => mel2hz(mMin + ((mMax - mMin) * i) / (nMels + 1)));
  const binIdx = pts.map((f) => Math.floor(((nFft + 1) * f) / sr));
  const fb: Float64Array[] = [];
  for (let m = 1; m <= nMels; m++) {
    const row = new Float64Array(bins);
    const lo = binIdx[m - 1]!;
    const c = binIdx[m]!;
    const hi = binIdx[m + 1]!;
    for (let k = lo; k < c; k++) row[k] = (k - lo) / Math.max(1, c - lo);
    for (let k = c; k < hi; k++) row[k] = (hi - k) / Math.max(1, hi - c);
    fb.push(row);
  }
  return fb;
}

export function percentile(values: number[], p: number) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))));
  return s[idx] ?? 0;
}

export function median(values: number[]) {
  return percentile(values, 50);
}

export function peaks(data: Float32Array, buckets: number): number[] {
  const size = Math.max(1, Math.floor(data.length / buckets));
  const out: number[] = [];
  for (let b = 0; b < buckets; b++) {
    let max = 0;
    const start = b * size;
    for (let i = start; i < Math.min(data.length, start + size); i++) {
      const v = Math.abs(data[i]!);
      if (v > max) max = v;
    }
    out.push(max);
  }
  const top = Math.max(...out, 1e-6);
  return out.map((v) => +(v / top).toFixed(3));
}

export interface FrameAnalysis {
  frameDb: number[];
  logMel: number[][]; // frames x mels (dB)
  mfcc: number[][]; // frames x 13
  centroid: number[]; // Hz
  flatness: number[];
  f0: (number | null)[];
}

export function analyzeFrames(signal: Float32Array, sr = ANALYSIS_RATE): FrameAnalysis {
  const fb = melFilterbank(N_FFT, sr, N_MELS);
  const win = Array.from({ length: N_FFT }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N_FFT - 1)));
  const nFrames = Math.max(1, Math.floor((signal.length - N_FFT) / HOP) + 1);
  const re = new Float64Array(N_FFT);
  const im = new Float64Array(N_FFT);
  const bins = N_FFT / 2 + 1;
  const power = new Float64Array(bins);
  const res: FrameAnalysis = { frameDb: [], logMel: [], mfcc: [], centroid: [], flatness: [], f0: [] };

  // DCT-II basis for MFCC
  const dct: number[][] = Array.from({ length: N_MFCC }, (_, k) =>
    Array.from({ length: N_MELS }, (_, n) => Math.cos((Math.PI * k * (n + 0.5)) / N_MELS)),
  );

  for (let f = 0; f < nFrames; f++) {
    const off = f * HOP;
    let energy = 0;
    for (let i = 0; i < N_FFT; i++) {
      const s = signal[off + i] ?? 0;
      energy += s * s;
      re[i] = s * win[i]!;
      im[i] = 0;
    }
    const rms = Math.sqrt(energy / N_FFT);
    res.frameDb.push(20 * Math.log10(rms + 1e-9));

    fft(re, im);
    let sum = 0;
    let wsum = 0;
    let logSum = 0;
    for (let k = 0; k < bins; k++) {
      const p = (re[k]! * re[k]! + im[k]! * im[k]!) / N_FFT;
      power[k] = p;
      sum += p;
      wsum += p * ((k * sr) / N_FFT);
      logSum += Math.log(p + 1e-12);
    }
    res.centroid.push(sum > 0 ? wsum / sum : 0);
    res.flatness.push(sum > 0 ? Math.exp(logSum / bins) / (sum / bins) : 1);

    const mel: number[] = [];
    const lnMel: number[] = [];
    for (let m = 0; m < N_MELS; m++) {
      let e = 0;
      const row = fb[m]!;
      for (let k = 0; k < bins; k++) e += row[k]! * power[k]!;
      mel.push(10 * Math.log10(e + 1e-10));
      lnMel.push(Math.log(e + 1e-10));
    }
    res.logMel.push(mel);
    res.mfcc.push(dct.map((basis) => basis.reduce((acc, b, n) => acc + b * lnMel[n]!, 0)));

    // Pitch: normalized autocorrelation over 60–400 Hz on every other frame.
    if (f % 2 === 0 && rms > 1e-3) {
      const minLag = Math.floor(sr / 400);
      const maxLag = Math.floor(sr / 60);
      let best = 0;
      let bestLag = 0;
      const len = N_FFT - maxLag > 128 ? N_FFT - maxLag : 192;
      let e0 = 0;
      for (let i = 0; i < len; i++) e0 += (signal[off + i] ?? 0) ** 2;
      for (let lag = minLag; lag <= maxLag; lag++) {
        let c = 0;
        let e1 = 0;
        for (let i = 0; i < len; i++) {
          const a = signal[off + i] ?? 0;
          const b = signal[off + i + lag] ?? 0;
          c += a * b;
          e1 += b * b;
        }
        const r = c / Math.sqrt(e0 * e1 + 1e-12);
        if (r > best) {
          best = r;
          bestLag = lag;
        }
      }
      res.f0.push(best > 0.55 && bestLag ? sr / bestLag : null);
    } else if (f % 2 === 0) {
      res.f0.push(null);
    }
  }
  return res;
}

/** Median relative frame-to-frame pitch change over consecutive voiced frames. */
export function pitchJitter(f0: (number | null)[]): number {
  const diffs: number[] = [];
  for (let i = 1; i < f0.length; i++) {
    const a = f0[i - 1];
    const b = f0[i];
    if (a && b) {
      const d = Math.abs(b - a) / a;
      if (d < 0.25) diffs.push(d); // ignore octave errors
    }
  }
  return diffs.length >= 4 ? median(diffs) : -1;
}

export function downsampleRows(rows: number[][], maxRows: number): number[][] {
  if (rows.length <= maxRows) return rows.map((r) => r.map((v) => +v.toFixed(2)));
  const out: number[][] = [];
  const step = rows.length / maxRows;
  for (let i = 0; i < maxRows; i++) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    const width = rows[0]!.length;
    const acc = new Array(width).fill(0);
    for (let r = start; r < end; r++) for (let c = 0; c < width; c++) acc[c] += rows[r]![c]!;
    out.push(acc.map((v) => +(v / (end - start)).toFixed(2)));
  }
  return out;
}
