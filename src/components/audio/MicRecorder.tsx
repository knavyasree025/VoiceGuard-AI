import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/verdict-ui";
import { toast } from "sonner";

const MAX_SECONDS = 60;

export function MicRecorder({ onRecorded, disabled }: { onRecorded: (blob: Blob) => void; disabled?: boolean }) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array(32).fill(0));
  const cleanup = useRef<() => void>(() => {});
  const recorderRef = useRef<MediaRecorder | null>(null);

  useEffect(() => () => cleanup.current(), []);

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("This browser can't record audio.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } });
    } catch {
      toast.error("Microphone access was blocked. Allow it in your browser to record.");
      return;
    }
    const ctx = new AudioContext();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    src.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream);
    recorderRef.current = rec;
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
      if (blob.size > 0) onRecorded(blob);
    };
    rec.start();
    const startedAt = performance.now();
    let raf = 0;
    const loop = () => {
      analyser.getByteFrequencyData(data);
      const bands = 32;
      const step = Math.floor(data.length / bands);
      setLevels(Array.from({ length: bands }, (_, b) => (data[b * step] ?? 0) / 255));
      const secs = (performance.now() - startedAt) / 1000;
      setElapsed(secs);
      if (secs >= MAX_SECONDS) stop();
      else raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    cleanup.current = () => {
      cancelAnimationFrame(raf);
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
    };
    setElapsed(0);
    setRecording(true);
  };

  const stop = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    cleanup.current();
    cleanup.current = () => {};
    setRecording(false);
    setLevels(Array(32).fill(0));
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex h-16 w-full items-center justify-center gap-1" aria-hidden>
        {levels.map((l, i) => (
          <span
            key={i}
            className={cn("w-1.5 rounded-full transition-[height] duration-75", recording ? "bg-cyan" : "bg-muted-foreground/30")}
            style={{ height: `${Math.max(6, l * 100)}%` }}
          />
        ))}
      </div>
      <div className="font-mono text-2xl tabular-nums" aria-live="polite">
        {formatTime(elapsed)} <span className="text-sm text-muted-foreground">/ {formatTime(MAX_SECONDS)}</span>
      </div>
      {recording ? (
        <Button onClick={stop} variant="destructive" size="lg" className="rounded-full px-6">
          <Square className="fill-current" /> Stop recording
        </Button>
      ) : (
        <Button onClick={start} size="lg" disabled={disabled} className="animate-pulse-ring rounded-full px-6">
          <Mic /> Start recording
        </Button>
      )}
      <p className="text-center text-xs text-muted-foreground">Record at least 3 seconds of speech for a reliable result.</p>
    </div>
  );
}
