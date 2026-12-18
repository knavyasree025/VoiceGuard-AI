import { Link, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import { Activity, FileText, History, LayoutDashboard, Menu, ScanLine, Settings, Users } from "lucide-react";
import { NebulaBackground } from "@/components/brand/NebulaBackground";
import { Logo } from "@/components/brand/Logo";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DATASET_MODEL } from "@/lib/dataset-model";
import { AccountPanel } from "./AccountPanel";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/scanner", label: "Voice Scanner", icon: ScanLine },
  { to: "/voices", label: "Voice Library", icon: Users },
  { to: "/history", label: "History", icon: History },
  { to: "/reports", label: "Reports", icon: FileText },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map((n) => {
        const active = path === n.to || (n.to === "/reports" && path.startsWith("/report/")) || (n.to === "/history" && path.startsWith("/compare"));
        return (
          <Link
            key={n.to}
            to={n.to}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 h-9 text-sm font-medium transition-colors",
              active ? "bg-sidebar-accent text-foreground shadow-[inset_0_1px_0_oklch(1_0_0/8%)]" : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
            )}
          >
            <n.icon className="size-4 text-muted-foreground" strokeWidth={1.5} />
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

function ModelStatus() {
  return (
    <div className="rounded-xl border border-sidebar-border bg-background/40 p-3">
      <div className="flex items-center gap-2 text-xs">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full rounded-full bg-genuine opacity-60" />
          <span className="relative inline-flex size-2 rounded-full bg-genuine" />
        </span>
        <span className="font-medium text-genuine">Model online</span>
      </div>
      <p className="mt-2 text-xs text-foreground">Dataset-trained detector</p>
      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">Test accuracy: {(DATASET_MODEL.accuracy * 100).toFixed(1)}%</p>
    </div>
  );
}

export function ConsoleShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative min-h-screen">
      <NebulaBackground />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-6 border-r border-sidebar-border bg-sidebar/90 p-5 backdrop-blur-xl lg:flex">
        <Logo />
        <NavList />
        <div className="mt-auto space-y-3">
          <AccountPanel />
          <ModelStatus />
          <p className="flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
            <Activity className="size-3" /> Trust Every Voice.
          </p>
        </div>
      </aside>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/80 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Logo />
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open menu">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="flex w-72 flex-col gap-6 border-sidebar-border bg-sidebar p-5">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <Logo />
            <NavList onNavigate={() => setOpen(false)} />
            <div className="mt-auto space-y-3">
              <AccountPanel />
              <ModelStatus />
            </div>
          </SheetContent>
        </Sheet>
      </header>
      <main className="relative z-10 lg:pl-64">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</div>
      </main>
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="text-sm text-muted-foreground">{eyebrow}</p>}
        <h1 className="mt-1 text-3xl font-medium sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
