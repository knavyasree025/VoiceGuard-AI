import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useHydrated } from "@tanstack/react-router";
import { useState } from "react";
import { Activity, AudioWaveform, Dna, Download, FileSearch, ListChecks, Loader2, ScanLine } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { WaveformPlayer } from "@/components/audio/WaveformPlayer";
import { AuditTrail, Heatmap, MfccBars, Panel, QualityCard, SuspiciousTimeline, VerdictCard } from "@/components/report/ReportParts";
import { VoiceMatchCard } from "@/components/voice/VoiceMatchCard";
import { getReportAudio, useReport } from "@/lib/store";
import { exportReportPdf } from "@/lib/pdf";

export const Route = createFileRoute("/_console/report/$id")({
  head: () => ({
    meta: [
      { title: "Voice Analysis Report — VoiceGuard AI" },
      { name: "description", content: "Verdict, calibrated reliability, audio quality, voice DNA features and suspicious segment timeline for a scanned clip." },
      { property: "og:title", content: "Voice Analysis Report — VoiceGuard AI" },
      { property: "og:description", content: "Explainable deepfake voice investigation report." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ReportPage,
});

function ReportPage() {
  const { id } = Route.useParams();
  const report = useReport(id);
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const [exporting, setExporting] = useState(false);

  if (!report) {
    return (
      <div className="glass mx-auto mt-10 max-w-lg rounded-2xl p-10 text-center">
        {!hydrated ? (
          <Loader2 className="mx-auto size-6 animate-spin text-cyan" />
        ) : (
          <>
            <FileSearch className="mx-auto size-10 text-muted-foreground" />
            <h1 className="mt-4 text-2xl font-semibold">Report not found</h1>
            <p className="mt-2 text-sm text-muted-foreground">It may have been deleted from history, or it was created on another device.</p>
            <Button asChild className="mt-6 rounded-full">
              <Link to="/history">Back to history</Link>
            </Button>
          </>
        )}
      </div>
    );
  }

  const exportPdf = async () => {
    setExporting(true);
    try {
      await exportReportPdf(report);
      toast.success("PDF report downloaded");
    } catch (e) {
      console.error(e);
      toast.error("Couldn't create the PDF. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-xs text-cyan">Voice analysis report · #{report.id.slice(0, 8).toUpperCase()}</p>
          <h1 className="mt-1 truncate text-2xl font-medium sm:text-3xl">{report.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {new Date(report.createdAt).toLocaleString()} · {report.source === "mic" ? "Live recording" : report.source === "preset" ? "Demo preset" : "Uploaded file"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportPdf} disabled={exporting} className="rounded-full">
            {exporting ? <Loader2 className="animate-spin" /> : <Download />} Export PDF Report
          </Button>
          <Button onClick={() => navigate({ to: "/scanner" })} className="rounded-full">
            <ScanLine /> Scan Another Audio
          </Button>
        </div>
      </div>

      <div className="space-y-6">
        <VerdictCard report={report} />
        <VoiceMatchCard report={report} />

        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <Panel title="Interactive waveform" icon={<AudioWaveform className="size-4" />}>
            <WaveformPlayer url={getReportAudio(report.id)} peaks={report.features.waveform} duration={report.meta.duration} segments={report.timeline} height={120} />
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              {[
                ["Median pitch", report.features.meanPitchHz ? `${report.features.meanPitchHz} Hz` : "n/a"],
                ["Pitch jitter", report.features.pitchJitterPct !== null ? `${report.features.pitchJitterPct}%` : "n/a"],
                ["Spectral centroid", `${report.features.spectralCentroidHz} Hz`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-muted/60 p-3">
                  <p className="text-[11px] text-muted-foreground">{k}</p>
                  <p className="font-mono text-sm">{v}</p>
                </div>
              ))}
            </div>
          </Panel>
          <QualityCard report={report} />
        </div>

        <Panel title="Voice DNA features" icon={<Dna className="size-4" />}>
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <p className="mb-3 text-sm text-muted-foreground">13-coefficient MFCC profile (median per coefficient)</p>
              <MfccBars values={report.features.mfccMean} />
            </div>
            <div>
              <p className="mb-3 text-sm text-muted-foreground">MFCC heatmap over time (c0–c12)</p>
              <Heatmap rows={report.features.mfccFrames} height={190} label="MFCC heatmap" />
            </div>
          </div>
          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Log-Mel spectrogram (40 bands)</span>
              <span className="font-mono text-xs text-muted-foreground">0 – 8 kHz</span>
            </div>
            <Heatmap rows={report.features.logMel} height={200} label="Log-Mel spectrogram" />
          </div>
        </Panel>

        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <Panel title="Suspicious audio timeline" icon={<Activity className="size-4" />}>
            <SuspiciousTimeline segments={report.timeline} duration={report.meta.duration} />
          </Panel>
          <Panel title="Processing audit trail" icon={<ListChecks className="size-4" />}>
            <AuditTrail report={report} />
          </Panel>
        </div>
      </div>
    </>
  );
}
