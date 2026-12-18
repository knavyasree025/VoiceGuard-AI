// Persistence for scan history and settings. Everything is cached in localStorage; when a user is
// signed in, scan history is also stored in Supabase so it follows them to any browser.
import { useSyncExternalStore } from "react";
import type { ScanReport } from "./analysis";
import { type LibraryVoice } from "./voiceprint";
import { getAuthState, startAuth, subscribeAuth } from "./auth";
import { supabase } from "./supabase";

const HISTORY_KEY = "voiceguard.history.v1";
const SETTINGS_KEY = "voiceguard.settings.v1";
const SEEDED_KEY = "voiceguard.seeded.v1";
const VOICES_KEY = "voiceguard.voices.v1";

export interface Settings {
  autoSave: boolean;
  strictReliability: boolean;
  showDemoPresets: boolean;
}

const DEFAULT_SETTINGS: Settings = { autoSave: true, strictReliability: false, showDemoPresets: true };
const EMPTY: ScanReport[] = [];

type Listener = () => void;
const listeners = new Set<Listener>();
let historyCache: ScanReport[] | null = null;
let settingsCache: Settings | null = null;

function emit() {
  for (const l of listeners) l();
}

function subscribe(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}

function readHistory(): ScanReport[] {
  if (typeof window === "undefined") return EMPTY;
  if (historyCache) return historyCache;
  try {
    historyCache = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]") as ScanReport[];
    // Earlier versions pre-filled history with sample investigations; drop them once.
    if (localStorage.getItem(SEEDED_KEY)) {
      historyCache = withoutSampleReports(historyCache);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(historyCache));
      localStorage.removeItem(SEEDED_KEY);
    }
  } catch {
    historyCache = [];
  }
  return historyCache;
}

function writeHistory(next: ScanReport[]) {
  historyCache = [...next].sort((a, b) => b.createdAt - a.createdAt);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(historyCache));
  } catch {
    // Storage full: keep the newest 25 scans.
    historyCache = historyCache.slice(0, 25);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(historyCache));
  }
  emit();
}

function readSettings(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  if (settingsCache) return settingsCache;
  try {
    settingsCache = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") };
  } catch {
    settingsCache = DEFAULT_SETTINGS;
  }
  return settingsCache!;
}

export function useHistory() {
  return useSyncExternalStore(subscribe, readHistory, () => EMPTY);
}

export function useSettings() {
  return useSyncExternalStore(subscribe, readSettings, () => DEFAULT_SETTINGS);
}

export function getSettings() {
  return readSettings();
}

export function updateSettings(patch: Partial<Settings>) {
  settingsCache = { ...readSettings(), ...patch };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settingsCache));
  emit();
}

/* ------------------------- Per-user sync (Supabase) ------------------------ */
let currentUserId: string | null = null;

function warn(what: string, error: unknown) {
  console.warn(`[history] ${what} failed`, error);
}

function rowFor(userId: string, r: ScanReport) {
  return { user_id: userId, id: r.id, created_at: new Date(r.createdAt).toISOString(), report: r };
}

async function pullAndMerge(userId: string) {
  if (!supabase) return;
  const { data, error } = await supabase.from("scan_reports").select("id, report").eq("user_id", userId);
  if (error) return warn("loading", error);
  if (currentUserId !== userId) return;
  const remote = (data ?? []).map((row) => row.report as ScanReport);
  const remoteIds = new Set(remote.map((r) => r.id));
  // Scans made in this browser before signing in are uploaded to the account.
  const localOnly = readHistory().filter((r) => !remoteIds.has(r.id));
  if (localOnly.length) {
    const { error: upErr } = await supabase.from("scan_reports").upsert(localOnly.map((r) => rowFor(userId, r)), { onConflict: "user_id,id" });
    if (upErr) warn("uploading local scans", upErr);
  }
  writeHistory([...remote, ...localOnly]);
}

