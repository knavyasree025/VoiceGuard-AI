import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, AudioWaveform, Gauge, Microscope, ScanLine } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { NebulaBackground } from "@/components/brand/NebulaBackground";
import { HeroWaveform } from "@/components/audio/HeroWaveform";
import { Button } from "@/components/ui/button";
import { PIPELINE_STEPS } from "@/components/audio/AnalysisSequence";
import { DATASET_MODEL } from "@/lib/dataset-model";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VoiceGuard AI — Don't Trust Every Voice. Verify It." },
      { name: "description", content: "Reliability-aware deepfake voice detection: upload or record audio and get a calibrated verdict, audio quality check and explainable evidence." },
      { property: "og:title", content: "VoiceGuard AI — Don't Trust Every Voice. Verify It." },
      { property: "og:description", content: "Detect cloned and synthetic voices with calibrated reliability, audio quality assessment and explainable investigation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  {
    icon: Gauge,
    title: "Reliability-Aware AI",
    body: "Every verdict ships with a calibrated reliability rating. When noise or out-of-distribution audio makes the model unsure, VoiceGuard says so instead of guessing.",
    accent: "text-cyan",
  },
  {
    icon: AudioWaveform,
    title: "Audio Quality Assessment",
    body: "Signal-to-noise ratio, clipping and dynamic range are measured before inference, so you know when a recording is too degraded to trust.",
    accent: "text-genuine",
  },
  {
    icon: Microscope,
    title: "Explainable Audio Investigation",
    body: "Inspect the waveform, 13 MFCC coefficients, log-Mel spectrogram and a timeline that pinpoints exactly which seconds sound synthetic.",
    accent: "text-violet",
  },
];

function Landing() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <NebulaBackground intensity="hero" />
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
          <Link to="/dashboard" className="hover:text-foreground">Dashboard</Link>
          <Link to="/scanner" className="hover:text-foreground">Voice Scanner</Link>
          <Link to="/history" className="hover:text-foreground">History</Link>
          <Link to="/reports" className="hover:text-foreground">Reports</Link>
        </nav>
        <Button asChild size="sm" className="rounded-lg">
          <Link to="/scanner">Scan a voice</Link>
        </Button>
      </header>

      <main className="relative z-10">
        <section className="mx-auto max-w-7xl px-4 pt-12 pb-20 sm:px-6 sm:pt-24">
          <div className="grid items-end gap-10 lg:grid-cols-[1.2fr_1fr]">
            <h1 className="max-w-3xl text-4xl leading-[1.04] tracking-[-0.03em] sm:text-6xl lg:text-7xl">
              Don't trust every voice. <span className="text-muted-foreground">Verify it.</span>
            </h1>
            <div>
              <p className="max-w-md text-base text-muted-foreground sm:text-lg">
                Check whether a recording is a real person or a cloned voice, and see how far the answer can be trusted. Upload a clip, record live or try a demo.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="h-11 rounded-lg px-5">
                  <Link to="/scanner">
                    <ScanLine /> Scan a voice
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-11 rounded-lg px-5">
                  <Link to="/dashboard">Open dashboard</Link>
                </Button>
              </div>
            </div>
          </div>

          <div className="relative mt-16 overflow-hidden rounded-2xl border border-border bg-card p-5 text-left sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                <span className="size-2 rounded-full bg-genuine" /> board_call_excerpt.wav · 16 kHz · 0:04
              </div>
              <div className="flex gap-2 font-mono text-[11px]">
                <span className="rounded-md bg-genuine/15 px-2 py-1 text-genuine">00:00–00:02.2 natural</span>
                <span className="rounded-md bg-violet/20 px-2 py-1 text-violet">00:02.2–00:04 synthetic</span>
              </div>
            </div>
            <HeroWaveform className="mt-6 h-36 sm:h-44" bars={80} />
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Verdict", "Spliced deepfake", "text-violet"],
                ["Confidence", "83%", "text-foreground"],
                ["Reliability", "Moderate", "text-foreground"],
                ["SNR", "31.2 dB", "text-foreground"],
              ].map(([k, v, c]) => (
                <div key={k} className="rounded-lg bg-secondary p-3">
                  <p className="text-[11px] text-muted-foreground">{k}</p>
                  <p className={`mt-0.5 font-mono text-sm font-semibold sm:text-base ${c}`}>{v}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
          <div className="mb-10">
            <p className="text-sm text-muted-foreground">Why VoiceGuard</p>
            <h2 className="mt-2 text-3xl sm:text-4xl">What most detectors leave out</h2>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {FEATURES.map((f) => (
              <article key={f.title} className="glass group rounded-2xl p-6">
                <span className="grid size-11 place-items-center rounded-xl bg-muted">
                  <f.icon className="size-[18px] text-muted-foreground" strokeWidth={1.5} />
                </span>
                <h3 className="mt-5 text-xl font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
          <div className="glass rounded-2xl p-6 sm:p-10">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
              <div>
                <p className="text-sm text-muted-foreground">Pipeline</p>
                <h2 className="mt-2 text-3xl font-medium">Five stages from raw audio to a verdict you can defend</h2>
                <div className="mt-8 grid grid-cols-2 gap-4">
                  {[
                    [`${(DATASET_MODEL.accuracy * 100).toFixed(1)}%`, `Correct on ${DATASET_MODEL.tested} unseen test clips`],
                    [(DATASET_MODEL.human + DATASET_MODEL.ai).toLocaleString(), "Dataset voices: half human, half AI"],
                    ["4", "Formats: WAV, MP3, M4A, FLAC"],
                    ["13", "MFCC coefficients"],
                  ].map(([v, l]) => (
                    <div key={l}>
                      <p className="font-mono text-3xl font-medium tabular-nums">{v}</p>
                      <p className="text-xs text-muted-foreground">{l}</p>
                    </div>
                  ))}
                </div>
              </div>
              <ol className="space-y-3">
                {PIPELINE_STEPS.map((s, i) => (
                  <li key={s.title} className="flex items-start gap-4 rounded-xl border border-border bg-background/40 p-4">
                    <span className="font-mono text-sm text-cyan">0{i + 1}</span>
                    <div>
                      <p className="font-medium">{s.title}</p>
                      <p className="text-xs text-muted-foreground">{s.items.join(" · ")}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
          <h2 className="text-3xl font-medium sm:text-4xl">Got a voice you're not sure about?</h2>
          <p className="mt-3 text-muted-foreground">Four demo clips are preloaded so you can see every outcome right away.</p>
          <Button asChild size="lg" className="mt-7 h-11 rounded-lg px-5">
            <Link to="/scanner">
              Start a scan <ArrowRight />
            </Link>
          </Button>
        </section>
      </main>

      <footer className="relative z-10 border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <Logo />
          <p>Trust Every Voice. Verify Before You Believe.</p>
        </div>
      </footer>
    </div>
  );
}
