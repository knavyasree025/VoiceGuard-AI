import { TrainModel } from "@/components/voice/TrainModel";
import { DatasetLibrary } from "@/components/voice/DatasetLibrary";
import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { FileAudio, Loader2, Mic, Plus, Trash2, Upload, Users } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/console/ConsoleShell";
import { MicRecorder } from "@/components/audio/MicRecorder";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isAcceptedFile, MAX_BYTES, prepareBlob, type PreparedAudio } from "@/lib/audio/ingest";
import { addVoice, removeVoice, useVoiceLibrary } from "@/lib/store";
import { extractVoiceprint } from "@/lib/voiceprint";
import { formatTime } from "@/lib/verdict-ui";

export const Route = createFileRoute("/_console/voices")({
  head: () => ({
    meta: [
      { title: "Voice Library — VoiceGuard AI" },
      { name: "description", content: "A library of 1,000 labelled voice samples (500 human, 500 AI) plus your own named voices, with the detector's measured accuracy." },
      { property: "og:title", content: "Voice Library — VoiceGuard AI" },
      { property: "og:description", content: "1,000 human and AI voice samples, measured detector accuracy and named reference voices." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VoicesPage,
});

function VoicesPage() {
  const voices = useVoiceLibrary();
  const [name, setName] = useState("");
  const [audio, setAudio] = useState<PreparedAudio | null>(null);
  const [loading, setLoading] = useState(false);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const full: boolean = false;

  const load = async (blob: Blob, label: string, source: "upload" | "mic") => {
    setLoading(true);
    try {
      const prepared = await prepareBlob(blob, label, source);
      if (prepared.duration < 2) throw new Error("short");
      setAudio(prepared);
      if (!name && source === "upload") setName(label.replace(/\.[^.]+$/, ""));
    } catch (e) {
      toast.error(e instanceof Error && e.message === "short" ? "Use at least 2 seconds of speech (5+ seconds works best)." : "We couldn't read that audio. Try a WAV, MP3, M4A or FLAC file.");
    } finally {
      setLoading(false);
    }
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (!isAcceptedFile(file)) return void toast.error("Unsupported format. Use WAV, MP3, M4A or FLAC.");
    if (file.size > MAX_BYTES) return void toast.error("File is larger than 50 MB.");
    void load(file, file.name, "upload");
  };

  const save = () => {
    const clean = name.trim();
    if (!clean) return void toast.error("Give this voice a name.");
    if (!audio) return void toast.error("Upload or record a voice sample first.");
    if (voices.some((v) => v.name.toLowerCase() === clean.toLowerCase())) return void toast.error(`A voice named “${clean}” already exists.`);
    try {
      addVoice({
        id: crypto.randomUUID(),
        name: clean,
        createdAt: Date.now(),
        duration: +audio.duration.toFixed(2),
        source: audio.source === "mic" ? "mic" : "upload",
        print: extractVoiceprint(audio.samples, audio.sampleRate),
      });
      toast.success(`${clean} added to your voice library`);
      setName("");
      setAudio(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save this voice.");
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Voice library"
        title="Voice library"
        description="1,000 labelled dataset samples — 500 genuine human voices and 500 AI-generated voices — plus the people you save by name. Every scan is checked against all of them."
      />
      <DatasetLibrary />

      <div className="grid gap-6 xl:grid-cols-[1fr_1.3fr]">
        <section className="glass rounded-2xl p-5 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
            <Plus className="size-4 text-cyan" /> Add a voice
          </h2>
          {full ? (
            <p className="rounded-lg bg-warning/10 px-3 py-3 text-sm text-warning">Library is full.</p>
          ) : (
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="voice-name">Name</Label>
                <Input id="voice-name" value={name} maxLength={40} placeholder="e.g. Priya Sharma" onChange={(e) => setName(e.target.value)} />
              </div>
              <Tabs defaultValue="upload">
                <TabsList className="mb-4 bg-muted">
                  <TabsTrigger value="upload"><Upload className="size-4" /> Upload</TabsTrigger>
                  <TabsTrigger value="record"><Mic className="size-4" /> Record</TabsTrigger>
                </TabsList>
                <TabsContent value="upload">
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      onFile(e.dataTransfer.files[0]);
                    }}
                    className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-border px-4 py-8 text-center transition-colors hover:border-cyan/50 hover:bg-cyan/5"
                  >
                    <Upload className="size-5 text-cyan" />
                    <span className="text-sm font-medium">Drop a voice sample or click to browse</span>
                    <span className="text-xs text-muted-foreground">WAV, MP3, M4A, FLAC · 5–30 s of clear speech is best</span>
                  </button>
                  <input
                    ref={fileInput}
                    type="file"
                    accept=".wav,.mp3,.m4a,.flac,audio/*"
                    className="hidden"
                    onChange={(e) => {
                      onFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </TabsContent>
                <TabsContent value="record">
                  <div className="rounded-xl border border-border bg-background/40 px-4 py-6">
                    <MicRecorder disabled={loading} onRecorded={(blob) => void load(blob, "Recorded sample", "mic")} />
                  </div>
                </TabsContent>
              </Tabs>

              {loading && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin text-cyan" /> Reading audio…
                </p>
              )}
              {audio && !loading && (
                <div className="flex items-center gap-3 rounded-lg bg-muted/60 px-3 py-2">
                  <FileAudio className="size-4 shrink-0 text-cyan" />
                  <span className="min-w-0 flex-1 truncate text-sm">{audio.name}</span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">{formatTime(audio.duration)}</span>
                </div>
              )}
              <Button onClick={save} disabled={!audio || loading} size="lg" className="h-11 w-full rounded-xl">
                <Users /> Save voice to library
              </Button>
            </div>
          )}
        </section>

        <section className="glass rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Users className="size-4 text-cyan" />
            <h2 className="text-base font-semibold">Your saved voices</h2>
            <span className="ml-auto font-mono text-xs text-muted-foreground">{voices.length}</span>
          </div>
          {voices.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border py-12 text-center">
              <Users className="size-8 text-muted-foreground/60" />
              <p className="text-sm text-muted-foreground">No voices saved yet</p>
              <p className="max-w-xs text-xs text-muted-foreground/80">Add a name and a short sample of each person you want to recognise.</p>
            </div>
          ) : (
            <ul className="max-h-[32rem] overflow-y-auto divide-y divide-border">
              {voices.map((v, i) => (
                <li key={v.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-muted font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{v.name}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {v.source === "mic" ? "Recorded" : "Uploaded"} · {formatTime(v.duration)} · {v.print.pitchHz ? `${v.print.pitchHz} Hz pitch` : "pitch n/a"}
                    </p>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Remove ${v.name}`}
                    onClick={() => {
                      removeVoice(v.id);
                      toast.success(`${v.name} removed`);
                    }}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs text-muted-foreground">Only a voice profile is kept in this browser — the audio itself is never stored.</p>
        </section>
      </div>
      <div className="mt-6">
        <TrainModel />
      </div>
    </>
  );
}
