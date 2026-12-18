import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { format } from "date-fns";
import { Download, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/console/ConsoleShell";
import { Button } from "@/components/ui/button";
import { useHistory } from "@/lib/store";
import { exportReportPdf } from "@/lib/pdf";
import { RELIABILITY_UI, VERDICT_UI } from "@/lib/verdict-ui";
import type { ScanReport } from "@/lib/analysis";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_console/reports")({
  head: () => ({
    meta: [
      { title: "Investigation Reports — VoiceGuard AI" },
      { name: "description", content: "Browse voice investigation reports and download printable PDF audit sheets." },
      { property: "og:title", content: "Investigation Reports — VoiceGuard AI" },
      { property: "og:description", content: "Voice deepfake investigation reports with PDF export." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ReportsPage,
});

function Mini({ r }: { r: ScanReport }) {
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-12 w-full" aria-hidden>
      {r.features.waveform.filter((_, i) => i % 3 === 0).map((p, i, arr) => {
        const h = Math.max(1, p * 26);
        const t = (i / arr.length) * r.meta.duration;
        const seg = r.timeline.find((s) => t >= s.start && t < s.end);
        return (
          <rect
            key={i}
            x={(i / arr.length) * 100}
            width={(100 / arr.length) * 0.65}
            y={(30 - h) / 2}
            height={h}
            className={seg?.label === "synthetic" ? "fill-violet" : seg?.label === "anomalous" ? "fill-warning" : "fill-cyan/70"}
          />
        );
      })}
    </svg>
  );
}

function ReportsPage() {
  const history = useHistory();
  const [busy, setBusy] = useState<string | null>(null);

  const download = async (r: ScanReport) => {
    setBusy(r.id);
    try {
      await exportReportPdf(r);
      toast.success("PDF report downloaded");
    } catch {
      toast.error("Couldn't create the PDF.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Reports" title="Investigation reports" description="Open any investigation or download its printable PDF audit sheet." />
      {history.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center">
          <FileText className="mx-auto size-10 text-muted-foreground" />
          <p className="mt-3 text-muted-foreground">No reports yet.</p>
          <Button asChild className="mt-4 rounded-full"><Link to="/scanner">Scan a voice</Link></Button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {history.map((r) => {
            const v = VERDICT_UI[r.verdict];
            return (
              <article key={r.id} className={cn("glass flex flex-col rounded-2xl border p-5", v.border)}>
                <div className="flex items-center justify-between gap-2">
                  <span className={cn("rounded-md px-2 py-0.5 text-[11px] font-semibold", v.bg, v.text)}>{v.label}</span>
                  <span className="font-mono text-[11px] text-muted-foreground">#{r.id.slice(0, 6).toUpperCase()}</span>
                </div>
                <h2 className="mt-3 truncate font-semibold">{r.name}</h2>
                <p className="text-xs text-muted-foreground">{format(r.createdAt, "PPp")}</p>
                <div className="my-4"><Mini r={r} /></div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-muted/60 p-2">
                    <p className="text-[10px] text-muted-foreground">Confidence</p>
                    <p className="font-mono text-sm">{r.confidence}%</p>
                  </div>
                  <div className="rounded-lg bg-muted/60 p-2">
                    <p className="text-[10px] text-muted-foreground">Reliability</p>
                    <p className={cn("font-mono text-xs", RELIABILITY_UI[r.reliability].text)}>{r.reliability}</p>
                  </div>
                  <div className="rounded-lg bg-muted/60 p-2">
                    <p className="text-[10px] text-muted-foreground">SNR</p>
                    <p className="font-mono text-sm">{r.quality.snrDb}</p>
                  </div>
                </div>
                <div className="mt-5 flex gap-2">
                  <Button asChild size="sm" className="flex-1 rounded-full">
                    <Link to="/report/$id" params={{ id: r.id }}>Open report</Link>
                  </Button>
                  <Button size="sm" variant="outline" className="rounded-full" onClick={() => download(r)} disabled={busy === r.id} aria-label="Download PDF">
                    {busy === r.id ? <Loader2 className="animate-spin" /> : <Download />} PDF
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
