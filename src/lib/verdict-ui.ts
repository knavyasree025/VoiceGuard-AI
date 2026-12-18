import type { QualityTier, Reliability, Verdict } from "./analysis";

export const VERDICT_UI: Record<Verdict, { label: string; short: string; text: string; bg: string; border: string; dot: string }> = {
  genuine: {
    label: "Genuine voice",
    short: "Genuine",
    text: "text-genuine",
    bg: "bg-genuine/10",
    border: "border-genuine/40",
    dot: "bg-genuine",
  },
  synthetic: {
    label: "AI-generated or cloned",
    short: "Cloned",
    text: "text-cyan",
    bg: "bg-violet/15",
    border: "border-violet/50",
    dot: "bg-violet",
  },
  uncertain: {
    label: "Uncertain, low confidence",
    short: "Uncertain",
    text: "text-warning",
    bg: "bg-warning/10",
    border: "border-warning/40",
    dot: "bg-warning",
  },
};

export const RELIABILITY_UI: Record<Reliability, { label: string; text: string; bg: string; bar: string }> = {
  HIGH: { label: "High", text: "text-genuine", bg: "bg-genuine/10", bar: "bg-genuine" },
  MODERATE: { label: "Moderate", text: "text-cyan", bg: "bg-cyan/10", bar: "bg-cyan" },
  LOW: { label: "Low reliability", text: "text-warning", bg: "bg-warning/10", bar: "bg-warning" },
};

export const QUALITY_UI: Record<QualityTier, string> = {
  Good: "text-genuine",
  Fair: "text-cyan",
  Degraded: "text-warning",
};

export function formatTime(sec: number) {
  if (!Number.isFinite(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function formatBytes(n?: number) {
  if (!n) return "—";
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
