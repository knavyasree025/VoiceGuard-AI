import { describe, expect, it } from "vitest";
import { assessReliability, decideVerdict, qualityTier, runAnalysis } from "@/lib/analysis";
import { generatePresetAudio, PRESETS, type PresetId } from "@/lib/audio/presets";

function analyzePreset(id: PresetId, withPreset = true) {
  const samples = generatePresetAudio(id);
  return runAnalysis({
    name: id,
    source: withPreset ? "preset" : "upload",
    samples,
    sampleRate: 16000,
    channels: 1,
    container: { format: "WAV", sampleRate: 16000, bitDepth: 16 },
    presetId: withPreset ? id : undefined,
  }, { model: null });
}

describe("reliability rules", () => {
  it("rates noisy audio (SNR below 12 dB) as LOW", () => {
    expect(assessReliability({ snrDb: 9, clippingPct: 0, duration: 6 }).level).toBe("LOW");
  });
  it("rates SNR between 12 and 20 dB as MODERATE", () => {
    expect(assessReliability({ snrDb: 15, clippingPct: 0, duration: 6 }).level).toBe("MODERATE");
  });
  it("rates clean, long audio as HIGH", () => {
    expect(assessReliability({ snrDb: 30, clippingPct: 0, duration: 6 }).level).toBe("HIGH");
  });
  it("strict mode needs 5 dB more SNR", () => {
    expect(assessReliability({ snrDb: 22, clippingPct: 0, duration: 6, strict: true }).level).toBe("MODERATE");
  });
  it("LOW reliability always yields an uncertain verdict", () => {
    expect(decideVerdict(0.95, "LOW").verdict).toBe("uncertain");
  });
  it("quality tier is Degraded below 12 dB SNR", () => {
    expect(qualityTier({ snrDb: 10, clippingPct: 0, dynamicRangeDb: 40 })).toBe("Degraded");
  });
});

describe("demo presets", () => {
  it("Natural Human Speech → genuine, HIGH, 96%", () => {
    const r = analyzePreset("human");
    expect([r.verdict, r.reliability, r.confidence]).toEqual(["genuine", "HIGH", 96]);
  });
  it("AI Cloned Voice → synthetic, HIGH, 94%", () => {
    const r = analyzePreset("cloned");
    expect([r.verdict, r.reliability, r.confidence]).toEqual(["synthetic", "HIGH", 94]);
  });
  it("Noisy Cafeteria → uncertain with LOW reliability", () => {
    const r = analyzePreset("cafeteria");
    expect([r.verdict, r.reliability]).toEqual(["uncertain", "LOW"]);
  });
  it("Hybrid / Spliced → suspicious segment alert", () => {
    const r = analyzePreset("hybrid");
    expect(r.spliceAlert).toBe(true);
    expect(r.timeline.some((s) => s.label === "synthetic")).toBe(true);
  });
  it("measured signals alone reach the same verdicts as the presets", () => {
    for (const p of PRESETS) {
      expect(analyzePreset(p.id, false).verdict).toBe(p.expected.verdict);
    }
  });
});
