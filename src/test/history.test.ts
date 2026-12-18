import { describe, expect, it } from "vitest";
import type { ScanReport } from "@/lib/analysis";
import { withoutSampleReports } from "@/lib/store";

const report = (name: string, presetId?: string) => ({ id: name, name, presetId }) as unknown as ScanReport;

describe("scan history", () => {
  it("keeps only the user's own scans and drops the old sample investigations", () => {
    const mine = report("my-call.wav");
    const myDemo = report("Genuine human voice", "human");
    const kept = withoutSampleReports([report("CEO voicemail – wire request.wav", "cloned"), mine, report("Podcast guest intro.wav", "human"), myDemo]);
    expect(kept).toEqual([mine, myDemo]);
  });
});
