import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AuditStep } from "@/lib/analysis";

export const PIPELINE_STEPS = [
  { title: "Audio ingestion & metadata validation", items: ["Sampling rate", "Bit depth", "Duration"] },
  { title: "Noise & silence preprocessing", items: ["SNR check", "Silence trimming", "Clipping scan"] },
  { title: "Feature extraction", items: ["Waveform", "MFCC coefficients", "Log-Mel spectrogram"] },
  { title: "Human vs AI classification", items: ["Dataset-trained detector", "Temporal window scoring"] },
  { title: "Reliability & uncertainty calibration", items: ["Out-of-distribution drift", "Ambient noise interference"] },
];

const STEP_MS = 1100;

/** Walks through the five pipeline stages; finishes once `audit` is available and every step has shown. */
export function AnalysisSequence({ audit, onDone }: { audit: AuditStep[] | null; onDone: () => void }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (active >= PIPELINE_STEPS.length) {
      const t = setTimeout(onDone, 500);
      return () => clearTimeout(t);
    }
    // Hold on the inference step until the real computation has finished.
    if (active >= 3 && !audit) return;
    const t = setTimeout(() => setActive((a) => a + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [active, audit, onDone]);

  const pct = Math.min(100, Math.round((active / PIPELINE_STEPS.length) * 100));

  return (
    <div className="glass relative overflow-hidden rounded-2xl p-6 sm:p-8">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px overflow-hidden">
        <div className="animate-scan-line h-px w-1/4 bg-gradient-brand" />
      </div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-cyan">Reliability analysis running</p>
          <h2 className="mt-1 text-2xl font-semibold">Investigating voice sample</h2>
        </div>
        <span className="font-mono text-3xl font-semibold tabular-nums text-gradient">{pct}%</span>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-gradient-brand transition-colors duration-700" style={{ width: `${pct}%` }} />
      </div>
      <ol className="mt-6 space-y-3">
        {PIPELINE_STEPS.map((s, i) => {
          const done = i < active;
          const current = i === active;
          return (
            <li
              key={s.title}
              className={cn(
                "flex gap-4 rounded-xl border p-4 transition-colors duration-500",
                done && "border-genuine/30 bg-genuine/5",
                current && "border-cyan/50 bg-cyan/5 glow-cyan",
                !done && !current && "border-border opacity-50",
              )}
            >
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full font-mono text-sm",
                  done ? "bg-genuine text-primary-foreground" : current ? "bg-cyan/20 text-cyan" : "bg-muted text-muted-foreground",
                )}
              >
                {done ? <Check className="size-4" /> : current ? <Loader2 className="size-4 animate-spin" /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  <span className="mr-2 font-mono text-xs text-muted-foreground">STEP {i + 1}</span>
                  {s.title}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {s.items.map((it) => (
                    <span key={it} className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                      {it}
                    </span>
                  ))}
                </div>
                {done && audit?.[i] && <p className="mt-2 font-mono text-xs text-genuine">{audit[i].detail}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
