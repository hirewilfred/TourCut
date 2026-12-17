import { createClient } from "@supabase/supabase-js";
import {
  SUPABASE_PUBLISHABLE_KEY_FALLBACK,
  SUPABASE_URL_FALLBACK,
} from "@/lib/constants";

const NO_SESSION = {
  persistSession: false,
  autoRefreshToken: false,
  detectSessionInUrl: false,
} as const;

export function supabaseUrl(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL_FALLBACK;
}

export function supabasePublishableKey(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    SUPABASE_PUBLISHABLE_KEY_FALLBACK
  );
}

/**
 * Server-only client with the service-role key (bypasses row-level security).
 * The studio, host sign-up and photo signing use it. Returns null when the key is not set.
 */
export function createAdminSupabase() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createClient(supabaseUrl(), key, { auth: NO_SESSION });
}

/** Anonymous client: row-level security applies, so it sees almost nothing. */
export function createSupabase() {
  return createClient(supabaseUrl(), supabasePublishableKey(), { auth: NO_SESSION });
}

/** Server client that acts as a signed-in host (their access token from the browser). */
export function createUserSupabase(accessToken: string) {
  return createClient(supabaseUrl(), supabasePublishableKey(), {
    auth: NO_SESSION,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}
