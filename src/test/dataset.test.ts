import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runAnalysis } from "@/lib/analysis";
import { DATASET_MODEL, type DatasetVoice } from "@/lib/dataset";
import { fitModel, type Labelled } from "@/lib/model";
import { generatePresetAudio } from "@/lib/audio/presets";
import { matchAgainstLibrary } from "@/lib/voiceprint";
import { toLibraryVoice } from "@/lib/dataset";

const voices = JSON.parse(readFileSync("public/voice-dataset.json", "utf8")) as DatasetVoice[];

describe("built-in voice dataset", () => {
  it("holds 1,000 samples: 500 human and 500 AI", () => {
    expect(voices).toHaveLength(1000);
    expect(voices.filter((v) => v.label === "human")).toHaveLength(500);
    expect(voices.filter((v) => v.label === "ai")).toHaveLength(500);
    expect(new Set(voices.map((v) => v.id)).size).toBe(1000);
  });

  it("reports accuracy only from the 200 clips held out of training", () => {
    const test = voices.filter((v) => v.split === "test");
    expect(test).toHaveLength(DATASET_MODEL.tested);
    expect(voices.length - test.length).toBe(DATASET_MODEL.trained);
    const right = test.filter((v) => (v.pAi >= 0.5 ? "ai" : "human") === v.label).length;
    expect(DATASET_MODEL.accuracy).toBeCloseTo(right / test.length, 2);
    const c = DATASET_MODEL.confusion;
    expect(c.humanAsHuman + c.aiAsAi).toBe(Math.round(DATASET_MODEL.accuracy * DATASET_MODEL.tested));
  });

  it("uploads get a Human vs AI probability from the dataset detector", () => {
    const samples = generatePresetAudio("human");
    const r = runAnalysis({ name: "clip.wav", source: "upload", samples, sampleRate: 16000, channels: 1, container: { format: "WAV", sampleRate: 16000, bitDepth: 16 } });
    expect(r.syntheticProbability).toBeGreaterThanOrEqual(0);
    expect(r.syntheticProbability).toBeLessThanOrEqual(1);
    expect(r.audit.find((a) => a.key === "inference")?.tool).toContain("Dataset-trained detector");
  });

  it("a dataset sample matched against the library returns itself with its Human/AI label", () => {
    const sample = voices.find((v) => v.label === "ai")!;
    const m = matchAgainstLibrary(sample.print, voices.map(toLibraryVoice))!;
    expect(m.similarity).toBe(100);
    expect(m.voiceLabel).toBe("ai");
  });
});

describe("detector training", () => {
  it("measures accuracy on the test set, not the training set", () => {
    const train: Labelled[] = [[[0], 0], [[0.1], 0], [[1], 1], [[0.9], 1]];
    // Test labels are deliberately flipped: a model scored on its training data would report 100%.
    const test: Labelled[] = [[[0], 1], [[1], 0]];
    expect(fitModel(train, test, 200).accuracy).toBe(0);
  });
});
