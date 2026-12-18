import { cn } from "@/lib/utils";

// Served from the project's own public folder so the background also shows when the app
// is run or hosted from the GitHub copy.
const VIDEO = "/background.mp4";
const POSTER = "/background-poster.jpg";

/** Full-screen looping background video behind the page, dimmed so text stays readable. */
export function NebulaBackground({ intensity = "console" }: { intensity?: "hero" | "console" }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-background">
      <img className="absolute inset-0 size-full object-cover" src={POSTER} alt="" fetchPriority="high" />
      <video
        className="absolute inset-0 size-full object-cover motion-reduce:hidden"
        src={VIDEO}
        poster={POSTER}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
      />
      <div
        className={cn(
          "absolute inset-0",
          intensity === "hero"
            ? "bg-linear-to-b from-background/40 via-background/55 to-background/90"
            : "bg-linear-to-b from-background/75 via-background/80 to-background/90",
        )}
      />
    </div>
  );
}
