import { createClient } from "@supabase/supabase-js";
import {
  SUPABASE_PUBLISHABLE_KEY_FALLBACK,
  SUPABASE_URL_FALLBACK,
} from "@/lib/constants";

/**
 * Server-only client with the service-role key (bypasses row-level security).
 * Used to queue jobs and to sign photo uploads. Returns null when the key is not set.
 */
export function createAdminSupabase() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL_FALLBACK;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export function createSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL_FALLBACK;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    SUPABASE_PUBLISHABLE_KEY_FALLBACK;

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
