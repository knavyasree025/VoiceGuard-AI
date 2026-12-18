import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="group flex items-center gap-2.5" aria-label="VoiceGuard AI home">
      <span className="grid size-8 place-items-center rounded-lg border border-border bg-secondary">
        <ShieldCheck className="size-4 text-cyan" strokeWidth={1.5} />
      </span>
      {!compact && (
        <span className="text-base font-medium">
          VoiceGuard <span className="text-muted-foreground">AI</span>
        </span>
      )}
    </Link>
  );
}
