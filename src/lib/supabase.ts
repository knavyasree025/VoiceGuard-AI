import { createClient } from "@supabase/supabase-js";

// Your own Supabase project (see supabase-setup.sql and README). When the two variables are
// missing the app still works, with history kept in this browser only.
const url = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;

export const supabase =
  url && key
    ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
    : null;
