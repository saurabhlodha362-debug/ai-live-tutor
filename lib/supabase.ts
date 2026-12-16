import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

// Guarded: if env vars are missing (Stage 2 default), storage.ts falls back
// to localStorage automatically. Add real keys any time — no code change needed.
export const supabase = isSupabaseConfigured
  ? createClient(url as string, anonKey as string)
  : null;