function onUserChange() {
  const id = getAuthState().user?.id ?? null;
  if (id === currentUserId) return;
  const wasSignedIn = currentUserId !== null;
  currentUserId = id;
  if (id) {
    void pullAndMerge(id);
  } else if (wasSignedIn) {
    // Signed out: do not leave the previous user's scans behind on a shared browser.
    historyCache = [];
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch {
      /* ignore */
    }
    emit();
  }
}

if (typeof window !== "undefined") {
  subscribeAuth(onUserChange);
  startAuth();
}

export function saveReport(r: ScanReport) {
  writeHistory([r, ...readHistory().filter((x) => x.id !== r.id)]);
  if (supabase && currentUserId) {
    void supabase.from("scan_reports").upsert(rowFor(currentUserId, r), { onConflict: "user_id,id" }).then(({ error }) => error && warn("saving", error));
  }
}

export function removeReport(id: string) {
  writeHistory(readHistory().filter((x) => x.id !== id));
  if (supabase && currentUserId) {
    void supabase.from("scan_reports").delete().eq("user_id", currentUserId).eq("id", id).then(({ error }) => error && warn("deleting", error));
  }
}

export function clearHistory() {
  writeHistory([]);
  if (supabase && currentUserId) {
    void supabase.from("scan_reports").delete().eq("user_id", currentUserId).then(({ error }) => error && warn("clearing", error));
  }
}

export function getReport(id: string) {
  return readHistory().find((r) => r.id === id) ?? sessionReports.get(id);
}

/** Reports viewed but not saved (auto-save off) live for the session only. */
const sessionReports = new Map<string, ScanReport>();
export function keepSessionReport(r: ScanReport) {
  sessionReports.set(r.id, r);
}

export function useReport(id: string) {
  const history = useHistory();
  return history.find((r) => r.id === id) ?? sessionReports.get(id);
}

/** Playable audio for this session only (audio is never persisted). */
const audioUrls = new Map<string, string>();
export function setReportAudio(id: string, url: string) {
  audioUrls.set(id, url);
}
export function getReportAudio(id: string) {
  return audioUrls.get(id);
}

/** History holds only the scans this browser's user ran; legacy sample reports are removed. */
const LEGACY_SAMPLE_NAMES = new Set([
  "Customer support call #2231.wav",
  "CEO voicemail – wire request.wav",
  "Field interview – canteen.wav",
  "Board call excerpt (spliced?).wav",
  "Podcast guest intro.wav",
]);
export function withoutSampleReports(list: ScanReport[]) {
  return list.filter((r) => !(r.presetId && LEGACY_SAMPLE_NAMES.has(r.name)));
}

/* ------------------------------ Voice library ------------------------------ */
// Named reference voices (voiceprints only, never the audio itself).
const EMPTY_VOICES: LibraryVoice[] = [];
let voicesCache: LibraryVoice[] | null = null;

function readVoices(): LibraryVoice[] {
  if (typeof window === "undefined") return EMPTY_VOICES;
  if (voicesCache) return voicesCache;
  try {
    voicesCache = JSON.parse(localStorage.getItem(VOICES_KEY) ?? "[]") as LibraryVoice[];
  } catch {
    voicesCache = [];
  }
  return voicesCache;
}

function writeVoices(next: LibraryVoice[]) {
  voicesCache = next;
  localStorage.setItem(VOICES_KEY, JSON.stringify(next));
  emit();
}

export function useVoiceLibrary() {
  return useSyncExternalStore(subscribe, readVoices, () => EMPTY_VOICES);
}

export function getVoiceLibrary() {
  return readVoices();
}

export function addVoice(v: LibraryVoice) {
  writeVoices([...readVoices(), v]);
}

/** Bulk add; voices whose name is already saved are skipped. */
export function addVoices(list: LibraryVoice[]) {
  const names = new Set(readVoices().map((v) => v.name));
  writeVoices([...readVoices(), ...list.filter((v) => !names.has(v.name))]);
}

export function removeVoice(id: string) {
  writeVoices(readVoices().filter((v) => v.id !== id));
}

export function renameVoice(id: string, name: string) {
  writeVoices(readVoices().map((v) => (v.id === id ? { ...v, name } : v)));
}
