// Printable audit sheet generated in the browser with jsPDF (loaded on demand).
import type { ScanReport } from "./analysis";

type RGB = [number, number, number];
const INK: RGB = [17, 28, 49];
const MUTED: RGB = [100, 112, 135];
const CYAN: RGB = [22, 217, 227];
const VIOLET: RGB = [134, 101, 247];
const EMERALD: RGB = [32, 201, 151];
const AMBER: RGB = [240, 164, 75];
const LINE: RGB = [220, 226, 236];

const verdictColor = (v: ScanReport["verdict"]): RGB => (v === "genuine" ? EMERALD : v === "synthetic" ? VIOLET : AMBER);
const relColor = (r: ScanReport["reliability"]): RGB => (r === "HIGH" ? EMERALD : r === "MODERATE" ? CYAN : AMBER);
const VERDICT_LABEL = { genuine: "GENUINE VOICE", synthetic: "AI-GENERATED / CLONED", uncertain: "UNCERTAIN / LOW CONFIDENCE" };

export async function exportReportPdf(r: ScanReport) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210;
  const M = 16;
  let y = 0;

  // Header band
  doc.setFillColor(8, 13, 26);
  doc.rect(0, 0, W, 30, "F");
  doc.setFillColor(...CYAN);
  doc.rect(0, 30, W / 2, 1.2, "F");
  doc.setFillColor(...VIOLET);
  doc.rect(W / 2, 30, W / 2, 1.2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("VoiceGuard AI", M, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...CYAN);
  doc.text("Voice Analysis Audit Report", M, 21);
  doc.setTextColor(200, 210, 225);
  doc.text(`Report ID ${r.id.slice(0, 8).toUpperCase()}`, W - M, 14, { align: "right" });
  doc.text(new Date(r.createdAt).toLocaleString(), W - M, 21, { align: "right" });
  y = 42;

  // File
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(r.name, M, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  y += 5;
  doc.text(
    `${r.meta.format} · ${r.meta.sampleRate.toLocaleString()} Hz · ${r.meta.bitDepth ? `${r.meta.bitDepth}-bit` : "compressed"} · ${r.meta.duration}s · ${r.meta.channels} ch · source: ${r.source}`,
    M,
    y,
  );
  y += 8;

  // Verdict box
  const vc = verdictColor(r.verdict);
  doc.setDrawColor(...vc);
  doc.setLineWidth(0.6);
  doc.roundedRect(M, y, W - 2 * M, 34, 3, 3, "S");
  doc.setFillColor(...vc);
  doc.rect(M, y, 2.5, 34, "F");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("VERDICT", M + 7, y + 7);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(...vc);
  doc.text(VERDICT_LABEL[r.verdict], M + 7, y + 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...INK);
  const expl = doc.splitTextToSize(r.reliabilityExplanation, 100);
  doc.text(expl, M + 7, y + 23);
  // metrics
  const mx = W - M - 62;
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("CONFIDENCE", mx, y + 7);
  doc.text("RELIABILITY", mx + 32, y + 7);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...INK);
  doc.text(`${r.confidence}%`, mx, y + 17);
  doc.setFontSize(12);
  doc.setTextColor(...relColor(r.reliability));
  doc.text(r.reliability, mx + 32, y + 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(`${r.reliabilityScore}/100 · OOD ${r.oodDrift}`, mx + 32, y + 21);
  if (r.spliceAlert) {
    doc.setTextColor(...VIOLET);
    doc.text("Spliced segments detected", mx, y + 29);
  }
  y += 42;

  const section = (title: string) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...INK);
    doc.text(title, M, y);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.line(M, y + 2, W - M, y + 2);
    y += 8;
    doc.setFont("helvetica", "normal");
  };

  // Quality
  section(`Audio Quality Assessment — ${r.quality.tier}`);
  const q = [
    ["Signal-to-noise ratio", `${r.quality.snrDb} dB`],
    ["Clipping", `${r.quality.clippingPct}%`],
    ["Dynamic range", `${r.quality.dynamicRangeDb} dB`],
    ["Silence trimmed", `${r.quality.silencePct}%`],
    ["Median pitch", r.features.meanPitchHz ? `${r.features.meanPitchHz} Hz` : "n/a"],
    ["Pitch jitter", r.features.pitchJitterPct !== null ? `${r.features.pitchJitterPct}%` : "n/a"],
  ];
  doc.setFontSize(9);
  q.forEach(([k = "", v = ""], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = M + col * 60;
    const yy = y + row * 11;
    doc.setTextColor(...MUTED);
    doc.text(k, x, yy);
    doc.setTextColor(...INK);
    doc.setFont("helvetica", "bold");
    doc.text(v, x, yy + 4.5);
    doc.setFont("helvetica", "normal");
  });
  y += 26;

  // Waveform
  section("Waveform");
  const wfH = 16;
  const wfW = W - 2 * M;
  const n = r.features.waveform.length;
  doc.setFillColor(...CYAN);
  r.features.waveform.forEach((p, i) => {
    const h = Math.max(0.3, p * wfH);
    doc.rect(M + (i / n) * wfW, y + (wfH - h) / 2, (wfW / n) * 0.7, h, "F");
  });
  y += wfH + 8;

  // MFCC
  section("MFCC Coefficients (median, c0–c12)");
  const mf = r.features.mfccMean;
  const maxAbs = Math.max(...mf.slice(1).map(Math.abs), 1);
  const bw = (W - 2 * M) / 13;
  const mid = y + 12;
  doc.setDrawColor(...LINE);
  doc.line(M, mid, W - M, mid);
  mf.forEach((v, i) => {
    const norm = i === 0 ? Math.min(1, Math.abs(v) / (Math.abs(v) + 40)) : Math.abs(v) / maxAbs;
    const h = norm * 11;
    doc.setFillColor(...(v >= 0 ? CYAN : VIOLET));
    doc.rect(M + i * bw + bw * 0.2, v >= 0 ? mid - h : mid, bw * 0.6, h, "F");
    doc.setFontSize(6.5);
    doc.setTextColor(...MUTED);
    doc.text(`c${i}`, M + i * bw + bw / 2, mid + 15, { align: "center" });
  });
  y += 28;

  // Timeline
  section("Suspicious Audio Timeline");
  const tlW = W - 2 * M;
  r.timeline.forEach((s) => {
    const c: RGB = s.label === "synthetic" ? VIOLET : s.label === "anomalous" ? AMBER : [170, 230, 210];
    doc.setFillColor(...c);
    doc.rect(M + (s.start / r.meta.duration) * tlW, y, Math.max(0.5, ((s.end - s.start) / r.meta.duration) * tlW - 0.4), 7, "F");
  });
  y += 11;
  doc.setFontSize(8);
  const flagged = r.timeline.filter((s) => s.label !== "clean");
  doc.setTextColor(...MUTED);
  doc.text(
    flagged.length
      ? `${flagged.length} of ${r.timeline.length} windows flagged: ${flagged
          .slice(0, 8)
          .map((s) => `${s.start}-${s.end}s ${s.label}`)
          .join(", ")}${flagged.length > 8 ? " …" : ""}`
      : "No anomalous temporal regions flagged.",
    M,
    y,
    { maxWidth: W - 2 * M },
  );
  y += 10;

  // Audit trail
  section("Processing Audit Trail");
  r.audit.forEach((a, i) => {
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.setFont("helvetica", "bold");
    doc.text(`${i + 1}. ${a.title}`, M, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    doc.text(`${a.ms} ms`, W - M, y, { align: "right" });
    doc.setFontSize(8);
    doc.text(`${a.tool} — ${a.detail}`, M + 4, y + 4.5, { maxWidth: W - 2 * M - 4 });
    y += 10;
  });

  // Footer
  doc.setDrawColor(...LINE);
  doc.line(M, 282, W - M, 282);
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text(`VoiceGuard AI · ${r.audit.find((a) => a.key === "inference")?.tool ?? "Voice check"}`, M, 287);
  doc.text("Trust Every Voice. Verify Before You Believe.", W - M, 287, { align: "right" });

  const safe = r.name.replace(/\.[a-z0-9]+$/i, "").replace(/[^a-z0-9-_]+/gi, "_").slice(0, 40);
  doc.save(`VoiceGuard_Report_${safe || "scan"}.pdf`);
}

