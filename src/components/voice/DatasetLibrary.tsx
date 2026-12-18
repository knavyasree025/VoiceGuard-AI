import { useEffect, useMemo, useState } from "react";
import { Bot, ChevronLeft, ChevronRight, Database, Loader2, Play, Search, Square, Target, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DATASET_MODEL, playDatasetVoice, stopDatasetVoice, useDatasetVoices, type DatasetVoice } from "@/lib/dataset";
import { cn } from "@/lib/utils";

const PAGE = 25;
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
type Filter = "all" | "human" | "ai" | "test" | "wrong";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "human", label: "Human" },
  { id: "ai", label: "AI" },
  { id: "test", label: "Test clips" },
  { id: "wrong", label: "Misclassified" },
];

const predicted = (v: DatasetVoice) => (v.pAi >= 0.5 ? "ai" : "human");
const KIND = {
  human: { label: "Human", cls: "bg-genuine/10 text-genuine", Icon: UserRound },
  ai: { label: "AI", cls: "bg-violet/15 text-violet", Icon: Bot },
} as const;

function Tag({ kind }: { kind: "human" | "ai" }) {
  const k = KIND[kind];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium", k.cls)}>
      <k.Icon className="size-3" /> {k.label}
    </span>
  );
}

function AccuracyPanel() {
  const m = DATASET_MODEL;
  const c = m.confusion;
  const half = m.tested / 2;
  return (
    <div className="rounded-xl border border-border bg-background/40 p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <Target className="size-4 text-cyan" /> Detector accuracy
      </h3>
      <div className="mt-3 flex items-end gap-3">
        <p className="font-mono text-4xl font-semibold tabular-nums" data-testid="test-accuracy">{pct(m.accuracy)}</p>
        <p className="pb-1 text-xs text-muted-foreground">
          correct on {m.tested} test clips the detector never saw while learning
        </p>
      </div>
      <div className="mt-3 h-1.5 rounded-full bg-muted">
        <div className="h-full rounded-full bg-gradient-brand" style={{ width: pct(m.accuracy) }} />
      </div>
      <table className="mt-4 w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="pb-1.5 font-normal">Test clips</th>
            <th className="pb-1.5 font-normal">Called Human</th>
            <th className="pb-1.5 font-normal">Called AI</th>
            <th className="pb-1.5 text-right font-normal">Correct</th>
          </tr>
        </thead>
        <tbody className="font-mono text-xs tabular-nums">
          <tr className="border-t border-border/60">
            <td className="py-1.5 font-sans text-sm">{half} Human</td>
            <td className="text-genuine">{c.humanAsHuman}</td>
            <td className="text-muted-foreground">{c.humanAsAi}</td>
            <td className="text-right">{pct(m.humanAcc)}</td>
          </tr>
          <tr className="border-t border-border/60">
            <td className="py-1.5 font-sans text-sm">{half} AI</td>
            <td className="text-muted-foreground">{c.aiAsHuman}</td>
            <td className="text-violet">{c.aiAsAi}</td>
            <td className="text-right">{pct(m.aiAcc)}</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">
        Learned from {m.trained} clips ({pct(m.trainAcc)} correct on those). In a harder check — speakers and AI generators the detector had never met — it was right <span className="text-foreground" data-testid="cross-accuracy">{pct(m.crossSourceAcc)}</span> of the time, so expect lower accuracy on voices unlike the dataset.
      </p>
    </div>
  );
}

export function DatasetLibrary() {
  const { voices, status } = useDatasetVoices();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [playing, setPlaying] = useState<string | null>(null);
  useEffect(() => stopDatasetVoice, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return voices.filter(
      (v) =>
        (filter === "all" || (filter === "test" ? v.split === "test" : filter === "wrong" ? predicted(v) !== v.label : v.label === filter)) &&
        (!q || v.name.toLowerCase().includes(q) || v.file.toLowerCase().includes(q)),
    );
  }, [voices, filter, query]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const current = Math.min(page, pages - 1);
  const human = voices.filter((v) => v.label === "human").length;

  const toggle = (v: DatasetVoice) => {
    if (playing === v.id) return stopDatasetVoice();
    setPlaying(v.id);
    playDatasetVoice(v, () => setPlaying((p) => (p === v.id ? null : p)));
  };

  return (
    <section className="glass mb-6 rounded-2xl p-5 sm:p-6">
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Database className="size-4 text-cyan" /> Dataset voice library
            </h2>
            <span className="font-mono text-xs text-muted-foreground" data-testid="dataset-counts">
              {status === "ready" ? `${voices.length.toLocaleString()} samples · ${human} human · ${voices.length - human} AI` : status === "loading" ? "Loading…" : "Unavailable"}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Source: {DATASET_MODEL.source}</p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => {
                  setFilter(f.id);
                  setPage(0);
                }}
                className={cn("rounded-full border px-3 py-1 text-xs font-medium transition-colors", filter === f.id ? "border-cyan/50 bg-cyan/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground")}
              >
                {f.label}
              </button>
            ))}
            <div className="relative ml-auto w-full sm:w-52">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search dataset samples"
                value={query}
                placeholder="Search samples"
                className="h-8 pl-8"
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </div>
          </div>

          {status === "loading" && (
            <p className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-cyan" /> Loading the dataset…
            </p>
          )}
          {status === "error" && <p className="py-10 text-sm text-warning">The dataset couldn't be loaded. Reload the page to try again.</p>}
          {status === "ready" && shown.length === 0 && <p className="py-10 text-sm text-muted-foreground">No samples match.</p>}
          {status === "ready" && shown.length > 0 && (
            <>
              <ul className="mt-3 divide-y divide-border">
                {shown.slice(current * PAGE, current * PAGE + PAGE).map((v) => {
                  const ok = predicted(v) === v.label;
                  return (
                    <li key={v.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2">
                      <Button size="icon" variant="ghost" className="size-8" aria-label={playing === v.id ? `Stop ${v.name}` : `Play ${v.name}`} onClick={() => toggle(v)}>
                        {playing === v.id ? <Square className="text-cyan" /> : <Play />}
                      </Button>
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-sm font-medium">
                          <span className="truncate">{v.name}</span>
                          <Tag kind={v.label} />
                        </p>
                        <p className="truncate font-mono text-[11px] text-muted-foreground">
                          {v.split === "test" ? "Test clip" : "Training clip"} · {v.duration.toFixed(1)} s · {v.print.pitchHz ? `${v.print.pitchHz} Hz` : "pitch n/a"}
                        </p>
                      </div>
                      <p className={cn("text-right text-xs", ok ? "text-muted-foreground" : "text-warning")}>
                        Detector: {KIND[predicted(v)].label} {Math.round(Math.max(v.pAi, 1 - v.pAi) * 100)}%
                        <span className="block text-[11px]">{ok ? "correct" : "wrong"}</span>
                      </p>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {current * PAGE + 1}–{Math.min(shown.length, current * PAGE + PAGE)} of {shown.length.toLocaleString()}
                </span>
                <span className="flex items-center gap-1">
                  <Button size="icon" variant="ghost" className="size-8" aria-label="Previous page" disabled={current === 0} onClick={() => setPage(current - 1)}>
                    <ChevronLeft />
                  </Button>
                  Page {current + 1} of {pages}
                  <Button size="icon" variant="ghost" className="size-8" aria-label="Next page" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
                    <ChevronRight />
                  </Button>
                </span>
              </div>
            </>
          )}
        </div>
        <AccuracyPanel />
      </div>
    </section>
  );
}
