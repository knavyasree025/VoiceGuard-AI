import { describe, expect, it } from "vitest";
import { generatePresetAudio } from "@/lib/audio/presets";
import { compareVoiceprints, extractVoiceprint, matchAgainstLibrary, matchStatus, type LibraryVoice } from "@/lib/voiceprint";

const print = (id: Parameters<typeof generatePresetAudio>[0], seed = 7) => extractVoiceprint(generatePresetAudio(id, seed), 16000);
const voice = (id: string, name: string, p: ReturnType<typeof print>): LibraryVoice => ({ id, name, createdAt: 0, duration: 6, source: "upload", print: p });

describe("voice matching rules", () => {
  it("a clip compared with itself is a match", () => {
    const p = print("human");
    expect(compareVoiceprints(p, p)).toBe(100);
    expect(matchStatus(compareVoiceprints(p, p))).toBe("match");
  });
  it("75% and above is a match, 60–74% possible, below 60% no match", () => {
    expect(matchStatus(75)).toBe("match");
    expect(matchStatus(74)).toBe("possible");
    expect(matchStatus(60)).toBe("possible");
    expect(matchStatus(59)).toBe("no-match");
  });
  it("picks the saved voice that sounds most like the scan", () => {
    const lib = [voice("a", "Crowd", print("cafeteria")), voice("b", "Ravi", print("human", 11)), voice("c", "Bot", print("cloned"))];
    const r = matchAgainstLibrary(print("human"), lib)!;
    expect(r.voiceName).toBe("Ravi");
    expect(r.status).toBe("match");
    expect(r.ranking).toHaveLength(3);
  });
  it("a different speaker is not a match", () => {
    expect(matchStatus(compareVoiceprints(print("human"), print("cafeteria")))).toBe("no-match");
  });
  it("an empty library gives no match result", () => {
    expect(matchAgainstLibrary(print("human"), [])).toBeNull();
  });
});
