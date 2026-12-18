import { cn } from "@/lib/utils";

/** Decorative animated waveform made of CSS-animated bars (deterministic heights). */
export function HeroWaveform({ bars = 64, className }: { bars?: number; className?: string }) {
  return (
    <div className={cn("flex h-40 items-center justify-center gap-[3px]", className)} aria-hidden>
      {Array.from({ length: bars }, (_, i) => {
        const x = i / bars;
        const envelope = Math.sin(Math.PI * x) ** 0.7;
        const h = 18 + envelope * (60 + 22 * Math.sin(i * 1.7) + 14 * Math.cos(i * 0.6));
        const synthetic = i > bars * 0.58 && i < bars * 0.76;
        return (
          <span
            key={i}
            className={cn(
              "animate-wave-bar w-[3px] rounded-full sm:w-1",
              synthetic ? "bg-violet" : i % 5 === 0 ? "bg-cyan" : "bg-cyan/70",
            )}
            style={{ height: `${Math.max(8, h).toFixed(1)}%`, animationDelay: `${((i % 16) * -0.075).toFixed(3)}s`, animationDuration: `${(1 + (i % 7) * 0.12).toFixed(2)}s` }}
          />
        );
      })}
    </div>
  );
}
