import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useRef, useState } from "react";
import { AudioLines, FileAudio, Loader2, Mic, ShieldCheck, Sparkles, Upload, Users, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/console/ConsoleShell";
import { WaveformPlayer } from "@/components/audio/WaveformPlayer";
import { MicRecorder } from "@/components/audio/MicRecorder";
import { AnalysisSequence } from "@/components/audio/AnalysisSequence";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PRESETS, type PresetId } from "@/lib/audio/presets";
import { isAcceptedFile, MAX_BYTES, prepareBlob, preparePreset, type PreparedAudio } from "@/lib/audio/ingest";
import { runAnalysis, type ScanReport } from "@/lib/analysis";
import { getSettings, getVoiceLibrary, keepSessionReport, saveReport, setReportAudio, useSettings, useVoiceLibrary } from "@/lib/store";
import { extractVoiceprint, matchAgainstLibrary } from "@/lib/voiceprint";
import { loadDatasetVoices, toLibraryVoice } from "@/lib/dataset";
import { formatBytes, formatTime } from "@/lib/verdict-ui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_console/scanner")({
  head: () => ({
    meta: [
      { title: "Smart Voice Scanner — VoiceGuard AI" },
      { name: "description", content: "Upload WAV, MP3, M4A or FLAC audio, record from your microphone, or try a demo clip and run a reliability-aware deepfake analysis." },
      { property: "og:title", content: "Smart Voice Scanner — VoiceGuard AI" },
      { property: "og:description", content: "Check whether a voice is genuine or AI-cloned, with a calibrated reliability score." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Scanner,
});

const PRESET_STYLE: Record<PresetId, { ring: string; chip: string }> = {
  human: { ring: "hover:border-genuine/60", chip: "bg-genuine/15 text-genuine" },
  cloned: { ring: "hover:border-violet/60", chip: "bg-violet/20 text-violet" },
  cafeteria: { ring: "hover:border-warning/60", chip: "bg-warning/15 text-warning" },
  hybrid: { ring: "hover:border-cyan/60", chip: "bg-cyan/15 text-cyan" },
};

function Scanner() {
  const navigate = useNavigate();
  const settings = useSettings();
  const voices = useVoiceLibrary();
  const [audio, setAudio] = useState<PreparedAudio | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [phase, setPhase] = useState<"select" | "analyzing">("select");
  const [report, setReport] = useState<ScanReport | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);

  const load = async (fn: () => Promise<PreparedAudio> | PreparedAudio) => {
    setLoading(true);
    try {
      const prepared = await fn();
      if (prepared.duration < 0.5) throw new Error("short");
      setAudio(prepared);
    } catch (e) {
      toast.error(e instanceof Error && e.message === "short" ? "That clip is too short — use at least half a second of audio." : "We couldn't read that audio. Try a WAV, MP3, M4A or FLAC file.");
    } finally {
      setLoading(false);
    }
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!isAcceptedFile(file)) {
      toast.error("Unsupported format. Use WAV, MP3, M4A or FLAC.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("File is larger than 50 MB.");
      return;
    }
    void load(() => prepareBlob(file, file.name, "upload"));
  };

  const start = () => {
    if (!audio) return;
    setReport(null);
    setPhase("analyzing");
    // Let the sequence render before the heavy computation runs.
    setTimeout(async () => {
      try {
        // The built-in dataset samples; the scan still runs if they can't be loaded.
        const dataset = await loadDatasetVoices().then((d) => d.map(toLibraryVoice), () => []);
        const r = runAnalysis(
          { name: audio.name, source: audio.source, samples: audio.samples, sampleRate: audio.sampleRate, channels: audio.channels, container: audio.container, sizeBytes: audio.sizeBytes, presetId: audio.presetId },
          { strict: getSettings().strictReliability },
        );
        const print = extractVoiceprint(audio.samples, audio.sampleRate);
        // A person the user saved by name wins over an anonymous dataset sample.
        const personal = matchAgainstLibrary(print, getVoiceLibrary());
        r.voiceMatch = personal?.status === "match" ? personal : matchAgainstLibrary(print, [...getVoiceLibrary(), ...dataset]);
        setReport(r);
      } catch (e) {
        console.error(e);
        toast.error("Analysis failed on this audio. Try another clip.");
        setPhase("select");
      }
    }, 400);
  };

  const finish = useCallback(() => {
    if (!report || !audio) return;
    setReportAudio(report.id, audio.url);
    if (getSettings().autoSave) saveReport(report);
    else keepSessionReport(report);
    void navigate({ to: "/report/$id", params: { id: report.id } });
  }, [report, audio, navigate]);

  if (phase === "analyzing") {
    return (
      <div className="mx-auto max-w-3xl">
        <AnalysisSequence audit={report?.audit ?? null} onDone={finish} />
      </div>
    );
  }

  return (
    <>
      <PageHeader eyebrow="Smart voice scanner" title="Verify a voice sample" description="Upload a recording, capture one live, or load a demo clip — then run the reliability analysis." />

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <section className="glass rounded-2xl p-5 sm:p-6">
            <Tabs defaultValue="upload">
              <TabsList className="mb-5 bg-muted">
                <TabsTrigger value="upload"><Upload className="size-4" /> Upload file</TabsTrigger>
                <TabsTrigger value="record"><Mic className="size-4" /> Record live</TabsTrigger>
              </TabsList>
              <TabsContent value="upload">
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    handleFile(e.dataTransfer.files[0]);
                  }}
                  className={cn(
                    "flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-colors",
                    dragOver ? "border-cyan bg-cyan/10 glow-cyan" : "border-border hover:border-cyan/50 hover:bg-cyan/5",
                  )}
                >
                  <span className="grid size-14 place-items-center rounded-2xl bg-gradient-brand">
                    <Upload className="size-6 text-primary-foreground" />
                  </span>
                  <span className="text-lg font-semibold">Drop an audio file here</span>
                  <span className="text-sm text-muted-foreground">or click to browse · WAV, MP3, M4A, FLAC · up to 50 MB</span>
                </button>
                <input
                  ref={fileInput}
                  type="file"
                  accept=".wav,.mp3,.m4a,.flac,audio/*"
                  className="hidden"
                  onChange={(e) => {
                    handleFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </TabsContent>
              <TabsContent value="record">
                <div className="rounded-2xl border border-border bg-background/40 px-4 py-8">
                  <MicRecorder disabled={loading} onRecorded={(blob) => void load(() => prepareBlob(blob, `Live recording ${new Date().toLocaleTimeString()}`, "mic"))} />
                </div>
              </TabsContent>
            </Tabs>
          </section>

          {settings.showDemoPresets && (
            <section className="glass rounded-2xl p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <Sparkles className="size-4 text-cyan" />
                <h2 className="text-base font-semibold">Demo preset clips</h2>
                <span className="ml-auto text-xs text-muted-foreground">One click for instant walkthroughs</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {PRESETS.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => void load(() => preparePreset(p.id))}
                    className={cn(
                      "group rounded-xl border bg-background/40 p-4 text-left transition-colors",
                      PRESET_STYLE[p.id].ring,
                      audio?.presetId === p.id ? "border-cyan glow-cyan" : "border-border",
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs whitespace-nowrap text-muted-foreground">PRESET {i + 1}</span>
                      <span className={cn("ml-auto rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap", PRESET_STYLE[p.id].chip)}>{p.tag}</span>
                    </div>
                    <p className="mt-2 font-semibold">{p.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{p.description}</p>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="glass sticky top-6 rounded-2xl p-5 sm:p-6">
            <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
              <AudioLines className="size-4 text-cyan" /> Selected audio
            </h2>
            {loading ? (
              <div className="flex flex-col items-center gap-3 py-12 text-muted-foreground">
                <Loader2 className="size-6 animate-spin text-cyan" />
                Decoding audio…
              </div>
            ) : audio ? (
              <>
                <div className="mb-4 flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted">
                    <FileAudio className="size-5 text-cyan" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{audio.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {audio.container.format} · {formatTime(audio.duration)} · {(audio.container.sampleRate ?? audio.sampleRate).toLocaleString()} Hz · {formatBytes(audio.sizeBytes)}
                    </p>
                  </div>
                  <Button size="icon" variant="ghost" aria-label="Remove audio" onClick={() => setAudio(null)}>
                    <X />
                  </Button>
                </div>
                <WaveformPlayer url={audio.url} peaks={audio.peaks} duration={audio.duration} />
                {audio.duration < 3 && (
                  <p className="mt-3 rounded-lg bg-warning/10 px-3 py-2 text-xs text-warning">Short clip — reliability will be reduced. 3+ seconds recommended.</p>
                )}
                <p className="mt-4 flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                  <Users className="size-3.5 shrink-0 text-cyan" />
                  {voices.length ? (
                    <span>Will also be compared with {voices.length} saved {voices.length === 1 ? "voice" : "voices"} in your voice library.</span>
                  ) : (
                    <span>
                      No saved voices yet — <Link to="/voices" className="text-cyan underline-offset-2 hover:underline">add voices</Link> to check who is speaking.
                    </span>
                  )}
                </p>
                <Button onClick={start} size="lg" className="mt-5 h-12 w-full rounded-xl text-base glow-cyan">
                  <ShieldCheck /> Start Reliability Analysis
                </Button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border py-12 text-center">
                <AudioLines className="size-8 text-muted-foreground/60" />
                <p className="text-sm text-muted-foreground">No audio selected yet</p>
                <p className="max-w-[16rem] text-xs text-muted-foreground/80">Upload a file, record your voice, or pick a demo preset.</p>
              </div>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
