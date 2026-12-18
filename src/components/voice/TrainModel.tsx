import { useEffect, useState } from "react";
import { prepareBlob } from "@/lib/audio/ingest";
import { addVoices } from "@/lib/store";
import { extractVoiceprint, type LibraryVoice } from "@/lib/voiceprint";
import { clearModel, clipFeatures, loadModel, saveModel, trainModel, type Model } from "@/lib/model";

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

export function TrainModel() {
  const [human, setHuman] = useState<File[]>([]);
  const [ai, setAi] = useState<File[]>([]);
  const [status, setStatus] = useState("");
  const [model, setModel] = useState<Model | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setModel(loadModel()), []);

  async function run() {
    setBusy(true);
    try {
      const sets: number[][][] = [[], []];
      let skipped = 0;
      const voices: LibraryVoice[] = [];
      for (const [y, files] of [human, ai].entries()) {
        for (const [i, file] of files.slice(0, 500).entries()) {
          setStatus(`${y ? "AI" : "Human"} clip ${i + 1}/${Math.min(files.length, 500)} chaduvuthondi…`);
          try {
            const a = await prepareBlob(file, file.name, "upload");
            sets[y]!.push(clipFeatures(a.samples, a.sampleRate));
            voices.push({ id: crypto.randomUUID(), name: `${y ? "AI" : "Human"} · ${file.name}`, createdAt: Date.now(), duration: a.duration, source: "upload", print: extractVoiceprint(a.samples, a.sampleRate) });
            URL.revokeObjectURL(a.url);
          } catch { skipped++; }
          await new Promise((r) => setTimeout(r));
        }
      }
      addVoices(voices);
      if (sets[0]!.length < 10 || sets[1]!.length < 10) throw new Error("Prathi type ki kanisam 10 clips kavali.");
      const m = trainModel(sets[0]!, sets[1]!);
      saveModel(m);
      setModel(m);
      setStatus(skipped ? `Done. ${skipped} files skip ayyayi.` : "Done.");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Training fail ayyindi.");
    }
    setBusy(false);
  }

  return (
    <section className="mb-6 rounded-xl border border-border bg-card p-4 text-sm">
      <h2 className="font-medium">Train with your own clips (optional)</h2>
      <p className="mt-1 text-muted-foreground">The built-in dataset detector is used by default. Train on your own labelled clips to replace it in this browser.</p>
      <div className="mt-3 flex flex-wrap gap-4">
        <label>Human voices<input type="file" multiple accept="audio/*" className="block" onChange={(e) => setHuman([...(e.target.files ?? [])])} /></label>
        <label>AI voices<input type="file" multiple accept="audio/*" className="block" onChange={(e) => setAi([...(e.target.files ?? [])])} /></label>
      </div>
      <button disabled={busy || !human.length || !ai.length} onClick={run} className="mt-3 rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">Import &amp; Train</button>
      <p className="mt-2 text-muted-foreground">{status}</p>
      {model && <button onClick={() => { clearModel(); setModel(null); setStatus("Back to the built-in dataset detector."); }} className="mb-2 rounded-md border border-border px-3 py-1.5 text-xs">Remove my model and use the built-in detector</button>}
      {model && <p>Test accuracy <b>{pct(model.accuracy)}</b> (human {pct(model.humanAcc)}, AI {pct(model.aiAcc)}) on {model.tested} unseen clips; trained on {model.trained}.</p>}
    </section>
  );
}
