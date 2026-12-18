import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/verdict-ui";
import type { Segment } from "@/lib/analysis";

interface Props {
  url?: string | undefined;
  peaks: number[];
  duration?: number;
  segments?: Segment[];
  className?: string;
  height?: number;
  hint?: boolean;
}

export function WaveformPlayer({ url, peaks, duration: knownDuration, segments, className, height = 96, hint = true }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(knownDuration ?? 0);
  const dragging = useRef(false);

  useEffect(() => {
    setPlaying(false);
    setTime(0);
  }, [url]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      if (audioRef.current) setTime(audioRef.current.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const seekFromEvent = useCallback(
    (clientX: number) => {
      const svg = svgRef.current;
      const audio = audioRef.current;
      if (!svg || !duration) return;
      const rect = svg.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const t = ratio * duration;
      if (audio) audio.currentTime = t;
      setTime(t);
    },
    [duration],
  );

  const toggle = async () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) {
      await a.play();
      setPlaying(true);
    } else {
      a.pause();
      setPlaying(false);
    }
  };

  const reset = () => {
    const a = audioRef.current;
    if (a) {
      a.pause();
      a.currentTime = 0;
    }
    setPlaying(false);
    setTime(0);
  };

  const progress = duration ? time / duration : 0;
  const n = peaks.length;
  const barW = 100 / n;

  return (
    <div className={cn("rounded-xl border border-border bg-background/40 p-4", className)}>
      {url && (
        <audio
          ref={audioRef}
          src={url}
          preload="metadata"
          onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
          onEnded={() => {
            setPlaying(false);
            setTime(duration);
          }}
        />
      )}
      <svg
        ref={svgRef}
        viewBox={`0 0 100 ${height}`}
        preserveAspectRatio="none"
        className={cn("w-full touch-none select-none", url && "cursor-pointer")}
        style={{ height }}
        role={url ? "slider" : "img"}
        aria-label={url ? "Audio position" : "Audio waveform"}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(time)}
        tabIndex={url ? 0 : -1}
        onKeyDown={(e) => {
          if (!url || !audioRef.current) return;
          if (e.key === "ArrowRight") audioRef.current.currentTime = Math.min(duration, time + 1);
          if (e.key === "ArrowLeft") audioRef.current.currentTime = Math.max(0, time - 1);
          if (e.key === " ") {
            e.preventDefault();
            void toggle();
          }
          setTime(audioRef.current.currentTime);
        }}
        onPointerDown={(e) => {
          if (!url) return;
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          seekFromEvent(e.clientX);
        }}
        onPointerMove={(e) => dragging.current && seekFromEvent(e.clientX)}
        onPointerUp={() => (dragging.current = false)}
      >
        {segments && duration > 0 &&
          segments
            .filter((s) => s.label !== "clean")
            .map((s, i) => (
              <rect
                key={i}
                x={(s.start / duration) * 100}
                width={((s.end - s.start) / duration) * 100}
                y={0}
                height={height}
                className={s.label === "synthetic" ? "fill-violet/20" : "fill-warning/15"}
              />
            ))}
        {peaks.map((p, i) => {
          const h = Math.max(1.5, p * (height - 8));
          const played = i / n < progress;
          return (
            <rect
              key={i}
              x={i * barW + barW * 0.15}
              width={barW * 0.7}
              y={(height - h) / 2}
              height={h}
              rx={0.3}
              className={played ? "fill-cyan" : "fill-muted-foreground/40"}
            />
          );
        })}
        {url && <rect x={progress * 100 - 0.15} width={0.3} y={0} height={height} className="fill-foreground" />}
      </svg>
      <div className="mt-3 flex items-center gap-2">
        {url ? (
          <>
            <Button size="icon" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="rounded-full">
              {playing ? <Pause /> : <Play />}
            </Button>
            <Button size="icon" variant="outline" onClick={reset} aria-label="Reset" className="rounded-full">
              <RotateCcw />
            </Button>
          </>
        ) : (
          hint && <span className="text-xs text-muted-foreground">Audio playback is available during the session it was scanned.</span>
        )}
        <span className="ml-auto font-mono text-xs text-muted-foreground tabular-nums">
          {formatTime(time)} / {formatTime(duration)}
        </span>
      </div>
    </div>
  );
}
