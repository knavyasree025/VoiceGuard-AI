import { createFileRoute, Link } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import { AlertTriangle, ArrowRight, BadgeCheck, Bot, Cpu, ScanLine, Waves } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { PageHeader } from "@/components/console/ConsoleShell";
import { Button } from "@/components/ui/button";
import { useHistory } from "@/lib/store";
import { DATASET_MODEL } from "@/lib/dataset-model";
import { RELIABILITY_UI, VERDICT_UI } from "@/lib/verdict-ui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_console/dashboard")({
  head: () => ({
    meta: [
      { title: "Security Dashboard — VoiceGuard AI" },
      { name: "description", content: "Scan totals, genuine vs cloned detections, flagged low-reliability results and model health at a glance." },
      { property: "og:title", content: "Security Dashboard — VoiceGuard AI" },
      { property: "og:description", content: "Voice deepfake detection activity and model status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const history = useHistory();
  const genuine = history.filter((r) => r.verdict === "genuine").length;
  const synthetic = history.filter((r) => r.verdict === "synthetic").length;
  const flagged = history.filter((r) => r.verdict === "uncertain" || r.reliability === "LOW").length;

  const stats = [
    { label: "Total scans conducted", value: history.length, icon: Waves, tone: "text-cyan", ring: "border-cyan/30" },
    { label: "Genuine voices verified", value: genuine, icon: BadgeCheck, tone: "text-genuine", ring: "border-genuine/30" },
    { label: "Cloned / synthetic detected", value: synthetic, icon: Bot, tone: "text-violet", ring: "border-violet/40" },
    { label: "Low-reliability / flagged", value: flagged, icon: AlertTriangle, tone: "text-warning", ring: "border-warning/30" },
  ];

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    const next = d.getTime() + 86400000;
    const inDay = history.filter((r) => r.createdAt >= d.getTime() && r.createdAt < next);
    return {
      day: d.toLocaleDateString(undefined, { weekday: "short" }),
      Genuine: inDay.filter((r) => r.verdict === "genuine").length,
      Cloned: inDay.filter((r) => r.verdict === "synthetic").length,
      Uncertain: inDay.filter((r) => r.verdict === "uncertain").length,
    };
  });

  return (
    <>
      <PageHeader
        eyebrow="Security dashboard"
        title="Voice threat overview"
        description="Everything VoiceGuard has investigated on this device."
        actions={
          <Button asChild className="rounded-full">
            <Link to="/scanner">
              <ScanLine /> New scan
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={cn("glass rounded-2xl p-5", s.ring)}>
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{s.label}</p>
              <s.icon className={cn("size-5", s.tone)} />
            </div>
            <p className="mt-3 font-mono text-4xl font-semibold tabular-nums">{s.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {history.length ? `${Math.round((s.value / history.length) * 100)}% of scans` : "No scans yet"}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="glass flex flex-col rounded-2xl p-5 sm:p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">Detections — last 7 days</h2>
            <div className="flex gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-genuine" />Genuine</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-violet" />Cloned</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-warning" />Uncertain</span>
            </div>
          </div>
          <div className="min-h-56 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={days}>
                <XAxis dataKey="day" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: "var(--muted)" }}
                  contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--foreground)" }}
                />
                <Bar dataKey="Genuine" stackId="a" fill="var(--genuine)" />
                <Bar dataKey="Cloned" stackId="a" fill="var(--violet)" />
                <Bar dataKey="Uncertain" stackId="a" fill="var(--warning)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="glass rounded-2xl p-5 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
            <Cpu className="size-4 text-cyan" /> System health
          </h2>
          <div className="flex items-center gap-2 rounded-lg bg-genuine/10 px-3 py-2 text-sm text-genuine">
            <span className="size-2 rounded-full bg-genuine" /> All systems operational
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            {[
              ["Model", "Dataset-trained detector"],
              ["Voice dataset", `${DATASET_MODEL.human} human · ${DATASET_MODEL.ai} AI`],
              ["Trained / tested on", `${DATASET_MODEL.trained} / ${DATASET_MODEL.tested} clips`],
              ["Human clips correct", `${(DATASET_MODEL.humanAcc * 100).toFixed(1)}%`],
              ["AI clips correct", `${(DATASET_MODEL.aiAcc * 100).toFixed(1)}%`],
              ["Feature front-end", "Librosa MFCC + log-Mel"],
              ["Calibration", "Temperature scaling + OOD monitor"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-border/60 pb-2 last:border-0">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-right font-mono text-xs">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4">
            <div className="flex justify-between text-xs text-muted-foreground"><span>Test accuracy (unseen clips)</span><span>{(DATASET_MODEL.accuracy * 100).toFixed(1)}%</span></div>
            <div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-gradient-brand" style={{ width: `${DATASET_MODEL.accuracy * 100}%` }} /></div>
          </div>
        </section>
      </div>

      <section className="glass mt-6 rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Recent scan activity</h2>
          <Link to="/history" className="flex items-center gap-1 text-sm text-cyan hover:underline">
            View all <ArrowRight className="size-3.5" />
          </Link>
        </div>
        {history.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No scans yet. Scan a voice clip to see it here.</p>
        ) : (
          <ul className="divide-y divide-border">
            {history.slice(0, 6).map((r) => {
              const v = VERDICT_UI[r.verdict];
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className={cn("size-2.5 shrink-0 rounded-full", v.dot)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{r.name}</p>
                    <p className="text-xs text-muted-foreground">{formatDistanceToNow(r.createdAt, { addSuffix: true })} · {r.meta.duration}s</p>
                  </div>
                  <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", v.bg, v.text)}>{v.short} · {r.confidence}%</span>
                  <span className={cn("hidden rounded-md px-2 py-0.5 font-mono text-[11px] sm:inline", RELIABILITY_UI[r.reliability].bg, RELIABILITY_UI[r.reliability].text)}>
                    {r.reliability}
                  </span>
                  <Button asChild size="sm" variant="ghost" className="text-cyan">
                    <Link to="/report/$id" params={{ id: r.id }}>View report</Link>
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
