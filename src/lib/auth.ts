// Email + password sign-in on top of Supabase Auth. History syncs per signed-in user (see store.ts).
import { useEffect, useSyncExternalStore } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export interface AuthState {
  user: User | null;
  /** False until the saved session (if any) has been checked. */
  ready: boolean;
}

const SERVER_STATE: AuthState = { user: null, ready: false };
let state: AuthState = SERVER_STATE;
let started = false;
const listeners = new Set<() => void>();

function set(next: AuthState) {
  state = next;
  for (const l of listeners) l();
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  if (!supabase) {
    set({ user: null, ready: true });
    return;
  }
  supabase.auth.onAuthStateChange((_event, session) => {
    set({ user: session?.user ?? null, ready: true });
  });
  void supabase.auth
    .getSession()
    .then(({ data }) => set({ user: data.session?.user ?? null, ready: true }));
}

export function subscribeAuth(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function getAuthState() {
  return state;
}

export function startAuth() {
  start();
}

export function useAuth() {
  useEffect(start, []);
  return useSyncExternalStore(subscribeAuth, getAuthState, () => SERVER_STATE);
}

export const authAvailable = supabase !== null;

export async function signIn(email: string, password: string): Promise<string | null> {
  if (!supabase) return "Sign-in is not configured.";
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return error?.message ?? null;
}

/** Returns an error message, or null. `needsConfirm` is true when the project asks for email confirmation. */
export async function signUp(
  email: string,
  password: string,
): Promise<{ error: string | null; needsConfirm: boolean }> {
  if (!supabase) return { error: "Sign-in is not configured.", needsConfirm: false };
  const { data, error } = await supabase.auth.signUp({ email, password });
  return { error: error?.message ?? null, needsConfirm: !error && !data.session };
}

export async function signOut() {
  await supabase?.auth.signOut();
}
