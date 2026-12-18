import { createFileRoute } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/console/ConsoleShell";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { clearHistory, updateSettings, useHistory, useSettings } from "@/lib/store";

export const Route = createFileRoute("/_console/settings")({
  head: () => ({
    meta: [
      { title: "Settings — VoiceGuard AI" },
      { name: "description", content: "Choose how VoiceGuard saves scans, how strict reliability calibration is, and manage stored data." },
      { property: "og:title", content: "Settings — VoiceGuard AI" },
      { property: "og:description", content: "VoiceGuard AI scanner preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function Row({ id, title, body, checked, onChange }: { id: string; title: string; body: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-6 border-b border-border py-5 last:border-0">
      <div>
        <Label htmlFor={id} className="text-base font-medium">{title}</Label>
        <p className="mt-1 text-sm text-muted-foreground">{body}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function SettingsPage() {
  const s = useSettings();
  const history = useHistory();
  return (
    <>
      <PageHeader eyebrow="Settings" title="Scanner preferences" />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="glass rounded-2xl px-5 sm:px-6">
          <Row id="autosave" title="Save scans to history" body="Keep every report on this device so you can revisit, compare and export it." checked={s.autoSave} onChange={(v) => updateSettings({ autoSave: v })} />
          <Row id="strict" title="Strict reliability calibration" body="Require 5 dB more signal-to-noise before a result is rated Moderate or High reliability." checked={s.strictReliability} onChange={(v) => updateSettings({ strictReliability: v })} />
          <Row id="presets" title="Show demo preset clips" body="Display the four demo clips on the scanner for walkthroughs and presentations." checked={s.showDemoPresets} onChange={(v) => updateSettings({ showDemoPresets: v })} />
        </section>
        <section className="glass space-y-4 rounded-2xl p-5 sm:p-6">
          <h2 className="text-base font-semibold">Data</h2>
          <p className="text-sm text-muted-foreground">{history.length} reports stored in this browser. Audio files are never stored — only the analysis results.</p>
          <Button
            variant="outline"
            className="w-full rounded-full text-destructive hover:text-destructive"
            onClick={() => {
              clearHistory();
              toast.success("History cleared");
            }}
            disabled={!history.length}
          >
            <Trash2 /> Clear all history
          </Button>
        </section>
      </div>
    </>
  );
}
