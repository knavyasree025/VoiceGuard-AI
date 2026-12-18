import type { ScanReport } from "./analysis";

function download(content: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportHistoryCsv(rows: ScanReport[]) {
  const header = ["timestamp", "audio_name", "source", "verdict", "confidence_pct", "reliability", "reliability_score", "quality_tier", "snr_db", "duration_s", "splice_alert"];
  const esc = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = rows.map((r) =>
    [new Date(r.createdAt).toISOString(), r.name, r.source, r.verdict, r.confidence, r.reliability, r.reliabilityScore, r.quality.tier, r.quality.snrDb, r.meta.duration, r.spliceAlert].map(esc).join(","),
  );
  download([header.join(","), ...lines].join("\n"), `voiceguard-history-${Date.now()}.csv`, "text/csv");
}

export function exportHistoryJson(rows: ScanReport[]) {
  download(JSON.stringify(rows, null, 2), `voiceguard-history-${Date.now()}.json`, "application/json");
}
