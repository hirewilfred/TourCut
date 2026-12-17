"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  SUPABASE_PUBLISHABLE_KEY_FALLBACK,
  SUPABASE_URL_FALLBACK,
} from "@/lib/constants";

let client: SupabaseClient | null = null;

/** Browser client for host accounts. Keeps the session in localStorage. */
export function browserSupabase(): SupabaseClient {
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL_FALLBACK,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        SUPABASE_PUBLISHABLE_KEY_FALLBACK,
      { auth: { persistSession: true, autoRefreshToken: true, storageKey: "tourcut-host" } },
    );
  }
  return client;
}

/** Listing link the host typed on the landing page, carried to /account. */
export const PENDING_LISTING_KEY = "tourcut-pending-listing";