/** One PDF listing every scan in the history: a summary line plus a table, paged as needed. */
export async function exportHistoryPdf(rows: ScanReport[]) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210;
  const M = 14;
  const cols = [
    { title: "#", x: M, w: 8 },
    { title: "Date", x: M + 8, w: 30 },
    { title: "Audio name", x: M + 38, w: 62 },
    { title: "Verdict", x: M + 100, w: 34 },
    { title: "Confidence", x: M + 134, w: 22 },
    { title: "Reliability", x: M + 156, w: 26 },
  ] as const;
  const SHORT = { genuine: "Genuine", synthetic: "AI / cloned", uncertain: "Uncertain" };
  const count = (v: ScanReport["verdict"]) => rows.filter((r) => r.verdict === v).length;
  let y = 0;
  let page = 0;

  const tableHead = () => {
    doc.setFillColor(238, 242, 248);
    doc.rect(M, y - 5, W - 2 * M, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    cols.forEach((c) => doc.text(c.title, c.x + 1.5, y));
    doc.setFont("helvetica", "normal");
    y += 8;
  };

  const newPage = () => {
    if (page) doc.addPage();
    page++;
    doc.setFillColor(8, 13, 26);
    doc.rect(0, 0, W, 24, "F");
    doc.setFillColor(...CYAN);
    doc.rect(0, 24, W / 2, 1.2, "F");
    doc.setFillColor(...VIOLET);
    doc.rect(W / 2, 24, W / 2, 1.2, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("VoiceGuard AI", M, 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...CYAN);
    doc.text("Detection History", M, 18.5);
    doc.setTextColor(200, 210, 225);
    doc.text(new Date().toLocaleString(), W - M, 12, { align: "right" });
    doc.text(`Page ${page}`, W - M, 18.5, { align: "right" });
    y = 36;
    if (page === 1) {
      doc.setFontSize(10);
      doc.setTextColor(...INK);
      doc.text(`${rows.length} scans  ·  ${count("genuine")} genuine  ·  ${count("synthetic")} AI / cloned  ·  ${count("uncertain")} uncertain`, M, y);
      y += 10;
    }
    tableHead();
  };

  newPage();
  rows.forEach((r, i) => {
    if (y > 280) newPage();
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(String(i + 1), cols[0].x + 1.5, y);
    const d = new Date(r.createdAt);
    doc.text(`${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`, cols[1].x + 1.5, y);
    doc.setTextColor(...INK);
    let name = r.name;
    while (name.length > 4 && doc.getTextWidth(name) > cols[2].w - 3) name = `${name.slice(0, -2).replace(/\.+$/, "")}...`;
    doc.text(name, cols[2].x + 1.5, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...verdictColor(r.verdict));
    doc.text(`${SHORT[r.verdict]}${r.spliceAlert ? " (spliced)" : ""}`, cols[3].x + 1.5, y);
    doc.setTextColor(...INK);
    doc.text(`${r.confidence}%`, cols[4].x + 1.5, y);
    doc.setTextColor(...relColor(r.reliability));
    doc.text(r.reliability, cols[5].x + 1.5, y);
    doc.setFont("helvetica", "normal");
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.2);
    doc.line(M, y + 2.6, W - M, y + 2.6);
    y += 7.5;
  });

  doc.save(`VoiceGuard_History_${new Date().toISOString().slice(0, 10)}.pdf`);
}
