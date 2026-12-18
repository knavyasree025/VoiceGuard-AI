import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { format } from "date-fns";
import { Download, Eye, FileDown, GitCompare, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/console/ConsoleShell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { clearHistory, removeReport, useHistory } from "@/lib/store";
import { exportHistoryCsv, exportHistoryJson } from "@/lib/export";
import { exportHistoryPdf, exportReportPdf } from "@/lib/pdf";
import { RELIABILITY_UI, VERDICT_UI } from "@/lib/verdict-ui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_console/history")({
  head: () => ({
    meta: [
      { title: "Detection History — VoiceGuard AI" },
      { name: "description", content: "Every past voice scan with verdict, confidence and reliability. Compare two scans side by side or export your history." },
      { property: "og:title", content: "Detection History — VoiceGuard AI" },
      { property: "og:description", content: "Past voice deepfake scans, comparison and export." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const history = useHistory();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [verdict, setVerdict] = useState("all");

  const rows = useMemo(
    () => history.filter((r) => (verdict === "all" || r.verdict === verdict) && r.name.toLowerCase().includes(query.toLowerCase())),
    [history, query, verdict],
  );

  const pdf = (make: () => Promise<void>) =>
    make().then(
      () => toast.success("PDF downloaded"),
      () => toast.error("Couldn't create the PDF. Please try again."),
    );

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 2 ? [s[1]!, id] : [...s, id]));

  return (
    <>
      <PageHeader
        eyebrow="Detection history"
        title="Past investigations"
        description="Select two scans to compare them side by side, or download your history as a PDF."
        actions={
          <>
            <Button
              disabled={selected.length !== 2}
              onClick={() => navigate({ to: "/compare", search: { a: selected[0], b: selected[1] } })}
              className="rounded-full"
            >
              <GitCompare /> Compare ({selected.length}/2)
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="rounded-full" disabled={!history.length}>
                  <Download /> Export
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => void pdf(() => exportHistoryPdf(history))}>Export as PDF</DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportHistoryCsv(history)}>Export as CSV</DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportHistoryJson(history)}>Export as JSON</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="rounded-full text-destructive hover:text-destructive" disabled={!history.length}>
                  <Trash2 /> Clear
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear all scan history?</AlertDialogTitle>
                  <AlertDialogDescription>This permanently removes {history.length} reports from this device.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      clearHistory();
                      setSelected([]);
                      toast.success("History cleared");
                    }}
                  >
                    Clear history
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        }
      />

      <section className="glass rounded-2xl p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by audio name" className="pl-9" />
          </div>
          <Select value={verdict} onValueChange={setVerdict}>
            <SelectTrigger className="sm:w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All verdicts</SelectItem>
              <SelectItem value="genuine">Genuine</SelectItem>
              <SelectItem value="synthetic">Cloned / synthetic</SelectItem>
              <SelectItem value="uncertain">Uncertain</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {rows.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-muted-foreground">{history.length ? "No scans match your filters." : "No scans yet."}</p>
            {!history.length && (
              <Button asChild className="mt-4 rounded-full"><Link to="/scanner">Run your first scan</Link></Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-10"><span className="sr-only">Select</span></TableHead>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Audio name</TableHead>
                  <TableHead>Verdict</TableHead>
                  <TableHead className="text-right">Confidence</TableHead>
                  <TableHead>Reliability</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const v = VERDICT_UI[r.verdict];
                  const rel = RELIABILITY_UI[r.reliability];
                  return (
                    <TableRow key={r.id} data-state={selected.includes(r.id) ? "selected" : undefined} className="data-[state=selected]:bg-cyan/5">
                      <TableCell>
                        <Checkbox checked={selected.includes(r.id)} onCheckedChange={() => toggle(r.id)} aria-label={`Select ${r.name}`} />
                      </TableCell>
                      <TableCell className="font-mono text-xs whitespace-nowrap text-muted-foreground">{format(r.createdAt, "MMM d, HH:mm")}</TableCell>
                      <TableCell className="max-w-[16rem] truncate font-medium">{r.name}</TableCell>
                      <TableCell>
                        <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", v.bg, v.text)}>
                          <span className={cn("size-1.5 rounded-full", v.dot)} /> {v.short}
                          {r.spliceAlert && " · spliced"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{r.confidence}%</TableCell>
                      <TableCell>
                        <span className={cn("rounded-md px-2 py-0.5 font-mono text-[11px] whitespace-nowrap", rel.bg, rel.text)}>{r.reliability}</span>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <Button asChild size="icon" variant="ghost" aria-label="View report">
                          <Link to="/report/$id" params={{ id: r.id }}><Eye /></Link>
                        </Button>
                        <Button size="icon" variant="ghost" aria-label="Download PDF report" onClick={() => void pdf(() => exportReportPdf(r))}>
                          <FileDown />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Delete scan"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => {
                            removeReport(r.id);
                            setSelected((s) => s.filter((x) => x !== r.id));
                            toast.success("Scan deleted");
                          }}
                        >
                          <Trash2 />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </>
  );
}
