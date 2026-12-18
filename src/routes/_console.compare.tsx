import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/console/ConsoleShell";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MfccBars, SuspiciousTimeline } from "@/components/report/ReportParts";
import { WaveformPlayer } from "@/components/audio/WaveformPlayer";
import { useHistory } from "@/lib/store";
import { QUALITY_UI, RELIABILITY_UI, VERDICT_UI } from "@/lib/verdict-ui";
import type { ScanReport } from "@/lib/analysis";
import { cn } from "@/lib/utils";

const searchSchema = z.object({ a: z.string().optional(), b: z.string().optional() });

export const Route = createFileRoute("/_console/compare")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Compare Scans — VoiceGuard AI" },
      { name: "description", content: "Compare two voice investigations side by side: verdict, reliability, audio quality and voice features." },
      { property: "og:title", content: "Compare Scans — VoiceGuard AI" },
      { property: "og:description", content: "Side-by-side voice deepfake scan comparison." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ComparePage,
});

function ComparePage() {
  const { a, b } = Route.useSearch();
  const history = useHistory();
  const navigate = useNavigate({ from: "/compare" });
  const left = history.find((r) => r.id === a);
  const right = history.find((r) => r.id === b);

  const picker = (value: string | undefined, key: "a" | "b") => (
    <Select value={value ?? ""} onValueChange={(v) => navigate({ search: (s) => ({ ...s, [key]: v }) })}>
      <SelectTrigger className="w-full"><SelectValue placeholder="Choose a scan" /></SelectTrigger>
      <SelectContent>
        {history.map((r) => (
          <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const rows: { label: string; get: (r: ScanReport) => string; cls?: (r: ScanReport) => string }[] = [
    { label: "Verdict", get: (r) => VERDICT_UI[r.verdict].label, cls: (r) => VERDICT_UI[r.verdict].text },
    { label: "Confidence", get: (r) => `${r.confidence}%` },
    { label: "Reliability", get: (r) => `${r.reliability} (${r.reliabilityScore}/100)`, cls: (r) => RELIABILITY_UI[r.reliability].text },
    { label: "Quality tier", get: (r) => r.quality.tier, cls: (r) => QUALITY_UI[r.quality.tier] },
    { label: "SNR", get: (r) => `${r.quality.snrDb} dB` },
    { label: "Clipping", get: (r) => `${r.quality.clippingPct}%` },
    { label: "Dynamic range", get: (r) => `${r.quality.dynamicRangeDb} dB` },
    { label: "Pitch jitter", get: (r) => (r.features.pitchJitterPct !== null ? `${r.features.pitchJitterPct}%` : "n/a") },
    { label: "Flagged windows", get: (r) => `${r.timeline.filter((s) => s.label !== "clean").length} / ${r.timeline.length}` },
    { label: "Duration", get: (r) => `${r.meta.duration}s` },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Comparison"
        title="Side-by-side investigation"
        actions={
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/history"><ArrowLeft /> Back to history</Link>
          </Button>
        }
      />
      <div className="grid gap-4 md:grid-cols-2">
        {picker(a, "a")}
        {picker(b, "b")}
      </div>

      {left && right ? (
        <>
          <section className="glass mt-6 overflow-x-auto rounded-2xl p-2 sm:p-4">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="p-3 font-medium">Metric</th>
                  <th className="p-3 font-medium">{left.name}</th>
                  <th className="p-3 font-medium">{right.name}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label} className="border-t border-border">
                    <td className="p-3 text-muted-foreground">{row.label}</td>
                    {[left, right].map((r) => (
                      <td key={r.id} className={cn("p-3 font-mono text-xs sm:text-sm", row.cls?.(r))}>{row.get(r)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {[left, right].map((r) => (
              <section key={r.id} className={cn("glass space-y-5 rounded-2xl border p-5", VERDICT_UI[r.verdict].border)}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="truncate text-base font-semibold">{r.name}</h2>
                  <Button asChild size="sm" variant="ghost" className="text-cyan">
                    <Link to="/report/$id" params={{ id: r.id }}>Full report</Link>
                  </Button>
                </div>
                <WaveformPlayer peaks={r.features.waveform} duration={r.meta.duration} segments={r.timeline} height={70} hint={false} />
                <SuspiciousTimeline segments={r.timeline} duration={r.meta.duration} />
                <MfccBars values={r.features.mfccMean} />
              </section>
            ))}
          </div>
        </>
      ) : (
        <div className="glass mt-6 rounded-2xl p-12 text-center text-muted-foreground">Choose two scans above to compare them.</div>
      )}
    </>
  );
}
