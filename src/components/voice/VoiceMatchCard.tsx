import { Link } from "@tanstack/react-router";
import { UserCheck, UserX, Users, UserSearch } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ScanReport } from "@/lib/analysis";
import { Panel } from "@/components/report/ReportParts";

const STATUS_UI = {
  match: { label: "Matched", text: "text-genuine", bg: "bg-genuine/10 border-genuine/40", bar: "bg-genuine", Icon: UserCheck },
  possible: { label: "Possible match", text: "text-warning", bg: "bg-warning/10 border-warning/40", bar: "bg-warning", Icon: UserSearch },
  "no-match": { label: "No match in the voice library", text: "text-muted-foreground", bg: "bg-muted/40 border-border", bar: "bg-muted-foreground", Icon: UserX },
} as const;

function combinedSummary(report: ScanReport) {
  const m = report.voiceMatch!;
  const name = m.voiceName ?? "";
  if (m.status === "no-match") {
    if (report.verdict === "synthetic") return "This voice does not match anyone in your library, and it sounds AI-generated.";
    if (report.verdict === "genuine") return "This sounds like a real person, but not anyone saved in your library.";
    return "This voice does not match anyone in your library. The genuine/AI check is uncertain for this audio.";
  }
  if (m.voiceLabel) {
    // Dataset samples are anonymous clips: similarity says what the voice resembles, not who it is.
    const kind = m.voiceLabel === "ai" ? "an AI-generated clip" : "a genuine human recording";
    const agree = report.verdict === "uncertain" ? "" : (report.verdict === "synthetic") === (m.voiceLabel === "ai") ? " This agrees with the Human vs AI result." : " This differs from the Human vs AI result, so treat the result with care.";
    return `The closest of the 1,000 dataset samples is ${name}, ${kind} (${m.similarity}% similar).${agree}`;
  }
  const who = m.status === "match" ? `sounds like ${name}` : `may be ${name}`;
  if (report.verdict === "synthetic") return `This voice ${who}, but it shows signs of being AI-generated — it could be a clone of ${name}'s voice.`;
  if (report.verdict === "genuine") return `This voice ${who} and sounds like a real, genuine recording.`;
  return `This voice ${who}. The genuine/AI check is uncertain for this audio, so re-record in a quieter place to be sure.`;
}

export function VoiceMatchCard({ report }: { report: ScanReport }) {
  if (!report.voiceMatch) {
    return (
      <Panel title="Voice library match" icon={<Users className="size-4" />}>
        <p className="text-sm text-muted-foreground">
          This scan was not compared with any saved voice.{" "}
          <Link to="/voices" className="text-cyan underline-offset-2 hover:underline">Add named voices</Link> to your voice library and future scans will tell you who is speaking.
        </p>
      </Panel>
    );
  }
  const m = report.voiceMatch;
  const ui = STATUS_UI[m.status];
  return (
    <Panel title="Voice library match" icon={<Users className="size-4" />}>
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className={cn("rounded-xl border p-5", ui.bg)}>
          <div className="flex items-center gap-3">
            <ui.Icon className={cn("size-8 shrink-0", ui.text)} />
            <div className="min-w-0">
              <p className={cn("text-sm font-medium", ui.text)}>{m.voiceLabel && m.status !== "no-match" ? "Closest dataset sample" : ui.label}</p>
              <p className="truncate text-2xl font-medium">{m.status === "no-match" ? "Unknown speaker" : m.voiceName}</p>
            </div>
            <p className="ml-auto shrink-0 font-mono text-3xl font-semibold tabular-nums">{m.similarity}%</p>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">{combinedSummary(report)}</p>
        </div>
        <div>
          <p className="mb-3 text-sm text-muted-foreground">Closest voices in the library</p>
          <ul className="space-y-2.5">
            {m.ranking.map((r, i) => (
              <li key={r.voiceId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
                <span className="truncate text-sm">{r.name}</span>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">{r.similarity}%</span>
                <div className="col-span-2 h-1.5 rounded-full bg-muted">
                  <div className={cn("h-full rounded-full", i === 0 ? ui.bar : "bg-muted-foreground/50")} style={{ width: `${r.similarity}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Panel>
  );
}
