import { useEffect, useRef } from "react";
import { AlertTriangle, BadgeCheck, Bot, Gauge, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ScanReport, Segment } from "@/lib/analysis";
import { QUALITY_UI, RELIABILITY_UI, VERDICT_UI, formatTime } from "@/lib/verdict-ui";

export function Panel({ title, icon, children, className, action }: { title: string; icon?: React.ReactNode; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={cn("glass rounded-2xl p-5 sm:p-6", className)}>
      <div className="mb-4 flex items-center gap-2">
        {icon && <span className="text-cyan">{icon}</span>}
        <h3 className="text-base font-semibold">{title}</h3>
        {action && <div className="ml-auto">{action}</div>}
      </div>
      {children}
    </section>
  );
}

export function VerdictCard({ report }: { report: ScanReport }) {
  const v = VERDICT_UI[report.verdict];
  const r = RELIABILITY_UI[report.reliability];
  const Icon = report.verdict === "genuine" ? BadgeCheck : report.verdict === "synthetic" ? Bot : AlertTriangle;
  return (
    <section className={cn("relative overflow-hidden rounded-2xl border p-6 sm:p-8", v.border, v.bg, report.verdict === "synthetic" && "glow-violet")}>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="font-mono text-xs text-muted-foreground">Verdict</p>
          <div className="mt-2 flex items-center gap-3">
            <Icon className={cn("size-9 shrink-0", v.text)} />
            <h2 className={cn("text-2xl font-medium sm:text-4xl", report.verdict === "synthetic" ? "text-gradient" : v.text)}>{v.label}</h2>
          </div>
          <p className="mt-3 max-w-xl text-sm text-muted-foreground">
            {report.verdict === "genuine" && "Acoustic fingerprint matches natural human vocal production."}
            {report.verdict === "synthetic" && (report.spliceAlert ? "Synthetic speech detected in part of this clip — see the suspicious timeline." : "Acoustic artifacts consistent with neural voice cloning / TTS synthesis.")}
            {report.verdict === "uncertain" && "The model cannot make a trustworthy call on this audio. Do not rely on this result alone."}
          </p>
          {report.spliceAlert && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-violet/50 bg-violet/15 px-3 py-1.5 text-sm">
              <ShieldAlert className="size-4 text-violet" /> Suspicious spliced segments detected
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-border bg-background/50 p-4">
            <p className="text-xs text-muted-foreground">Model confidence</p>
            <p className="mt-1 font-mono text-4xl font-semibold tabular-nums">{report.confidence}%</p>
            <div className="mt-3 h-1.5 rounded-full bg-muted">
              <div className={cn("h-full rounded-full", v.dot)} style={{ width: `${report.confidence}%` }} />
            </div>
          </div>
          <div className="rounded-xl border border-border bg-background/50 p-4">
            <p className="text-xs text-muted-foreground">Calibrated reliability</p>
            <p className={cn("mt-1 font-display text-lg font-medium leading-tight", r.text)}>{r.label}</p>
            <p className="font-mono text-xs text-muted-foreground">{report.reliabilityScore}/100</p>
            <div className="mt-3 h-1.5 rounded-full bg-muted">
              <div className={cn("h-full rounded-full", r.bar)} style={{ width: `${report.reliabilityScore}%` }} />
            </div>
          </div>
          <div className={cn("col-span-2 rounded-xl p-4 text-sm", r.bg)}>
            <p className={cn("mb-1 flex items-center gap-1.5 font-medium", r.text)}>
              <Gauge className="size-4" /> Why this reliability?
            </p>
            <p className="text-foreground/85">{report.reliabilityExplanation}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function QualityCard({ report }: { report: ScanReport }) {
  const q = report.quality;
  const rows = [
    { label: "Signal-to-noise ratio", value: `${q.snrDb} dB`, pct: Math.min(100, (q.snrDb / 40) * 100), warn: q.snrDb < 20 },
    { label: "Clipping detected", value: `${q.clippingPct}%`, pct: Math.min(100, q.clippingPct * 25), warn: q.clippingPct > 0.5 },
    { label: "Dynamic range", value: `${q.dynamicRangeDb} dB`, pct: Math.min(100, (q.dynamicRangeDb / 60) * 100), warn: q.dynamicRangeDb < 20 },
    { label: "Silence trimmed", value: `${q.silencePct}%`, pct: q.silencePct, warn: false },
  ];
  return (
    <Panel title="Audio quality assessment" icon={<Gauge className="size-4" />}>
      <div className="mb-5 flex items-end justify-between">
        <div>
          <p className="text-xs text-muted-foreground">Quality tier</p>
          <p className={cn("font-display text-3xl font-medium", QUALITY_UI[q.tier])}>{q.tier}</p>
        </div>
        <div className="text-right font-mono text-xs text-muted-foreground">
          <p>{report.meta.format} · {report.meta.sampleRate.toLocaleString()} Hz</p>
          <p>{report.meta.bitDepth ? `${report.meta.bitDepth}-bit` : "compressed"} · {report.meta.duration}s</p>
        </div>
      </div>
      <div className="space-y-4">
        {rows.map((r) => (
          <div key={r.label}>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">{r.label}</span>
              <span className={cn("font-mono tabular-nums", r.warn && "text-warning")}>{r.value}</span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-muted">
              <div className={cn("h-full rounded-full", r.warn ? "bg-warning" : "bg-cyan")} style={{ width: `${Math.max(2, r.pct)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function MfccBars({ values }: { values: number[] }) {
  const max = Math.max(...values.slice(1).map(Math.abs), 1);
  return (
    <div>
      <div className="flex h-44 items-stretch gap-1.5">
        {values.map((v, i) => {
          // c0 is overall energy; scale it separately so other coefficients stay readable.
          const norm = i === 0 ? Math.min(1, Math.abs(v) / (Math.abs(v) + 40)) : Math.abs(v) / max;
          const pos = v >= 0;
          return (
            <div key={i} className="group relative flex flex-1 flex-col" title={`MFCC ${i}: ${v}`}>
              <div className="flex flex-1 items-end">
                {pos && <div className="w-full rounded-t bg-cyan transition-colors group-hover:bg-cyan/70" style={{ height: `${norm * 100}%` }} />}
              </div>
              <div className="h-px bg-border" />
              <div className="flex flex-1 items-start">
                {!pos && <div className="w-full rounded-b bg-violet transition-colors group-hover:bg-violet/70" style={{ height: `${norm * 100}%` }} />}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1.5">
        {values.map((_, i) => (
          <span key={i} className="flex-1 text-center font-mono text-[10px] text-muted-foreground">c{i}</span>
        ))}
      </div>
    </div>
  );
}

/** Heatmap for frames x bins matrices (log-Mel or MFCC over time). */
export function Heatmap({ rows, height = 180, label }: { rows: number[][]; height?: number; label: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !rows.length) return;
    const w = rows.length;
    const h = rows[0]?.length ?? 0;
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const flat = rows.flat();
    const lo = Math.max(Math.min(...flat), Math.max(...flat) - 80);
    const hi = Math.max(...flat);
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) {
        const t = Math.min(1, Math.max(0, ((rows[x]?.[y] ?? lo) - lo) / (hi - lo || 1)));
        // Brand colormap: deep navy → violet → cyan → near-white.
        const L = 0.17 + t * 0.75;
        const C = 0.05 + Math.sin(t * Math.PI) * 0.17;
        const H = 289 - t * 90;
        ctx.fillStyle = `oklch(${L} ${C} ${H})`;
        ctx.fillRect(x, h - 1 - y, 1, 1);
      }
    }
  }, [rows]);
  return <canvas ref={ref} aria-label={label} role="img" className="w-full rounded-lg [image-rendering:pixelated]" style={{ height }} />;
}

export function SuspiciousTimeline({ segments, duration }: { segments: Segment[]; duration: number }) {
  const flagged = segments.filter((s) => s.label !== "clean");
  const merged: Segment[] = [];
  for (const s of flagged) {
    const last = merged[merged.length - 1];
    if (last && last.label === s.label && Math.abs(last.end - s.start) < 0.01) last.end = s.end;
    else merged.push({ ...s });
  }
  return (
    <div>
      <div className="flex h-12 overflow-hidden rounded-lg border border-border">
        {segments.map((s, i) => (
          <div
            key={i}
            title={`${formatTime(s.start)}–${formatTime(s.end)} · ${s.label} (${Math.round(s.score * 100)}%)`}
            className={cn(
              "h-full border-r border-background/60 transition-opacity hover:opacity-80",
              s.label === "synthetic" ? "bg-violet" : s.label === "anomalous" ? "bg-warning/80" : "bg-genuine/35",
            )}
            style={{ width: `${((s.end - s.start) / duration) * 100}%` }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[10px] text-muted-foreground">
        <span>0:00</span>
        <span>{formatTime(duration / 2)}</span>
        <span>{formatTime(duration)}</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-genuine/35" /> Natural</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-warning/80" /> Anomalous / noisy</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-violet" /> Synthetic</span>
      </div>
      <div className="mt-4 space-y-2">
        {merged.length === 0 ? (
          <p className="text-sm text-genuine">No anomalous temporal regions were flagged.</p>
        ) : (
          merged.map((s, i) => (
            <div key={i} className={cn("flex items-center justify-between rounded-lg border px-3 py-2 text-sm", s.label === "synthetic" ? "border-violet/40 bg-violet/10" : "border-warning/40 bg-warning/10")}>
              <span className="font-mono">{formatTime(s.start)} – {formatTime(s.end)}</span>
              <span className={s.label === "synthetic" ? "text-violet" : "text-warning"}>
                {s.label === "synthetic" ? "Synthetic speech pattern" : "Noise interference / low certainty"}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AuditTrail({ report }: { report: ScanReport }) {
  return (
    <ol className="relative space-y-4 border-l border-border pl-6">
      {report.audit.map((a, i) => (
        <li key={a.key} className="relative">
          <span className="absolute -left-[31px] grid size-4 place-items-center rounded-full border border-cyan/60 bg-background">
            <span className="size-1.5 rounded-full bg-cyan" />
          </span>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-medium">{i + 1}. {a.title}</p>
            <span className="font-mono text-[11px] text-muted-foreground">{a.ms} ms</span>
          </div>
          <p className="font-mono text-xs text-cyan/80">{a.tool}</p>
          <p className="mt-0.5 font-mono text-xs text-muted-foreground">{a.detail}</p>
        </li>
      ))}
    </ol>
  );
}
