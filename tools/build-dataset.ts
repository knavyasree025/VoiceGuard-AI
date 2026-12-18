// Builds the built-in voice dataset and detector from Kaggle "The Fake-or-Real (FoR) Dataset"
// (for-2seconds): 500 human + 500 AI clips, 400 per class from the dataset's "training" folder
// and 100 per class from its "testing" folder (other speakers and other AI generators).
// Two measurements, both on clips the model being measured never trained on:
//  - accuracy: every 5th clip of each group is held out; the shipped model trains on the other 800.
//  - crossSourceAcc: a model trained on the "training" folder only, tested on the "testing" folder.
//    This is the harder case of voices and generators the detector has never met.
//   bun tools/build-dataset.ts <manifest.json> <public-json-out> <model-json-out>
import { readFileSync, writeFileSync } from "node:fs";
import { clipFeatures, fitModel, predict, type Labelled } from "../src/lib/model";
import { extractVoiceprint } from "../src/lib/voiceprint";

interface Row { file: string; label: "real" | "fake"; split: "training" | "testing"; source: string }

function readWav(path: string): { samples: Float32Array; rate: number } {
  const buf = readFileSync(path);
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let off = 12, rate = 16000, bits = 16, ch = 1;
  while (off + 8 <= v.byteLength) {
    const id = buf.toString("latin1", off, off + 4);
    const size = v.getUint32(off + 4, true);
    if (id === "fmt ") { ch = v.getUint16(off + 10, true); rate = v.getUint32(off + 12, true); bits = v.getUint16(off + 22, true); }
    if (id === "data") {
      if (bits !== 16) throw new Error(`${path}: ${bits}-bit`);
      const n = Math.floor(Math.min(size, v.byteLength - off - 8) / 2 / ch);
      const samples = new Float32Array(n);
      for (let i = 0; i < n; i++) { let s = 0; for (let c = 0; c < ch; c++) s += v.getInt16(off + 8 + (i * ch + c) * 2, true); samples[i] = s / ch / 32768; }
      return { samples, rate };
    }
    off += 8 + size + (size % 2);
  }
  throw new Error(`${path}: no data chunk`);
}

const [manifestPath, publicOut, modelOut] = process.argv.slice(2);
const rows = JSON.parse(readFileSync(manifestPath!, "utf8")) as Row[];
const train: Labelled[] = [], test: Labelled[] = [], srcTrain: Labelled[] = [], srcTest: Labelled[] = [];
const seen: Record<string, number> = {};
const feats: number[][] = [];
const PER_SPRITE = 50; // clips per playable audio bundle (see tools/README)
let spriteOffset = 0;
const voices = rows.map((r, i) => {
  const { samples, rate } = readWav(r.file);
  const x = clipFeatures(samples, rate);
  feats.push(x);
  const y = r.label === "fake" ? 1 : 0;
  (r.split === "training" ? srcTrain : srcTest).push([x, y]);
  const group = `${r.split}/${r.label}`;
  const held = (seen[group] = (seen[group] ?? 0) + 1) % 5 === 0;
  (held ? test : train).push([x, y]);
  if (i % PER_SPRITE === 0) spriteOffset = 0;
  const offset = +spriteOffset.toFixed(3);
  spriteOffset += samples.length / rate;
  const id = r.file.split("/").pop()!.replace(".wav", "");
  return {
    id: `ds-${r.split}-${id}`,
    name: `${y ? "AI" : "Human"} sample ${String((i % 500) + 1).padStart(3, "0")}`, // filled below
    label: y ? "ai" : "human",
    split: held ? "test" : "train",
    file: r.source,
    duration: +(samples.length / rate).toFixed(2),
    print: extractVoiceprint(samples, rate),
    pAi: 0,
    sprite: Math.floor(i / PER_SPRITE),
    offset,
  };
});
const counter = { human: 0, ai: 0 };
for (const v of voices) v.name = `${v.label === "ai" ? "AI" : "Human"} sample ${String(++counter[v.label as "human" | "ai"]).padStart(3, "0")}`;

const model = fitModel(train, test);
const crossSourceAcc = fitModel(srcTrain, srcTest).accuracy;
voices.forEach((v, i) => (v.pAi = +predict(model, feats[i]!).toFixed(3)));
const t = voices.filter((v) => v.split === "test");
const cm = {
  humanAsHuman: t.filter((v) => v.label === "human" && v.pAi < 0.5).length,
  humanAsAi: t.filter((v) => v.label === "human" && v.pAi >= 0.5).length,
  aiAsAi: t.filter((v) => v.label === "ai" && v.pAi >= 0.5).length,
  aiAsHuman: t.filter((v) => v.label === "ai" && v.pAi < 0.5).length,
};
const trainAcc = voices.filter((v) => v.split === "train" && (v.pAi >= 0.5) === (v.label === "ai")).length / train.length;
console.log({ trained: train.length, tested: test.length, accuracy: model.accuracy, humanAcc: model.humanAcc, aiAcc: model.aiAcc, trainAcc, crossSourceAcc, cm });
const r4 = (a: number[]) => a.map((x) => +x.toFixed(4));
if (modelOut) writeFileSync(modelOut, JSON.stringify({ ...model, w: r4(model.w), b: +model.b.toFixed(4), mean: r4(model.mean), std: r4(model.std), trainAcc, crossSourceAcc, confusion: cm, human: counter.human, ai: counter.ai, source: "The Fake-or-Real (FoR) Dataset · for-2seconds · Kaggle" }));
if (publicOut) writeFileSync(publicOut, JSON.stringify(voices));
